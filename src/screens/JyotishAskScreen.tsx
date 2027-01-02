/**
 * Ask Jyotish Mitra (Jan 2027, round 4) — the owner's question catalogue.
 *
 * 98 questions in 11 areas. Tap an area, then a question: the answer is read
 * from this profile's chart (the same rules as the full report), with the
 * reasons, the specific rule where there is one, the time windows for "when"
 * questions, a careful note where needed and the disclaimer. Questions that
 * another screen answers (today's horoscope, Match, Muhurat…) open it.
 *
 * Round 5: a box to type a question in your own words and language; the
 * server finds the closest catalogue questions (no AI, nothing stored), or
 * shows a kind note for questions we never answer (death, self-harm with a
 * helpline, diagnosis, a baby's sex, betting).
 *
 * Nothing about another person is ever read as a verdict: those questions say
 * so and read only this chart. Questions are in the reader's language
 * (texts ask.q.*), falling back to English.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Clock, Hand, HeartHandshake, MessageCircleQuestion, Search, ShieldAlert, Sparkles } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { TONE_LABEL } from '../components/jyotish/ExplainSheet';
import {
  askQuestion, formatMonthYear, getAskQuestions, getTexts, listProfiles, matchAskQuestion,
  type AskAnswer, type AskAreaId, type AskMatchResult, type AskQuestionInfo, type AskScreen, type AskWindow, type ExplainText, type TimeAccuracy,
} from '../lib/jyotishApi';
import { useJyotishLang, useJyotishUi } from '../hooks/useJyotishUi';
import { useProfiles } from '../hooks/useSelfProfile';
import { pairMatch, type PairKind, type PairMatch } from '../lib/jyotishApi';
import { ProfileSwitcher } from '../components/jyotish/ProfileSwitcher';

const G: Record<string, string> = { sun: 'Sun', moon: 'Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn', rahu: 'Rahu', ketu: 'Ketu' };
const ord = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
const WINDOW_STYLE: Record<AskWindow['strength'], { label: string; cls: string }> = {
  strong: { label: 'Strong', cls: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30' },
  good: { label: 'Good', cls: 'bg-sky-500/15 text-sky-200 border-sky-400/30' },
  care: { label: 'Go gently', cls: 'bg-amber-500/15 text-amber-200 border-amber-400/30' },
};

/** Where a question's screen lives in the app. */
export function askScreenPath(screen: AskScreen, profileId: string): string {
  switch (screen) {
    case 'horoscope_day': return '/jyotish/horoscope?period=day';
    case 'horoscope_week': return '/jyotish/horoscope?period=week';
    case 'horoscope_month':
    case 'month_scores': return '/jyotish/horoscope?period=month';
    case 'year_ahead':
    case 'report': return `/jyotish/kundli/${profileId}/report`;
    case 'calendar': return '/jyotish/calendar';
    case 'dashas': return `/jyotish/kundli/${profileId}/dashas`;
    case 'match': return '/jyotish/match';
    case 'doshas': return `/jyotish/kundli/${profileId}/doshas`;
    case 'muhurat':
    case 'prashna': return '/jyotish/muhurat';
    case 'extras': return `/jyotish/kundli/${profileId}/extras`;
    case 'vastu_home': return `/jyotish/vastu-home?profile=${encodeURIComponent(profileId)}`;
  }
}

const SCREEN_LABEL: Record<AskScreen, string> = {
  horoscope_day: "Open today's horoscope", horoscope_week: "Open this week's horoscope", horoscope_month: "Open this month's horoscope",
  month_scores: 'Open good days this month', year_ahead: 'Open your year ahead', report: 'Open the full report', calendar: 'Open the calendar',
  dashas: 'Open your dashas', match: 'Open Match', doshas: 'Open doshas and remedies', muhurat: 'Open Muhurat', prashna: 'Ask a question chart (Prashna)',
  extras: 'Open lucky things',
  vastu_home: 'Open Check my home',
};

