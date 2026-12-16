import { COLORS } from '../constants/colors';
import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Fingerprint } from "lucide-react";
import { verifyVeilPin, unlockVeilForSession, getVeilPinLockout, recordVeilPinFailure, clearVeilPinFailures, VEIL_MAX_PIN_ATTEMPTS } from "../lib/veilLock";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import { getAuthenticationOptions, verifyAuthentication } from "../lib/veilWebauthnApi";

interface VeilAuthScreenProps {
  onSuccess: (isDecoy: boolean) => void;
  onCancel?: () => void;
}

const VEIL_CONFIG = {
  maxAttempts: VEIL_MAX_PIN_ATTEMPTS,
};

type BiometricPhase = 'checking' | 'awaiting' | 'verifying' | 'success' | 'error';

export default function VeilAuthScreen({ onSuccess, onCancel }: VeilAuthScreenProps) {
  const [pin, setPin] = useState("");
  const [errorState, setErrorState] = useState(false);
  const [successState, setSuccessState] = useState(false);
  // Read from this device, so closing the screen or reloading doesn't reset them (VEL-B01).
  const [attempts, setAttempts] = useState(() => getVeilPinLockout().attemptsUsed);
  const [lockoutTime, setLockoutTime] = useState(() => getVeilPinLockout().secondsLeft);

  const [showBiometric, setShowBiometric] = useState(false);
  const [biometricPhase, setBiometricPhase] = useState<BiometricPhase>('checking');
  const [biometricError, setBiometricError] = useState<string | null>(null);
  // Once we've learned this browser/account has nothing to offer (no
  // WebAuthn support, or no registered credential), hide the manual "Use
  // Biometric" button entirely — a real fallback, not a broken prompt.
  const [biometricUnavailable, setBiometricUnavailable] = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  const biometricBusyRef = useRef(false);
  const hasAutoTriedRef = useRef(false);

  const startBiometric = async () => {
    if (biometricBusyRef.current) return;
    biometricBusyRef.current = true;

    if (!browserSupportsWebAuthn()) {
      setBiometricUnavailable(true);
      biometricBusyRef.current = false;
      return;
    }

    setBiometricError(null);
    setShowBiometric(true);
    setBiometricPhase('checking');

    try {
      const optsResult = await getAuthenticationOptions();
      if (optsResult.ok === false) {
        if (optsResult.reason === 'no_credentials') {
          // Expected, not an error: this account has never registered a
          // biometric device on this account. Close the overlay quietly
          // and fall back to PIN, no error banner.
          setBiometricUnavailable(true);
          setShowBiometric(false);
          biometricBusyRef.current = false;
          return;
        }
        // not_configured: biometric unlock is switched off on the server.
        // Medium round 12 (JRN-B32): that used to cover the PIN pad with
        // "Biometric failed" on every unlock. Hide biometric and use the PIN.
        if (optsResult.reason === 'not_configured') {
          setBiometricUnavailable(true);
          setShowBiometric(false);
          biometricBusyRef.current = false;
          return;
        }
        setBiometricPhase('error');
        setBiometricError(optsResult.message);
        biometricBusyRef.current = false;
        return;
      }

      setBiometricPhase('awaiting');
      let assertion;
      try {
        assertion = await startAuthentication({ optionsJSON: optsResult.options });
      } catch (err: any) {
        // User cancelled the native prompt, or the authenticator/device
        // failed — either way, fall back to PIN cleanly rather than
        // showing a broken/stuck prompt.
        setShowBiometric(false);
        biometricBusyRef.current = false;
        return;
      }

      setBiometricPhase('verifying');
      const verifyResult = await verifyAuthentication(assertion);
      if (verifyResult.ok === false) {
        setBiometricPhase('error');
        setBiometricError(verifyResult.message);
        biometricBusyRef.current = false;
        return;
      }

      // Real success: the short-lived unlockToken (not just "no exception")
      // is the actual proof of authentication.
      if (verifyResult.unlockToken) {
        unlockVeilForSession();
        setBiometricPhase('success');
        setTimeout(() => {
          setShowBiometric(false);
          biometricBusyRef.current = false;
          handleSuccess(false); // Biometric always opens the real vault, never decoy
        }, 600);
        return;
      }
      setBiometricPhase('error');
      setBiometricError("Biometric authentication didn't complete. Try your PIN instead.");
      biometricBusyRef.current = false;
    } catch (err) {
      setBiometricPhase('error');
      setBiometricError("Something went wrong reaching biometric unlock. Try your PIN instead.");
      biometricBusyRef.current = false;
    }
  };

  useEffect(() => {
    // Auto-attempt biometric once, after a short delay, exactly like the
    // prior UI's timing — but now this is a real attempt, not a fake
    // overlay: if unsupported or nothing's registered, it resolves
    // silently and the PIN screen is all the user ever sees.
    if (!hasAutoTriedRef.current && attempts === 0 && !lockoutTime) {
      hasAutoTriedRef.current = true;
      const timer = setTimeout(() => {
        startBiometric();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [attempts, lockoutTime]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (lockoutTime > 0) {
      interval = setInterval(() => {
        // Count from the saved end time, so the clock stays right even if
        // the tab was in the background.
        const left = getVeilPinLockout().secondsLeft;
        setLockoutTime(left);
        if (left === 0) setAttempts(0);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [lockoutTime]);

  const handlePinInput = (digit: string) => {
    if (errorState || successState || lockoutTime > 0 || showBiometric) return;

    if (digit === 'del') {
      setPin(prev => prev.slice(0, -1));
    } else if (pin.length < 6) {
      const newPin = pin + digit;
      setPin(newPin);

      if (newPin.length === 6) {
        verifyPin(newPin);
      }
    }
  };

  const verifyPin = async (testPin: string) => {
    const result = await verifyVeilPin(testPin);
    if (result === 'real') {
      unlockVeilForSession();
      handleSuccess(false);
    } else if (result === 'decoy') {
      handleSuccess(true);
    } else {
      handleError();
    }
  };

  const handleSuccess = (isDecoy: boolean) => {
    clearVeilPinFailures();
    setSuccessState(true);
    setTimeout(() => {
      onSuccess(isDecoy);
    }, 800);
  };

  const handleError = () => {
    setErrorState(true);
    const after = recordVeilPinFailure();

    if (after.secondsLeft > 0) {
      setAttempts(VEIL_CONFIG.maxAttempts);
      setTimeout(() => {
        setLockoutTime(after.secondsLeft);
        setPin("");
        setErrorState(false);
        setAttempts(0);
      }, 600);
    } else {
      setAttempts(after.attemptsUsed);
      setTimeout(() => {
        setPin("");
        setErrorState(false);
      }, 600);
    }
  };

  const getAttemptsText = () => {
    if (attempts === 0) return "Enter your Veil PIN";
    const remaining = VEIL_CONFIG.maxAttempts - attempts;
    if (remaining === 1) return "Incorrect PIN. 1 attempt remaining.";
    return `Incorrect PIN. ${remaining} attempts remaining.`;
  };

  const formatLockoutTime = () => {
    const min = Math.floor(lockoutTime / 60).toString().padStart(2, '0');
    const sec = (lockoutTime % 60).toString().padStart(2, '0');
    return `${min}:${sec}`;
  };

  if (lockoutTime > 0) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full h-full flex flex-col items-center justify-center p-6 text-center"
      >
        <motion.div
          animate={{ scale: [1, 1.1, 1] }}
          transition={{ repeat: Infinity, duration: 2 }}
          className="text-5xl mb-6"
        >
          🔴
        </motion.div>
        <h2 className="text-2xl font-bold uppercase tracking-widest text-[#FF3B3B] mb-6">Veil Locked</h2>
        <p className="text-skrim-muted font-mono text-sm mb-8 uppercase tracking-widest leading-relaxed">
          Too many incorrect<br />attempts.
        </p>
        <p className="text-white/60 text-xs uppercase tracking-widest mb-4">Try again in:</p>
        <div className="text-4xl font-mono text-white tracking-[0.2em]">{formatLockoutTime()}</div>
      </motion.div>
    );
  }

  return (
    <motion.div
      key="auth_screen"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, scale: 1.1 }}
      transition={{ duration: 0.6 }}
      className="w-full flex justify-center items-center h-full relative"
    >
      {onCancel && (
        <button
          onClick={onCancel}
          className="absolute top-4 right-4 p-2 text-skrim-muted hover:text-white transition-colors"
        >
          ✕
        </button>
      )}
      <AnimatePresence>
        {showBiometric && (
          <motion.div
            initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
            animate={{ opacity: 1, backdropFilter: "blur(12px)" }}
            exit={{ opacity: 0, backdropFilter: "blur(0px)" }}
            className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-skrim-surface-5/80 px-6"
          >
            <div className="flex flex-col items-center justify-center -mt-20 text-center">
              <div className="relative w-24 h-24 mb-8">
                <Fingerprint className={`w-24 h-24 ${biometricPhase === 'success' ? 'text-veil-green' : biometricPhase === 'error' ? 'text-[#FF3B3B]' : 'text-neon-purple-2/50'}`} strokeWidth={1} />

                {(biometricPhase === 'checking' || biometricPhase === 'awaiting' || biometricPhase === 'verifying') && (
                  <motion.div
                    animate={{ top: ['0%', '100%', '0%'] }}
                    transition={{ duration: 1.5, ease: "linear", repeat: Infinity }}
                    className="absolute left-0 right-0 h-[2px] bg-neon-purple-2 shadow-[0_0_8px_var(--color-neon-purple-2)]"
                  />
                )}
              </div>
              <p className={`font-mono text-sm uppercase tracking-widest ${biometricPhase === 'success' ? 'text-veil-green' : biometricPhase === 'error' ? 'text-[#FF3B3B]' : 'text-white'}`}>
                {biometricPhase === 'success' ? 'Verified'
                  : biometricPhase === 'error' ? 'Biometric Failed'
                  : biometricPhase === 'awaiting' ? 'Waiting for biometric…'
                  : biometricPhase === 'verifying' ? 'Verifying…'
                  : 'Checking…'}
              </p>
              {biometricPhase === 'error' && biometricError && (
                <p className="mt-3 text-[#FF3B3B]/80 text-xs max-w-[240px] leading-relaxed">{biometricError}</p>
              )}
              {biometricPhase === 'success' && (
                 <motion.div
                   initial={{ opacity: 0, scale: 0.5 }}
                   animate={{ opacity: 1, scale: 1 }}
                   className="mt-6 text-2xl"
                 >
                   ✓
                 </motion.div>
              )}
            </div>
            {biometricPhase === 'error' && (
              <button
                onClick={() => setShowBiometric(false)}
                className="absolute bottom-20 px-6 py-2 min-h-11 text-xs uppercase tracking-widest text-skrim-muted hover:text-white"
              >
                Use PIN Instead
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col items-center w-full max-w-[320px]">

        {/* Animated Lock */}
        <motion.div
          animate={
            errorState
              ? { x: [0, -10, 10, -10, 10, 0] }
              : successState
                ? { scale: [1, 1.1, 1] }
                : { y: [0, -4, 0] }
          }
          transition={
            errorState
              ? { duration: 0.4 }
              : successState
                ? { duration: 0.4 }
                : { repeat: Infinity, duration: 3, ease: 'easeInOut' }
          }
          className="mb-6 relative"
        >
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <motion.path
               d="M7 11V7C7 4.23858 9.23858 2 12 2C14.7614 2 17 4.23858 17 7V11"
               stroke={successState ? COLORS.veil.green : errorState ? "#FF3B3B" : "white"}
               strokeWidth="2"
               strokeLinecap="round"
               strokeLinejoin="round"
               animate={successState ? { y: -4 } : { y: 0 }}
               transition={{ duration: 0.3 }}
            />
            <rect x="5" y="11" width="14" height="10" rx="2"
               fill={successState ? "rgba(0,255,100,0.1)" : "rgba(255,255,255,0.05)"}
               stroke={successState ? COLORS.veil.green : errorState ? "#FF3B3B" : "white"}
               strokeWidth="2"
            />
          </svg>
          {successState && (
            <div className="absolute inset-0 bg-veil-green blur-xl opacity-20 rounded-full" />
          )}
        </motion.div>

        <h1 className="text-2xl font-light tracking-[0.3em] uppercase mb-10 text-white">V E I L</h1>

        {/* PIN Dots */}
        <div className="flex flex-col items-center mb-12 h-[48px]">
          <div className="flex gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="relative w-4 h-4 flex items-center justify-center">
                <div className={`absolute inset-0 rounded-full border ${errorState ? 'border-[#FF3B3B]' : 'border-white/30'}`} />
                <AnimatePresence>
                  {(i < pin.length || successState) && (
                    <motion.div
                      initial={{ scale: 0.5, opacity: 0 }}
                      animate={
                        successState
                          ? { scale: [1, 1.3, 1], backgroundColor: COLORS.primary.neonPurpleGradient, opacity: 1 }
                          : errorState
                            ? { backgroundColor: "#FF3B3B", scale: 1, opacity: 1 }
                            : { scale: [1, 1.3, 1], backgroundColor: COLORS.text.primary, opacity: 1 }
                      }
                      exit={{ scale: 0.5, opacity: 0 }}
                      transition={{
                        duration: successState ? 0.4 : 0.2,
                        delay: successState ? i * 0.05 : 0
                      }}
                      className={`absolute inset-0 rounded-full ${successState ? 'shadow-[0_0_12px_var(--color-neon-purple-2)]' : 'shadow-[0_0_8px_white]'}`}
                    />
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>

          <p className={`mt-6 font-mono text-[10px] uppercase tracking-widest min-h-[16px] transition-colors ${
            errorState ? "text-[#FF3B3B]" : attempts === 2 ? "text-[#FF9500]" : "text-skrim-muted"
          }`}>
            {getAttemptsText()}
          </p>
        </div>

        {/* Numpad */}
        <div className="grid grid-cols-3 gap-x-6 gap-y-4 w-full">
          {['1','2','3','4','5','6','7','8','9','','0','del'].map((btn, i) => (
            <div key={i} className="flex justify-center">
              {btn === '' ? (
                <div className="w-[72px] h-[72px]" />
              ) : (
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  aria-label={btn === 'del' ? 'Delete last digit' : `Digit ${btn}`}
                  onClick={() => handlePinInput(btn)}
                  disabled={successState || errorState || lockoutTime > 0}
                  className="w-[72px] h-[72px] rounded-full bg-[rgba(255,255,255,0.06)] border border-[rgba(255,255,255,0.1)] flex items-center justify-center font-mono text-2xl text-white transition-all active:bg-[rgba(255,255,255,0.15)] active:border-neon-purple-2 active:shadow-[0_0_15px_rgba(123,47,247,0.3)] disabled:opacity-50"
                >
                  {btn === 'del' ? '⌫' : btn}
                </motion.button>
              )}
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col items-center gap-6">
          {!biometricUnavailable && (
            <button
              onClick={startBiometric}
              className="flex items-center gap-2 min-h-11 px-3 text-skrim-muted hover:text-white transition-colors text-xs uppercase tracking-widest font-mono"
            >
              <span aria-hidden="true">👁</span> Use Biometric
            </button>
          )}

          {/* Low round 9 (VEL-B10): Forgot PIN used to do nothing. A Veil PIN
              is never sent anywhere it could be recovered from, so the button
              now says that plainly instead of pretending there's a reset. */}
          <button
            onClick={() => setShowForgot((v) => !v)}
            aria-expanded={showForgot}
            className="min-h-11 px-3 text-skrim-muted hover:text-white/80 transition-colors text-xs uppercase tracking-widest font-mono"
          >
            Forgot PIN?
          </button>
          {showForgot && (
            <p role="status" className="max-w-[280px] text-center text-xs leading-relaxed text-white/70">
              Your Veil PIN can't be recovered or reset here, because no one else has a copy of it. If you added a passkey, you can still open Veil with it.
            </p>
          )}
        </div>

      </div>
    </motion.div>
  );
}
