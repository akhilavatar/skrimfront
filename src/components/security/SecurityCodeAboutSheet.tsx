/**
 * Safety numbers round 4 (Jan 2027): "What is this?" — a short, plain page
 * on what a security code is, when it changes, and how to check one. Opened
 * from the Security code sheet.
 */
import { motion, AnimatePresence } from 'motion/react';
import { ShieldCheck, X } from 'lucide-react';
import { useSnText } from '../../lib/e2e/safetyText';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function SecurityCodeAboutSheet({ isOpen, onClose }: Props) {
  const { t } = useSnText();
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div className="fixed inset-0 z-[62] bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('snAboutTitle')}
            className="fixed inset-x-0 bottom-0 z-[63] max-h-[88vh] overflow-y-auto rounded-t-3xl bg-[#0F0F17] border-t border-white/10 px-5 pt-4 pb-8 sm:max-w-md sm:mx-auto"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-white font-bold text-lg">
                <ShieldCheck size={20} className="text-[#00F0FF]" aria-hidden />
                {t('snAboutTitle')}
              </div>
              <button onClick={onClose} aria-label={t('snClose')} className="p-2 rounded-full hover:bg-white/10 text-white/70"><X size={20} /></button>
            </div>
            <div className="flex flex-col gap-3 text-white/75 text-[14px] leading-relaxed">
              {['snAbout1', 'snAbout2', 'snAbout3', 'snAbout4', 'snAbout5', 'snAbout6'].map((k) => <p key={k}>{t(k)}</p>)}
            </div>
            <h3 className="text-white font-semibold text-[15px] mt-5 mb-2">{t('snAboutHow')}</h3>
            <ol className="list-decimal pl-5 flex flex-col gap-1.5 text-white/75 text-[14px] leading-relaxed">
              {['snAboutHow1', 'snAboutHow2', 'snAboutHow3'].map((k) => <li key={k}>{t(k)}</li>)}
            </ol>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
