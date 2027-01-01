/**
 * Safety numbers round 3 (Jan 2027): shown when a message to a VERIFIED
 * contact was held back because their security code changed (a device the
 * user never checked would get it). Three ways out:
 *   - Check code: opens the Security code sheet; a match there lifts the pause.
 *   - Send anyway: accepts the new device(s); the contact is no longer
 *     marked verified (like Signal), and held messages are sent.
 *   - Cancel: nothing is sent; the messages stay "Not sent — tap to retry".
 */
import { motion, AnimatePresence } from 'motion/react';
import { ShieldAlert } from 'lucide-react';
import { useSnText } from '../../lib/e2e/safetyText';

interface Props {
  isOpen: boolean;
  peerName: string;
  onCheckCode: () => void;
  onSendAnyway: () => void;
  onCancel: () => void;
}

export function SafetyPausedSheet({ isOpen, peerName, onCheckCode, onSendAnyway, onCancel }: Props) {
  const { t } = useSnText();
  const name = peerName || 'them';
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCancel} />
          <motion.div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="sn-paused-title"
            className="fixed inset-x-0 bottom-0 z-[61] rounded-t-3xl bg-[#0F0F17] border-t border-[#FFB800]/30 px-5 pt-5 pb-8 sm:max-w-md sm:mx-auto"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          >
            <div className="flex items-center gap-2 mb-2">
              <ShieldAlert size={22} className="text-[#FFB800]" aria-hidden />
              <h2 id="sn-paused-title" className="text-white font-bold text-lg">{t('snPausedTitle', { name })}</h2>
            </div>
            <p className="text-white/70 text-[14px] leading-relaxed mb-5">{t('snPausedBody', { name })}</p>
            <div className="flex flex-col gap-2">
              <button onClick={onCheckCode} className="w-full py-3 rounded-xl bg-[#00F0FF]/15 text-[#00F0FF] text-sm font-semibold">{t('snCheckAgain')}</button>
              <button onClick={onSendAnyway} className="w-full py-3 rounded-xl bg-white/10 text-white text-sm font-semibold">{t('snSendAnyway')}</button>
              <button onClick={onCancel} className="w-full py-3 rounded-xl text-white/60 text-sm">{t('snCancel')}</button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
