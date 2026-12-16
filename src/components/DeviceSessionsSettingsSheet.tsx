import { friendlyDeviceName } from '../lib/deviceName';
import { useEffect, useState } from 'react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { motion, AnimatePresence } from 'motion/react';
import { X, Smartphone, Laptop, Monitor, Tablet, ShieldCheck, AlertTriangle, RotateCw, Fingerprint, Plus, Trash2, KeyRound, Copy, Check, QrCode, ChevronLeft } from 'lucide-react';
import { listMyDevices, revokeDevice, getMyDeviceId, DeviceRecord } from '../lib/e2e/deviceDirectory';
import { checkForNewDevices } from '../lib/e2e/deviceSessionWatcher';
import { enrollPasskey, listPasskeys, deletePasskey, PasskeyDescriptor } from '../lib/auth/passkeys';
import { isWebAuthnSupported } from '../lib/auth/webauthnClient';
import { generateBackupCodes, getBackupCodeStatus, BackupCodeStatus } from '../lib/auth/backupCodes';
import { QrLoginShowSheet } from './QrLoginShowSheet';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onBack?: () => void;
}

function deviceIcon(deviceType: string) {
  const t = deviceType.toLowerCase();
  if (t.includes('mobile') || t.includes('phone')) return Smartphone;
  if (t.includes('tablet')) return Tablet;
  if (t.includes('laptop')) return Laptop;
  return Monitor;
}