export default function JyotishAskScreen() {
  const { id = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const lang = useJyotishLang();
  const [catalog, setCatalog] = useState<{ areas: Array<{ id: AskAreaId; label: string }>; questions: AskQuestionInfo[] } | null>(null);
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [name, setName] = useState('');
  const [isSelf, setIsSelf] = useState(false);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const area = (params.get('area') as AskAreaId | null) ?? null;
  const qid = params.get('q');

  useEffect(() => {
    let live = true;
    setState('loading');
    Promise.all([getAskQuestions(), listProfiles().catch(() => ({ profiles: [], max: 0 }))])
      .then(async ([c, p]) => {
        const keys = ['ask.intro', 'ask.disclaimer', 'ask.typed.hint', 'ask.nomatch', ...['crisis', 'lifespan', 'medical', 'child_sex', 'gambling'].map((k) => `ask.blocked.${k}`), ...c.areas.map((a) => `ask.area.${a.id}`), ...c.questions.map((q) => `ask.q.${q.id}`)];
        const t = await getTexts(keys, lang).catch(() => ({}));
        if (!live) return;
        setCatalog(c);
        setTexts(t);
        setName(p.profiles.find((x) => x.id === id)?.name ?? '');
        setIsSelf(p.profiles.find((x) => x.id === id)?.relation === 'self');
        setState('ready');
      })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [id, lang, reload]);

  const title = (q: AskQuestionInfo) => texts[`ask.q.${q.id}`]?.title ?? q.label;
  const inArea = useMemo(() => (catalog && area ? catalog.questions.filter((q) => q.area === area) : []), [catalog, area]);
  const question = catalog?.questions.find((q) => q.id === qid) ?? null;

  const open = (q: AskQuestionInfo) => setParams({ area: q.area, q: q.id });
  const back = () => {
    if (qid) setParams(area ? { area } : {});
    else if (area) setParams({});
    else navigate(`/jyotish/kundli/${id}`);
  };

  return (
    <div className="w-full h-full flex flex-col bg-skrim-bg text-white overflow-y-auto no-scrollbar pb-[calc(var(--bottom-nav-h,0px)+2rem)]">
      <header className="sticky top-0 z-30 bg-skrim-bg/95 backdrop-blur px-3 pt-4 pb-3 border-b border-white/5 flex items-center gap-2">
        <button type="button" onClick={back} aria-label="Go back" className="min-h-11 min-w-11 rounded-full flex items-center justify-center hover:bg-white/10">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold truncate">{ui('ui.screen.ask', 'Ask Jyotish Mitra')}</h1>
        </div>
        <ProfileSwitcher />
      </header>
      <div className="p-4 flex flex-col gap-4">
        {state === 'loading' && <p className="text-sm text-white/50">{ui('ui.ask.loading', 'Loading the questions…')}</p>}
        {state === 'error' && <EmptyState title="Couldn't load the questions" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />}
        {state === 'ready' && catalog && !area && !qid && (
          <>
            <p className="text-sm text-white/70 rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex gap-2">
              <MessageCircleQuestion className="w-5 h-5 text-neon-blue shrink-0" aria-hidden />
              <span>{texts['ask.intro']?.simple ?? 'Each answer is read from your birth chart with the same rules as your full report. It shows tendencies and supportive times, never a promise.'}</span>
            </p>
            <TypedQuestion texts={texts} lang={lang} title={title} questions={catalog.questions} onOpen={open} onArea={(a) => setParams({ area: a })} />
            {isSelf && (
              <button type="button" onClick={() => navigate(`/jyotish/kundli/${id}/palm`)} className="min-h-14 rounded-2xl bg-gradient-to-br from-pink-500/15 to-neon-purple/10 border border-white/10 p-3 text-left flex items-center gap-2">
                <Hand className="w-5 h-5 text-pink-300 shrink-0" aria-hidden />
                <span className="flex-1">
                  <span className="block text-sm font-bold">{ui('ui.ask.palm', 'What does my hand say?')}</span>
                  <span className="block text-[11px] text-white/50">{ui('ui.ask.palm_line', 'Palm reading beside your chart: nature, mind, love, work')}</span>
                </span>
                <ChevronRight className="w-4 h-4 text-white/30 shrink-0" aria-hidden />
              </button>
            )}
            <section aria-label="Areas" className="grid grid-cols-2 gap-2">
              {catalog.areas.map((a) => (
                <button key={a.id} type="button" onClick={() => setParams({ area: a.id })} className="min-h-16 rounded-2xl bg-gradient-to-br from-neon-purple/15 to-neon-blue/10 border border-white/10 p-3 text-left">
                  <span className="block text-sm font-bold leading-tight">{texts[`ask.area.${a.id}`]?.title ?? a.label}</span>
                  <span className="block text-[11px] text-white/50 mt-1">{catalog.questions.filter((q) => q.area === a.id).length} {ui('ui.ask.questions', 'questions')}</span>
                </button>
              ))}
            </section>
          </>
        )}
        {state === 'ready' && catalog && area && !qid && (
          <section aria-label="Questions" className="flex flex-col gap-2">
            <h2 className="text-base font-bold">{texts[`ask.area.${area}`]?.title ?? catalog.areas.find((a) => a.id === area)?.label}</h2>
            {texts[`ask.area.${area}`]?.simple && <p className="text-xs text-white/55">{texts[`ask.area.${area}`].simple}</p>}
            {inArea.map((q) => (
              <button key={q.id} type="button" onClick={() => open(q)} className="min-h-12 rounded-2xl bg-white/[0.04] border border-white/10 px-3 py-2.5 text-left flex items-center gap-2">
                <span className="flex-1 text-sm">{title(q)}</span>
                {q.kind === 'when' && <Clock className="w-4 h-4 text-white/40 shrink-0" aria-label="Has time windows" />}
                {q.partner && <HeartHandshake className="w-4 h-4 text-white/40 shrink-0" aria-label="About two people" />}
                <ChevronRight className="w-4 h-4 text-white/30 shrink-0" aria-hidden />
              </button>
            ))}
          </section>
        )}
        {state === 'ready' && question && <AnswerView profileId={id} q={question} title={title(question)} lang={lang} />}
        {state === 'ready' && qid && !question && <EmptyState title="We don't have that question" line="Pick one from the list." actionLabel="See all areas" onAction={() => setParams({})} />}
      </div>
    </div>
  );
}

function AnswerView({ profileId, q, title, lang }: { profileId: string; q: AskQuestionInfo; title: string; lang: string }) {
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const [data, setData] = useState<{ answer: AskAnswer; timeAccuracy: TimeAccuracy } | null>(null);
  const [texts, setTexts] = useState<Record<string, ExplainText>>({});
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let live = true;
    setState('loading');
    askQuestion(profileId, q.id)
      .then(async (d) => {
        const t = await getTexts(d.answer.keys, lang).catch(() => ({}));
        if (!live) return;
        setData(d);
        setTexts(t);
        setState('ready');
      })
      .catch((e) => { if (live) { setError(e.message); setState('error'); } });
    return () => { live = false; };
  }, [profileId, q.id, lang, reload]);

  const a = data?.answer;
  const say = (key: string) => texts[key];
  return (
    <article className="flex flex-col gap-3" aria-label="Answer">
      <h2 className="text-base font-bold leading-snug">{title}</h2>
      {say(`ask.q.${q.id}`)?.simple && <p className="text-sm text-white/65">{say(`ask.q.${q.id}`)!.simple}</p>}
      {state === 'loading' && <p className="text-sm text-white/50">{ui('ui.ask.reading', 'Reading your chart…')}</p>}
      {state === 'error' && <EmptyState title="Couldn't read the chart" line={error || 'Check your internet and try again.'} actionLabel="Try again" onAction={() => setReload((n) => n + 1)} />}
      {state === 'ready' && a && (
        <>
          {a.careNote && say(`ask.care.${a.careNote}`) && (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-400/25 p-3 flex gap-2">
              <ShieldAlert className="w-5 h-5 text-amber-300 shrink-0" aria-hidden />
              <div>
                <p className="text-sm font-bold text-amber-100">{say(`ask.care.${a.careNote}`)!.title}</p>
                <p className="text-xs text-amber-100/80">{say(`ask.care.${a.careNote}`)!.simple}</p>
              </div>
            </div>
          )}

          {a.rule && <RuleCard rule={a.rule} say={say} />}

          {a.reading && (
            <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="What your chart shows">
              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${TONE_LABEL[a.reading.tone].className}`}>{ui(`ui.tone.${a.reading.tone}`, TONE_LABEL[a.reading.tone].label)}</span>
                <span className="text-xs text-white/50">{ui('ui.ask.houses', 'Houses read')}: {a.reading.houses.map(ord).join(', ')}</span>
              </div>
              {say(`ask.tone.${a.reading.tone}`) && <p className="text-sm text-white/80">{say(`ask.tone.${a.reading.tone}`)!.simple}</p>}
              {a.keys.filter((k) => /^area\.[a-z]+\.(supportive|mixed|challenging)$/.test(k) && say(k)).map((k) => <p key={k} className="text-sm text-white/70">{say(k)!.simple}</p>)}
              {a.reading.reasons.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {a.reading.reasons.map((r, i) => (
                    <li key={i} className="text-xs text-white/70 flex gap-2">
                      <span className={`mt-1 w-2 h-2 rounded-full shrink-0 ${r.good ? 'bg-emerald-400' : 'bg-rose-400'}`} aria-label={r.good ? 'Helps' : 'Asks for care'} />
                      <span>{r.text}</span>
                    </li>
                  ))}
                </ul>
              )}
              {a.reading.activeNow && <p className="text-xs text-neon-blue">{ui('ui.ask.active_now', 'Your current dasha is tied to this area, so it is active now.')}</p>}
            </section>
          )}

          {q.kind === 'when' && <WindowsCard windows={a.windows} years={a.windowYears} say={say} />}

          {a.question.partner && say('ask.partner') && (
            <p className="text-xs text-white/65 rounded-2xl bg-white/[0.03] border border-white/10 p-3">{say('ask.partner')!.simple}</p>
          )}
          {a.question.partner && <PartnerMatch profileId={profileId} kind={a.question.area === 'business' ? 'business' : 'emotional'} marriage={a.question.area === 'love' || a.question.area === 'marriage'} lang={lang} />}
          {a.question.screen && (
            <button type="button" onClick={() => navigate(askScreenPath(a.question.screen!, profileId))} className="min-h-11 rounded-2xl bg-gradient-to-r from-neon-purple/25 to-neon-blue/20 border border-white/10 text-sm font-bold">
              {ui(`ui.ask.open.${a.question.screen}`, SCREEN_LABEL[a.question.screen])}
            </button>
          )}
          {a.question.sections.length > 0 && (
            <button type="button" onClick={() => navigate(`/jyotish/kundli/${profileId}/report`)} className="min-h-11 rounded-2xl bg-white/[0.06] border border-white/10 text-sm font-bold">
              {ui('ui.ask.read_more', 'Read more in the full report')}
            </button>
          )}
          {data!.timeAccuracy !== 'exact' && say('ask.no_time') && <p className="text-[11px] text-white/50">{say('ask.no_time')!.simple}</p>}
          <p className="text-[11px] text-white/45 border-t border-white/10 pt-2">{say('ask.disclaimer')?.simple ?? 'Astrology is a traditional, belief-based practice, not a scientifically proven way to predict events.'}</p>
        </>
      )}
    </article>
  );
}

export function RuleCard({ rule, say }: { rule: NonNullable<AskAnswer['rule']>; say: (k: string) => ExplainText | undefined }) {
  const shown = rule.keys.map((k) => ({ k, t: say(k) })).filter((x) => x.t);
  if (!shown.length && !rule.facts.length) return null;
  return (
    <section className="rounded-2xl bg-gradient-to-br from-neon-purple/15 to-neon-blue/10 border border-white/10 p-3 flex flex-col gap-2" aria-label="The specific answer">
      {shown.map(({ k, t }) => (
        <div key={k}>
          <p className="text-sm font-bold flex items-center gap-1.5"><Sparkles className="w-4 h-4 text-neon-blue" aria-hidden />{t!.title}</p>
          <p className="text-sm text-white/80">{t!.simple}</p>
        </div>
      ))}
      {rule.facts.length > 0 && (
        <ul className="flex flex-col gap-0.5">
          {rule.facts.map((f, i) => <li key={i} className="text-[11px] text-white/55">• {f.text}</li>)}
        </ul>
      )}
      {rule.planets.length > 0 && <p className="text-[11px] text-white/45">{rule.planets.map((p) => G[p] ?? p).join(' · ')}</p>}
    </section>
  );
}

function WindowsCard({ windows, years, say }: { windows: AskWindow[]; years: number | null; say: (k: string) => ExplainText | undefined }) {
  const { t: ui } = useJyotishUi();
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="Time windows">
      <h3 className="text-sm font-bold flex items-center gap-1.5"><Clock className="w-4 h-4 text-amber-300" aria-hidden />{ui('ui.ask.windows', 'Time windows')}{years ? ` · ${ui('ui.ask.next', 'next')} ${years} ${ui('ui.ask.years', 'years')}` : ''}</h3>
      {say('ask.window.how') && <p className="text-xs text-white/55">{say('ask.window.how')!.simple}</p>}
      {windows.length === 0 && <p className="text-sm text-white/70">{say('ask.window.none')?.simple ?? 'No period in these years stands out for this question.'}</p>}
      {windows.map((w, i) => (
        <div key={i} className="rounded-xl bg-white/[0.04] p-2.5 flex flex-col gap-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${WINDOW_STYLE[w.strength].cls}`}>{say(`ask.window.${w.strength}`)?.title ?? WINDOW_STYLE[w.strength].label}</span>
            <span className="text-sm font-bold">{formatMonthYear(w.start)} – {formatMonthYear(w.end)}</span>
          </div>
          <p className="text-[11px] text-white/55">
            {ui('ui.ask.age', 'Age')} {w.ageFrom === w.ageTo ? w.ageFrom : `${w.ageFrom}–${w.ageTo}`} · {G[w.mahadasha]} / {G[w.antardasha]} {ui('ui.ask.dasha', 'dasha')}
            {w.jupiter ? ` · ${say('ask.window.jupiter')?.title ?? 'Jupiter helps'}` : ''}
            {w.saturn ? ` · ${say('ask.window.saturn')?.title ?? 'Saturn asks for patience'}` : ''}
          </p>
        </div>
      ))}
    </section>
  );
}

