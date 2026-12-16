import { friendlyDeviceName } from '../lib/deviceName';
import { COLORS } from '../constants/colors';
/**
 * src/components/QrLoginShowSheet.tsx
 *
 * Device A (already signed in) side of QR login: opens a dedicated
 * authenticated WS connection, sends "qr-pairing-start", renders the
 * returned pairingId/pairingToken as a QR code, and reacts live to
 * "qr-pairing-scanned" / approve-ack / "qr-pairing-attestation-ready"
 * pushed over that same socket (see skrimchat-signaling's server.ts
 * dispatch for qr-pairing-*). On approval this device itself drives the
 * WebAuthn ceremony's Cognito calls (StartWebAuthnRegistration /
 * CompleteWebAuthnRegistration) with its OWN access token — the server
 * only ever relays two opaque blobs (creationOptions, attestationResponse)
 * between the two devices, it never touches Cognito itself.
 *
 * One outstanding pairing per device is enforced server-side (a fresh
 * "qr-pairing-start" on a new connection invalidates any prior pending
 * one tied to this account); this component mirrors that client-side by
 * always closing any previous socket before opening a new one — a closed
 * socket triggers server-side cleanupPairingForConnection immediately,
 * rather than leaving a stale pairing to idle out its own TTL.
 *
 * The QR payload carries only pairingId/pairingToken — no username. This
 * device's Cognito username is resolved server-side (qrPairing.ts's
 * startPairing, from this connection's own verified JWT) and handed to
 * Device B only via the complete-registration REST response, once
 * Device A's own CompleteWebAuthnRegistration call has actually verified.
 *
 * Expiry is server-driven: the real "qr-pairing-expired" WS push (fired
 * when the pairing's Redis key passively times out) is what transitions
 * this UI to the expired state. The visible countdown is a local ticker
 * seeded from the real `expiresAt` the server returns in
 * "qr-pairing-created" — display only, never what decides expiry.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, QrCode, ShieldCheck, AlertTriangle, Check, RotateCw, Smartphone } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  StartWebAuthnRegistrationCommand,
  CompleteWebAuthnRegistrationCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { getCognitoIdpClient } from '../lib/auth/webauthnClient';
import { getSignalingUrl } from '../lib/getSignalingUrl';
import { useAuthStore } from '../store/authStore';
import { encodeQrLoginPayload } from '../lib/auth/qrLogin';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

type Phase =
  | 'connecting'
  | 'created'
  | 'scanned'
  | 'approving'
  | 'awaiting-attestation'
  | 'completing'
  | 'completed'
  | 'rejected'
  | 'expired'
  | 'failed'
  | 'error';

export function QrLoginShowSheet({ isOpen, onClose }: Props) {
  const [phase, setPhase] = useState<Phase>('connecting');
  const [pairingId, setPairingId] = useState<string | null>(null);
  const [pairingToken, setPairingToken] = useState<string | null>(null);
  const [scannedDeviceInfo, setScannedDeviceInfo] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  // Guards stale/closed-socket callbacks from touching state after a newer
  // pairing attempt (regenerate, or a fast close+reopen) has superseded it.
  const generationRef = useRef(0);

  const stopCountdown = () => {
    if (countdownTimerRef.current) { window.clearInterval(countdownTimerRef.current); countdownTimerRef.current = null; }
  };

  const closeSocket = useCallback(() => {
    stopCountdown();
    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      try {
        ws.onmessage = null;
        ws.onopen = null;
        ws.onclose = null;
        ws.onerror = null;
        ws.close();
      } catch {
        // Best-effort close — nothing to recover from a failed close() call.
      }
    }
  }, []);

  /**
   * Visual-only countdown seeded from the server's real `expiresAt`
   * (from "qr-pairing-created"). Never transitions the phase itself —
   * the actual expired state comes from the server's "qr-pairing-expired"
   * push, handled directly in the WS message switch below.
   */
  const startCountdown = useCallback((expiresAtIso: string, myGeneration: number) => {
    stopCountdown();
    const deadline = new Date(expiresAtIso).getTime();
    const tick = () => {
      if (generationRef.current !== myGeneration) return;
      setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    };
    tick();
    countdownTimerRef.current = window.setInterval(tick, 1000);
  }, []);

  const startPairing = useCallback(() => {
    closeSocket();
    const myGeneration = ++generationRef.current;
    setPhase('connecting');
    setErrorMessage('');
    setPairingId(null);
    setPairingToken(null);
    setScannedDeviceInfo(null);

    const accessToken = useAuthStore.getState().accessToken || '';
    const ws = new WebSocket(getSignalingUrl(accessToken));
    wsRef.current = ws;

    ws.onopen = () => {
      if (generationRef.current !== myGeneration) return;
      ws.send(JSON.stringify({ type: 'qr-pairing-start' }));
    };

    ws.onmessage = async (event) => {
      if (generationRef.current !== myGeneration) return;
      let data: any;
      try {
        data = JSON.parse(event.data);
      } catch {
        return;
      }

      switch (data.type) {
        case 'qr-pairing-created': {
          setPairingId(data.pairingId);
          setPairingToken(data.pairingToken);
          setPhase('created');
          startCountdown(data.expiresAt, myGeneration);
          break;
        }
        case 'qr-pairing-scanned': {
          setScannedDeviceInfo(data.deviceInfo?.userAgent || null);
          setPhase('scanned');
          break;
        }
        case 'qr-pairing-approve-ack': {
          setPhase('approving');
          try {
            const accessTok = useAuthStore.getState().accessToken;
            if (!accessTok) throw new Error('You must be signed in to approve a new device.');
            const client = await getCognitoIdpClient();
            const startResult = await client.send(
              new StartWebAuthnRegistrationCommand({ AccessToken: accessTok })
            );
            const creationOptions = startResult.CredentialCreationOptions as any;
            if (!creationOptions) throw new Error("Cognito didn't return passkey registration options.");
            if (generationRef.current !== myGeneration) return;
            ws.send(JSON.stringify({
              type: 'qr-pairing-registration-options',
              pairingId: data.pairingId,
              creationOptions,
            }));
            setPhase('awaiting-attestation');
            // No server-communicated TTL exists for this window (the
            // approve-ack carries no expiresAt) — stop the countdown
            // rather than fabricate one. The real expiry, if it happens,
            // still arrives via "qr-pairing-expired" below.
            stopCountdown();
          } catch (err: any) {
            if (generationRef.current !== myGeneration) return;
            const reason = err?.message || 'Failed to start passkey setup for the new device.';
            setErrorMessage(reason);
            setPhase('error');
            try {
              ws.send(JSON.stringify({ type: 'qr-pairing-registration-failed', pairingId: data.pairingId, reason: reason.slice(0, 256) }));
            } catch {
              // Socket may already be gone — nothing further to do.
            }
          }
          break;
        }
        case 'qr-pairing-reject-ack': {
          setPhase('rejected');
          closeSocket();
          break;
        }
        case 'qr-pairing-attestation-ready': {
          setPhase('completing');
          try {
            const accessTok = useAuthStore.getState().accessToken;
            if (!accessTok) throw new Error('You must be signed in to approve a new device.');
            const client = await getCognitoIdpClient();
            await client.send(new CompleteWebAuthnRegistrationCommand({
              AccessToken: accessTok,
              Credential: data.attestationResponse,
            }));
            if (generationRef.current !== myGeneration) return;
            ws.send(JSON.stringify({ type: 'qr-pairing-registration-complete', pairingId: data.pairingId }));
            setPhase('completed');
            stopCountdown();
          } catch (err: any) {
            if (generationRef.current !== myGeneration) return;
            const reason = err?.message || 'Failed to finish setting up the new device.';
            setErrorMessage(reason);
            setPhase('error');
            try {
              ws.send(JSON.stringify({ type: 'qr-pairing-registration-failed', pairingId: data.pairingId, reason: reason.slice(0, 256) }));
            } catch {
              // Socket may already be gone — nothing further to do.
            }
          }
          break;
        }
        case 'qr-pairing-expired': {
          // Real server push (Redis key passively timed out) — this is
          // what actually drives the expired-state transition now, not a
          // local timer approximation.
          setPhase('expired');
          closeSocket();
          break;
        }
        case 'error': {
          setErrorMessage(data.message || 'Something went wrong with this QR login request.');
          setPhase('error');
          break;
        }
        default:
          break;
      }
    };

    ws.onerror = () => {
      if (generationRef.current !== myGeneration) return;
      setErrorMessage('Lost connection while setting up QR login.');
      setPhase('error');
    };

    ws.onclose = () => {
      if (wsRef.current === ws) wsRef.current = null;
    };
  }, [startCountdown, closeSocket]);

  useEffect(() => {
    if (isOpen) {
      startPairing();
    } else {
      generationRef.current++;
      closeSocket();
    }
    return () => {
      generationRef.current++;
      closeSocket();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleApprove = () => {
    if (!pairingId || !wsRef.current) return;
    wsRef.current.send(JSON.stringify({ type: 'qr-pairing-approve', pairingId }));
  };

  const handleReject = () => {
    if (!pairingId || !wsRef.current) return;
    wsRef.current.send(JSON.stringify({ type: 'qr-pairing-reject', pairingId }));
  };

  const qrValue = pairingId && pairingToken
    ? encodeQrLoginPayload({ v: 1, pairingId, pairingToken })
    : '';

  const busy = phase === 'connecting' || phase === 'approving' || phase === 'awaiting-attestation' || phase === 'completing';

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 z-[220] backdrop-blur-sm"
            onClick={phase === 'created' || phase === 'error' || phase === 'rejected' || phase === 'expired' || phase === 'failed' || phase === 'completed' ? onClose : undefined}
          />
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="sheet-panel w-full fixed bottom-0 left-0 right-0 max-h-[85vh] bg-[#0A0A0A]/95 backdrop-blur-xl rounded-t-3xl z-[221] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] border-t border-white/10 overflow-hidden"
          >
            <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-4 shrink-0" />
            <div className="px-6 flex items-center justify-between pb-4 shrink-0 border-b border-white/5">
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <QrCode className="w-5 h-5 text-neon-purple" /> Log In a New Device
              </h2>
              <button aria-label="Close" onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors text-white/70">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 pb-12 flex flex-col items-center gap-5">
              {(phase === 'connecting') && (
                <div className="flex flex-col items-center gap-3 py-10">
                  <div className="w-8 h-8 border-2 border-neon-purple border-t-transparent rounded-full animate-spin" />
                  <p className="text-white/60 text-sm">Preparing your QR code…</p>
                </div>
              )}

              {phase === 'created' && qrValue && (
                <>
                  <p className="text-gray-400 text-sm text-center">
                    Open SkrimChat on your new device and choose <span className="text-white font-semibold">Log in with QR code</span>, then scan this.
                  </p>
                  <div className="p-6 bg-white/5 border border-white/10 rounded-3xl flex flex-col items-center gap-4 relative overflow-hidden">
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-40 h-40 bg-neon-purple/20 blur-[60px] rounded-full pointer-events-none" />
                    {/* TRM-B36: dark code on white with a quiet border, so every phone camera can read it. */}
                    <div className="relative z-10 p-3 bg-white rounded-2xl">
                      <QRCodeSVG value={qrValue} size={200} bgColor="#FFFFFF" fgColor="#111111" level="H" includeMargin={true} />
                    </div>
                  </div>
                  <p className="text-xs text-gray-500">Expires in {secondsLeft}s</p>
                  <button
                    onClick={startPairing}
                    className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm font-semibold text-white transition-colors"
                  >
                    <RotateCw className="w-4 h-4" /> Generate new code
                  </button>
                </>
              )}

              {phase === 'scanned' && (
                <div className="flex flex-col items-center gap-4 py-6 w-full">
                  <div className="w-14 h-14 rounded-full bg-neon-blue/10 flex items-center justify-center">
                    <Smartphone className="w-7 h-7 text-neon-blue" />
                  </div>
                  <div className="text-center">
                    <p className="text-white font-bold">A device wants to sign in</p>
                    {scannedDeviceInfo && (
                      <>
                        <p className="text-white/80 text-sm mt-1 truncate max-w-xs">{friendlyDeviceName(scannedDeviceInfo)}</p>
                        <p className="text-white/50 text-xs mt-1 max-w-xs">Only approve if this is a device you are holding right now.</p>
                      </>
                    )}
                  </div>
                  <div className="flex gap-3 w-full max-w-xs">
                    <button
                      onClick={handleReject}
                      className="flex-1 px-4 py-3 bg-white/5 hover:bg-red-500/10 border border-white/10 hover:border-red-500/30 rounded-xl text-sm font-bold text-gray-300 hover:text-red-300 transition-colors"
                    >
                      Reject
                    </button>
                    <button
                      onClick={handleApprove}
                      className="flex-1 px-4 py-3 bg-gradient-to-r from-neon-purple to-neon-pink rounded-xl text-sm font-bold text-white transition-transform active:scale-95"
                    >
                      Approve
                    </button>
                  </div>
                </div>
              )}

              {busy && phase !== 'connecting' && (
                <div className="flex flex-col items-center gap-3 py-10">
                  <div className="w-8 h-8 border-2 border-neon-purple border-t-transparent rounded-full animate-spin" />
                  <p className="text-white/60 text-sm text-center">
                    {phase === 'approving' && 'Approving…'}
                    {phase === 'awaiting-attestation' && 'Waiting for the new device to finish setting up its passkey…'}
                    {phase === 'completing' && 'Finishing setup…'}
                  </p>
                </div>
              )}

              {phase === 'completed' && (
                <div className="flex flex-col items-center gap-3 py-10">
                  <div className="w-14 h-14 rounded-full bg-neon-blue/10 flex items-center justify-center">
                    <Check className="w-7 h-7 text-neon-blue" />
                  </div>
                  <p className="text-white font-bold">Device signed in successfully</p>
                  <button
                    onClick={onClose}
                    className="mt-2 px-6 py-2.5 bg-gradient-to-r from-neon-purple to-neon-pink rounded-xl text-sm font-bold text-white transition-transform active:scale-95"
                  >
                    Done
                  </button>
                </div>
              )}

              {(phase === 'rejected' || phase === 'expired' || phase === 'failed' || phase === 'error') && (
                <div className="flex flex-col items-center gap-3 py-10 w-full">
                  <div className="w-14 h-14 rounded-full bg-red-500/10 flex items-center justify-center">
                    <AlertTriangle className="w-7 h-7 text-red-400" />
                  </div>
                  <p className="text-white font-bold text-center">
                    {phase === 'rejected' && 'Sign-in request rejected'}
                    {phase === 'expired' && 'This QR code expired'}
                    {phase === 'failed' && 'Setting up the new device failed'}
                    {phase === 'error' && 'Something went wrong'}
                  </p>
                  {errorMessage && phase === 'error' && (
                    <p className="text-red-300 text-xs text-center max-w-xs">{errorMessage}</p>
                  )}
                  <button
                    onClick={startPairing}
                    className="mt-2 flex items-center gap-2 px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm font-semibold text-white transition-colors"
                  >
                    <RotateCw className="w-4 h-4" /> Try again
                  </button>
                </div>
              )}
            </div>

            <div className="px-6 pb-6 shrink-0">
              <div className="p-3 bg-neon-purple/10 border border-neon-purple/20 rounded-2xl flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-neon-purple shrink-0 mt-0.5" />
                <p className="text-xs text-purple-100 leading-relaxed">
                  Only approve this if you're the one holding the new device. Approving registers a passkey for your account on it.
                </p>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