function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return 'Unknown';
  const diffMs = Date.now() - then;
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function DeviceSessionsSettingsSheet({ isOpen, onClose, onBack }: Props) {
  // Round 14 (IDN-B23): Esc goes back, the same as the header button.
  useEscapeKey(isOpen, () => (onBack ?? onClose)());
  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [myDeviceId, setMyDeviceId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const passkeySupported = isWebAuthnSupported();
  const [passkeys, setPasskeys] = useState<PasskeyDescriptor[]>([]);
  const [passkeysLoading, setPasskeysLoading] = useState(false);
  const [passkeysError, setPasskeysError] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [confirmingPasskeyId, setConfirmingPasskeyId] = useState<string | null>(null);
  const [deletingPasskeyId, setDeletingPasskeyId] = useState<string | null>(null);

  const [showQrLoginSheet, setShowQrLoginSheet] = useState(false);

  const [backupStatus, setBackupStatus] = useState<BackupCodeStatus | null>(null);
  const [backupLoading, setBackupLoading] = useState(false);
  const [backupError, setBackupError] = useState('');
  const [generatingCodes, setGeneratingCodes] = useState(false);
  const [confirmingRegenerate, setConfirmingRegenerate] = useState(false);
  const [revealedCodes, setRevealedCodes] = useState<string[] | null>(null);
  const [codesCopied, setCodesCopied] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [id, list] = await Promise.all([getMyDeviceId(), listMyDevices()]);
      setMyDeviceId(id);
      setDevices(list);
      void checkForNewDevices();
    } catch (e: any) {
      setError(e?.message || 'Failed to load devices');
    } finally {
      setLoading(false);
    }
  };

  const loadPasskeys = async () => {
    if (!passkeySupported) return;
    setPasskeysLoading(true);
    setPasskeysError('');
    try {
      setPasskeys(await listPasskeys());
    } catch (e: any) {
      setPasskeysError(e?.message || 'Failed to load passkeys');
    } finally {
      setPasskeysLoading(false);
    }
  };

  const loadBackupStatus = async () => {
    setBackupLoading(true);
    setBackupError('');
    try {
      setBackupStatus(await getBackupCodeStatus());
    } catch (e: any) {
      setBackupError(e?.message || 'Failed to load backup code status');
    } finally {
      setBackupLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      load();
      loadPasskeys();
      loadBackupStatus();
      setConfirmingId(null);
      setConfirmingPasskeyId(null);
      setConfirmingRegenerate(false);
    }
  }, [isOpen]);

  const handleGenerateBackupCodes = async () => {
    setGeneratingCodes(true);
    setBackupError('');
    try {
      const codes = await generateBackupCodes();
      setRevealedCodes(codes);
      setCodesCopied(false);
      await loadBackupStatus();
    } catch (e: any) {
      setBackupError(e?.message || 'Failed to generate backup codes');
    } finally {
      setGeneratingCodes(false);
      setConfirmingRegenerate(false);
    }
  };

  const handleCopyBackupCodes = async () => {
    if (!revealedCodes) return;
    try {
      await navigator.clipboard.writeText(revealedCodes.join('\n'));
      setCodesCopied(true);
      setTimeout(() => setCodesCopied(false), 2000);
    } catch {
      // Clipboard access can fail (permissions, insecure context) — the
      // codes are still fully visible on screen either way, so this isn't
      // a blocking failure, just a missed convenience.
    }
  };

  const handleEnrollPasskey = async () => {
    setEnrolling(true);
    setPasskeysError('');
    try {
      await enrollPasskey();
      showToast('Passkey added.');
      await loadPasskeys();
    } catch (e: any) {
      setPasskeysError(e?.message || 'Failed to add passkey');
    } finally {
      setEnrolling(false);
    }
  };

  const handleDeletePasskey = async (credentialId: string) => {
    setDeletingPasskeyId(credentialId);
    try {
      await deletePasskey(credentialId);
      setPasskeys(prev => prev.filter(p => p.credentialId !== credentialId));
      showToast('Passkey removed.');
    } catch (e: any) {
      showToast(e?.message || 'Failed to remove passkey');
    } finally {
      setDeletingPasskeyId(null);
      setConfirmingPasskeyId(null);
    }
  };

  const handleRevoke = async (deviceId: string) => {
    setRevokingId(deviceId);
    try {
      await revokeDevice(deviceId, 'Revoked from Devices & Sessions');
      setDevices(prev => prev.map(d => d.deviceId === deviceId ? { ...d, status: 'revoked' } : d));
      showToast('Device revoked — it will stop receiving new messages. If it’s still online, it may take a while to fully disconnect.');
    } catch (e: any) {
      showToast(e?.message || 'Failed to revoke device');
    } finally {
      setRevokingId(null);
      setConfirmingId(null);
    }
  };

  const thisDevice = devices.find(d => d.deviceId === myDeviceId);
  const [showRevoked, setShowRevoked] = useState(false);
  const revokedCount = devices.filter(d => d.deviceId !== myDeviceId && d.status !== 'active').length;
  // TRM-B43: signed-out (revoked) devices are tucked away so the list shows
  // the sessions that matter; one tap shows them again.
  const otherDevices = devices
    .filter(d => d.deviceId !== myDeviceId)
    .filter(d => showRevoked || d.status === 'active')
    .sort((a, b) => new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime());

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-[200] backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            role="dialog" aria-modal="true" aria-label="Devices and sessions"
            className="sheet-panel w-full fixed bottom-0 left-0 right-0 max-h-[85vh] bg-[#0A0A0A]/95 backdrop-blur-xl rounded-t-3xl z-[201] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)] border-t border-white/10 overflow-hidden"
          >
            <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto my-4 shrink-0" />
            <div className="px-6 flex items-center gap-3 pb-4 shrink-0 border-b border-white/5">
              {onBack && (
                <button
                  onClick={onBack}
                  aria-label="Back to settings"
                  className="w-11 h-11 -ml-2 flex items-center justify-center hover:bg-white/10 rounded-full transition-colors text-white/70"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              )}
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-neon-blue" /> Devices &amp; Sessions
              </h2>
              <button
                onClick={() => load()}
                className="ml-auto w-11 h-11 flex items-center justify-center hover:bg-white/10 rounded-full transition-colors text-white/70"
                disabled={loading}
                aria-label="Refresh"
              >
                <RotateCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
              <button onClick={onClose} aria-label="Close" className="w-11 h-11 flex items-center justify-center hover:bg-white/10 rounded-full transition-colors text-white/70">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-5 overflow-y-auto pb-12">
              {toast && (
                <div className="p-3 bg-neon-blue/10 border border-neon-blue/20 rounded-2xl text-xs text-neon-blue font-medium leading-relaxed">
                  {toast}
                </div>
              )}

              {error && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
                  <p className="text-sm text-red-300">{error}</p>
                </div>
              )}

              {loading && devices.length === 0 && !error && (
                <p className="text-sm text-white/50 text-center py-8">Loading devices…</p>
              )}

              {!loading && devices.length === 0 && !error && (
                <p className="text-sm text-white/50 text-center py-8">
                  No devices found. If you just signed in, this may mean device registration hasn’t completed yet.
                </p>
              )}

              {thisDevice && (
                <div>
                  <p className="text-sm font-bold text-white tracking-wide mb-3">This Device</p>
                  <DeviceRow device={thisDevice} isThisDevice />
                </div>
              )}

              {otherDevices.length > 0 && (
                <div>
                  <p className="text-sm font-bold text-white tracking-wide mb-3">Other Sessions</p>
                  <div className="flex flex-col gap-2">
                    {otherDevices.map(device => (
                      <DeviceRow
                        key={device.deviceId}
                        device={device}
                        isThisDevice={false}
                        isConfirming={confirmingId === device.deviceId}
                        isRevoking={revokingId === device.deviceId}
                        onRequestRevoke={() => setConfirmingId(device.deviceId)}
                        onCancelRevoke={() => setConfirmingId(null)}
                        onConfirmRevoke={() => handleRevoke(device.deviceId)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {revokedCount > 0 && (
                <button
                  onClick={() => setShowRevoked(v => !v)}
                  aria-expanded={showRevoked}
                  className="min-h-11 px-4 self-start rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-white/70 hover:bg-white/10"
                >
                  {showRevoked ? 'Hide signed-out devices' : `Show ${revokedCount} signed-out device${revokedCount === 1 ? '' : 's'}`}
                </button>
              )}

              <div className="p-4 bg-neon-purple/10 border border-neon-purple/20 rounded-2xl">
                <p className="text-xs text-purple-100 font-medium leading-relaxed">
                  💡 Revoking a device signs it out straight away and stops it from receiving new messages.
                </p>
              </div>

              <div className="pt-2 border-t border-white/5">
                <div className="flex items-center justify-between mb-3 mt-4">
                  <p className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-neon-purple" /> Log In a New Device
                  </p>
                  <button
                    onClick={() => setShowQrLoginSheet(true)}
                    className="flex items-center gap-1 min-h-11 px-4 bg-neon-purple/10 hover:bg-neon-purple/20 border border-neon-purple/30 rounded-xl text-xs font-bold text-neon-purple transition-colors"
                  >
                    <QrCode className="w-3.5 h-3.5" /> Show QR Code
                  </button>
                </div>
                <p className="text-sm text-white/50 py-1">
                  Show a QR code here, then scan it from a new device's sign-in screen to sign it in without typing a password.
                </p>
              </div>

              <div className="pt-2 border-t border-white/5">
                <div className="flex items-center justify-between mb-3 mt-4">
                  <p className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
                    <Fingerprint className="w-4 h-4 text-neon-blue" /> Passkeys
                  </p>
                  {passkeySupported && (
                    <button
                      onClick={handleEnrollPasskey}
                      disabled={enrolling}
                      className="flex items-center gap-1 min-h-11 px-4 bg-neon-blue/10 hover:bg-neon-blue/20 border border-neon-blue/30 rounded-xl text-xs font-bold text-neon-blue transition-colors disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" /> {enrolling ? 'Adding…' : 'Add Passkey'}
                    </button>
                  )}
                </div>

                {!passkeySupported && (
                  <p className="text-sm text-white/50 py-4">
                    This browser doesn't support passkeys (WebAuthn). Try a recent version of Chrome, Edge, Safari, or Firefox.
                  </p>
                )}

                {passkeySupported && passkeysError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-3 mb-3">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                    <p className="text-xs text-red-300">{passkeysError}</p>
                  </div>
                )}

                {passkeySupported && passkeysLoading && passkeys.length === 0 && !passkeysError && (
                  <p className="text-sm text-white/50 text-center py-6">Loading passkeys…</p>
                )}

                {passkeySupported && !passkeysLoading && passkeys.length === 0 && !passkeysError && (
                  <p className="text-sm text-white/50 py-4">
                    No passkeys yet. Add one to sign in without a password using your device's fingerprint, face, or a security key.
                  </p>
                )}

                {passkeySupported && passkeys.length > 0 && (
                  <div className="flex flex-col gap-2">
                    {passkeys.map(pk => (
                      <div key={pk.credentialId} className="flex items-center gap-4 p-4 rounded-2xl border border-white/10 bg-white/5">
                        <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                          <Fingerprint className="w-5 h-5 text-white/70" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-white truncate">{pk.friendlyName}</p>
                          <p className="text-white/50 text-xs mt-0.5 truncate">
                            {pk.authenticatorAttachment || 'Unknown type'} · Added {formatRelativeTime(pk.createdAt.toISOString())}
                          </p>
                        </div>
                        {confirmingPasskeyId === pk.credentialId ? (
                          <div className="flex flex-col gap-1.5 shrink-0">
                            <button
                              onClick={() => handleDeletePasskey(pk.credentialId)}
                              disabled={deletingPasskeyId === pk.credentialId}
                              className="min-h-11 px-3 bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 rounded-xl text-xs font-bold text-red-300 transition-colors disabled:opacity-50"
                            >
                              {deletingPasskeyId === pk.credentialId ? 'Removing…' : 'Confirm'}
                            </button>
                            <button
                              onClick={() => setConfirmingPasskeyId(null)}
                              disabled={deletingPasskeyId === pk.credentialId}
                              className="min-h-11 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs text-gray-300 transition-colors"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setConfirmingPasskeyId(pk.credentialId)}
                            className="w-11 h-11 flex items-center justify-center bg-white/5 hover:bg-red-500/10 border border-white/10 hover:border-red-500/30 rounded-xl text-gray-400 hover:text-red-300 transition-colors shrink-0"
                            aria-label="Remove passkey"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-white/5">
                <div className="flex items-center justify-between mb-3 mt-4">
                  <p className="text-sm font-bold text-white tracking-wide flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-neon-purple" /> Backup Codes
                  </p>
                  <button
                    onClick={() => {
                      if (backupStatus && backupStatus.totalGenerated > 0 && !confirmingRegenerate) {
                        setConfirmingRegenerate(true);
                        return;
                      }
                      handleGenerateBackupCodes();
                    }}
                    disabled={generatingCodes}
                    className="flex items-center gap-1 min-h-11 px-4 bg-neon-purple/10 hover:bg-neon-purple/20 border border-neon-purple/30 rounded-xl text-xs font-bold text-neon-purple transition-colors disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {generatingCodes
                      ? 'Generating…'
                      : backupStatus && backupStatus.totalGenerated > 0
                      ? 'Regenerate'
                      : 'Generate Codes'}
                  </button>
                </div>

                {confirmingRegenerate && (
                  <div className="p-3 bg-orange-500/10 border border-orange-500/20 rounded-2xl mb-3 flex flex-col gap-2">
                    <p className="text-xs text-orange-300 leading-relaxed">
                      Regenerating replaces ALL of your existing backup codes — any unused codes from before will stop working. Continue?
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={handleGenerateBackupCodes}
                        disabled={generatingCodes}
                        className="min-h-11 px-4 bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 rounded-xl text-xs font-bold text-red-300 transition-colors disabled:opacity-50"
                      >
                        {generatingCodes ? 'Generating…' : 'Yes, regenerate'}
                      </button>
                      <button
                        onClick={() => setConfirmingRegenerate(false)}
                        disabled={generatingCodes}
                        className="min-h-11 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs text-gray-300 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {backupError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-2xl flex items-center gap-3 mb-3">
                    <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                    <p className="text-xs text-red-300">{backupError}</p>
                  </div>
                )}

                {backupLoading && !backupStatus && !backupError && (
                  <p className="text-sm text-white/50 text-center py-6">Loading backup codes…</p>
                )}

                {!backupLoading && backupStatus && backupStatus.totalGenerated === 0 && !backupError && (
                  <p className="text-sm text-white/50 py-4">
                    No backup codes yet. Generate a set so you can still get in if you ever lose access to your passkey.
                  </p>
                )}

                {backupStatus && backupStatus.totalGenerated > 0 && (
                  <div className="p-4 rounded-2xl border border-white/10 bg-white/5">
                    <p className="text-white font-bold">
                      {backupStatus.totalRemaining} of {backupStatus.totalGenerated} codes remaining
                    </p>
                    {backupStatus.generatedAt && (
                      <p className="text-white/40 text-xs mt-0.5">
                        Generated {formatRelativeTime(backupStatus.generatedAt)}
                      </p>
                    )}
                    {backupStatus.totalRemaining <= 2 && (
                      <p className="text-orange-300 text-xs mt-2 leading-relaxed">
                        Running low — regenerate a fresh set so you don't get locked out.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </motion.div>

          {revealedCodes && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/80 z-[210] backdrop-blur-sm"
              />
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="fixed inset-0 z-[211] flex items-center justify-center p-6"
              >
                <div className="w-full max-w-sm bg-skrim-surface border border-white/10 rounded-3xl p-6 flex flex-col gap-4 max-h-[85vh] overflow-y-auto">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-5 h-5 text-neon-purple" />
                    <h3 className="text-lg font-bold text-white">Save your backup codes</h3>
                  </div>
                  <p className="text-xs text-white/60 leading-relaxed">
                    Each code works once. Save them somewhere safe — like a password manager — right now. We won't show them to you again.
                  </p>
                  <div className="grid grid-cols-2 gap-2 p-4 bg-black/40 border border-white/10 rounded-2xl font-mono text-sm text-white">
                    {revealedCodes.map((code) => (
                      <span key={code}>{code}</span>
                    ))}
                  </div>
                  <button
                    onClick={handleCopyBackupCodes}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-sm font-semibold text-white transition-colors"
                  >
                    {codesCopied ? <Check className="w-4 h-4 text-neon-blue" /> : <Copy className="w-4 h-4" />}
                    {codesCopied ? 'Copied' : 'Copy all codes'}
                  </button>
                  <button
                    onClick={() => setRevealedCodes(null)}
                    className="px-4 py-3 bg-gradient-to-r from-neon-purple to-neon-pink rounded-xl text-sm font-bold text-white transition-transform active:scale-95"
                  >
                    I've saved these codes
                  </button>
                </div>
              </motion.div>
            </>
          )}

          <QrLoginShowSheet isOpen={showQrLoginSheet} onClose={() => setShowQrLoginSheet(false)} />
        </>
      )}
    </AnimatePresence>
  );
}

function DeviceRow({
  device,
  isThisDevice,
  isConfirming,
  isRevoking,
  onRequestRevoke,
  onCancelRevoke,
  onConfirmRevoke,
}: {
  device: DeviceRecord;
  isThisDevice: boolean;
  isConfirming?: boolean;
  isRevoking?: boolean;
  onRequestRevoke?: () => void;
  onCancelRevoke?: () => void;
  onConfirmRevoke?: () => void;
}) {
  const Icon = deviceIcon(device.deviceType);
  const isRevoked = device.status !== 'active';

  return (
    <div
      className={`flex items-center gap-4 p-4 rounded-2xl border transition ${
        isThisDevice
          ? 'bg-neon-blue/10 border-neon-blue/30'
          : isRevoked
          ? 'bg-white/[0.02] border-white/5 opacity-60'
          : 'bg-white/5 border-white/10'
      }`}
    >
      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${isThisDevice ? 'bg-neon-blue/20' : 'bg-white/10'}`}>
        <Icon className={`w-5 h-5 ${isThisDevice ? 'text-neon-blue' : 'text-white/70'}`} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="font-bold text-white truncate">{friendlyDeviceName(device.deviceName)}</p>
          {isThisDevice && (
            <span className="text-[10px] font-bold uppercase tracking-wide text-neon-blue bg-neon-blue/10 px-2 py-0.5 rounded-full shrink-0">
              This device
            </span>
          )}
          {isRevoked && (
            <span className="text-[10px] font-bold uppercase tracking-wide text-red-400 bg-red-500/10 px-2 py-0.5 rounded-full shrink-0">
              {device.status}
            </span>
          )}
        </div>
        <p className="text-white/50 text-xs mt-0.5 truncate">{device.platform} · {device.deviceType} · ID …{device.deviceId.slice(-6)}</p>
        <p className="text-white/40 text-xs mt-0.5">
          Registered {formatRelativeTime(device.registeredAt)} · Last seen {formatRelativeTime(device.lastSeenAt)}
        </p>
      </div>

      {!isThisDevice && !isRevoked && (
        isConfirming ? (
          <div className="flex flex-col gap-1.5 shrink-0">
            <button
              onClick={onConfirmRevoke}
              disabled={isRevoking}
              className="min-h-11 px-3 bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 rounded-xl text-xs font-bold text-red-300 transition-colors disabled:opacity-50"
            >
              {isRevoking ? 'Revoking…' : 'Confirm'}
            </button>
            <button
              onClick={onCancelRevoke}
              disabled={isRevoking}
              className="min-h-11 px-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-xs text-gray-300 transition-colors"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            onClick={onRequestRevoke}
            aria-label={`Revoke ${friendlyDeviceName(device.deviceName)}, registered ${formatRelativeTime(device.registeredAt)}`}
            className="min-h-11 px-4 bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 rounded-xl text-xs font-bold text-red-300 transition-colors shrink-0"
          >
            Revoke
          </button>
        )
      )}
    </div>
  );
}
