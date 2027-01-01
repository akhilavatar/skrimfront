import { formatClock } from '../lib/timeFormat';
import { VeilIdentitySheet } from './VeilIdentitySheet';
import React, { useState, useEffect, useRef } from 'react';
import { saveVeilSettings } from '../lib/veilSettings';
import { clearAllVeilDataOnServer, getVeilAccount, saveSafetyWipeOnServer } from '../lib/veilAccountApi';
import { clearVeilOnThisDevice, VEIL_WIPE_CHOICES, wipeLabel } from '../lib/veil/safetyWipe';
import { motion, AnimatePresence } from 'motion/react';
import { Shield, Trash2, CheckCircle, Clock, Lock, X, Fingerprint, Plus, AlertTriangle, ChevronLeft } from 'lucide-react';
import { VeilSignal } from './VeilSignalManager';
import { hasVeilDecoyPin, verifyVeilPin, setVeilPin, setVeilDecoyPin } from '../lib/veilLock';
import {
  getRegistrationOptions,
  verifyRegistration,
  listCredentials,
  removeCredential,
  WebauthnCredentialSummary,
} from '../lib/veilWebauthnApi';
import { browserSupportsWebAuthn, startRegistration } from '@simplewebauthn/browser';
import { getPanicLockSettings, updatePanicLockSettings } from '../lib/veilPanicLockApi';
import { PANIC_GESTURE_ID, PANIC_GESTURE_LABEL } from '../lib/veilPanicGesture';
import { detectDeviceMetadata } from '../lib/e2e/deviceRegistration';

interface VeilSettingsProps {
  onClose: () => void;
  /**
   * Round 13 (VEL-B02): opened with the decoy PIN. Then the PIN, decoy,
   * biometric, stealth, signal history and Clear data parts are not shown,
   * and changes only last while this screen is open, so the real Veil and
   * its settings can't be read, changed or wiped from the decoy.
   */
  isDecoyMode?: boolean;
}

