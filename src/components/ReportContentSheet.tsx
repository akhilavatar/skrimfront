import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Flag, Check, Bot, Frown, AlertTriangle, HelpCircle, type LucideIcon } from 'lucide-react';
import { reportContent, PulseContentApiError, type ReportableContentType, type ContentReportReason } from '../lib/pulseContentApi';

/**
 * Generic real content-report sheet — `POST /content-reports`
 * (contentReportsRegistry.ts), keyed by (contentType, contentId), NOT
 * ReportUserSheet.tsx's Orbit-scoped `reportOrbitUser` (which takes an
 * opaque Orbit publicId and is unrelated to this endpoint — see that
 * file's own doc comment). Reason taxonomy matches the server's real,
 * fixed `REPORT_REASONS` enum exactly (spam/harassment/inappropriate/
 * other) — no client-side reason-mapping layer needed, unlike
 * ReportUserSheet's 8-reason UI mapped down onto Orbit's own set.
 */
const REPORT_REASONS: { id: ContentReportReason; label: string; icon: LucideIcon }[] = [
  { id: 'spam', label: 'Spam', icon: Bot },
  { id: 'harassment', label: 'Harassment', icon: Frown },
  { id: 'inappropriate', label: 'Inappropriate content', icon: AlertTriangle },
  { id: 'other', label: 'Something else', icon: HelpCircle },
];

interface Props {
  isOpen: boolean;
  onClose: () => void;
  contentType: ReportableContentType;
  contentId: string;
  /** e.g. "this Spark" — used in header/copy. */
  contentLabel?: string;
}

export function ReportContentSheet({ isOpen, onClose, contentType, contentId, contentLabel = 'this content' }: Props) {
  const [selected, setSelected] = useState<ContentReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [phase, setPhase] = useState<'select' | 'done'>('select');
  // Round 11 (ADM-I02): the same item reported twice says so instead of a second "submitted".
  const [already, setAlready] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const reset = () => {
    setPhase('select');
    setSelected(null);
    setDetails('');
    setSubmitError(null);
  };

  const handleClose = () => {
    onClose();
    setTimeout(reset, 300);
  };

  const handleSubmit = async () => {
    if (!selected) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const r = await reportContent(contentType, contentId, selected, details.trim() || undefined);
      setAlready(r?.alreadyReported === true);
      setPhase('done');
      setTimeout(handleClose, 2200);
    } catch (err: any) {
      setSubmitError(err instanceof PulseContentApiError ? err.message : 'Failed to submit report. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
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

            <div className="px-6 flex justify-between items-center pb-4 shrink-0 border-b border-white/5">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Flag className="w-5 h-5 text-red-400" />
                {phase === 'done' ? (already ? 'Already reported' : 'Report Submitted') : `Report ${contentLabel}`}
              </h2>
              <button aria-label="Close" onClick={handleClose} className="p-2 bg-white/5 hover:bg-white/10 rounded-full transition text-white/60 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 p-5 pb-10">
              {phase === 'done' ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex flex-col items-center justify-center py-10 text-center gap-4"
                >
                  <div className="w-16 h-16 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center">
                    <Check className="w-8 h-8 text-green-400" />
                  </div>
                  <div>
                    <p className="text-white font-bold text-lg mb-1">{already ? 'You already reported this' : 'Report submitted'}</p>
                    <p className="text-white/50 text-sm">{already ? 'Your earlier report is still with our safety team.' : `Thanks for letting us know. Our safety team will review ${contentLabel}.`}</p>
                  </div>
                </motion.div>
              ) : (
                <div className="flex flex-col gap-2">
                  <p className="text-white/50 text-sm mb-3">Why are you reporting {contentLabel}?</p>
                  {REPORT_REASONS.map(reason => (
                    <button
                      key={reason.id}
                      onClick={() => setSelected(reason.id)}
                      className={`flex items-center justify-between p-4 rounded-2xl border transition-all text-left ${
                        selected === reason.id ? 'bg-red-500/10 border-red-500/30' : 'bg-white/5 border-white/5 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <reason.icon className="w-5 h-5 text-[#00F0FF]" aria-hidden />
                        <span className={`font-medium text-sm ${selected === reason.id ? 'text-white' : 'text-white/70'}`}>
                          {reason.label}
                        </span>
                      </div>
                      {selected === reason.id && <Check className="w-4 h-4 text-red-400 shrink-0" />}
                    </button>
                  ))}

                  {selected && (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-2">
                      <textarea
                        value={details}
                        onChange={e => setDetails(e.target.value)}
                        placeholder="Add more details (optional)..."
                        maxLength={2000}
                        className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 text-white text-sm placeholder-white/30 resize-none outline-none focus:border-red-500/30 transition"
                        rows={3}
                      />
                    </motion.div>
                  )}

                  {submitError && <p className="text-red-400 text-sm text-center mt-1">{submitError}</p>}

                  <button
                    onClick={handleSubmit}
                    disabled={!selected || isSubmitting}
                    className={`mt-2 w-full py-3.5 rounded-2xl font-bold text-sm transition active:scale-95 ${
                      selected ? 'bg-red-500 text-white hover:bg-red-600' : 'bg-white/5 text-white/20 cursor-not-allowed'
                    }`}
                  >
                    {isSubmitting ? 'Submitting…' : 'Submit Report'}
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
