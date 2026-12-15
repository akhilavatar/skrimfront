import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { AdDraft, USER_CONTENT } from '../../lib/mock/monetizationMockData';
import { AdCampaignRow } from '../../lib/promoteApi';

interface LaunchCeremonyProps {
  draft: AdDraft;
  /** Real campaign row from POST /ad-campaigns, once real payment activated it. Null if activation status couldn't be confirmed (payment still went through — see PromoteScreen.tsx's handlePaymentVerified). */
  campaign: AdCampaignRow | null;
  onViewCampaign: () => void;
}

const STATUS_COPY: Record<string, { headline: string; detail: string }> = {
  active: { headline: 'Your ad is live!', detail: 'It’s running now and showing to your target audience.' },
  pending_start: { headline: 'Your ad is scheduled!', detail: 'Payment is confirmed — it’ll start showing on its start date.' },
  paused: { headline: 'Your ad was created', detail: 'Payment is confirmed, but it’s currently paused.' },
};
const DEFAULT_STATUS_COPY = { headline: 'Payment received!', detail: 'Your ad is being processed and will update shortly — check the Campaign Dashboard for its live status.' };

export function LaunchCeremony({ draft, campaign, onViewCampaign }: LaunchCeremonyProps) {
  const [provisioning, setProvisioning] = useState(true);
  const [provisionStep, setProvisionStep] = useState(0);

  useEffect(() => {
    let active = true;
    const runSteps = async () => {
      if (active) setProvisionStep(1);
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (active) setProvisionStep(2);
      await new Promise((resolve) => setTimeout(resolve, 500));
      if (active) setProvisioning(false);
    };
    runSteps();
    return () => { active = false; };
  }, []);

  const content = USER_CONTENT.find((c) => c.id === draft.creativeId);
  const totalRupees = campaign ? Math.round(campaign.totalPaise / 100) : null;
  const statusCopy = (campaign && STATUS_COPY[campaign.status]) || DEFAULT_STATUS_COPY;

  if (provisioning) {
    return (
      <div className="fixed inset-0 z-[300] bg-skrim-surface-6 flex flex-col items-center justify-center p-6 text-center overflow-hidden">
        <div className="w-12 h-12 rounded-full border-2 border-white/20 border-t-neon-purple animate-spin mb-6" />
        <h3 className="text-sm font-bold text-white uppercase tracking-widest font-mono mb-2">
          {provisionStep === 1 ? 'PROVISIONING AD SPACE...' : 'DISTRIBUTING CREATIVE TO REGIONS...'}
        </h3>
        <p className="text-xs text-gray-500 font-mono">ESTABLISHING DIRECT INGRESS...</p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[300] bg-skrim-surface-6 flex flex-col items-center justify-center p-6 text-center overflow-hidden">
      {/* Particle burst */}
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
        {Array.from({ length: 24 }).map((_, i) => {
          const angle = (i / 24) * Math.PI * 2;
          return (
            <motion.div
              key={i}
              initial={{ x: 0, y: 0, opacity: 1, scale: 0 }}
              animate={{ x: Math.cos(angle) * 180, y: Math.sin(angle) * 180, opacity: 0, scale: 1 }}
              transition={{ duration: 1, ease: 'easeOut' }}
              className="absolute w-2 h-2 rounded-full bg-neon-purple"
            />
          );
        })}
      </div>

      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: [0, 1.3, 1] }}
        transition={{ duration: 0.6, type: 'spring' }}
        className="text-6xl mb-6 relative z-10"
      >
        📣
      </motion.div>

      <motion.h2 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="text-2xl font-black text-white mb-2 relative z-10">
        {statusCopy.headline}
      </motion.h2>
      <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }} className="text-[13px] text-gray-400 mb-6 max-w-xs relative z-10">
        {statusCopy.detail}
      </motion.p>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5, type: 'spring' }}
        className="w-full max-w-sm bg-skrim-surface rounded-2xl border border-white/10 p-5 mb-8 text-left relative z-10"
      >
        <div className="flex gap-3 items-center mb-3">
          {content && <img src={content.thumbnail || null} alt="" className="w-12 h-12 rounded-xl object-cover" />}
          <div>
            <p className="font-bold text-white text-sm">{content?.title || draft.headline || 'Your ad'}</p>
            <p className="text-[11px] text-gray-500 capitalize">{campaign?.format ?? draft.format} Ad</p>
          </div>
        </div>
        <div className="flex justify-between text-[12px] pt-3 border-t border-white/10">
          <span className="text-gray-500">{totalRupees !== null ? 'Paid' : 'Budget'}</span>
          <span className="font-bold text-white">
            {totalRupees !== null ? `₹${totalRupees.toLocaleString()}` : '—'} over {campaign?.durationDays ?? draft.duration} days
          </span>
        </div>
      </motion.div>

      <motion.button
        id="btn-view-campaign"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
        onClick={onViewCampaign}
        className="w-full max-w-sm py-4 rounded-xl font-bold text-white bg-gradient-to-r from-neon-purple to-neon-blue shadow-neon-purple relative z-10"
      >
        View Campaign →
      </motion.button>
    </div>
  );
}