export function VeilSettings({ onClose, isDecoyMode = false }: VeilSettingsProps) {
  const [activeScreen, setActiveScreen] = useState<'main' | 'change_pin' | 'decoy_pin' | 'signal_history' | 'clear_data' | 'biometric'>('main');

  // Real Panic Lock settings (skrimchat-signaling's veil_security_settings
  // table) — replaces the prior hardcoded `active={true}` checkmark. Loaded
  // once on mount; a load failure leaves the toggle at its safe default
  // (false/disabled) rather than falsely claiming it's on.
  const [panicLockEnabled, setPanicLockEnabledState] = useState(false);
  const [panicLockBusy, setPanicLockBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const s = await getPanicLockSettings();
        setPanicLockEnabledState(s.enabled);
      } catch (err) {
        console.error('[Veil] Failed to load panic lock settings', err);
      }
    })();
  }, []);

  const handleTogglePanicLock = async () => {
    if (panicLockBusy) return;
    const next = !panicLockEnabled;
    setPanicLockEnabledState(next);
    setPanicLockBusy(true);
    try {
      await updatePanicLockSettings({ enabled: next, gesture: PANIC_GESTURE_ID });
      // Low round 9 (VEL-B17): the open Veil screen starts or stops listening for the gesture.
      try { window.dispatchEvent(new CustomEvent('skrimchat_veil_panic_setting', { detail: { enabled: next } })); } catch { /* not in a browser */ }
    } catch (err) {
      console.error('[Veil] Failed to update panic lock settings', err);
      setPanicLockEnabledState(!next); // rollback on failure
    } finally {
      setPanicLockBusy(false);
    }
  };

  // Real biometric credential count, just for the main row's subtext — the
  // 'biometric' sub-screen below fetches its own fresh, detailed list.
  const [biometricCredentialCount, setBiometricCredentialCount] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const creds = await listCredentials();
        setBiometricCredentialCount(creds.length);
      } catch (err) {
        console.error('[Veil] Failed to load biometric credential count', err);
      }
    })();
  }, []);

  // security.decoyEnabled below is now DERIVED from the real veilLock.ts
  // hash presence (hasVeilDecoyPin()) rather than a separately-tracked
  // flag — the PINs themselves used to live here as PLAINTEXT
  // (security.realPin/decoyPin, defaulting to "111111"/"000000") and were
  // never actually persisted correctly (see the `silentMode` localStorage
  // read/write a few lines below in this file — it's the only real write
  // to 'veil_settings' in this whole component, so realPin/decoyPin/
  // decoyEnabled here never survived a reload in the pre-existing mock).
  // ChangePinScreen/DecoyPinScreen below now call the real, persisted
  // veilLock.ts functions instead.
  const [settings, setSettings] = useState(() => {
    const defaultSettings = {
      security: { decoyEnabled: hasVeilDecoyPin(), biometricEnabled: true },
      autoLock: { onBackground: true, onTabSwitch: true, inactivityMinutes: 5 },
      messages: { defaultDestructTimer: null as string | null, autoCloakOnEntry: false, cloakNewMessages: false, autoRecloakSeconds: 10 },
      signals: { bannersEnabled: true, silentMode: false, closedAppAlerts: false }
    };
    const s = localStorage.getItem('veil_settings');
    if (s) {
      try {
        const parsed = JSON.parse(s);
        return {
          security: { ...defaultSettings.security, ...(parsed.security || {}), decoyEnabled: hasVeilDecoyPin() },
          autoLock: { ...defaultSettings.autoLock, ...(parsed.autoLock || {}) },
          messages: { ...defaultSettings.messages, ...(parsed.messages || {}) },
          signals: { ...defaultSettings.signals, ...(parsed.signals || {}), silentMode: parsed.silentMode ?? defaultSettings.signals.silentMode }
        };
      } catch (e) {
        return defaultSettings;
      }
    }
    return defaultSettings;
  });

  const updateSetting = (category: string, key: string, value: any) => {
    setSettings((prev: any) => ({
      ...prev,
      [category]: { ...prev[category], [key]: value }
    }));
    // Save it — before this, every Veil setting except Silent mode was lost
    // as soon as the settings screen closed.
    if (!isDecoyMode && (category === 'autoLock' || category === 'messages' || category === 'signals')) {
      saveVeilSettings({ [category]: { [key]: value } } as any);
    }
  };

  const [bottomSheet, setBottomSheet] = useState<'inactivity' | 'destruct' | 'recloak' | 'wipe' | null>(null);

  // Connect & Veil round 5: safety wipe (saved on the server, which does the wipe).
  const [wipeDays, setWipeDays] = useState<number | null>(null);
  const [wipeError, setWipeError] = useState<string | null>(null);
  useEffect(() => {
    if (isDecoyMode) return;
    let cancelled = false;
    getVeilAccount().then((a) => { if (!cancelled) setWipeDays(a.wipeAfterDays); }).catch(() => { /* offline */ });
    return () => { cancelled = true; };
  }, [isDecoyMode]);
  const chooseWipe = async (days: number | null) => {
    setBottomSheet(null);
    setWipeError(null);
    if (await saveSafetyWipeOnServer(days)) setWipeDays(days);
    else setWipeError("Couldn't save the safety wipe. Check your connection and try again.");
  };

  const screens = {
    main: <MainSettingsScreen
            settings={settings}
            updateSetting={updateSetting}
            onClose={onClose}
            openScreen={(screen: typeof activeScreen) => { if (!isDecoyMode) setActiveScreen(screen); }}
            openSheet={setBottomSheet}
            isDecoyMode={isDecoyMode}
            panicLockEnabled={panicLockEnabled}
            onTogglePanicLock={handleTogglePanicLock}
            biometricCredentialCount={biometricCredentialCount}
            wipeDays={wipeDays}
            wipeError={wipeError}
          />,
    change_pin: <ChangePinScreen
                  settings={settings}
                  updateSetting={updateSetting}
                  onClose={() => setActiveScreen('main')}
                />,
    decoy_pin: <DecoyPinScreen
                 settings={settings}
                 updateSetting={updateSetting}
                 onClose={() => setActiveScreen('main')}
               />,
    signal_history: <SignalHistoryScreen
                            onClose={() => setActiveScreen('main')}
                          />,
    clear_data: <ClearDataScreen
                  onClose={() => setActiveScreen('main')}
                />,
    stealth: <StealthModeScreen
               onClose={() => setActiveScreen('main')}
             />,
    biometric: <BiometricSettingsScreen
                 onClose={() => setActiveScreen('main')}
                 onCredentialsChanged={(count) => setBiometricCredentialCount(count)}
               />
  };

  return (
    <>
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="absolute inset-0 z-50 bg-[#0A0A10] flex flex-col"
      >
        <AnimatePresence mode="wait">
          <motion.div 
            key={activeScreen}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex-1 flex flex-col h-full bg-[#0A0A10]"
          >
            {screens[activeScreen]}
          </motion.div>
        </AnimatePresence>
      </motion.div>

      <AnimatePresence>
        {bottomSheet === 'inactivity' && (
          <SelectionSheet 
            title="INACTIVITY LOCK TIMER"
            options={[
              { label: '1 minute', value: 1 },
              { label: '2 minutes', value: 2 },
              { label: '5 minutes', value: 5 },
              { label: '10 minutes', value: 10 },
              { label: '30 minutes', value: 30 },
              { label: 'Never', value: null },
            ]}
            currentValue={settings.autoLock.inactivityMinutes}
            onSelect={(val) => { updateSetting('autoLock', 'inactivityMinutes', val); setBottomSheet(null); }}
            onClose={() => setBottomSheet(null)}
          />
        )}
        {bottomSheet === 'destruct' && (
          <SelectionSheet 
            title="DEFAULT DESTRUCT TIMER"
            options={[
              { label: 'No timer', value: null },
              { label: 'After read', value: 'after_read' },
              { label: '5 minutes', value: '5m' },
              { label: '1 hour', value: '1h' },
              { label: '24 hours', value: '24h' },
              { label: '7 days', value: '7d' },
            ]}
            currentValue={settings.messages.defaultDestructTimer}
            onSelect={(val) => { updateSetting('messages', 'defaultDestructTimer', val); setBottomSheet(null); }}
            onClose={() => setBottomSheet(null)}
          />
        )}
        {bottomSheet === 'wipe' && (
          <SelectionSheet
            title="SAFETY WIPE"
            options={VEIL_WIPE_CHOICES.map((c) => ({ label: c.label, value: c.value }))}
            currentValue={wipeDays}
            onSelect={(val) => { void chooseWipe(val as number | null); }}
            onClose={() => setBottomSheet(null)}
          />
        )}
        {bottomSheet === 'recloak' && (
          <SelectionSheet 
            title="AUTO-RECLOAK TIMER"
            options={[
              { label: '5 seconds', value: 5 },
              { label: '10 seconds', value: 10 },
              { label: '30 seconds', value: 30 },
              { label: 'Never', value: null },
            ]}
            currentValue={settings.messages.autoRecloakSeconds}
            onSelect={(val) => { updateSetting('messages', 'autoRecloakSeconds', val); setBottomSheet(null); }}
            onClose={() => setBottomSheet(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

// ==========================================
// MAIN SETTINGS SCREEN
// ==========================================
function MainSettingsScreen({ settings, updateSetting, onClose, openScreen, openSheet, isDecoyMode, panicLockEnabled, onTogglePanicLock, biometricCredentialCount, wipeDays, wipeError }: any) {
  // Connect & Veil round 4: Veil name and avatar.
  const [identityOpen, setIdentityOpen] = useState(false);
  const allShieldsActive = settings.autoLock.onBackground && settings.autoLock.onTabSwitch && settings.autoLock.inactivityMinutes && panicLockEnabled; // Drafts are always non-persisted (see chatLock.ts's own doc comment) — panic lock now reflects the real setting instead of always assuming "on"

  return (
    <div className="flex flex-col h-full bg-[#0A0A10]">
      <div className="flex items-center gap-3 px-4 pt-safe-top h-14 border-b border-[rgba(255,255,255,0.06)] shrink-0">
        <button aria-label="Back" onClick={onClose} className="min-w-11 min-h-11 inline-flex items-center justify-center p-2 -ml-2 text-white/70 hover:text-white transition-colors">
          <ChevronLeft size={24} />
        </button>
        <h1 className="text-white text-[15px] font-medium tracking-wide">VEIL SETTINGS</h1>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar pb-10">

        {!isDecoyMode && (<>
        {/* YOU IN VEIL (round 4) */}
        <SectionHeader title="Y O U   I N   V E I L" />
        <Row label="Veil name and picture" right={<Chevron />} onClick={() => setIdentityOpen(true)} />
        <VeilIdentitySheet isOpen={identityOpen} onClose={() => setIdentityOpen(false)} />

        {/* SECURITY */}
        <SectionHeader title="S E C U R I T Y" />
        <Row label="Change Veil PIN" right={<Chevron />} onClick={() => openScreen('change_pin')} />
        <Row
          label="Set up Decoy PIN"
          subtext={settings.security.decoyEnabled ? "🎭 Active · Tap to change" : undefined}
          right={<Chevron />}
          onClick={() => openScreen('decoy_pin')}
        />
        <Row
          label="Biometric unlock"
          subtext={
            biometricCredentialCount === null
              ? undefined
              : biometricCredentialCount > 0
                ? `✓ ${biometricCredentialCount} device${biometricCredentialCount === 1 ? '' : 's'} registered`
                : "Not set up · Tap to add"
          }
          right={<Chevron />}
          onClick={() => openScreen('biometric')}
        />
        </>)}

        {/* AUTO-LOCK */}
        <SectionHeader title="A U T O - L O C K" />
        <ToggleRow label="Lock on background" value={settings.autoLock.onBackground} onChange={(v) => updateSetting('autoLock', 'onBackground', v)} />
        <ToggleRow label="Lock on tab switch" value={settings.autoLock.onTabSwitch} onChange={(v) => updateSetting('autoLock', 'onTabSwitch', v)} />
        <Row label="Inactivity timer" right={<Value label={settings.autoLock.inactivityMinutes ? `${settings.autoLock.inactivityMinutes}m` : 'OFF'} />} onClick={() => openSheet('inactivity')} />
        {!isDecoyMode && (<>
          <Row label="Safety wipe" right={<Value label={wipeLabel(wipeDays)} />} onClick={() => openSheet('wipe')} />
          <p className="px-4 pt-1 pb-2 text-[11px] text-skrim-muted leading-snug" data-testid="veil-safety-wipe-note">
            If you don't open Veil with your real PIN for this long, Veil is wiped: your Veil chats end for both people, and messages, invites and your Veil PIN are deleted on every phone. The decoy PIN doesn't count as opening.
          </p>
          {wipeError && <p className="px-4 pb-2 text-[12px] text-[#FF3B3B]" role="alert">{wipeError}</p>}
        </>)}

        {/* MESSAGES */}
        <SectionHeader title="M E S S A G E S" />
        <Row label="Default destruct timer" right={<Value label={settings.messages.defaultDestructTimer === 'after_read' ? 'After read' : (settings.messages.defaultDestructTimer || 'OFF')} />} onClick={() => openSheet('destruct')} />
        <ToggleRow label="Auto-cloak on entry" value={settings.messages.autoCloakOnEntry} onChange={(v) => updateSetting('messages', 'autoCloakOnEntry', v)} />
        <ToggleRow label="Cloak new messages" value={settings.messages.cloakNewMessages} onChange={(v) => updateSetting('messages', 'cloakNewMessages', v)} />
        <Row label="Auto-recloak timer" right={<Value label={settings.messages.autoRecloakSeconds ? `${settings.messages.autoRecloakSeconds}s` : 'OFF'} />} onClick={() => openSheet('recloak')} />

        {/* SIGNALS */}
        <SectionHeader title="S I G N A L S" />
        <ToggleRow label="Signal banners" value={settings.signals.bannersEnabled} onChange={(v) => updateSetting('signals', 'bannersEnabled', v)} />
        <ToggleRow label="Silent mode" value={settings.signals.silentMode} onChange={(v) => {
          updateSetting('signals', 'silentMode', v);
          if (isDecoyMode) return;
          // Sync with the event logic using same settings key
          const s = JSON.parse(localStorage.getItem('veil_settings') || '{}');
          s.silentMode = v;
          localStorage.setItem('veil_settings', JSON.stringify(s));
        }} />
        {!isDecoyMode && (<>
          <ToggleRow label="Alerts when the app is closed" value={!!settings.signals.closedAppAlerts} onChange={(v) => updateSetting('signals', 'closedAppAlerts', v)} />
          <p className="px-4 -mt-1 mb-2 text-[11px] text-skrim-muted leading-snug" data-testid="veil-closed-alerts-note">
            The alert only ever says "Skrim". It needs notifications turned on for Skrim in this browser.
          </p>
        </>)}
        {!isDecoyMode && <Row label="Signal history" right={<Chevron />} onClick={() => openScreen('signal_history')} />}

        {/* PRIVACY SHIELD */}
        <SectionHeader title="P R I V A C Y   S H I E L D" />
        <div className="px-4 py-3 mx-4 my-2 mb-4 border border-[rgba(255,255,255,0.06)] rounded-xl bg-[rgba(255,255,255,0.02)]">
          <ShieldRow active={settings.autoLock.onBackground} label="Auto-lock on background" />
          <ShieldRow active={settings.autoLock.onTabSwitch} label="App switcher protected" />
          {!isDecoyMode && <PanicLockShieldRow enabled={panicLockEnabled} onToggle={onTogglePanicLock} />}
          <ShieldRow active={!!settings.autoLock.inactivityMinutes} label={settings.autoLock.inactivityMinutes ? `Inactivity lock: ${settings.autoLock.inactivityMinutes}m` : 'Inactivity lock: off'} />
          <ShieldRow active={true} label="Drafts never saved" />
          <ShieldRow active={true} label="No copy, no forward" />
          <p className="text-[11px] text-skrim-muted mt-2 leading-snug" data-testid="veil-screenshot-note">
            Veil messages can't be copied or forwarded. On the web, a screenshot or another phone's camera can't be stopped.
          </p>
          
          <div className="mt-4 pt-3 border-t border-[rgba(255,255,255,0.06)]">
            {allShieldsActive ? (
              <span className="text-veil-green text-xs font-mono">All shields active 🔒</span>
            ) : (
              <span className="text-[#FF9900] text-xs font-mono">Some shields inactive ⚠️</span>
            )}
          </div>
        </div>

        {!isDecoyMode && (<>
        {/* STEALTH */}
        <SectionHeader title="S T E A L T H" />
        <Row 
          label="Stealth Mode" 
          right={
            <Value 
               label={localStorage.getItem("veil_stealth_enabled") === "true" ? "ON" : "OFF"} 
               className={localStorage.getItem("veil_stealth_enabled") === "true" ? "text-neon-purple" : "text-gray-500"}
            />
          } 
          onClick={() => openScreen('stealth')} 
        />

        {/* DANGER ZONE */}
        <div className="pt-6 pb-2 px-4">
          <span className="text-[#FF3B3B] font-mono text-[11px] uppercase tracking-[0.2em]">D A N G E R   Z O N E</span>
        </div>
        <Row label="Clear all Veil data" onClick={() => openScreen('clear_data')} right={<Chevron />} />
        </>)}

      </div>
    </div>
  );
}

// ==========================================
// SUB SCREENS
// ==========================================

function ChangePinScreen({ settings, updateSetting, onClose }: any) {
  const [step, setStep] = useState(1);
  const [pin, setPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [error, setError] = useState(false);

  const handleKeyPress = async (key: string) => {
    if (error) setError(false);

    if (key === 'del') {
      if (step === 1) setPin(p => p.slice(0, -1));
      else if (step === 2) setNewPin(p => p.slice(0, -1));
      else setPin(p => p.slice(0, -1));
    } else {
      if (step === 1) {
        if (pin.length < 6) {
          const np = pin + key;
          setPin(np);
          if (np.length === 6) {
            const result = await verifyVeilPin(np);
            if (result === 'real') {
              setStep(2);
              setPin("");
            } else {
              setError(true);
              setTimeout(() => { setPin(""); setError(false); }, 500);
            }
          }
        }
      } else if (step === 2) {
        if (newPin.length < 6) {
          const np = newPin + key;
          setNewPin(np);
          if (np.length === 6) {
            setStep(3);
          }
        }
      } else {
        if (pin.length < 6) {
          const np = pin + key;
          setPin(np);
          if (np.length === 6) {
            if (np === newPin) {
              await setVeilPin(np);
              onClose(); // In a real app, maybe show a toast
            } else {
              setError(true);
              setTimeout(() => { setPin(""); setNewPin(""); setStep(2); setError(false); }, 500);
            }
          }
        }
      }
    }
  };

  let title = "Verify current PIN";
  let subtitle = "Enter your current Veil PIN to continue";
  let val_len = pin.length;
  if (step === 2) { title = "Enter new PIN"; subtitle = "Enter your new 6-digit Veil PIN"; val_len = newPin.length; }
  if (step === 3) { title = "Confirm new PIN"; subtitle = "Confirm your new PIN"; val_len = pin.length; }

  return (
    <div className="flex flex-col h-full bg-[#0A0A10]">
      <div className="flex items-center gap-3 px-4 pt-safe-top h-14 shrink-0">
        <button aria-label="Back" onClick={onClose} className="min-w-11 min-h-11 inline-flex items-center justify-center p-2 -ml-2 text-white/70 hover:text-white transition-colors">
          <ChevronLeft size={24} />
        </button>
        <h1 className="text-white text-[15px] font-medium tracking-wide border-b border-transparent">CHANGE PIN</h1>
      </div>

      <div className="flex-1 flex flex-col items-center pt-8">
        <h2 className="text-white text-lg mb-2">{title}</h2>
        <p className={`text-sm ${error ? 'text-[#FF3B3B]' : 'text-skrim-muted'}`}>
          {error ? (step === 1 ? 'Incorrect PIN' : 'PINs do not match') : subtitle}
        </p>

        <motion.div 
          animate={error ? { x: [-10, 10, -10, 10, 0] } : {}}
          transition={{ duration: 0.4 }}
          className="flex justify-center gap-4 mt-8 mb-auto"
        >
          {[...Array(6)].map((_, i) => (
            <div key={i} className={`w-3 h-3 rounded-full border-2 ${i < val_len ? (error ? 'bg-[#FF3B3B] border-[#FF3B3B]' : 'bg-white border-white') : 'border-[#333344]'}`} />
          ))}
        </motion.div>

        <Numpad onKeyPress={handleKeyPress} />
      </div>
    </div>
  );
}

function DecoyPinScreen({ settings, updateSetting, onClose }: any) {
  const [step, setStep] = useState(0); // 0 = intro, 1 = verify real, 2 = new decoy, 3 = confirm decoy
  const [pin, setPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [error, setError] = useState(false);
  const [errMsg, setErrMsg] = useState("");

  const handleKeyPress = async (key: string) => {
    if (error) setError(false);

    if (key === 'del') {
      if (step === 1) setPin(p => p.slice(0, -1));
      else if (step === 2) setNewPin(p => p.slice(0, -1));
      else setPin(p => p.slice(0, -1));
    } else {
      if (step === 1) {
        if (pin.length < 6) {
          const np = pin + key;
          setPin(np);
          if (np.length === 6) {
            const result = await verifyVeilPin(np);
            if (result === 'real') {
              setStep(2);
              setPin("");
            } else {
              setError(true);
              setErrMsg("Incorrect PIN");
              setTimeout(() => { setPin(""); setError(false); }, 500);
            }
          }
        }
      } else if (step === 2) {
        if (newPin.length < 6) {
          const np = newPin + key;
          setNewPin(np);
          if (np.length === 6) {
            const result = await verifyVeilPin(np);
            if (result === 'real') {
              setError(true);
              setErrMsg("Decoy PIN must be different from your real PIN");
              setTimeout(() => { setNewPin(""); setError(false); }, 1000);
            } else {
              setStep(3);
            }
          }
        }
      } else {
        if (pin.length < 6) {
          const np = pin + key;
          setPin(np);
          if (np.length === 6) {
            if (np === newPin) {
              await setVeilDecoyPin(np);
              updateSetting('security', 'decoyEnabled', true);
              onClose();
            } else {
              setError(true);
              setErrMsg("PINs do not match");
              setTimeout(() => { setPin(""); setNewPin(""); setStep(2); setError(false); }, 500);
            }
          }
        }
      }
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0A0A10]">
      <div className="flex items-center gap-3 px-4 pt-safe-top h-14 border-b border-[rgba(255,255,255,0.06)] shrink-0">
        <button aria-label="Back" onClick={onClose} className="min-w-11 min-h-11 inline-flex items-center justify-center p-2 -ml-2 text-white/70 hover:text-white transition-colors">
          <ChevronLeft size={24} />
        </button>
        <h1 className="text-white text-[15px] font-medium tracking-wide">DECOY PIN</h1>
      </div>

      {step === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <span className="text-6xl mb-6">🎭</span>
          <h2 className="text-white text-xl font-medium mb-8">What is a Decoy PIN?</h2>
          <div className="text-skrim-muted space-y-4 text-[15px] max-w-sm mb-12 text-left">
            <p>A second PIN that opens an empty Veil — hiding your real conversations.</p>
            <p className="text-white bg-[rgba(255,255,255,0.05)] p-3 rounded-lg border border-[rgba(255,255,255,0.05)] text-center">
              <span className="text-veil-green">Real PIN</span> → your conversations<br/>
              <span className="text-[#FF9900]">Decoy PIN</span> → empty Veil
            </p>
            <p>If someone forces you to unlock Veil, use the Decoy PIN. They see nothing.</p>
          </div>
          
          <div className="w-full max-w-sm space-y-3">
            <button 
              onClick={() => setStep(1)}
              className="w-full py-4 bg-white text-black font-medium rounded-xl hover:bg-gray-100 transition-colors"
            >
              {settings.security.decoyEnabled ? 'Change Decoy PIN' : 'Set Decoy PIN'}
            </button>
            <button 
              onClick={async () => {
                if (settings.security.decoyEnabled) {
                  await setVeilDecoyPin(null);
                  updateSetting('security', 'decoyEnabled', false);
                  onClose();
                } else {
                  onClose();
                }
              }}
              className={`w-full py-4 font-medium rounded-xl transition-colors ${settings.security.decoyEnabled ? 'text-[#FF3B3B] bg-[#FF3B3B]/10 hover:bg-[#FF3B3B]/20' : 'text-skrim-muted hover:bg-[rgba(255,255,255,0.05)]'}`}
            >
              {settings.security.decoyEnabled ? 'Remove Decoy PIN' : 'I don\'t want a Decoy PIN'}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center pt-8">
           <h2 className="text-white text-lg mb-2">
             {step === 1 ? 'Verify Real PIN' : step === 2 ? 'Enter Decoy PIN' : 'Confirm Decoy PIN'}
           </h2>
           <p className={`text-sm ${error ? 'text-[#FF3B3B]' : 'text-skrim-muted'}`}>
             {error ? errMsg : (step === 1 ? 'Must know real PIN to set decoy' : '⚠️ Must be different from your real PIN')}
           </p>

           <motion.div 
             animate={error ? { x: [-10, 10, -10, 10, 0] } : {}}
             transition={{ duration: 0.4 }}
             className="flex justify-center gap-4 mt-8 mb-auto"
           >
             {[...Array(6)].map((_, i) => (
               <div key={i} className={`w-3 h-3 rounded-full border-2 ${i < (step === 2 ? newPin.length : pin.length) ? (error ? 'bg-[#FF3B3B] border-[#FF3B3B]' : 'bg-[#FF9900] border-[#FF9900]') : 'border-[#333344]'}`} />
             ))}
           </motion.div>

           <Numpad onKeyPress={handleKeyPress} isDecoy={step > 1} />
        </div>
      )}
    </div>
  );
}

function SignalHistoryScreen({ onClose }: any) {
  const [history, setHistory] = useState<VeilSignal[]>([]);

  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem('veil_signals_history') || '[]');
    setHistory(stored);
  }, []);

  const formatTime = (ts: number) => {
    const date = new Date(ts);
    const timeStr = formatClock(date);
    const isToday = new Date().toDateString() === date.toDateString();
    return isToday ? timeStr : `${date.toLocaleDateString([], { weekday: 'short' })} · ${timeStr}`;
  };

  return (
    <div className="flex flex-col h-full bg-[#0A0A10]">
      <div className="flex items-center justify-between px-4 pt-safe-top h-14 border-b border-[rgba(255,255,255,0.06)] shrink-0">
        <div className="flex items-center gap-3">
          <button aria-label="Back" onClick={onClose} className="min-w-11 min-h-11 inline-flex items-center justify-center p-2 -ml-2 text-white/70 hover:text-white transition-colors">
            <ChevronLeft size={24} />
          </button>
          <h1 className="text-white text-[15px] font-medium tracking-wide uppercase">Signal History</h1>
        </div>
        <button aria-label="Delete" onClick={() => {
          setHistory([]);
          localStorage.removeItem('veil_signals_history');
        }} className="p-2 -mr-2 text-skrim-muted hover:text-[#FF3B3B] transition-colors">
          <Trash2 size={18} />
        </button>
      </div>
      
      <div className="flex-1 overflow-y-auto p-4">
        {history.length === 0 ? (
          <div className="text-center text-skrim-muted mt-20">No recent history</div>
        ) : (
          <div className="space-y-4">
            {history.map((n, i) => (
              <div key={i} className="flex justify-between items-center py-2 border-b border-[rgba(255,255,255,0.03)]">
                <span className="text-white text-[15px] flex items-center gap-3">
                  {n.type === 'message' ? <Lock size={14} className="text-skrim-muted" /> : <span className="text-sm">🕶</span>} 
                  {n.type === 'message' ? 'New Veil message' : 'Veil invitation'}
                </span>
                <span className="text-[13px] text-skrim-muted font-mono">
                  {formatTime(n.receivedAt)}
                </span>
              </div>
            ))}
            <div className="pt-8 pb-4 text-center">
              <p className="text-skrim-muted text-[13px]">
                Only timestamps shown.<br/>No senders. No content.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ClearDataScreen({ onClose }: any) {
  const [text, setText] = useState("");
  const [step, setStep] = useState(1);
  const [busy, setBusy] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);

  // Really destroys everything: on your account first (Veil chats ended for
  // both people, invites cancelled, waiting messages, saved PIN/settings),
  // then everything on this phone (messages, PINs, settings, signals).
  const destroyEverything = async () => {
    setBusy(true);
    setClearError(null);
    try {
      await clearAllVeilDataOnServer();
    } catch (err: any) {
      setBusy(false);
      setClearError(err?.message || "Couldn't reach the server. Nothing was deleted — try again.");
      return;
    }
    // Round 5: the same local clear the safety wipe uses.
    await clearVeilOnThisDevice();
    setStep(3);
  };

  useEffect(() => {
    if (step === 3) {
      setTimeout(() => window.location.reload(), 5000);
    }
  }, [step]);

  if (step === 3) {
    return (
      <div className="absolute inset-0 z-[999] bg-black flex items-center justify-center pointer-events-none">
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: [1, 0] }}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="absolute inset-0 bg-white"
        />
        {/* Abstract shatter particles could go here */}
        
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 2 }}
          className="text-center font-mono space-y-4"
        >
          <div className="text-4xl">🕶</div>
          <h1 className="text-white text-xl">Veil Reset.</h1>
          <p className="text-skrim-muted text-sm">Your data has been<br/>permanently destroyed.</p>
        </motion.div>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="absolute inset-0 z-[100] bg-black/95 flex flex-col items-center justify-center p-6 text-center">
         <div className="text-[#FF3B3B] mb-6"><Trash2 size={40} /></div>
         <h1 className="text-white text-xl font-medium mb-4">Last chance.</h1>
         <p className="text-skrim-muted text-[15px] max-w-xs mb-8">
           Everything in Veil will be permanently destroyed.<br/><br/>
           Are you absolutely sure?
         </p>
         
         <div className="w-full max-w-sm space-y-3">
           {clearError && <p className="text-[#FF3B3B] text-sm mb-2">{clearError}</p>}
           <button 
             onClick={destroyEverything}
             disabled={busy}
             className="w-full py-4 bg-[#FF3B3B] text-white font-medium rounded-xl hover:bg-red-600 transition-colors disabled:opacity-60"
           >
             {busy ? 'Destroying…' : 'Yes, destroy everything'}
           </button>
           <button 
             onClick={() => setStep(1)}
             className="w-full py-4 text-skrim-muted hover:bg-[rgba(255,255,255,0.05)] font-medium rounded-xl transition-colors"
           >
             No, keep my data
           </button>
         </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#0A0A10]">
      <div className="flex items-center gap-3 px-4 pt-safe-top h-14 border-b border-[rgba(255,255,255,0.06)] shrink-0">
        <button aria-label="Back" onClick={onClose} className="min-w-11 min-h-11 inline-flex items-center justify-center p-2 -ml-2 text-white/70 hover:text-white transition-colors">
          <ChevronLeft size={24} />
        </button>
        <h1 className="text-[#FF3B3B] text-[15px] font-medium tracking-wide uppercase">Clear Veil Data</h1>
      </div>
      
      <div className="flex-1 overflow-y-auto p-6">
        <div className="flex justify-center mb-6">
          <span className="text-4xl">⚠️</span>
        </div>
        
        <p className="text-white text-[15px] font-medium mb-4 text-center">This will permanently destroy:</p>
        
        <ul className="space-y-3 text-skrim-muted text-[15px] bg-[rgba(255,59,59,0.05)] border border-[#FF3B3B]/10 rounded-xl p-5 mb-8">
          <li>🔥 All Veil conversations</li>
          <li>🔥 All messages (encrypted)</li>
          <li>🔥 All Veil contacts</li>
          <li>🔥 Your Veil PIN</li>
          <li>🔥 Your Decoy PIN</li>
          <li>🔥 All Veil settings</li>
          <li>🔥 Signal history</li>
        </ul>
        
        <p className="text-skrim-muted text-[15px] mb-8 text-center">
          This cannot be undone.<br/>Veil will reset completely.
        </p>

        <div className="w-16 h-px bg-white/10 mx-auto mb-8" />
        
        <p className="text-white text-[15px] font-medium mb-4 text-center">Type DESTROY below to confirm:</p>
        
        <input 
          type="text" 
          value={text} 
          onChange={(e) => setText(e.target.value)}
          placeholder="DESTROY"
          className="w-full bg-[rgba(255,255,255,0.05)] border border-[rgba(255,255,255,0.1)] rounded-xl py-4 px-4 text-center text-white font-mono uppercase tracking-widest outline-none focus:border-[#FF3B3B]/50 transition-colors mb-6"
        />

        <div className="space-y-3">
          <button 
            disabled={text !== 'DESTROY'}
            onClick={() => setStep(2)}
            className={`w-full py-4 text-white font-medium rounded-xl transition-all duration-300 ${text === 'DESTROY' ? 'bg-[#FF3B3B] shadow-[0_0_20px_rgba(255,59,59,0.3)]' : 'bg-[#FF3B3B]/20 text-white/50 cursor-not-allowed'}`}
          >
            🔥 Destroy All Veil Data
          </button>
          <button 
            onClick={onClose}
            className="w-full py-4 text-skrim-muted hover:bg-[rgba(255,255,255,0.05)] font-medium rounded-xl transition-colors"
          >
            Cancel — Keep My Data
          </button>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// BIOMETRIC UNLOCK — real WebAuthn registration + credential management
// ==========================================

function BiometricSettingsScreen({ onClose, onCredentialsChanged }: { onClose: () => void; onCredentialsChanged: (count: number) => void }) {
  const [credentials, setCredentials] = useState<WebauthnCredentialSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [registering, setRegistering] = useState(false);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [registerSuccess, setRegisterSuccess] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const supported = browserSupportsWebAuthn();

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const list = await listCredentials();
      setCredentials(list);
      onCredentialsChanged(list.length);
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to load registered devices.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleRegister = async () => {
    if (!supported || registering) return;
    setRegistering(true);
    setRegisterError(null);
    setRegisterSuccess(false);
    try {
      const optsResult = await getRegistrationOptions();
      if (optsResult.ok === false) {
        setRegisterError(optsResult.message);
        return;
      }
      let attestation;
      try {
        attestation = await startRegistration({ optionsJSON: optsResult.options });
      } catch (err: any) {
        // User cancelled, or the authenticator/browser rejected the
        // ceremony (e.g. this authenticator is already registered) —
        // not a server error, just show a plain message.
        setRegisterError(err?.message || 'Registration was cancelled or not completed.');
        return;
      }
      const deviceLabel = detectDeviceMetadata().deviceName;
      const verifyResult = await verifyRegistration(attestation, deviceLabel);
      if (verifyResult.ok === false) {
        setRegisterError(verifyResult.message);
        return;
      }
      setRegisterSuccess(true);
      setTimeout(() => setRegisterSuccess(false), 3000);
      await load();
    } catch (err: any) {
      setRegisterError(err?.message || 'Something went wrong registering this device.');
    } finally {
      setRegistering(false);
    }
  };

  const handleRemove = async (id: string) => {
    setRemovingId(id);
    try {
      const result = await removeCredential(id);
      if (result.ok === false) {
        setLoadError(result.message);
        return;
      }
      const next = credentials.filter(c => c.id !== id);
      setCredentials(next);
      onCredentialsChanged(next.length);
    } catch (err: any) {
      setLoadError(err?.message || 'Failed to remove device.');
    } finally {
      setRemovingId(null);
    }
  };

  const formatDate = (iso: string | null) => {
    if (!iso) return 'Never';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Unknown';
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  };

  return (
    <div className="flex flex-col h-full bg-[#0A0A10]">
      <div className="flex items-center gap-3 px-4 pt-safe-top h-14 border-b border-[rgba(255,255,255,0.06)] shrink-0">
        <button aria-label="Back" onClick={onClose} className="min-w-11 min-h-11 inline-flex items-center justify-center p-2 -ml-2 text-white/70 hover:text-white transition-colors">
          <ChevronLeft size={24} />
        </button>
        <h1 className="text-white text-[15px] font-medium tracking-wide">BIOMETRIC UNLOCK</h1>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar p-4">
        {!supported && (
          <div className="flex items-start gap-3 p-4 mb-4 rounded-xl bg-[rgba(255,153,0,0.06)] border border-[rgba(255,153,0,0.2)]">
            <AlertTriangle size={16} className="text-[#FF9900] shrink-0 mt-0.5" />
            <p className="text-[#FF9900] text-[13px] leading-relaxed">
              This browser/device doesn't support biometric unlock (WebAuthn). Your Veil PIN will always work as your unlock method.
            </p>
          </div>
        )}

        {supported && (
          <div className="mb-6">
            <button
              onClick={handleRegister}
              disabled={registering}
              className="w-full flex items-center justify-center gap-2 py-4 bg-[rgba(123,47,247,0.15)] hover:bg-[rgba(123,47,247,0.25)] border border-neon-purple-2/40 rounded-xl text-[#b382fc] font-medium uppercase tracking-widest text-sm transition-colors disabled:opacity-60"
            >
              <Fingerprint size={18} />
              {registering ? 'Waiting for biometric…' : 'Set up biometric unlock'}
            </button>
            {registerError && (
              <p className="text-[#FF3B3B] text-[13px] mt-3 text-center leading-relaxed">{registerError}</p>
            )}
            {registerSuccess && (
              <p className="text-veil-green text-[13px] mt-3 text-center">✓ Device registered</p>
            )}
          </div>
        )}

        <div className="flex items-center justify-between mb-3">
          <span className="text-skrim-muted font-mono text-[11px] uppercase tracking-[0.2em]">Registered devices</span>
        </div>

        {loadError && (
          <p className="text-[#FF3B3B] text-[13px] mb-3">{loadError}</p>
        )}

        {loading ? (
          <p className="text-skrim-muted text-sm text-center py-8">Loading…</p>
        ) : credentials.length === 0 ? (
          <p className="text-skrim-muted text-sm text-center py-8">No biometric devices registered yet.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {credentials.map(cred => (
              <div key={cred.id} className="flex items-center gap-3 p-4 rounded-xl border border-[rgba(255,255,255,0.08)] bg-[rgba(255,255,255,0.02)]">
                <div className="w-10 h-10 rounded-full bg-[rgba(255,255,255,0.06)] flex items-center justify-center shrink-0">
                  <Fingerprint size={18} className="text-white/70" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white text-[14px] font-medium truncate">{cred.deviceLabel || 'Unnamed device'}</p>
                  <p className="text-skrim-muted text-[11px] mt-0.5">
                    Added {formatDate(cred.createdAt)} · Last used {formatDate(cred.lastUsedAt)}
                  </p>
                </div>
                <button
                  onClick={() => handleRemove(cred.id)}
                  disabled={removingId === cred.id}
                  className="p-2 text-skrim-muted hover:text-[#FF3B3B] transition-colors shrink-0 disabled:opacity-50"
                  aria-label="Remove device"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ==========================================
// HELPERS
// ==========================================

function SectionHeader({ title }: { title: string }) {
  return (
    <div className="pt-6 pb-2 px-4">
      <span className="text-skrim-muted font-mono text-[11px] uppercase tracking-[0.2em]">{title}</span>
    </div>
  );
}

function Row({ label, right, onClick, subtext }: any) {
  return (
    <button 
      onClick={onClick}
      className="w-full flex flex-col justify-center px-4 py-3.5 hover:bg-[rgba(255,255,255,0.08)] active:bg-[rgba(255,255,255,0.1)] transition-colors border-b border-[rgba(255,255,255,0.06)] text-left"
    >
      <div className="w-full flex items-center justify-between">
        <span className="text-white text-[15px]">{label}</span>
        {right}
      </div>
      {subtext && (
        <span className="text-[#FF9900] text-[13px] mt-0.5">{subtext}</span>
      )}
    </button>
  );
}

function ToggleRow({ label, value, onChange }: any) {
  return (
    <div className="w-full flex items-center justify-between px-4 py-3.5 border-b border-[rgba(255,255,255,0.06)]">
      <span className="text-white text-[15px]">{label}</span>
      <Toggle isOn={value} label={label} onToggle={() => onChange(!value)} />
    </div>
  );
}

function ShieldRow({ active, label }: { active: boolean, label: string }) {
  return (
    <div className="flex items-center gap-3 py-1.5">
      {active ? (
        <CheckCircle size={16} className="text-veil-green shrink-0" />
      ) : (
        <span className="text-[#FF9900] text-sm shrink-0">⚠️</span>
      )}
      <span className={`text-[14px] ${active ? 'text-white' : 'text-skrim-muted'}`}>{label}</span>
    </div>
  );
}

// Real, interactive replacement for the old hardcoded `active={true}`
// ShieldRow — wired to real GET/PATCH /veil/panic-lock-settings (see
// veilPanicLockApi.ts). Shows the actual configured gesture so the feature
// is discoverable, not a hidden secret.
function PanicLockShieldRow({ enabled, onToggle }: { enabled: boolean; onToggle: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div className="flex items-center gap-3 min-w-0">
        {enabled ? (
          <CheckCircle size={16} className="text-veil-green shrink-0" />
        ) : (
          <span className="text-[#FF9900] text-sm shrink-0">⚠️</span>
        )}
        <div className="flex flex-col min-w-0">
          <span className={`text-[14px] ${enabled ? 'text-white' : 'text-skrim-muted'}`}>Panic lock {enabled ? 'on' : 'off'}</span>
          <span className="text-skrim-muted/70 text-xs font-mono truncate">{PANIC_GESTURE_LABEL}</span>
        </div>
      </div>
      <Toggle isOn={enabled} label="Panic lock" onToggle={onToggle} />
    </div>
  );
}

function Chevron() {
  return <span className="text-skrim-muted text-lg leading-none">›</span>;
}

function Value({ label, className = "text-skrim-muted" }: { label: string, className?: string }) {
  return <div className="flex items-center gap-2"><span className={`${className} text-[15px]`}>{label}</span><Chevron /></div>;
}

// Low round 9 (VEL-B09): a real switch for screen readers, with a 44px tap area around the track.
function Toggle({ isOn, onToggle, label }: { isOn: boolean; onToggle: () => void; label?: string }) {
  return (
    <button
      role="switch"
      aria-checked={isOn}
      aria-label={label}
      onClick={onToggle}
      className="min-h-11 min-w-11 flex items-center justify-center shrink-0"
    >
     <span className={`w-11 h-6 rounded-full relative shrink-0 transition-colors duration-200 ${isOn ? 'bg-neon-purple-2' : 'bg-[rgba(255,255,255,0.12)]'}`}>
      <motion.span 
        animate={{ x: isOn ? 22 : 2 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
        className={`block w-5 h-5 rounded-full absolute top-[2px] shadow-sm ${isOn ? 'bg-white' : 'bg-skrim-surface-2'}`}
      />
     </span>
    </button>
  );
}

function SelectionSheet({ title, options, currentValue, onSelect, onClose }: any) {
  return (
    <>
      <motion.div 
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <motion.div 
        initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="sheet-panel w-full fixed bottom-0 left-0 right-0 z-[110] bg-skrim-surface-3 border-t border-[rgba(255,255,255,0.08)] rounded-t-3xl pt-5 pb-safe-bottom"
      >
        <div className="flex items-center justify-between px-5 mb-4 border-b border-[rgba(255,255,255,0.05)] pb-4">
          <span className="text-skrim-muted font-mono text-[11px] tracking-widest uppercase">{title}</span>
          <button aria-label="Close" onClick={onClose} className="p-1 -mr-2 text-skrim-muted hover:text-white bg-[rgba(255,255,255,0.05)] rounded-full shrink-0">
            <X size={16} />
          </button>
        </div>
        <div className="px-2 pb-6">
          {options.map((opt: any) => (
            <button 
              key={opt.label}
              onClick={() => onSelect(opt.value)}
              className="w-full flex items-center gap-3 p-4 hover:bg-[rgba(255,255,255,0.05)] rounded-xl transition-colors text-left"
            >
              <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${currentValue === opt.value ? 'border-neon-purple-2' : 'border-[#444455]'}`}>
                 {currentValue === opt.value && <div className="w-3 h-3 rounded-full bg-neon-purple-2" />}
              </div>
              <span className="text-white text-[16px]">{opt.label}</span>
            </button>
          ))}
        </div>
      </motion.div>
    </>
  );
}

function Numpad({ onKeyPress, isDecoy = false }: { onKeyPress: (key: string) => void, isDecoy?: boolean }) {
  const keys = ['1','2','3','4','5','6','7','8','9','','0','del'];
  return (
    <div className="w-full max-w-[300px] grid grid-cols-3 gap-x-6 gap-y-4 px-6 pb-12 mt-auto">
      {keys.map((key, i) => (
        <div key={i} className="flex justify-center aspect-square">
          {key === '' ? null : (
            <button
              onClick={() => onKeyPress(key)}
              className={`w-16 h-16 rounded-full flex items-center justify-center transition-colors
                ${key === 'del' ? 'text-xl' : 'text-3xl font-light'}
                ${isDecoy ? 'bg-[rgba(255,153,0,0.06)] hover:bg-[rgba(255,153,0,0.12)] text-[#FF9900]' : 'bg-[rgba(255,255,255,0.05)] hover:bg-[rgba(255,255,255,0.1)] text-white'}
              `}
            >
              {key === 'del' ? '⌫' : key}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function StealthModeScreen({ onClose }: { onClose: () => void }) {
  const [stealthEnabled, setStealthEnabled] = useState(
    localStorage.getItem("veil_stealth_enabled") === "true"
  );
  const [showConfirmSheet, setShowConfirmSheet] = useState(false);
  const [taps, setTaps] = useState(0);

  const toggleStealth = (newValue: boolean) => {
    if (newValue) {
      setShowConfirmSheet(true);
    } else {
      localStorage.setItem("veil_stealth_enabled", "false");
      setStealthEnabled(false);
      window.dispatchEvent(
        new CustomEvent("veil_stealth_toggled", { detail: { enabled: false } })
      );
    }
  };

  const handleConfirmOn = () => {
    localStorage.setItem("veil_stealth_enabled", "true");
    setStealthEnabled(true);
    setShowConfirmSheet(false);
    window.dispatchEvent(
      new CustomEvent("veil_stealth_toggled", { detail: { enabled: true } })
    );
  };

  const currentThemeClasses = stealthEnabled 
     ? "bg-[rgba(176,38,255,0.1)] text-neon-purple border-neon-purple/30" 
     : "bg-white/5 text-gray-500 border-white/10";

  return (
    <div className="flex flex-col h-full bg-[#0A0A10] z-[60]">
      <div className="flex items-center gap-3 px-4 pt-safe-top h-14 border-b border-[rgba(255,255,255,0.06)] shrink-0">
        <button aria-label="Back" onClick={onClose} className="min-w-11 min-h-11 inline-flex items-center justify-center p-2 -ml-2 text-white/70 hover:text-white transition-colors">
          <ChevronLeft size={24} />
        </button>
        <h1 className="text-white text-[15px] font-medium tracking-wide">STEALTH MODE</h1>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pt-6 pb-24">
        <div className="flex flex-col items-center justify-center py-6 mb-8">
           <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-4 border ${currentThemeClasses}`}>
              <span className="text-4xl">🕶️</span>
           </div>
           <h2 className="text-xl font-bold text-white mb-2">Total Invisibility</h2>
           <p className="text-sm text-skrim-muted text-center max-w-[280px]">
             Hide the Veil tab completely. Access your private messages via a secret triple tap gesture on your profile avatar.
           </p>
        </div>

        <div className="flex items-center justify-between p-4 bg-[rgba(255,255,255,0.02)] border border-[rgba(255,255,255,0.06)] rounded-xl">
           <div className="flex flex-col">
              <span className="text-white font-medium text-lg">Stealth Mode</span>
              <span className={`text-[11px] font-mono tracking-widest ${stealthEnabled ? 'text-neon-purple' : 'text-skrim-muted'}`}>
                {stealthEnabled ? 'ACTIVE (TRIPLE TAP 👤 TO REVEAL)' : 'CURRENTLY DISABLED'}
              </span>
           </div>
           
           <button 
             onClick={() => toggleStealth(!stealthEnabled)}
             className={`w-14 h-8 rounded-full relative p-1 transition-colors ${stealthEnabled ? 'bg-neon-purple-2' : 'bg-[rgba(255,255,255,0.1)]'}`}
           >
             <motion.div 
               animate={{ x: stealthEnabled ? 24 : 0 }}
               transition={{ type: "spring", stiffness: 500, damping: 30 }}
               className="w-6 h-6 rounded-full bg-white shadow-sm"
             />
           </button>
        </div>

        {stealthEnabled && (
           <div className="mt-6 p-4 rounded-xl bg-[rgba(176,38,255,0.05)] border border-[rgba(176,38,255,0.2)]">
             <div className="flex gap-3 mt-1 text-[#b382fc] text-xs leading-relaxed">
               <span className="text-lg">💡</span>
               <p>
                 To open Veil, go to Pulse and triple-tap your profile picture in the top right.
               </p>
             </div>
           </div>
        )}
      </div>

      <AnimatePresence>
        {showConfirmSheet && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm"
              onClick={() => setShowConfirmSheet(false)}
            />
            <motion.div 
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed bottom-0 left-0 right-0 z-[110] bg-skrim-surface-3 border-t border-[rgba(255,255,255,0.08)] rounded-t-[32px] pt-8 px-6 pb-safe-bottom"
            >
               <h3 className="text-2xl font-black text-white text-center mb-2 tracking-tight">Practice Gesture</h3>
               <p className="text-sm text-skrim-muted text-center max-w-[280px] mx-auto mb-8">
                 Triple tap the avatar below exactly as you would to access Stealth Mode.
               </p>
               
               <div className="flex justify-center mb-10">
                 <div className="relative">
                   <button 
                     className="w-20 h-20 rounded-full border-2 border-white/20 hover:border-white/40 transition active:scale-95 bg-[rgba(255,255,255,0.05)] flex items-center justify-center shadow-lg"
                     onClick={() => setTaps(t => t + 1)}
                   >
                     <span className="text-4xl">👤</span>
                   </button>
                   {taps > 0 && taps < 3 && (
                     <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-neon-purple text-white flex items-center justify-center font-bold font-mono animate-[scaleIn_0.2s_ease-out]">
                       {taps}
                     </div>
                   )}
                   {taps >= 3 && (
                     <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-veil-green text-black flex items-center justify-center font-bold font-mono animate-[scaleIn_0.2s_ease-out]">
                       ✓
                     </div>
                   )}
                 </div>
               </div>

               <div className="pb-6">
                 {taps >= 3 ? (
                   <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                     <button 
                       onClick={handleConfirmOn}
                       className="w-full bg-gradient-to-r from-neon-purple to-neon-purple-2 text-white font-bold h-12 rounded-xl text-sm tracking-wide shadow-[0_0_20px_rgba(176,38,255,0.3)] hover:shadow-[0_0_30px_rgba(176,38,255,0.5)] transition"
                     >
                       Enable Stealth Mode
                     </button>
                   </motion.div>
                 ) : (
                   <div className="w-full bg-[rgba(255,255,255,0.05)] text-[#555566] font-bold h-12 flex items-center justify-center rounded-xl text-sm tracking-wide border border-[rgba(255,255,255,0.02)]">
                     Triple tap to unlock
                   </div>
                 )}
               </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
