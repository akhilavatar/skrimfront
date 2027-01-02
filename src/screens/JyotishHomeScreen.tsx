/**
 * Jyotish Mitra — home. Round 3: your birth profiles (you, family, friends)
 * and the way into each Kundli, plus Learn. Round 6 adds today's Panchang.
 * Later rounds add horoscopes, matching and reports here.
 */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Baby, BookOpen, CalendarDays, ChevronLeft, ChevronRight, Clock, Hand, Hash, Heart, MessageCircleQuestion, Pencil, Plus, Sun, Trash2, UserRound } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { ProfileForm } from '../components/jyotish/ProfileForm';
import { PanchangCard } from '../components/jyotish/PanchangCard';
import { OmIcon } from '../components/jyotish/OmIcon';
import { LanguagePicker } from '../components/jyotish/LanguagePicker';
import { createProfile, deleteProfile, listProfiles, updateProfile, type BirthProfile, type ProfileInput } from '../lib/jyotishApi';
import { useJyotishUi } from '../hooks/useJyotishUi';

const RELATION_LABEL: Record<string, string> = { self: 'Me', family: 'Family', child: 'Child', friend: 'Friend', other: 'Other' };

export default function JyotishHomeScreen() {
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [profiles, setProfiles] = useState<BirthProfile[]>([]);
  const [max, setMax] = useState(25);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [editing, setEditing] = useState<BirthProfile | 'new' | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<BirthProfile | null>(null);
  const [reload, setReload] = useState(0);
  const [pick, setPick] = useState<'ask' | 'palm' | null>(null);

  useEffect(() => {
    let live = true;
    setState('loading');
    listProfiles()
      .then((r) => { if (!live) return; setProfiles(r.profiles); setMax(r.max); setState('ready'); })
      .catch(() => live && setState('error'));
    return () => { live = false; };
  }, [reload]);

  const save = async (input: ProfileInput) => {
    setBusy(true);
    setFormError(null);
    try {
      if (editing === 'new') {
        const p = await createProfile(input);
        setEditing(null);
        navigate(`/jyotish/kundli/${p.id}`);
      } else if (editing) {
        await updateProfile(editing.id, input);
        setEditing(null);
        setReload((n) => n + 1);
      }
    } catch (e: any) {
      setFormError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (p: BirthProfile) => {
    setBusy(true);
    try {
      await deleteProfile(p.id);
      setConfirmDelete(null);
      setReload((n) => n + 1);
    } catch (e: any) {
      setFormError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const hasSelf = profiles.some((p) => p.relation === 'self');
  const self = profiles.find((p) => p.relation === 'self');

  /** Jan 2027: Ask and Palm reading from the home, straight to your own profile. */
  const shortcut = (kind: 'ask' | 'palm') => {
    if (self) { navigate(`/jyotish/kundli/${self.id}/${kind}`); return; }
    if (profiles.length === 0) { setEditing('new'); return; }
    setPick(pick === kind ? null : kind);
  };

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={() => (editing ? setEditing(null) : navigate(-1))} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold flex items-center gap-2"><OmIcon className="w-6 h-6 text-premium-gold" /> Jyotish Mitra</h1>
          <p className="text-xs text-white/50">{ui('ui.home.tagline', 'Your Kundli, explained simply')}</p>
        </div>
        <button type="button" onClick={() => navigate('/jyotish/learn')} className="min-h-11 px-3 rounded-full glass-panel text-xs font-bold inline-flex items-center gap-1.5">
          <BookOpen className="w-4 h-4" aria-hidden /> {ui('ui.home.learn', 'Learn')}
        </button>
      </header>

      {editing && (
        <div className="p-4">
          <ProfileForm
            initial={editing === 'new' ? undefined : editing}
            hasSelf={hasSelf}
            busy={busy}
            error={formError}
            onSave={save}
            onCancel={() => { setEditing(null); setFormError(null); }}
          />
        </div>
      )}

      {!editing && (
        <div className="p-4 flex flex-col gap-3">
          <PanchangCard />
          <LanguagePicker compact />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => navigate('/jyotish/horoscope')} className="min-h-11 rounded-2xl glass-panel text-sm font-bold inline-flex items-center justify-center gap-2">
              <Sun className="w-4 h-4 text-premium-gold" aria-hidden /> {ui('ui.home.horoscope', 'Horoscope')}
            </button>
            <button type="button" onClick={() => navigate('/jyotish/calendar')} className="min-h-11 rounded-2xl glass-panel text-sm font-bold inline-flex items-center justify-center gap-2">
              <CalendarDays className="w-4 h-4 text-neon-blue" aria-hidden /> {ui('ui.home.festivals', 'Festivals')}
            </button>
            <button type="button" onClick={() => navigate('/jyotish/match')} className="min-h-11 rounded-2xl glass-panel text-sm font-bold inline-flex items-center justify-center gap-2">
              <Heart className="w-4 h-4 text-pink-400" aria-hidden /> {ui('ui.home.matching', 'Matching')}
            </button>
            <button type="button" onClick={() => navigate('/jyotish/muhurat')} className="min-h-11 rounded-2xl glass-panel text-sm font-bold inline-flex items-center justify-center gap-2">
              <Clock className="w-4 h-4 text-emerald-300" aria-hidden /> {ui('ui.home.muhurat', 'Muhurat')}
            </button>
            <button type="button" onClick={() => navigate('/jyotish/names')} className="col-span-2 min-h-11 rounded-2xl glass-panel text-sm font-bold inline-flex items-center justify-center gap-2">
              <Baby className="w-4 h-4 text-pink-300" aria-hidden /> {ui('ui.home.names', 'Name sign and baby names')}
            </button>
            <button type="button" onClick={() => navigate('/jyotish/more')} className="col-span-2 min-h-11 rounded-2xl glass-panel text-sm font-bold inline-flex items-center justify-center gap-2">
              <Hash className="w-4 h-4 text-sky-300" aria-hidden /> {ui('ui.home.more', 'Numbers, Tarot, Vastu, Pancha Pakshi')}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => shortcut('ask')} className="min-h-14 rounded-2xl bg-gradient-to-r from-neon-purple/40 to-neon-blue/30 border border-neon-blue/30 text-sm font-bold inline-flex items-center justify-center gap-2 px-2">
              <MessageCircleQuestion className="w-4 h-4 shrink-0" aria-hidden /> {ui('ui.home.ask', 'Ask a question')}
            </button>
            <button type="button" onClick={() => shortcut('palm')} className="min-h-14 rounded-2xl bg-gradient-to-r from-pink-500/25 to-neon-purple/25 border border-pink-400/30 text-sm font-bold inline-flex items-center justify-center gap-2 px-2">
              <Hand className="w-4 h-4 shrink-0" aria-hidden /> {ui('ui.home.palm', 'Palm reading')}
            </button>
          </div>
          {pick && state === 'ready' && !self && (
            <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label={pick === 'ask' ? 'Whose chart' : 'Which profile is you'}>
              <p className="text-sm font-bold">
                {pick === 'ask' ? ui('ui.home.ask_whose', 'Whose chart should the answers come from?') : ui('ui.home.palm_which', 'Palm reading is for your own hand. Which of these is you?')}
              </p>
              <p className="text-[11px] text-white/55">
                {pick === 'ask'
                  ? ui('ui.home.ask_mark_hint', 'Tip: mark your own profile as "Me" (edit it and pick Me) and this button opens it straight away.')
                  : ui('ui.home.palm_mark_hint', 'Pick your profile: it opens with "Me" chosen. Save it, then open Palm reading again.')}
              </p>
              {profiles.map((p) => (
                <button key={p.id} type="button"
                  onClick={() => { setPick(null); if (pick === 'ask') navigate(`/jyotish/kundli/${p.id}/ask`); else setEditing({ ...p, relation: 'self' }); }}
                  className="min-h-11 rounded-xl bg-white/[0.05] border border-white/10 px-3 text-left text-sm flex items-center gap-2">
                  <span className="flex-1 truncate">{p.name} <span className="text-[11px] text-white/50">· {RELATION_LABEL[p.relation]}</span></span>
                  <ChevronRight className="w-4 h-4 text-white/40" aria-hidden />
                </button>
              ))}
              {pick === 'palm' && (
                <button type="button" onClick={() => { setPick(null); setEditing('new'); }} className="min-h-11 text-sm text-white/70 underline">{ui('ui.home.palm_add_me', "None of these is me: add my details")}</button>
              )}
            </section>
          )}
          {state === 'loading' && <p className="text-sm text-white/50">{ui('ui.common.loading', 'Loading…')}</p>}
          {state === 'error' && <EmptyState title="Couldn't load your profiles" line="Check your internet and try again." actionLabel={ui('ui.common.try_again', 'Try again')} onAction={() => setReload((n) => n + 1)} />}
          {state === 'ready' && profiles.length === 0 && (
            <EmptyState icon={UserRound} title={ui('ui.home.start_title', 'Start with your birth details')} line={ui('ui.home.start_line', 'Date, time and place of birth. You enter them once; every part of Jyotish Mitra uses them.')} actionLabel={ui('ui.home.add_mine', 'Add my details')} onAction={() => setEditing('new')} />
          )}
          {state === 'ready' && profiles.map((p) => (
            <div key={p.id} className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex items-center gap-3">
              <button type="button" onClick={() => navigate(`/jyotish/kundli/${p.id}`)} className="flex-1 min-w-0 text-left min-h-11">
                <span className="block text-sm font-bold truncate">{p.name} <span className="text-[11px] font-normal text-white/50">· {RELATION_LABEL[p.relation]}</span></span>
                <span className="block text-xs text-white/55 truncate">{p.date}{p.time ? ` · ${p.time}` : ' · time unknown'}{p.placeLabel ? ` · ${p.placeLabel}` : ''}</span>
              </button>
              <button type="button" onClick={() => setEditing(p)} aria-label={`Edit ${p.name}`} className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10"><Pencil className="w-4 h-4" /></button>
              <button type="button" onClick={() => setConfirmDelete(p)} aria-label={`Delete ${p.name}`} className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-rose-500/15 text-rose-200"><Trash2 className="w-4 h-4" /></button>
              <ChevronRight className="w-4 h-4 text-white/40 shrink-0" aria-hidden />
            </div>
          ))}
          {state === 'ready' && profiles.length > 0 && profiles.length < max && (
            <button type="button" onClick={() => setEditing('new')} className="min-h-11 rounded-2xl border border-dashed border-white/20 text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-white/5">
              <Plus className="w-4 h-4" aria-hidden /> {ui('ui.home.add_other', 'Add family or a friend')}
            </button>
          )}
          <p className="text-[11px] text-white/40 leading-relaxed mt-2">
            {ui('ui.home.disclaimer', "Jyotish Mitra follows traditional astrology. Readings are guidance, not guarantees, and they don't replace medical, legal or financial advice.")}
          </p>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center bg-black/60" role="dialog" aria-modal="true" aria-label="Delete profile">
          <div className="w-full max-w-sm m-4 rounded-3xl bg-[#12121c] border border-white/10 p-5 flex flex-col gap-3">
            <p className="text-base font-bold">Delete {confirmDelete.name}'s profile?</p>
            <p className="text-sm text-white/60">Their birth details are removed for good. This can't be undone.</p>
            {formError && <p className="text-sm text-rose-300">{formError}</p>}
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => remove(confirmDelete)} className="flex-1 min-h-11 rounded-full bg-rose-500/80 text-sm font-bold disabled:opacity-40">Delete</button>
              <button type="button" onClick={() => { setConfirmDelete(null); setFormError(null); }} className="flex-1 min-h-11 rounded-full bg-white/10 text-sm font-bold">Keep</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
