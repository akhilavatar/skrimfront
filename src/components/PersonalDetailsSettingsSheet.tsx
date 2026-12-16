import React, { useState, useEffect, useMemo } from 'react';
import { useEscapeKey } from '../hooks/useEscapeKey';
import { motion, AnimatePresence } from 'motion/react';
import { X, User as UserIcon, AtSign, Mail, Calendar, MapPin, Check, Loader2, ShieldCheck, Navigation, ChevronLeft } from 'lucide-react';
import { COUNTRY_CODES } from '../constants/countryCodes';
import { validateDOB, dobInputBounds } from '../lib/utils/age';
import { updateMyProfile, getMyProfile, checkUsernameAvailable } from '../lib/userProfileApi';
import { PROFILE_CHANGED_EVENT } from '../hooks/useCurrentUser';
import { getAccountEmail, startEmailChange, confirmEmailChange } from '../lib/auth/accountEmail';
import { DatePicker } from './ui/SkrimDatePicker';
import { detectArea } from '../lib/geoApi';
import { resetAdult } from '../lib/truthdare/partyApi';
import { friendlyError } from '../lib/friendlyError';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onBack?: () => void;
}


export function PersonalDetailsSettingsSheet({ isOpen, onClose, onBack }: Props) {
  // Round 14 (IDN-B23): Esc goes back, the same as the header button.
  useEscapeKey(isOpen, () => (onBack ?? onClose)());
  const [user, setUser] = useState<any>(null);

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [dob, setDob] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');

  const [usernameStatus, setUsernameStatus] = useState<{ checking: boolean; available: boolean | null; reason?: string }>({ checking: false, available: null });

  // Email lives in the sign-in system (Cognito): changing it needs the code
  // Cognito emails to the NEW address. Separate from "Save".
  const [accountEmail, setAccountEmail] = useState('');
  const [emailVerified, setEmailVerified] = useState(false);
  const [emailStep, setEmailStep] = useState<'idle' | 'awaiting-otp'>('idle');
  const [emailOtp, setEmailOtp] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);

  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSuccess('');
    setEmailStep('idle');
    setEmailOtp('');
    setUsernameStatus({ checking: false, available: null });
    let cached: any = null;
    try { cached = JSON.parse(localStorage.getItem('skrimchat_user') || 'null'); } catch {}
    setDob(cached?.dateOfBirth || '');
    setLoading(true);
    // Your real saved details (server) + your real account email (Cognito).
    getMyProfile()
      .then(p => {
        // Fix round 4 (JRN-B48): whether a date of birth is saved, and
        // whether it makes this account a minor, come from the server, so
        // they're right on every phone. The date itself is never sent back.
        setUser({ ...p, isMinor: p.isMinor === true, hasDateOfBirth: p.hasDateOfBirth === true });
        setName(p.displayName || '');
        setUsername((p.username || '').replace(/^@/, ''));
        const loc = (p.location || '') as string;
        const [c, ...rest] = loc.split(',').map((x: string) => x.trim()).filter(Boolean).reverse();
        setCountry(c || '');
        setCity(rest.reverse().join(', ') || '');
        // Nothing saved yet: pick it up automatically.
        if (!loc.trim()) void handleDetectLocation({ quiet: true });
      })
      .catch((err: any) => setError(friendlyError(err, "Couldn't load your details. Close this and try again.")))
      .finally(() => setLoading(false));
    getAccountEmail()
      .then(({ email: e, verified }) => { setAccountEmail(e); setEmail(e); setEmailVerified(verified); })
      .catch(() => { /* email just stays blank */ });
  }, [isOpen]);

  const dobBounds = useMemo(() => dobInputBounds(), []);
  const existingIsMinor = user?.isMinor === true;
  // A saved date of birth can't be changed here (only support can fix it).
  const dobLocked = user?.hasDateOfBirth === true;

  const usernameCheckSeq = React.useRef(0);
  const handleUsernameChange = async (val: string) => {
    const clean = val.replace(/@/g, '').replace(/\s/g, '');
    setUsername(clean);
    setUsernameStatus({ checking: false, available: null });
    if (!user) return;
    if (clean.toLowerCase() === (user.username || '').replace(/^@/, '').toLowerCase()) return; // unchanged
    if (clean.length < 3) { setUsernameStatus({ checking: false, available: false, reason: 'At least 3 characters' }); return; }
    const seq = ++usernameCheckSeq.current;
    setUsernameStatus({ checking: true, available: null });
    try {
      const result = await checkUsernameAvailable(clean);
      if (seq === usernameCheckSeq.current) setUsernameStatus({ checking: false, available: result.available, reason: result.reason });
    } catch (err: any) {
      if (seq === usernameCheckSeq.current) setUsernameStatus({ checking: false, available: null, reason: err?.message });
    }
  };

  const handleSendEmailOTP = async () => {
    setError('');
    const next = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) { setError('Please enter a valid email address'); return; }
    setEmailBusy(true);
    try {
      await startEmailChange(next);
      setPendingEmail(next);
      setEmailStep('awaiting-otp');
      setEmailOtp('');
    } catch (err: any) {
      setError(friendlyError(err, 'Could not send the verification code. Please try again.'));
    } finally {
      setEmailBusy(false);
    }
  };

  const handleVerifyEmailOTP = async () => {
    setError('');
    setEmailBusy(true);
    try {
      await confirmEmailChange(emailOtp);
      const fresh = await getAccountEmail().catch(() => ({ email: pendingEmail, verified: true }));
      setAccountEmail(fresh.email);
      setEmail(fresh.email);
      setEmailVerified(fresh.verified);
      setEmailStep('idle');
      setSuccess('Email changed and verified ✓');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(friendlyError(err, "That code didn't work. Check it and try again."));
    } finally {
      setEmailBusy(false);
    }
  };

  // Fills city + country from the phone's location (looked up on our own
  // server — coordinates are never stored). Outside India the user types it.
  const handleDetectLocation = async (opts: { quiet?: boolean } = {}) => {
    if (!opts.quiet) setError('');
    setLocating(true);
    const r = await detectArea({ force: !opts.quiet });
    setLocating(false);
    if (r.ok === true) {
      setCountry('India');
      setCity(r.area.district || r.area.village || r.area.state);
    } else if (r.ok === false && !opts.quiet) {
      setError(r.message.replace('Type your PIN code instead.', 'Please type your city.').replace('You can type your PIN code instead.', 'Please type your city.'));
    }
  };

  const handleSave = async () => {
    setError('');
    setSuccess('');
    if (!user) return;

    if (!name || name.trim().length < 2) { setError('Full name must be at least 2 characters'); return; }

    const cleanUsername = username.replace(/^@/, '').toLowerCase();
    const usernameChanged = cleanUsername !== (user.username || '').replace(/^@/, '').toLowerCase();
    if (usernameChanged) {
      if (usernameStatus.checking) { setError('Still checking that username…'); return; }
      if (usernameStatus.available === false) { setError(usernameStatus.reason || 'That username is not available'); return; }
    }

    // Date of birth is private and never sent back to the phone, so it's
    // only saved when you pick one here.
    const dobChanged = !dobLocked && !!dob;
    if (dobChanged) {
      const dobCheck = validateDOB(dob);
      if (!dobCheck.valid) { setError(dobCheck.error || 'Please enter a valid date of birth'); return; }
    }

    setSaving(true);
    try {
      const location = [city.trim(), country.trim()].filter(Boolean).join(', ');
      // Name, username, location (and DOB if changed) — saved to your real
      // account on the server, so everyone sees them on every phone.
      const profile = await updateMyProfile({
        displayName: name.trim(),
        ...(usernameChanged ? { username: cleanUsername } : {}),
        location,
        ...(dobChanged ? { dateOfBirth: dob } : {}),
      });
      try {
        const stored = JSON.parse(localStorage.getItem('skrimchat_user') || '{}');
        localStorage.setItem('skrimchat_user', JSON.stringify({
          ...stored,
          name: profile.displayName,
          displayName: profile.displayName,
          username: profile.username ? '@' + profile.username : stored.username,
          location: profile.location,
          ...(dobChanged ? { dateOfBirth: dob } : {}),
        }));
      } catch {}
      setUser((u: any) => ({ ...u, ...profile, ...(dobChanged ? { hasDateOfBirth: true } : {}) }));
      if (dobChanged) resetAdult(); // Truth or Dare re-asks whether to offer the Couples (18+) pack
      window.dispatchEvent(new Event(PROFILE_CHANGED_EVENT));
      window.dispatchEvent(new Event('skrimchat_user_updated'));
      setUsernameStatus({ checking: false, available: null });
      // SET-B03: "Save" never changes the email; say so if one is typed.
      const typedEmail = email.trim();
      if (typedEmail && accountEmail && typedEmail !== accountEmail) {
        setSuccess('Details saved. Your email is unchanged until you tap Send code and confirm it.');
        setTimeout(() => setSuccess(''), 4500);
      } else {
        setSuccess('Personal details updated ✓');
      }
      if (!(typedEmail && accountEmail && typedEmail !== accountEmail)) setTimeout(() => setSuccess(''), 2500);
    } catch (err: any) {
      setError(friendlyError(err, 'Could not save your changes. Please try again.'));
    } finally {
      setSaving(false);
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
            className="fixed inset-0 bg-black/60 z-[200] backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ y: '100%', opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            role="dialog" aria-modal="true" aria-label="Personal details"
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
                <UserIcon className="w-5 h-5 text-neon-purple" /> Personal Details
              </h2>
              <button onClick={onClose} aria-label="Close" className="ml-auto w-11 h-11 flex items-center justify-center hover:bg-white/10 rounded-full transition-colors text-white/70">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-5 overflow-y-auto pb-12">
              {error && (
                <div className="bg-[rgba(255,39,39,0.1)] border border-[rgba(255,39,39,0.3)] rounded-2xl py-3 px-4 flex items-start gap-2">
                  <span className="text-sm leading-none mt-0.5">⚠️</span>
                  <span className="text-sm text-[#FF6B6B] leading-tight">{error}</span>
                </div>
              )}
              {success && (
                <div className="bg-[rgba(29,185,84,0.1)] border border-[rgba(29,185,84,0.3)] rounded-2xl py-3 px-4 flex items-center gap-2">
                  <Check className="w-4 h-4 text-[#1DB954]" />
                  <span className="text-sm text-[#1DB954] font-medium">{success}</span>
                </div>
              )}

              {/* Name */}
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <UserIcon className="w-3.5 h-3.5" /> Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-neon-purple transition-colors"
                />
              </div>

              {/* Username */}
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <AtSign className="w-3.5 h-3.5" /> Username
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 font-medium">@</span>
                  <input
                    type="text"
                    value={username}
                    onChange={e => handleUsernameChange(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-9 py-3 text-white focus:outline-none focus:border-neon-purple transition-colors disabled:opacity-50"
                  />
                  {usernameStatus.checking && <Loader2 className="w-4 h-4 text-gray-400 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />}
                  {!usernameStatus.checking && usernameStatus.available === true && <Check className="w-4 h-4 text-[#1DB954] absolute right-3 top-1/2 -translate-y-1/2" />}
                </div>
                {usernameStatus.available === true && (
                  <p className="text-xs text-[#1DB954] mt-1.5">@{username} is available</p>
                )}
                {usernameStatus.available === false && (
                  <p className="text-xs text-red-400 mt-1.5">{usernameStatus.reason}</p>
                )}
              </div>

              {/* Email */}
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" /> Email
                </label>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={email}
                    onChange={e => { setEmail(e.target.value); setEmailStep('idle'); }}
                    placeholder="you@example.com"
                    className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-neon-purple transition-colors"
                  />
                  {email.trim() && email.trim() !== accountEmail && emailStep === 'idle' && (
                    <button type="button" disabled={emailBusy} onClick={handleSendEmailOTP} className="px-3 rounded-xl bg-neon-purple/20 text-neon-purple text-xs font-bold whitespace-nowrap hover:bg-neon-purple/30 transition disabled:opacity-50">
                      {emailBusy ? 'Sending…' : 'Send code'}
                    </button>
                  )}
                </div>
                {emailStep === 'awaiting-otp' && (
                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      maxLength={6}
                      value={emailOtp}
                      onChange={e => setEmailOtp(e.target.value.replace(/\D/g, ''))}
                      placeholder="6-digit code"
                      className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-neon-purple transition-colors"
                    />
                    <button type="button" disabled={emailBusy || emailOtp.length < 6} onClick={handleVerifyEmailOTP} className="disabled:opacity-50 px-3 rounded-xl bg-[#1DB954]/20 text-[#1DB954] text-xs font-bold whitespace-nowrap hover:bg-[#1DB954]/30 transition">
                      Confirm
                    </button>
                  </div>
                )}
                {emailStep === 'awaiting-otp' ? (
                  <p className="text-xs text-gray-500 mt-1.5">Enter the 6-digit code we emailed to {pendingEmail}. Your email only changes once the code is confirmed.</p>
                ) : accountEmail && email === accountEmail ? (
                  <p className={`text-xs mt-1.5 ${emailVerified ? 'text-[#1DB954]' : 'text-amber-400/90'}`}>{emailVerified ? 'Verified ✓' : 'Not verified yet'}</p>
                ) : null}
              </div>

              {/* Date of Birth */}
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> Date of Birth
                </label>
                {dobLocked ? (
                  <div className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-gray-400">
                    Saved
                  </div>
                ) : (
                  <DatePicker
                    label="Date of birth"
                    variant="birthday"
                    placeholder="Select your birthday"
                    value={dob}
                    onChange={v => setDob(v)}
                    min={dobBounds.min}
                    max={dobBounds.max}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-neon-purple transition-colors"
                  />
                )}
                <div className="flex items-center gap-1.5 mt-1.5 text-xs text-gray-500">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {dobLocked
                      ? "Private, never shown on your profile. Once saved it can't be changed here; contact support if it's wrong."
                      : "Private, never shown on your profile. You can set it once."}
                  </span>
                </div>
                {existingIsMinor && (
                  <p className="text-xs text-amber-400/90 mt-1.5">This account is registered as a minor (under 18) — some features may be limited.</p>
                )}
              </div>

              {/* Location */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" /> Location
                  </label>
                  <button
                    type="button"
                    onClick={() => void handleDetectLocation()}
                    disabled={locating}
                    className="text-xs font-bold text-neon-blue hover:text-white transition flex items-center gap-1 disabled:opacity-50"
                  >
                    {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Navigation className="w-3.5 h-3.5" />}
                    {locating ? 'Detecting…' : 'Use my location'}
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={country}
                    onChange={e => setCountry(e.target.value)}
                    className="bg-white/5 border border-white/10 rounded-xl px-3 py-3 text-white text-sm focus:outline-none focus:border-neon-purple transition-colors"
                  >
                    <option value="" className="bg-skrim-surface">Country</option>
                    {COUNTRY_CODES.map(c => (
                      <option key={c.iso2} value={c.name} className="bg-skrim-surface">{c.name}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={city}
                    onChange={e => setCity(e.target.value)}
                    placeholder="City"
                    className="bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-neon-purple transition-colors"
                  />
                </div>
                <p className="text-xs text-gray-500 mt-1.5">Shown on your profile. Also used for "Regional Content Boost" in your feed.</p>
              </div>

              <button
                onClick={handleSave}
                disabled={saving}
                className="w-full h-12 min-h-12 shrink-0 mt-2 bg-gradient-to-r from-neon-purple to-neon-blue text-white font-bold rounded-2xl shadow-[0_0_25px_rgba(176,38,255,0.4)] flex items-center justify-center gap-2 transition-transform active:scale-95 text-sm uppercase tracking-wider disabled:opacity-50 disabled:active:scale-100"
              >
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
