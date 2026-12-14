/**
 * src/components/QrLoginScanPanel.tsx
 *
 * Device B (new, unauthenticated device) side of QR login. Scans the QR
 * shown by QrLoginShowSheet.tsx (Device A), claims the pairing over
 * skrimchat-signaling's REST routes (unauthenticated by design — this
 * device has no session yet), polls status, and once Device A relays
 * WebAuthn creationOptions, runs navigator.credentials.create() locally
 * and submits the resulting attestation back over REST. On the server
 * marking the pairing "completed" (Device A finished
 * CompleteWebAuthnRegistration with its own token), this device signs
 * itself in via the newly-registered passkey through the EXISTING
 * signInWithPasskey() flow (passkeyAuth.ts) — the QR relay itself never
 * hands this device a Cognito session, only a registered credential.
 *
 * Gated entirely on isWebAuthnSupported(): if unsupported, no camera is
 * even opened — this device cannot complete the ceremony, so scanning
 * would only waste the claim rate limit for a doomed flow. No
 * token-minting fallback exists here by design (see this task's own
 * instruction) — unsupported devices are told to use password/backup-code
 * sign-in instead.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, Camera, AlertCircle, AlertTriangle, Check, RotateCw } from 'lucide-react';
import jsQR from 'jsqr';
import { isWebAuthnSupported } from '../lib/auth/webauthnClient';
import { signInWithPasskey } from '../lib/auth/passkeyAuth';
import { useAuthStore } from '../store/authStore';
import {
  parseQrLoginPayload,
  claimQrPairing,
  getQrPairingStatus,
  completeQrPairingRegistration,
  buildPublicKeyCreationOptions,
  buildAttestationResponseJson,
} from '../lib/auth/qrLogin';
import type { QrLoginPayload } from '../lib/auth/qrLogin';

interface Props {
  onBack: () => void;
}

type Phase =
  | 'not-supported'
  | 'scanning'
  | 'claiming'
  | 'waiting-approval'
  | 'registering'
  | 'awaiting-completion'
  | 'signing-in'
  | 'success'
  | 'rejected'
  | 'expired'
  | 'failed'
  | 'error';

const POLL_INTERVAL_MS = 2000;
const MAX_CONSECUTIVE_POLL_FAILURES = 5;

export function QrLoginScanPanel({ onBack }: Props) {
  const signInWithTokens = useAuthStore((s) => s.signInWithTokens);
  const setAuthenticated = useAuthStore((s) => s.setAuthenticated);
  const supported = isWebAuthnSupported();

  const [phase, setPhase] = useState<Phase>(supported ? 'scanning' : 'not-supported');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const pollTimeoutRef = useRef<number | null>(null);
  const activeRef = useRef(true);
  const optionsHandledRef = useRef(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current) { cancelAnimationFrame(rafRef.current); rafRef.current = null; }
    if (streamRef.current) { streamRef.current.getTracks().forEach((t) => t.stop()); streamRef.current = null; }
  }, []);

  const stopPolling = useCallback(() => {
    if (pollTimeoutRef.current) { window.clearTimeout(pollTimeoutRef.current); pollTimeoutRef.current = null; }
  }, []);

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
      stopCamera();
      stopPolling();
    };
  }, [stopCamera, stopPolling]);

  const finishSignIn = useCallback(async (username: string) => {
    setPhase('signing-in');
    try {
      const tokens = await signInWithPasskey(username);
      if (!tokens.AccessToken || !tokens.IdToken) {
        throw new Error("Passkey sign-in didn't return valid tokens.");
      }
      signInWithTokens({
        accessToken: tokens.AccessToken,
        idToken: tokens.IdToken,
        refreshToken: tokens.RefreshToken,
      });
      setAuthenticated(true);
      if (!activeRef.current) return;
      setPhase('success');
    } catch (err: any) {
      if (!activeRef.current) return;
      setErrorMessage(
        err?.message ||
        "Your passkey was registered, but automatic sign-in failed. Go back and sign in with your new passkey instead."
      );
      setPhase('error');
    }
  }, [signInWithTokens, setAuthenticated]);

  const poll = useCallback((payload: QrLoginPayload, failures: number) => {
    if (!activeRef.current) return;
    getQrPairingStatus(payload.pairingId, payload.pairingToken)
      .then(async (status) => {
        if (!activeRef.current) return;

        if (status.state === 'rejected') { setPhase('rejected'); return; }
        if (status.state === 'expired') { setPhase('expired'); return; }
        if (status.state === 'failed') { setPhase('failed'); return; }

        if (status.state === 'options-ready' && status.creationOptions && !optionsHandledRef.current) {
          optionsHandledRef.current = true;
          setPhase('registering');
          try {
            const publicKey = buildPublicKeyCreationOptions(status.creationOptions);
            const credential = (await navigator.credentials.create({ publicKey })) as PublicKeyCredential | null;
            if (!credential) throw new Error('Passkey setup was cancelled.');
            const attestationResponse = buildAttestationResponseJson(credential);
            if (!activeRef.current) return;
            // Blocks server-side until Device A's own registration call
            // actually verifies — the response's username is only ever
            // released at that point, see completeQrPairingRegistration's
            // doc comment. No further polling for a "completed" state.
            setPhase('awaiting-completion');
            const { username } = await completeQrPairingRegistration(payload.pairingId, payload.pairingToken, attestationResponse);
            if (!activeRef.current) return;
            await finishSignIn(username);
          } catch (err: any) {
            if (!activeRef.current) return;
            setErrorMessage(err?.message || 'Failed to set up a passkey on this device.');
            setPhase('error');
          }
          return;
        } else if (status.state === 'pending' || status.state === 'scanned' || status.state === 'approved') {
          setPhase('waiting-approval');
        }

        pollTimeoutRef.current = window.setTimeout(() => poll(payload, 0), POLL_INTERVAL_MS);
      })
      .catch(() => {
        if (!activeRef.current) return;
        const nextFailures = failures + 1;
        if (nextFailures >= MAX_CONSECUTIVE_POLL_FAILURES) {
          setErrorMessage('Lost connection while waiting for approval. Please try scanning again.');
          setPhase('error');
          return;
        }
        pollTimeoutRef.current = window.setTimeout(() => poll(payload, nextFailures), POLL_INTERVAL_MS);
      });
  }, [finishSignIn]);

  const handleScannedPayload = useCallback((raw: string) => {
    const payload = parseQrLoginPayload(raw);
    if (!payload) {
      setCameraError("That QR code doesn't look like a SkrimChat login code.");
      return;
    }
    stopCamera();
    optionsHandledRef.current = false;
    setPhase('claiming');
    setErrorMessage('');
    claimQrPairing(payload.pairingId, payload.pairingToken)
      .then(() => {
        if (!activeRef.current) return;
        setPhase('waiting-approval');
        poll(payload, 0);
      })
      .catch((err: any) => {
        if (!activeRef.current) return;
        setErrorMessage(err?.message || 'This QR code is invalid or has expired. Please generate a new one.');
        setPhase('error');
      });
  }, [stopCamera, poll]);

  const tick = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height, { inversionAttempts: 'dontInvert' });
        if (code && code.data) {
          handleScannedPayload(code.data);
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(tick);
  }, [handleScannedPayload]);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setCameraError('Camera permission is needed to scan a QR code.');
    }
  }, [tick]);

  useEffect(() => {
    if (phase === 'scanning') {
      startCamera();
    }
    return () => stopCamera();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const handleRetry = () => {
    stopCamera();
    stopPolling();
    optionsHandledRef.current = false;
    setErrorMessage('');
    setCameraError(null);
    setPhase(supported ? 'scanning' : 'not-supported');
  };

  return (
    <div className="w-full h-full flex flex-col">
      <div className="flex items-center mb-10 mt-4 cursor-pointer" onClick={onBack}>
        <ChevronLeft className="w-6 h-6 text-white" />
      </div>

      <div className="flex-1 flex flex-col items-center">
        {phase === 'not-supported' && (
          <div className="flex flex-col items-center gap-4 py-10 text-center">
            <div className="w-14 h-14 rounded-full bg-amber-500/10 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7 text-amber-400" />
            </div>
            <h2 className="text-2xl font-bold">Can't Complete QR Login Here</h2>
            <p className="text-gray-400 text-sm leading-relaxed max-w-xs">
              This browser doesn't support passkeys (WebAuthn), so it can't finish a QR sign-in. Please use your password or a backup code to sign in on this device instead.
            </p>
            <button
              onClick={onBack}
              className="mt-2 px-6 py-2.5 bg-gradient-to-r from-neon-purple to-neon-pink rounded-xl text-sm font-bold text-white transition-transform active:scale-95"
            >
              Back to Sign In
            </button>
          </div>
        )}

        {phase === 'scanning' && (
          <>
            <h2 className="text-2xl font-bold mb-2 text-center">Scan QR Code</h2>
            <p className="text-gray-400 text-sm mb-6 text-center max-w-xs">
              On your other, already signed-in device, open <span className="text-white font-medium">Devices &amp; Sessions → Log In a New Device</span> and point this camera at that QR code.
            </p>
            <div
              className="w-full aspect-square max-w-xs mx-auto bg-black/50 rounded-3xl border-2 border-dashed border-neon-purple/40 flex flex-col items-center justify-center gap-4 relative overflow-hidden"
            >
              <video ref={videoRef} muted playsInline className="absolute inset-0 w-full h-full object-cover" />
              <canvas ref={canvasRef} className="hidden" />
              <div className="absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 border-neon-purple rounded-tl-lg z-10" />
              <div className="absolute top-4 right-4 w-8 h-8 border-t-2 border-r-2 border-neon-purple rounded-tr-lg z-10" />
              <div className="absolute bottom-4 left-4 w-8 h-8 border-b-2 border-l-2 border-neon-purple rounded-bl-lg z-10" />
              <div className="absolute bottom-4 right-4 w-8 h-8 border-b-2 border-r-2 border-neon-purple rounded-br-lg z-10" />
              {!streamRef.current && !cameraError && (
                <Camera className="w-12 h-12 text-neon-purple/60 z-10" />
              )}
              {cameraError && (
                <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/10 border border-amber-500/30 rounded-xl mx-4 z-10">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  <p className="text-xs text-amber-300">{cameraError}</p>
                </div>
              )}
            </div>
          </>
        )}

        {(phase === 'claiming' || phase === 'waiting-approval' || phase === 'registering' || phase === 'awaiting-completion' || phase === 'signing-in') && (
          <div className="flex flex-col items-center gap-3 py-16">
            <div className="w-8 h-8 border-2 border-neon-purple border-t-transparent rounded-full animate-spin" />
            <p className="text-white/60 text-sm text-center max-w-xs">
              {phase === 'claiming' && 'Connecting to your other device…'}
              {phase === 'waiting-approval' && 'Waiting for approval on your other device…'}
              {phase === 'registering' && "Setting up your passkey — follow this device's prompt…"}
              {phase === 'awaiting-completion' && 'Finishing setup on your other device…'}
              {phase === 'signing-in' && 'Signing you in…'}
            </p>
          </div>
        )}

        {phase === 'success' && (
          <div className="flex flex-col items-center gap-3 py-16">
            <div className="w-14 h-14 rounded-full bg-neon-blue/10 flex items-center justify-center">
              <Check className="w-7 h-7 text-neon-blue" />
            </div>
            <p className="text-white font-bold">You're signed in!</p>
          </div>
        )}

        {(phase === 'rejected' || phase === 'expired' || phase === 'failed' || phase === 'error') && (
          <div className="flex flex-col items-center gap-3 py-16 w-full">
            <div className="w-14 h-14 rounded-full bg-red-500/10 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7 text-red-400" />
            </div>
            <p className="text-white font-bold text-center">
              {phase === 'rejected' && 'The other device rejected this request'}
              {phase === 'expired' && 'This QR code has expired'}
              {phase === 'failed' && 'Setting up your passkey failed'}
              {phase === 'error' && 'Something went wrong'}
            </p>
            {errorMessage && (
              <p className="text-red-300 text-xs text-center max-w-xs">{errorMessage}</p>
            )}
            <button
              onClick={handleRetry}
              className="mt-2 flex items-center gap-2 px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm font-semibold text-white transition-colors"
            >
              <RotateCw className="w-4 h-4" /> Try again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
