/**
 * src/components/security/SafetyNumberSheet.tsx
 *
 * Safety numbers round 2 (Jan 2027): the "Security code" sheet for a 1:1
 * chat (⋮ → Security code). Shows the 60-digit code both people should see
 * (12 blocks of 5), a QR of it, a camera scanner for the other phone's QR,
 * and "Mark as verified" / "Clear verified".
 *
 * The code covers BOTH people's active devices (safetyNumber.ts). Scanning a
 * matching QR marks the contact verified at once; reading the numbers out
 * loud needs a tap on "Mark as verified". Nothing here is sent anywhere:
 * the verified mark lives only on this phone (contactKeys.ts).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { QRCodeSVG } from 'qrcode.react';
import jsQR from 'jsqr';
import { ShieldCheck, ShieldAlert, X, Camera, QrCode, Copy, RotateCw, Info } from 'lucide-react';
import { getPeerDeviceKeys } from '../../lib/e2e/deviceDirectory';
import { computeSafetyNumber, formatSafetyNumber, buildQrPayload, checkScannedQr, type DeviceKeys, type SafetyNumber } from '../../lib/e2e/safetyNumber';
import { markVerified, clearVerified } from '../../lib/e2e/contactKeys';
import { useContactKeys } from '../../lib/e2e/useContactKeys';
import { useSnText } from '../../lib/e2e/safetyText';
import { SecurityCodeAboutSheet } from './SecurityCodeAboutSheet';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  myUserId: string;
  peerUserId: string;
  peerName: string;
}

type Load =
  | { phase: 'loading' }
  | { phase: 'failed' }
  | { phase: 'no-keys' }
  | { phase: 'ready'; sn: SafetyNumber; peerDevices: DeviceKeys[] };

type Flash = { tone: 'good' | 'bad'; text: string } | null;

export function SafetyNumberSheet({ isOpen, onClose, myUserId, peerUserId, peerName }: Props) {
  const { t } = useSnText();
  const { record, state } = useContactKeys(isOpen ? peerUserId : null);
  const [load, setLoad] = useState<Load>({ phase: 'loading' });
  const [view, setView] = useState<'code' | 'qr' | 'scan'>('code');
  const [flash, setFlash] = useState<Flash>(null);
  const [confirming, setConfirming] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  // Round 4: "What is this?" explainer.
  const [aboutOpen, setAboutOpen] = useState(false);
  const name = peerName || 'them';

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const handledRef = useRef(false);

  const fetchCode = useCallback(async () => {
    setLoad({ phase: 'loading' });
    try {
      const [mine, theirs] = await Promise.all([getPeerDeviceKeys(myUserId), getPeerDeviceKeys(peerUserId)]);
      const sn = await computeSafetyNumber(myUserId, mine, peerUserId, theirs);
      setLoad(sn ? { phase: 'ready', sn, peerDevices: theirs } : { phase: 'no-keys' });
    } catch {
      setLoad({ phase: 'failed' });
    }
  }, [myUserId, peerUserId]);

  useEffect(() => {
    if (!isOpen) return;
    setView('code');
    setFlash(null);
    setConfirming(false);
    fetchCode();
  }, [isOpen, fetchCode]);

  const stopCamera = useCallback(() => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    if (streamRef.current) { streamRef.current.getTracks().forEach((tr) => tr.stop()); streamRef.current = null; }
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);
  useEffect(() => { if (!isOpen || view !== 'scan') stopCamera(); }, [isOpen, view, stopCamera]);

  const onScanned = useCallback(async (text: string) => {
    if (load.phase !== 'ready') return;
    const res = checkScannedQr(text, load.sn);
    setView('code');
    if (res.ok === false) {
      setFlash({ tone: 'bad', text: res.reason === 'mismatch' ? t('snMismatch', { name }) : res.reason === 'old_version' ? t('snOldVersion') : t('snNotACode') });
      return;
    }
    try {
      await markVerified(peerUserId, load.peerDevices);
      setFlash({ tone: 'good', text: t('snMatch', { name }) });
    } catch {
      setFlash({ tone: 'bad', text: t('snLoadFailed') });
    }
  }, [load, peerUserId, name, t]);

  const tick = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || handledRef.current) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        if (code?.data) {
          handledRef.current = true;
          stopCamera();
          onScanned(code.data);
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(tick);
  }, [onScanned, stopCamera]);

  const startScan = useCallback(async () => {
    setFlash(null);
    setCameraError(false);
    handledRef.current = false;
    setView('scan');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      // The <video> mounts with view 'scan'; wait a frame for it.
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setCameraError(true);
    }
  }, [tick]);

  const doMarkVerified = async () => {
    if (load.phase !== 'ready') return;
    setConfirming(false);
    try {
      await markVerified(peerUserId, load.peerDevices);
      setFlash({ tone: 'good', text: t('snMatch', { name }) });
    } catch {
      setFlash({ tone: 'bad', text: t('snLoadFailed') });
    }
  };

  const doClear = async () => {
    await clearVerified(peerUserId).catch(() => undefined);
    setFlash(null);
  };

  const copyCode = () => {
    if (load.phase !== 'ready') return;
    navigator.clipboard?.writeText(formatSafetyNumber(load.sn.code).join(' ')).then(
      () => setFlash({ tone: 'good', text: t('snCopied') }),
      () => undefined,
    );
  };

  const verifiedOn = record?.verifiedAt ? new Date(record.verifiedAt).toLocaleDateString() : '';

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-sm"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={t('snTitle')}
            className="fixed inset-x-0 bottom-0 z-[61] max-h-[92vh] overflow-y-auto rounded-t-3xl bg-[#0F0F17] border-t border-white/10 px-5 pt-4 pb-8 sm:max-w-md sm:mx-auto"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-white font-bold text-lg">
                {state === 'changed' ? <ShieldAlert size={20} className="text-[#FFB800]" aria-hidden /> : <ShieldCheck size={20} className={state === 'verified' ? 'text-[#2EE59D]' : 'text-[#00F0FF]'} aria-hidden />}
                {t('snTitle')}
              </div>
              <button onClick={onClose} aria-label={t('snClose')} className="p-2 rounded-full hover:bg-white/10 text-white/70">
                <X size={20} />
              </button>
            </div>

            <div className="text-[13px] mb-3" data-testid="sn-status">
              {state === 'verified' && <span className="text-[#2EE59D] font-semibold">✓ {t('snVerified')}{verifiedOn ? ` · ${t('snVerifiedOn', { name, d: verifiedOn })}` : ''}</span>}
              {state === 'changed' && <span className="text-[#FFB800] font-semibold">{t('snChanged', { name })}</span>}
              {state === 'unverified' && <span className="text-white/50">{t('snNotChecked')}</span>}
            </div>

            <p className="text-white/70 text-[13px] leading-relaxed mb-4">{t('snIntro', { name })}</p>

            {load.phase === 'loading' && <div className="py-10 text-center text-white/50 text-sm">{t('snLoading')}</div>}
            {load.phase === 'failed' && (
              <div className="py-8 text-center">
                <p className="text-white/60 text-sm mb-3">{t('snLoadFailed')}</p>
                <button onClick={fetchCode} className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 text-white text-sm"><RotateCw size={16} aria-hidden />{t('snRetry')}</button>
              </div>
            )}
            {load.phase === 'no-keys' && <div className="py-8 text-center text-white/60 text-sm">{t('snNoKeys', { name })}</div>}

            {load.phase === 'ready' && view === 'code' && (
              <div className="grid grid-cols-4 gap-x-3 gap-y-2 font-mono text-[18px] tracking-wider text-white text-center bg-white/[0.04] border border-white/10 rounded-2xl p-4 mb-3" data-testid="sn-digits">
                {formatSafetyNumber(load.sn.code).map((blk, i) => <span key={i}>{blk}</span>)}
              </div>
            )}

            {load.phase === 'ready' && view === 'qr' && (
              <div className="flex justify-center mb-3">
                <div className="bg-white p-4 rounded-2xl">
                  <QRCodeSVG value={buildQrPayload(load.sn)} size={220} level="M" aria-label={t('snShowMine')} />
                </div>
              </div>
            )}

            {view === 'scan' && (
              <div className="mb-3">
                {cameraError ? (
                  <p className="text-white/60 text-sm text-center py-6">{t('snCamera')}</p>
                ) : (
                  <>
                    <div className="relative rounded-2xl overflow-hidden bg-black aspect-square">
                      <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
                      <div className="absolute inset-8 border-2 border-[#00F0FF]/70 rounded-2xl pointer-events-none" />
                    </div>
                    <p className="text-white/60 text-xs text-center mt-2">{t('snScanHint', { name })}</p>
                  </>
                )}
                <canvas ref={canvasRef} className="hidden" />
              </div>
            )}

            {flash && (
              <div role="status" className={`text-[13px] rounded-xl px-3 py-2 mb-3 ${flash.tone === 'good' ? 'bg-[#2EE59D]/10 text-[#2EE59D]' : 'bg-[#FF3366]/10 text-[#FF6B8A]'}`}>
                {flash.text}
              </div>
            )}

            {load.phase === 'ready' && (
              <>
                <div className="grid grid-cols-2 gap-2 mb-2">
                  {view === 'scan' ? (
                    <button onClick={() => setView('code')} className="col-span-2 py-3 rounded-xl bg-white/10 text-white text-sm font-semibold">{t('snStopScan')}</button>
                  ) : (
                    <>
                      <button onClick={startScan} className="flex items-center justify-center gap-2 py-3 rounded-xl bg-[#00F0FF]/15 text-[#00F0FF] text-sm font-semibold"><Camera size={16} aria-hidden />{t('snScan')}</button>
                      <button onClick={() => setView(view === 'qr' ? 'code' : 'qr')} className="flex items-center justify-center gap-2 py-3 rounded-xl bg-white/10 text-white text-sm font-semibold"><QrCode size={16} aria-hidden />{view === 'qr' ? t('snTitle') : t('snShowMine')}</button>
                    </>
                  )}
                </div>

                {state === 'verified' ? (
                  <button onClick={doClear} className="w-full py-3 rounded-xl bg-white/5 text-white/70 text-sm">{t('snClearVerified')}</button>
                ) : confirming ? (
                  <div className="rounded-xl bg-white/5 p-3">
                    <p className="text-white/70 text-[13px] mb-2">{t('snMarkConfirm', { name })}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => setConfirming(false)} className="py-2.5 rounded-xl bg-white/10 text-white text-sm">{t('snCancel')}</button>
                      <button onClick={doMarkVerified} className="py-2.5 rounded-xl bg-[#2EE59D]/20 text-[#2EE59D] text-sm font-semibold">{t('snMarkVerified')}</button>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => setConfirming(true)} className="w-full py-3 rounded-xl bg-[#2EE59D]/15 text-[#2EE59D] text-sm font-semibold">{t('snMarkVerified')}</button>
                )}

                <div className="flex items-center justify-between mt-3">
                  <button onClick={copyCode} className="inline-flex items-center gap-1.5 text-white/50 text-xs"><Copy size={14} aria-hidden />{t('snCopy')}</button>
                  <button onClick={() => setAboutOpen(true)} className="inline-flex items-center gap-1.5 text-white/50 text-xs"><Info size={14} aria-hidden />{t('snLearnMore')}</button>
                </div>
                <p className="text-white/40 text-[11px] leading-relaxed mt-3">{t('snCovers')} {t('snReadAloud')}</p>
              </>
            )}
          </motion.div>
          <SecurityCodeAboutSheet isOpen={aboutOpen} onClose={() => setAboutOpen(false)} />
        </>
      )}
    </AnimatePresence>
  );
}