function TypedQuestion({ texts, lang, title, questions, onOpen, onArea }: {
  texts: Record<string, ExplainText>;
  lang: string;
  title: (q: AskQuestionInfo) => string;
  questions: AskQuestionInfo[];
  onOpen: (q: AskQuestionInfo) => void;
  onArea: (a: AskAreaId) => void;
}) {
  const { t: ui } = useJyotishUi();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AskMatchResult | null>(null);
  const [error, setError] = useState('');
  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = text.trim();
    if (q.length < 2 || busy) return;
    setBusy(true);
    setError('');
    try {
      setResult(await matchAskQuestion(q, lang));
    } catch (err) {
      setResult(null);
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const blocked = result?.blocked ? texts[`ask.blocked.${result.blocked}`] : undefined;
  return (
    <section aria-label="Type your question" className="flex flex-col gap-2">
      <form onSubmit={submit} className="flex gap-2">
        <label htmlFor="ask-typed" className="sr-only">{ui('ui.ask.type_label', 'Type your question')}</label>
        <input
          id="ask-typed"
          value={text}
          onChange={(e) => { setText(e.target.value); if (result) setResult(null); }}
          maxLength={300}
          placeholder={ui('ui.ask.type_placeholder', 'Type your question, in any language…')}
          className="flex-1 min-h-11 rounded-2xl bg-white/[0.06] border border-white/10 px-3 text-sm placeholder:text-white/35 focus:outline-none focus:border-neon-blue/50"
        />
        <button type="submit" disabled={busy || text.trim().length < 2} aria-label={ui('ui.ask.find', 'Find')} className="min-h-11 min-w-11 rounded-2xl bg-neon-purple/40 border border-white/10 flex items-center justify-center disabled:opacity-40">
          <Search className="w-5 h-5" aria-hidden />
        </button>
      </form>
      {!result && !error && <p className="text-[11px] text-white/45">{texts['ask.typed.hint']?.simple ?? 'Type your question in your language. We find the closest questions we can answer from your chart. Nothing you type is saved.'}</p>}
      {error && <p className="text-xs text-rose-300">{error}</p>}
      {result?.blocked && (
        <div role={result.blocked === 'crisis' ? 'alert' : undefined} className={`rounded-2xl p-3 border ${result.blocked === 'crisis' ? 'bg-rose-500/15 border-rose-400/40' : 'bg-amber-500/10 border-amber-400/25'}`}>
          <p className="text-sm font-bold">{blocked?.title ?? "We don't answer this"}</p>
          <p className="text-sm text-white/80">{blocked?.simple ?? ''}</p>
          {result.blocked === 'medical' && (
            <button type="button" onClick={() => { const q = byId.get('health_general'); if (q) onOpen(q); }} className="mt-2 min-h-10 px-3 rounded-full bg-white/10 text-xs font-bold">
              {ui('ui.ask.wellbeing', 'Read the traditional well-being reading')}
            </button>
          )}
        </div>
      )}
      {result && !result.blocked && result.matches.length > 0 && (
        <div className="flex flex-col gap-1.5" aria-label="Closest questions">
          <p className="text-xs text-white/55">{ui('ui.ask.closest', 'Closest questions we can answer:')}</p>
          {result.matches.map((m) => {
            const q = byId.get(m.id);
            if (!q) return null;
            return (
              <button key={m.id} type="button" onClick={() => onOpen(q)} className="min-h-11 rounded-2xl bg-neon-blue/10 border border-neon-blue/25 px-3 py-2 text-left text-sm flex items-center gap-2">
                <span className="flex-1">{title(q)}</span>
                <ChevronRight className="w-4 h-4 text-white/40" aria-hidden />
              </button>
            );
          })}
        </div>
      )}
      {result && !result.blocked && result.matches.length === 0 && (
        <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-3">
          <p className="text-sm font-bold">{texts['ask.nomatch']?.title ?? "We couldn't match that question"}</p>
          <p className="text-xs text-white/65">{texts['ask.nomatch']?.simple ?? 'Try different words, or pick an area below.'}</p>
          {result.areas.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {result.areas.map((a) => (
                <button key={a} type="button" onClick={() => onArea(a)} className="min-h-9 px-3 rounded-full bg-white/10 text-xs font-bold">{texts[`ask.area.${a}`]?.title ?? a}</button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * Jan 2027: for questions about you and a partner, pick the partner from your
 * saved profiles and see how the two charts fit, right here. Both profiles are
 * your own saved ones (saved with that person's permission); nothing is stored.
 */
function PartnerMatch({ profileId, kind, marriage, lang }: { profileId: string; kind: PairKind; marriage: boolean; lang: string }) {
  const navigate = useNavigate();
  const { t: ui } = useJyotishUi();
  const { profiles, ready } = useProfiles();
  const others = profiles.filter((p) => p.id !== profileId);
  const [other, setOther] = useState('');
  const [m, setM] = useState<{ name: string; match: PairMatch; texts: Record<string, ExplainText> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (id: string) => {
    setOther(id);
    setM(null);
    setError('');
    if (!id) return;
    setBusy(true);
    try {
      const r = await pairMatch(profileId, id, kind);
      const texts = await getTexts(r.match.keys, lang).catch(() => ({}));
      setM({ name: r.b.name, match: r.match, texts });
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(false); }
  };

  if (!ready) return null;
  const say = (k: string) => m?.texts[k];
  const cls = m ? ({ high: 'text-emerald-200', good: 'text-sky-200', low: 'text-amber-200' } as const)[m.match.level] : '';
  return (
    <section className="rounded-2xl bg-white/[0.04] border border-white/10 p-3 flex flex-col gap-2" aria-label="Your partner">
      <h3 className="text-sm font-bold flex items-center gap-1.5"><HeartHandshake className="w-4 h-4 text-pink-300" aria-hidden />{ui('ui.ask.partner_pick', 'Compare with your partner')}</h3>
      {others.length === 0 ? (
        <p className="text-xs text-white/60">{ui('ui.ask.partner_none', 'Add your partner\'s birth details on the Jyotish home (with their permission), then pick them here.')}</p>
      ) : (
        <select value={other} onChange={(e) => void run(e.target.value)} aria-label="Partner" className="min-h-11 rounded-xl bg-white/[0.06] border border-white/10 px-3 text-sm">
          <option value="">{ui('ui.ask.partner_choose', 'Pick your partner')}</option>
          {others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      )}
      {busy && <p className="text-xs text-white/50">{ui('ui.ask.reading', 'Reading your chart…')}</p>}
      {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
      {m && (
        <div className="flex flex-col gap-1.5">
          <p className={`text-xl font-extrabold ${cls}`}>{m.match.score}<span className="text-xs text-white/50">/100</span> <span className="text-sm">{say(`pair.level.${m.match.level}`)?.title}</span></p>
          {say(`pair.level.${m.match.level}`) && <p className="text-xs text-white/70">{say(`pair.level.${m.match.level}`)!.simple}</p>}
          {m.match.factors.map((f) => (
            <div key={f.id} className="flex items-center gap-2 text-[11px]">
              <span className="flex-1 text-white/75">{say(f.key)?.title ?? f.id}</span>
              <span className="w-20 h-1.5 rounded-full bg-white/10 overflow-hidden"><span className="block h-full bg-neon-blue/70" style={{ width: `${Math.round(f.share * 100)}%` }} /></span>
            </div>
          ))}
          {say('pair.note') && <p className="text-[11px] text-amber-100/80">{say('pair.note')!.simple}</p>}
        </div>
      )}
      {marriage && (
        <button type="button" onClick={() => navigate('/jyotish/match')} className="min-h-10 rounded-xl bg-white/[0.06] border border-white/10 text-xs font-bold">
          {ui('ui.ask.full_match', 'Full marriage match (Guna Milan, Manglik)')}
        </button>
      )}
    </section>
  );
}
