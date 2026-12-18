import { useState } from 'react';
import { friendlyError } from '../lib/friendlyError';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { X, Flag, ChevronRight, Check, Bot, Frown, AlertTriangle, VenetianMask, EyeOff, Siren, BadgeDollarSign, HelpCircle, type LucideIcon } from 'lucide-react';
import { reportOrbitUser } from '../lib/orbitApi';
import { reportPerson, reportChatMessage, type ContentReportReason } from '../lib/pulseContentApi';

// Low round 4 (IDN-B36): line icons, matching the profile menu, not colour emoji.
const REPORT_REASONS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: 'spam', label: 'Spam or fake account', icon: Bot },
  { id: 'harassment', label: 'Harassment or bullying', icon: Frown },
  { id: 'hate', label: 'Hate speech or discrimination', icon: AlertTriangle },
  { id: 'impersonation', label: 'Pretending to be someone else', icon: VenetianMask },
  { id: 'nudity', label: 'Nudity or sexual content', icon: EyeOff },
  { id: 'violence', label: 'Violence or dangerous content', icon: Siren },
  { id: 'scam', label: 'Scam or fraud', icon: BadgeDollarSign },
  { id: 'other', label: 'Something else', icon: HelpCircle },
];

// The server's `reason` field is an open, format-constrained string (not a
// fixed enum) — this mapping only aligns our reason ids with its known set
// (harassment/fake_profile/spam/underage/inappropriate_content/other) for
// better categorization; anything else is still accepted, just bucketed as
// "other" server-side for metrics.
const REASON_TO_SERVER: Record<string, string> = {
  spam: 'spam',
  harassment: 'harassment',
  hate: 'harassment',
  impersonation: 'fake_profile',
  nudity: 'inappropriate_content',
  violence: 'inappropriate_content',
  scam: 'spam',
  other: 'other',
};

// The general report route takes four reasons; the exact choice goes in the details.
const REASON_TO_GENERAL: Record<string, ContentReportReason> = {
  spam: 'spam',
  harassment: 'harassment',
  hate: 'harassment',
  impersonation: 'other',
  nudity: 'inappropriate',
  violence: 'inappropriate',
  scam: 'spam',
  other: 'other',
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
  /**
   * This calls the Orbit-specific reportOrbitUser (POST
   * /presence/orbit/report), which now takes an opaque Orbit publicId —
   * NEVER a real user_id — resolved server-side (see orbitApi.ts's
   * "Identifier boundary" note). OrbitUserCard.tsx passes `user.publicId`.
   * OtherUserProfileScreen.tsx's own call site passes a mock, non-Orbit
   * `user.id` for an unrelated pre-existing reason (that screen's report
   * target has never been a real Orbit profile) — unaffected by, and out
   * of scope for, this contract change.
   */
  reportedUserId: string;
  displayName: string;
  /**
   * IDN-B11 / CON-B18: 'orbit' (default) reports an Orbit profile by its
   * publicId; 'profile' reports a person by their user id; 'message' reports
   * one chat message they sent.
   */
  mode?: 'orbit' | 'profile' | 'message';
  message?: { id: string; text?: string; conversationId?: string };
  /** Low round 11 (JRN-B26): when given, the sheet offers "Also block". */
  onAlsoBlock?: () => Promise<void>;
}

