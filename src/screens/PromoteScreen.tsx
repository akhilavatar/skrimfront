import { localIso, localIsoPlusDays, rupeesFromPaise, daysLabel } from '../lib/promoteFormat';
import React, { useState, useEffect } from 'react';
import { PERSONAL_DETAILS_PATH } from '../lib/moneyAgeCheck';
import { useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, ChevronLeft } from 'lucide-react';
import { PromoteHome } from '../components/promote/PromoteHome';
import { StepFormat } from '../components/promote/StepFormat';
import { StepCreative } from '../components/promote/StepCreative';
import { StepTargeting } from '../components/promote/StepTargeting';
import { StepBudget } from '../components/promote/StepBudget';
import { LaunchCeremony } from '../components/promote/LaunchCeremony';
import { CampaignDashboard } from '../components/promote/CampaignDashboard';
import { SharedPaymentModal } from '../components/SharedPaymentModal';
import { AD_DRAFT_DEFAULTS, AdDraft, USER_CONTENT, SCOPE_LABELS, AD_GOALS, loadMyContent } from '../lib/mock/monetizationMockData';
import {
  checkEligibility,
  calculateCost,
  createCampaign,
  listCampaigns,
  payForCampaign,
  buildTargetingFields,
  AdCost,
  AdCampaignRow,
  CreateCampaignInput,
  PromoteApiError,
} from '../lib/promoteApi';
import { uploadToS3 } from '../lib/services/s3Upload';

type View = 'home' | 'create' | 'launched' | 'campaigns';

const STEP_LABELS = ['Format', 'Creative', 'Targeting', 'Budget & Pay'];
const COST_DEBOUNCE_MS = 350;

const todayIso = () => localIso();
const isoPlusDays = localIsoPlusDays;

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

/**
 * Resolves a real, publicly-fetchable `creativeUrl` for the campaign the
 * server can actually validate (`.url().max(2048)`) — StepCreative.tsx's
 * "From your content" picker is still mock data (USER_CONTENT, no real,
 * ownership-verified backend id), so `contentType`+`contentId` can't be
 * sent honestly from this screen without content selection itself being
 * rewired to real Pulse/Spark/Vibe posts (a separate, larger change, out
 * of this pass's scope). "Upload new" media is a raw base64 data: URL
 * (never actually uploaded anywhere before) — far too large for the
 * 2048-char cap, so it's uploaded for real here via the same S3
 * presigned-URL pipeline every other real upload in this app uses.
 * A selected mock content item's own thumbnail IS a real, stable,
 * publicly-fetchable HTTPS URL, so it's used as the creative image in
 * that case rather than sending an id the server could never verify.
 */
// Medium round 10 (PRO-B03): a post you pick is sent as the post itself
// (contentType + contentId, which the server checks is yours), not as a
// copy of its picture. Only an upload is sent as creativeUrl.
async function resolveCreative(draft: AdDraft): Promise<{ creativeUrl: string } | { contentType: 'pulse_post'; contentId: string }> {
  if (draft.uploadedMedia.length > 0) {
    const blob = await dataUrlToBlob(draft.uploadedMedia[0]);
    const ext = draft.format === 'video' ? 'mp4' : 'jpg';
    const result = await uploadToS3(blob, 'portfolio-media', undefined, `ad_creative_${Date.now()}.${ext}`);
    return { creativeUrl: result.url };
  }
  const content = USER_CONTENT.find((c) => c.id === draft.creativeId);
  if (content && content.thumbnail) return { contentType: 'pulse_post', contentId: content.id };
  if (content) throw new Error('This post has no photo or video, so it can\'t be an ad. Pick another post or upload one.');
  throw new Error('Please select or upload a creative before continuing.');
}