export const ReportUserSheet = ({ isOpen, onClose, reportedUserId, displayName, mode = 'orbit', message, onAlsoBlock }: Props) => {
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [phase, setPhase] = useState<'select' | 'confirm' | 'done'>('select');
  // Round 11 (ADM-I02): a second report on the same person or message says so.
  const [already, setAlready] = useState(false);
  const [details, setDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const handleSubmit = () => {
    if (!selected) return;
    setPhase('confirm');
  };

  const handleConfirm = async () => {
    if (!selected) return;
    setIsSubmitting(true);
    setSubmitError(null);
    setAlready(false);
    try {
      const label = REPORT_REASONS.find((r) => r.id === selected)?.label || selected;
      const fullDetails = [`Reason: ${label}`, details.trim() || null].filter(Boolean).join('\n');
      if (mode === 'profile') {
        const r = await reportPerson(reportedUserId, REASON_TO_GENERAL[selected] || 'other', fullDetails);
        setAlready(r?.alreadyReported === true);
      } else if (mode === 'message' && message) {
        const quoted = message.text ? `\nReported message: "${message.text.slice(0, 1500)}"` : '';
        const r = await reportChatMessage({
          messageId: message.id,
          reportedUserId,
          conversationId: message.conversationId,
          reason: REASON_TO_GENERAL[selected] || 'other',
          details: (fullDetails + quoted).slice(0, 2000),
        });
        setAlready(r?.alreadyReported === true);
      } else {
        await reportOrbitUser(reportedUserId, REASON_TO_SERVER[selected] || selected, details || undefined);
      }
      setPhase('done');
      const blockAfter = !!(alsoBlock && onAlsoBlock);
      setTimeout(() => {
        onClose();
        setPhase('select');
        setSelected(null);
        setDetails('');
        setAlsoBlock(false);
        // Blocking removes this person's card, so it runs once the sheet closes.
        if (blockAfter) void onAlsoBlock!().catch(() => {});
      }, 2500);
    } catch (err: any) {
      setSubmitError(friendlyError(err, "Couldn't send the report. Try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    onClose();
    setTimeout(() => {
      setPhase('select');
      setSelected(null);
      setDetails('');
    }, 300);
  };

  // Rendered at the top of the page (a portal): inside a card the sheet was
  // squeezed into the card's box and most report reasons were cut off.
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 z-[400] backdrop-blur-sm"
            onClick={handleClose}
          />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="sheet-panel w-full fixed bottom-0 inset-x-0 bg-[#0A0A0A]/95 backdrop-blur-xl border-t border-white/10 rounded-t-3xl z-[401] max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-4 shrink-0" />

            {/* Header */}
            <div className="px-6 flex justify-between items-center pb-4 shrink-0 border-b border-white/5">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Flag className="w-5 h-5 text-red-400" />
                {phase === 'done' ? 'Report Submitted' : `Report ${displayName}`}
              </h2>
              <button aria-label="Close" onClick={handleClose} className="w-11 h-11 flex items-center justify-center bg-white/5 hover:bg-white/10 rounded-full transition text-white/60 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 p-5 pb-10">

              {/* Done state */}
              {phase === 'done' && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center justify-center py-10 text-center gap-4"
                >
                  <div className="w-16 h-16 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center">
                    <Check className="w-8 h-8 text-green-400" />
                  </div>
                  <div>
                    <p className="text-white font-bold text-lg mb-1">{already ? 'You already reported this' : 'Thank you for reporting'}</p>
                    <p className="text-white/50 text-sm">Your report on <span className="text-white font-semibold">{displayName}</span> was sent to SkrimChat.{alsoBlock && onAlsoBlock ? " We'll block them too." : ''}</p>
                  </div>
                  <div className="bg-white/5 rounded-2xl p-4 w-full text-left border border-white/5 mt-2">
                    <p className="text-white/40 text-xs uppercase tracking-wider font-bold mb-2">What happens next</p>
                    <p className="text-white/60 text-sm">If we find a violation, we'll take action. Your identity stays anonymous throughout this process.</p>
                  </div>
                </motion.div>
              )}

              {/* Reason selection */}
              {phase === 'select' && (
                <div className="flex flex-col gap-2">
                  <p className="text-white/50 text-sm mb-3">Why are you reporting this account?</p>
                  {REPORT_REASONS.map(reason => (
                    <button
                      key={reason.id}
                      onClick={() => setSelected(reason.id)}
                      className={`flex items-center justify-between p-4 rounded-2xl border transition-all text-left ${
                        selected === reason.id
                          ? 'bg-red-500/10 border-red-500/30'
                          : 'bg-white/5 border-white/5 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <reason.icon className="w-5 h-5 text-[#00F0FF]" aria-hidden />
                        <span className={`font-medium text-sm ${selected === reason.id ? 'text-white' : 'text-white/70'}`}>
                          {reason.label}
                        </span>
                      </div>
                      {selected === reason.id
                        ? <Check className="w-4 h-4 text-red-400 shrink-0" />
                        : <ChevronRight className="w-4 h-4 text-white/20 shrink-0" />
                      }
                    </button>
                  ))}

                  {selected && (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-2">
                      <textarea
                        value={details}
                        onChange={e => setDetails(e.target.value)}
                        placeholder="Add more details (optional)..."
                        className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white text-sm placeholder-white/30 resize-none outline-none focus:border-red-500/30 transition"
                        rows={3}
                      />
                    </motion.div>
                  )}

                  <button
                    onClick={handleSubmit}
                    disabled={!selected}
                    className={`mt-2 w-full py-3.5 rounded-2xl font-bold text-sm transition active:scale-95 ${
                      selected
                        ? 'bg-red-500 text-white hover:bg-red-600'
                        : 'bg-white/5 text-white/20 cursor-not-allowed'
                    }`}
                  >
                    Continue
                  </button>
                </div>
              )}

              {/* Confirmation */}
              {phase === 'confirm' && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col gap-4">
                  <div className="bg-white/5 rounded-2xl p-4 border border-white/5">
                    <p className="text-white/40 text-xs uppercase tracking-wider font-bold mb-2">Reporting for</p>
                    <p className="text-white font-semibold">
                      {REPORT_REASONS.find(r => r.id === selected)?.label}
                    </p>
                    {details && <p className="text-white/50 text-sm mt-2 italic">"{details}"</p>}
                  </div>
                  <p className="text-white/50 text-sm text-center">
                    <span className="text-white font-medium">{displayName}</span> won't be told that you reported them.
                  </p>
                  {mode === 'message' && message?.text && (
                    <p className="text-white/50 text-xs text-center">
                      Chats are end-to-end encrypted, so SkrimChat can't read them. Sending this report shares this one message with SkrimChat.
                    </p>
                  )}
                  {onAlsoBlock && (
                    <label className="flex items-center gap-3 min-h-11 px-4 rounded-2xl bg-white/5 border border-white/5 text-sm text-white cursor-pointer">
                      <input type="checkbox" checked={alsoBlock} onChange={(e) => setAlsoBlock(e.target.checked)} className="w-5 h-5 accent-red-500" />
                      Also block {displayName}
                    </label>
                  )}
                  {submitError && <p className="text-red-400 text-sm text-center">{submitError}</p>}
                  <button
                    onClick={handleConfirm}
                    disabled={isSubmitting}
                    className="w-full py-3.5 rounded-2xl font-bold text-sm bg-red-500 text-white hover:bg-red-600 transition active:scale-95 disabled:opacity-50"
                  >
                    {isSubmitting ? 'Submitting…' : 'Submit Report'}
                  </button>
                  <button
                    onClick={() => setPhase('select')}
                    className="w-full py-3 rounded-2xl font-bold text-sm bg-white/5 text-white/60 hover:bg-white/10 transition active:scale-95"
                  >
                    Go Back
                  </button>
                </motion.div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body,
  );
};