export default function PromoteScreen() {
  // Your real posts for "From your content" (was made-up sample posts).
  const [, setContentLoaded] = React.useState(0);
  React.useEffect(() => { loadMyContent().then(() => setContentLoaded(n => n + 1)); }, []);
  const navigate = useNavigate();
  const location = useLocation();
  const prefillContentId = (location.state as any)?.prefillContentId as string | undefined;
  const resubmitCampaignId = (location.state as any)?.resubmitCampaignId as string | undefined;

  const [view, setView] = useState<View>('home');
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<AdDraft>(AD_DRAFT_DEFAULTS);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [launchedCampaign, setLaunchedCampaign] = useState<AdCampaignRow | null>(null);

  // Real eligibility check (GET /promote/eligibility) — the only source of
  // truth for "can this account create ad campaigns", since no
  // isCreator/role flag exists anywhere in this app.
  const [loading, setLoading] = useState(true);
  const [eligible, setEligible] = useState<boolean | null>(null);
  const [ineligibleReason, setIneligibleReason] = useState<string | null>(null);
  // Creator round 3: which step is missing — post once first, or an 18+ date of birth.
  const [ineligibleCode, setIneligibleCode] = useState<'NEEDS_POST' | 'AGE_CHECK_NEEDED' | null>(null);
  const [eligibilityCheckError, setEligibilityCheckError] = useState<string | null>(null);

  // Real, server-computed cost (POST /promote/calculate-cost) — lifted here
  // so both StepBudget's display and the final createCampaign/payment step
  // share the exact same fetched value.
  const [cost, setCost] = useState<AdCost | null>(null);
  const [costLoading, setCostLoading] = useState(false);
  const [costError, setCostError] = useState<string | null>(null);
  const [costRetryNonce, setCostRetryNonce] = useState(0);

  // Real campaign creation → payment.
  const [creatingCampaign, setCreatingCampaign] = useState(false);
  const [createCampaignError, setCreateCampaignError] = useState<string | null>(null);
  const [pendingCampaign, setPendingCampaign] = useState<AdCampaignRow | null>(null);

  // Low round 10 (PRO-B07): Retry asks again without reloading the page,
  // and a check that takes more than 8 seconds counts as failed.
  const [eligibilityAttempt, setEligibilityAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    const init = async () => {
      setLoading(true);
      setEligibilityCheckError(null);
      try {
        const result = await Promise.race([
          checkEligibility(),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 8000)),
        ]);
        if (!active) return;
        setEligible(result.eligible);
        setIneligibleReason(result.reason || null);
        setIneligibleCode(result.code ?? null);
      } catch (err: any) {
        console.warn("Promote eligibility check failed:", err);
        if (active) {
          setEligibilityCheckError(
            err instanceof PromoteApiError ? err.message : "Couldn't check your advertising eligibility right now."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => { active = false; };
  }, [eligibilityAttempt]);

  // Arrive pre-filled from "Boost this content" or "Edit & Resubmit"
  useEffect(() => {
    if (!(prefillContentId || resubmitCampaignId)) return;
    let active = true;
    // Medium round 10 (PRO-B03): wait for your posts to load before picking
    // the format, so "Boost this content" lands on the right one.
    loadMyContent().catch(() => []).then(() => {
      if (!active) return;
      const content = USER_CONTENT.find((c) => c.id === prefillContentId);
      setDraft({
        ...AD_DRAFT_DEFAULTS,
        format: content?.type === 'reel' ? 'video' : content?.type === 'story' ? 'story' : 'post',
        creativeId: content ? content.id : null,
      });
      setView('create');
      setStep(content ? 1 : 0);
    });
    return () => { active = false; };
  }, [prefillContentId, resubmitCampaignId]);

  // Medium round 10 (PRO-B03): "Run again" starts a new ad with the old
  // one's choices filled in; location is picked again.
  const startFromCampaign = (c: AdCampaignRow) => {
    setDraft({
      ...AD_DRAFT_DEFAULTS,
      format: c.format,
      creativeId: c.contentType === 'pulse_post' ? c.contentId : null,
      headline: c.headline || '',
      ctaText: c.ctaText || '',
      goal: c.goal as AdDraft['goal'],
      destinationValue: c.destinationValue || '',
      duration: c.durationDays,
    });
    setStep(1);
    setView('create');
  };

  // Medium round 10 (PRO-B05): finish paying for an ad whose payment didn't
  // go through, from the campaign list.
  const finishPayment = (c: AdCampaignRow) => {
    setPendingCampaign(c);
    setPaymentOpen(true);
  };

  const updateDraft = (patch: Partial<AdDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const canProceed = () => {
    if (step === 0) return !!draft.format;
    if (step === 1) {
      const hasCreative = !!draft.creativeId || draft.uploadedMedia.length > 0;
      const goalMeta = AD_GOALS.find((g) => g.id === draft.goal);
      const needsDestination = goalMeta?.destinationType !== 'none';
      const hasDestination = !needsDestination || !!draft.destinationValue.trim();
      return hasCreative && hasDestination;
    }
    if (step === 2) {
      const { scope, country, state, city } = draft.targeting;
      if (scope === 'worldwide') return true; // no location needed
      if (!country) return false;
      if (scope === 'radius' || scope === 'city') return !!state && !!city;
      if (scope === 'state') return !!state;
      return true; // country scope — country alone is enough
    }
    if (step === 3) return !!draft.duration;
    return false;
  };

  // Real, debounced cost fetch — only depends on scope + duration, matching
  // POST /promote/calculate-cost's own body shape exactly.
  useEffect(() => {
    if (view !== 'create' || step < 3) return;
    let cancelled = false;
    setCostLoading(true);
    const timer = setTimeout(async () => {
      try {
        const result = await calculateCost(draft.targeting.scope, draft.duration || 1);
        if (!cancelled) {
          setCost(result);
          setCostError(null);
        }
      } catch (err: any) {
        if (!cancelled) {
          setCost(null);
          setCostError(err instanceof PromoteApiError ? err.message : 'Could not calculate cost right now.');
        }
      } finally {
        if (!cancelled) setCostLoading(false);
      }
    }, COST_DEBOUNCE_MS);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [view, step, draft.targeting.scope, draft.duration, costRetryNonce]);

  const selectedContent = USER_CONTENT.find((c) => c.id === draft.creativeId);
  const previewThumbnail = draft.uploadedMedia.length > 0 ? draft.uploadedMedia[0] : selectedContent?.thumbnail;

  const handleClose = () => {
    if (view === 'create') {
      setShowDiscardConfirm(true);
    } else {
      navigate('/identity');
    }
  };

  // Step 1 of "Proceed to Pay": create the real, pending_payment campaign
  // before ever opening the payment sheet — the sheet then pays for THAT
  // specific real campaign, not an abstract amount.
  const handleProceedToPay = async () => {
    setCreateCampaignError(null);
    setCreatingCampaign(true);
    try {
      const creative = await resolveCreative(draft);
      const start = draft.startDate || todayIso();
      const end = draft.endDate || isoPlusDays(start, draft.duration || 1);

      const input: CreateCampaignInput = {
        ...buildTargetingFields(draft.targeting),
        format: draft.format!,
        ...creative,
        headline: draft.headline || undefined,
        ctaText: draft.ctaText || undefined,
        goal: draft.goal,
        destinationValue: draft.destinationValue || undefined,
        deviceTarget: draft.targeting.device,
        frequencyCapPerDay: draft.targeting.frequencyCap,
        startDate: start,
        endDate: end,
      };

      const result = await createCampaign(input);
      setPendingCampaign(result.campaign);
      setPaymentOpen(true);
    } catch (err: any) {
      setCreateCampaignError(err instanceof PromoteApiError ? err.message : (err?.message || 'Could not create this campaign. Please try again.'));
    } finally {
      setCreatingCampaign(false);
    }
  };

  const payAdCampaignRazorpay = async () => {
    if (!pendingCampaign) throw new Error('No campaign to pay for.');
    const result = await payForCampaign(pendingCampaign.id, 'razorpay');
    if (result.paymentMethod !== 'razorpay') throw new Error('Unexpected payment response.');
    return { orderId: result.orderId, amount: result.amount, currency: result.currency, keyId: result.keyId };
  };

  const payAdCampaignCoins = async () => {
    if (!pendingCampaign) throw new Error('No campaign to pay for.');
    try {
      return await payForCampaign(pendingCampaign.id, 'skrim_coins');
    } catch (err: any) {
      if (err instanceof PromoteApiError && err.code === 'insufficient_coins' && typeof err.coinsNeeded === 'number') {
        const have = typeof err.coinsBalance === 'number' ? ` You have ${err.coinsBalance.toLocaleString()}.` : '';
        throw new Error(`Not enough Skrim Coins. This ad needs ${err.coinsNeeded.toLocaleString()} coins.${have}`);
      }
      throw err;
    }
  };

  // Fires once real payment/activation has genuinely completed — either
  // synchronously (skrim_coins, or the razorpay verify response's own
  // campaignActivated/campaign fields) or, as a fallback, by re-fetching
  // the real campaign list. SharedPaymentModal awaits this BEFORE showing
  // its "success" phase, so this is what makes the "Processing payment..."
  // spinner phase cover real activation, not just the Razorpay checkout
  // completing.
  const handlePaymentVerified = async (result?: unknown) => {
    const r = result as any;
    let activated: AdCampaignRow | undefined = r?.campaign;
    if (!activated && pendingCampaign) {
      try {
        const campaigns = await listCampaigns();
        activated = campaigns.find((c) => c.id === pendingCampaign.id);
      } catch {
        // Payment itself is already confirmed at this point (verifyPayment
        // succeeded) — a failed re-fetch shouldn't block the success
        // screen, just leave status unresolved for the launch screen to
        // show honestly.
      }
    }
    setLaunchedCampaign(activated || pendingCampaign);
  };

  const handleLaunchSuccess = () => {
    setPaymentOpen(false);
    setPendingCampaign(null);
    setView('launched');
  };

  if (loading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-black text-white">
        <div className="w-8 h-8 rounded-full border-4 border-t-transparent border-neon-purple animate-spin mb-4" />
        <p className="text-white/60 text-sm">Checking advertising eligibility...</p>
      </div>
    );
  }

  if (eligibilityCheckError) {
    return (
      <div className="w-full h-full flex flex-col bg-black text-white overflow-hidden">
        <header className="shrink-0 px-4 pt-6 pb-4 sticky top-0 bg-skrim-surface-6/95 backdrop-blur-md z-40 border-b border-white/5">
          <div className="flex items-center justify-between">
            <button aria-label="Close" onClick={() => navigate('/identity')} className="w-11 h-11 flex items-center justify-center rounded-full bg-white/5 text-white/80">
              <X className="w-5 h-5" />
            </button>
            <h1 className="text-sm font-bold tracking-widest uppercase">🎯 Promote</h1>
            <div className="w-9" />
          </div>
        </header>
        <div className="flex-1 overflow-y-auto no-scrollbar p-6 flex flex-col items-center justify-center text-center bg-skrim-surface-6">
          <div className="bg-skrim-surface-3 border border-red-500/20 rounded-2xl p-8 max-w-sm mx-auto">
            <span className="text-4xl mb-3 block">⚠️</span>
            <h3 className="text-lg font-bold text-white mb-2">Couldn't reach Promote</h3>
            <p className="text-xs text-gray-400 leading-relaxed mb-4">{eligibilityCheckError}</p>
            <button onClick={() => setEligibilityAttempt((n) => n + 1)} className="px-4 min-h-11 bg-white/10 hover:bg-white/20 text-white font-bold rounded-full text-xs">Retry</button>
          </div>
        </div>
      </div>
    );
  }

  if (eligible === false && ineligibleCode === 'AGE_CHECK_NEEDED') {
    return (
      <div className="w-full h-full flex flex-col bg-black text-white overflow-hidden">
        <header className="px-4 pt-6 pb-4 sticky top-0 bg-skrim-surface-6/95 backdrop-blur-md z-40 border-b border-white/5">
          <div className="flex items-center justify-between">
            <button aria-label="Close" onClick={() => navigate('/identity')} className="w-11 h-11 flex items-center justify-center rounded-full bg-white/5 text-white/80">
              <X className="w-5 h-5" />
            </button>
            <h1 className="text-sm font-bold tracking-widest uppercase">🎯 Promote</h1>
            <div className="w-9" />
          </div>
        </header>
        <div className="flex-1 overflow-y-auto no-scrollbar p-6 flex flex-col items-center justify-center text-center bg-skrim-surface-6">
          {/* Creator round 3: ads cost money, so they need an 18+ date of birth on file. */}
          <div className="bg-skrim-surface-3 border border-amber-500/20 rounded-2xl p-6 max-w-sm mx-auto w-full">
            <span className="text-4xl mb-3 block" aria-hidden="true">🎂</span>
            <h3 className="text-lg font-bold text-white mb-2">Add your date of birth</h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              {ineligibleReason || 'Ads are for people 18 and over. Add your date of birth in Personal Details, then come back.'}
            </p>
            <button onClick={() => navigate(PERSONAL_DETAILS_PATH)} className="mt-5 w-full min-h-11 px-5 bg-neon-purple text-white font-bold rounded-xl text-sm shadow-neon-purple">
              Open Personal Details
            </button>
            <button onClick={() => setEligibilityAttempt((n) => n + 1)} className="mt-3 min-h-11 text-xs font-semibold text-neon-blue underline">
              I've added it, check again
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (eligible === false) {
    return (
      <div className="w-full h-full flex flex-col bg-black text-white overflow-hidden">
        <header className="px-4 pt-6 pb-4 sticky top-0 bg-skrim-surface-6/95 backdrop-blur-md z-40 border-b border-white/5">
          <div className="flex items-center justify-between">
            <button aria-label="Close" onClick={() => navigate('/identity')} className="w-11 h-11 flex items-center justify-center rounded-full bg-white/5 text-white/80">
              <X className="w-5 h-5" />
            </button>
            <h1 className="text-sm font-bold tracking-widest uppercase">🎯 Promote</h1>
            <div className="w-9" />
          </div>
        </header>
        <div className="flex-1 overflow-y-auto no-scrollbar p-6 flex flex-col items-center justify-center text-center bg-skrim-surface-6">
          {/* Creator round 2: everyone can promote. An ad points to
              something you posted, so the one step is posting once first. */}
          <div className="bg-skrim-surface-3 border border-neon-purple/15 rounded-2xl p-6 max-w-sm mx-auto w-full">
            <span className="text-4xl mb-3 block" aria-hidden="true">📣</span>
            <h3 className="text-lg font-bold text-white mb-2">Post once, then promote</h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              Everyone on SkrimChat can run ads. An ad shows something you posted, so share one Pulse post, Spark or Vibe first. Then come back here.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button onClick={() => navigate('/pulse?create=post')} className="min-h-11 px-5 bg-neon-purple text-white font-bold rounded-xl text-sm shadow-neon-purple">
                Write a Pulse post
              </button>
              <button onClick={() => navigate('/pulse?create=spark')} className="min-h-11 px-5 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl text-sm">
                Share a Spark
              </button>
              <button onClick={() => navigate('/vibes?create=1')} className="min-h-11 px-5 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl text-sm">
                Post a Vibe
              </button>
            </div>
            <button onClick={() => setEligibilityAttempt((n) => n + 1)} className="mt-4 min-h-11 text-xs font-semibold text-neon-blue underline">
              I've posted, check again
            </button>
          </div>
        </div>
      </div>
    );
  }

  const paymentModal = (
    <AnimatePresence>
          {paymentOpen && pendingCampaign && (
            <SharedPaymentModal
              isOpen={paymentOpen}
              onClose={() => setPaymentOpen(false)}
              preview={{
                thumbnail: previewThumbnail,
                title: selectedContent?.title || draft.headline || pendingCampaign.headline || 'Your ad',
                subtitle: `${pendingCampaign.format.charAt(0).toUpperCase() + pendingCampaign.format.slice(1)} Ad`,
                detailLines: [daysLabel(pendingCampaign.durationDays), `${SCOPE_LABELS[pendingCampaign.reachScope]} · ${rupeesFromPaise(Math.round(pendingCampaign.basCostPaise / pendingCampaign.durationDays))}/day`],
              }}
              costLines={[
                { label: `${SCOPE_LABELS[pendingCampaign.reachScope]} · ${daysLabel(pendingCampaign.durationDays)}`, value: rupeesFromPaise(pendingCampaign.basCostPaise) },
                { label: 'GST', value: rupeesFromPaise(pendingCampaign.gstPaise) },
                { label: 'Grand total', value: rupeesFromPaise(pendingCampaign.totalPaise), emphasis: true },
              ]}
              grandTotal={rupeesFromPaise(pendingCampaign.totalPaise)}
              amount={pendingCampaign.totalPaise / 100}
              purchaseType="ad_campaign"
              createOrder={payAdCampaignRazorpay}
              payWithCoins={payAdCampaignCoins}
              onPaymentVerified={handlePaymentVerified}
              success={{
                icon: '📣',
                headline: 'Payment successful!',
                detail: 'Your ad is confirmed and will run as scheduled.',
                primaryActionLabel: 'View My Ad',
                onPrimaryAction: handleLaunchSuccess,
              }}
            />
          )}
        </AnimatePresence>
  );

  if (view === 'campaigns') {
    return (
      <>
      <CampaignDashboard
        onBack={() => setView('home')}
        onCreateAd={() => { setDraft(AD_DRAFT_DEFAULTS); setStep(0); setView('create'); }}
        onEditResubmit={startFromCampaign}
        onFinishPayment={finishPayment}
        justLaunchedId={launchedCampaign?.id ?? null}
      />
      {paymentModal}
      </>
    );
  }

  if (view === 'launched') {
    return (
      <LaunchCeremony
        draft={draft}
        campaign={launchedCampaign}
        onViewCampaign={() => setView('campaigns')}
      />
    );
  }

  return (
    <div className="w-full h-full flex flex-col bg-black text-white overflow-hidden">
      <header className="px-4 pt-6 pb-4 sticky top-0 bg-skrim-surface-6/95 backdrop-blur-md z-40 border-b border-white/5">
        <div className="flex items-center justify-between mb-1">
          {view === 'create' && step > 0 ? (
            <button aria-label="Back" onClick={() => setStep(step - 1)} className="w-11 h-11 flex items-center justify-center rounded-full bg-white/5 text-white/80">
              <ChevronLeft className="w-6 h-6" />
            </button>
          ) : (
            <button aria-label="Close" onClick={handleClose} className="w-11 h-11 flex items-center justify-center rounded-full bg-white/5 text-white/60">
              <X className="w-5 h-5" />
            </button>
          )}
          <h1 className="text-sm font-bold tracking-widest uppercase">{view === 'create' ? STEP_LABELS[step] : 'Promote'}</h1>
          <div className="w-9" />
        </div>

        {view === 'create' && (
          <div className="flex gap-1.5 mt-3">
            {STEP_LABELS.map((_, i) => (
              <div key={i} className={`flex-1 h-1.5 rounded-full ${i <= step ? 'bg-neon-purple' : 'bg-white/10'}`} />
            ))}
          </div>
        )}
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar pb-36">
        {view === 'home' && (
          <PromoteHome
            onCreateAd={() => { setDraft(AD_DRAFT_DEFAULTS); setStep(0); setView('create'); }}
            onViewCampaignDashboard={() => setView('campaigns')}
            onFinishPayment={finishPayment}
          />
        )}

        {view === 'create' && (
          <div className="p-4">
            <AnimatePresence mode="wait">
              {step === 0 && (
                <motion.div key="s0" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <StepFormat value={draft.format} onSelect={(format) => updateDraft({ format })} />
                </motion.div>
              )}
              {step === 1 && (
                <motion.div key="s1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <StepCreative
                    format={draft.format}
                    creativeId={draft.creativeId}
                    uploadedMedia={draft.uploadedMedia}
                    headline={draft.headline}
                    ctaText={draft.ctaText}
                    goal={draft.goal}
                    destinationValue={draft.destinationValue}
                    onSelectCreative={(id) => updateDraft({ creativeId: id })}
                    onHeadlineChange={(headline) => updateDraft({ headline })}
                    onUploadedMediaChange={(uploadedMedia) => updateDraft({ uploadedMedia })}
                    onGoalChange={(goal) => updateDraft({ goal })}
                    onDestinationChange={(destinationValue) => updateDraft({ destinationValue })}
                    onCtaChange={(ctaText) => updateDraft({ ctaText })}
                  />
                </motion.div>
              )}
              {step === 2 && (
                <motion.div key="s2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <StepTargeting
                    targeting={draft.targeting}
                    estimatedReach={draft.estimatedReach}
                    onChange={(targeting) => updateDraft({ targeting })}
                  />
                </motion.div>
              )}
              {step === 3 && (
                <motion.div key="s3" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                  <StepBudget draft={draft} onChange={updateDraft} cost={cost} costLoading={costLoading} costError={costError} onRetryCost={() => setCostRetryNonce((n) => n + 1)} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {view === 'create' && (
        <div className="absolute bottom-0 inset-x-0 z-[60] p-4 bg-skrim-surface-6/95 backdrop-blur-md border-t border-white/5 pb-safe-bottom">
          {createCampaignError && (
            <p className="text-red-400 text-[11px] font-semibold text-center mb-2">{createCampaignError}</p>
          )}
          {step < 3 ? (
            <button
              onClick={() => setStep(step + 1)}
              disabled={!canProceed()}
              className={`w-full py-4 rounded-xl font-bold text-sm ${canProceed() ? 'bg-neon-purple text-white shadow-neon-purple' : 'bg-white/5 text-white/30'}`}
            >
              Continue
            </button>
          ) : (
            <button
              onClick={handleProceedToPay}
              disabled={!canProceed() || creatingCampaign || !cost}
              className={`w-full py-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 ${canProceed() && !creatingCampaign && cost ? 'bg-neon-purple text-white shadow-neon-purple' : 'bg-white/5 text-white/30'}`}
            >
              {creatingCampaign ? (
                <>
                  <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  Creating campaign…
                </>
              ) : (
                'Proceed to Pay →'
              )}
            </button>
          )}
        </div>
      )}

      {paymentModal}

      <AnimatePresence>
        {showDiscardConfirm && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowDiscardConfirm(false)} className="fixed inset-0 z-[200] bg-black/70" />
            <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="fixed inset-x-6 top-1/3 z-[210] bg-skrim-surface-3 rounded-2xl border border-white/10 p-5">
              <h3 className="font-bold text-white mb-2">Discard this ad?</h3>
              <p className="text-[13px] text-gray-400 mb-5">Your progress will be lost.</p>
              <div className="flex gap-3">
                <button onClick={() => setShowDiscardConfirm(false)} className="flex-1 py-3 bg-white/5 text-white font-bold rounded-xl text-sm">Continue</button>
                <button onClick={() => { setShowDiscardConfirm(false); setView('home'); }} className="flex-1 py-3 bg-red-500 text-white font-bold rounded-xl text-sm">Discard</button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
