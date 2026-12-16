/**
 * SkrimChat's own date and time pickers. They replace the browser's native
 * <input type="date|time|datetime-local"> pop-ups, which look different on
 * every browser and clash with the app's dark neon style.
 *
 * Values use exactly the same string formats as the native inputs, so call
 * sites only change how they read the new value:
 *   DatePicker      'YYYY-MM-DD'
 *   TimePicker      'HH:MM'            (24-hour)
 *   DateTimePicker  'YYYY-MM-DDTHH:MM' (local time, no timezone)
 *
 * The picker opens as a bottom sheet on phones and a centred card on wider
 * screens, rendered in a portal so it is never clipped by a parent sheet.
 */
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Calendar, Clock, ChevronLeft, ChevronRight, CalendarClock } from 'lucide-react';

// ─── helpers ────────────────────────────────────────────────────────────────

type YMD = { y: number; m: number; d: number }; // m is 0-11
type HM = { h: number; min: number }; // h is 0-23

const pad = (n: number) => String(n).padStart(2, '0');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_SHORT = MONTHS.map((m) => m.slice(0, 3));
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEKDAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function parseDate(s?: string | null): YMD | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || '');
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
}
export function parseTime(s?: string | null): HM | null {
  const m = /(?:^|T)(\d{2}):(\d{2})/.exec(s || '');
  return m ? { h: +m[1], min: +m[2] } : null;
}
const toIsoDate = (v: YMD) => `${v.y}-${pad(v.m + 1)}-${pad(v.d)}`;
const toIsoTime = (v: HM) => `${pad(v.h)}:${pad(v.min)}`;
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
const todayYMD = (): YMD => {
  const t = new Date();
  return { y: t.getFullYear(), m: t.getMonth(), d: t.getDate() };
};
const weekday = (v: YMD) => new Date(v.y, v.m, v.d).getDay();

export function formatDate(v: YMD | null): string {
  return v ? `${v.d} ${MONTHS_SHORT[v.m]} ${v.y}` : '';
}
export function formatTime(v: HM | null): string {
  if (!v) return '';
  const h12 = v.h % 12 || 12;
  return `${h12}:${pad(v.min)} ${v.h >= 12 ? 'PM' : 'AM'}`;
}

const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');

// ─── shell (bottom sheet / centred card) ────────────────────────────────────

function PickerShell({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    const prev = document.activeElement as HTMLElement | null;
    // Focus the selected item (or the panel) once it has rendered.
    const t = window.setTimeout(() => {
      const target = panelRef.current?.querySelector<HTMLElement>('[data-autofocus="true"]') ?? panelRef.current;
      target?.focus({ preventScroll: true });
    }, 40);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.clearTimeout(t);
      prev?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  if (typeof document === 'undefined') return null;
  // Stop clicks inside the picker from reaching sheets/modals underneath.
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[100000] flex items-end sm:items-center justify-center" onClick={stop} onMouseDown={stop} onPointerDown={stop} onTouchStart={stop}>
          <motion.div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0 : 0.18 }}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            tabIndex={-1}
            className="skrim-picker relative w-full sm:w-[372px] max-h-[92vh] overflow-hidden rounded-t-[28px] sm:rounded-[28px] border border-white/10 bg-[#110D19] text-white shadow-[0_30px_80px_-20px_rgba(176,38,255,0.45)] outline-none pb-[env(safe-area-inset-bottom)]"
            initial={reduce ? { opacity: 0 } : { y: 40, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { y: 30, opacity: 0, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34, mass: 0.8 }}
          >
            {/* soft aurora behind the header */}
            <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[130%] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(176,38,255,0.35),rgba(255,45,135,0.12),transparent)] blur-2xl" />
            <div className="relative">
              <div className="sm:hidden mx-auto mt-2.5 h-1 w-10 rounded-full bg-white/20" />
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

// ─── hero (big selected value at the top) ───────────────────────────────────

function Hero({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="px-6 pt-5 pb-4">
      <p className="text-[13px] font-medium text-white/50">{label}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

// ─── calendar ───────────────────────────────────────────────────────────────

type View = 'days' | 'months' | 'years';

function CalendarBody({
  value,
  onPick,
  min,
  max,
  startView = 'days',
  layoutGroup,
}: {
  value: YMD | null;
  onPick: (v: YMD) => void;
  min?: string;
  max?: string;
  startView?: View;
  layoutGroup: string;
}) {
  const today = todayYMD();
  const minD = parseDate(min);
  const maxD = parseDate(max);
  const anchor = value ?? (maxD && toIsoDate(maxD) < toIsoDate(today) ? maxD : minD && toIsoDate(minD) > toIsoDate(today) ? minD : today);
  const [viewY, setViewY] = useState(anchor.y);
  const [viewM, setViewM] = useState(anchor.m);
  const [view, setView] = useState<View>(startView);
  const [dir, setDir] = useState(0);
  const reduce = useReducedMotion();

  const isOut = (v: YMD) => {
    const iso = toIsoDate(v);
    return (!!minD && iso < toIsoDate(minD)) || (!!maxD && iso > toIsoDate(maxD));
  };
  const monthOut = (y: number, m: number) =>
    (!!minD && (y < minD.y || (y === minD.y && m < minD.m))) || (!!maxD && (y > maxD.y || (y === maxD.y && m > maxD.m)));

  const canPrev = !monthOut(viewM === 0 ? viewY - 1 : viewY, viewM === 0 ? 11 : viewM - 1);
  const canNext = !monthOut(viewM === 11 ? viewY + 1 : viewY, viewM === 11 ? 0 : viewM + 1);
  const shift = (delta: number) => {
    setDir(delta);
    const d = new Date(viewY, viewM + delta, 1);
    setViewY(d.getFullYear());
    setViewM(d.getMonth());
  };

  const years = useMemo(() => {
    const top = maxD ? maxD.y : today.y + 10;
    const bottom = minD ? minD.y : today.y - 100;
    const list: number[] = [];
    for (let y = top; y >= bottom; y--) list.push(y);
    return list;
  }, [minD?.y, maxD?.y, today.y]);

  const yearsRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (view !== 'years') return;
    const el = yearsRef.current?.querySelector<HTMLElement>(`[data-year="${viewY}"]`);
    if (el && yearsRef.current) yearsRef.current.scrollTop = el.offsetTop - yearsRef.current.clientHeight / 2 + el.clientHeight / 2;
  }, [view]);

  // Arrow-key navigation inside the day grid.
  const gridRef = useRef<HTMLDivElement>(null);
  const onGridKey = (e: React.KeyboardEvent) => {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (!(e.key in steps)) return;
    e.preventDefault();
    const cur = Number((document.activeElement as HTMLElement)?.dataset?.day || 1);
    const d = new Date(viewY, viewM, cur + steps[e.key]);
    if (d.getMonth() !== viewM || d.getFullYear() !== viewY) {
      setViewY(d.getFullYear());
      setViewM(d.getMonth());
    }
    window.setTimeout(() => gridRef.current?.querySelector<HTMLElement>(`[data-day="${d.getDate()}"]`)?.focus(), 0);
  };

  const header = (
    <div className="flex items-center justify-between px-4 pb-2">
      <button
        type="button"
        onClick={() => setView(view === 'days' ? 'years' : 'days')}
        className="group flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[15px] font-semibold text-white hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple"
        aria-label={view === 'days' ? 'Choose month and year' : 'Back to days'}
      >
        {view === 'years' ? 'Pick a year' : view === 'months' ? viewY : `${MONTHS[viewM]} ${viewY}`}
        <ChevronRight className={cx('h-4 w-4 text-neon-purple transition-transform', view === 'days' ? 'rotate-90' : '-rotate-90')} />
      </button>
      {view === 'days' && (
        <div className="flex gap-1">
          <button type="button" disabled={!canPrev} onClick={() => shift(-1)} aria-label="Previous month" className="grid h-9 w-9 place-items-center rounded-full text-white/80 hover:bg-white/10 disabled:opacity-25 disabled:hover:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" disabled={!canNext} onClick={() => shift(1)} aria-label="Next month" className="grid h-9 w-9 place-items-center rounded-full text-white/80 hover:bg-white/10 disabled:opacity-25 disabled:hover:bg-transparent focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );

  if (view === 'years') {
    return (
      <div>
        {header}
        <div ref={yearsRef} className="relative mx-3 grid max-h-[264px] grid-cols-4 gap-1.5 overflow-y-auto px-1 pb-2 [scrollbar-width:thin] [scrollbar-color:rgba(176,38,255,0.45)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-neon-purple/45 [&::-webkit-scrollbar-track]:bg-transparent">
          {years.map((y) => {
            const sel = y === viewY;
            return (
              <button
                key={y}
                type="button"
                data-year={y}
                data-autofocus={sel ? 'true' : undefined}
                onClick={() => {
                  setViewY(y);
                  setView('months');
                }}
                className={cx(
                  'h-11 rounded-2xl text-[15px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple',
                  sel ? 'bg-gradient-to-br from-neon-purple-2 to-neon-purple text-white font-semibold' : y === today.y ? 'text-neon-blue hover:bg-white/5' : 'text-white/80 hover:bg-white/5',
                )}
              >
                {y}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (view === 'months') {
    return (
      <div>
        {header}
        <div className="grid grid-cols-3 gap-2 px-4 pb-3">
          {MONTHS_SHORT.map((name, m) => {
            const out = monthOut(viewY, m);
            const sel = value && value.y === viewY && value.m === m;
            return (
              <button
                key={name}
                type="button"
                disabled={out}
                data-autofocus={m === viewM ? 'true' : undefined}
                onClick={() => {
                  setViewM(m);
                  setDir(0);
                  setView('days');
                }}
                className={cx(
                  'h-14 rounded-2xl text-[15px] font-medium transition-colors disabled:opacity-25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple',
                  sel ? 'bg-gradient-to-br from-neon-purple-2 to-neon-purple text-white font-semibold' : 'bg-white/[0.03] text-white/85 hover:bg-white/10',
                )}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const lead = new Date(viewY, viewM, 1).getDay();
  const count = daysIn(viewY, viewM);
  const cells: Array<number | null> = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  const focusDay = value && value.y === viewY && value.m === viewM ? value.d : today.y === viewY && today.m === viewM ? today.d : 1;

  return (
    <div>
      {header}
      <div className="grid grid-cols-7 px-3">
        {WEEKDAYS.map((w, i) => (
          <div key={w} className={cx('pb-1.5 text-center text-[11px] font-semibold', i === 0 || i === 6 ? 'text-neon-blue/70' : 'text-white/35')}>
            {w}
          </div>
        ))}
      </div>
      <div className="overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={`${viewY}-${viewM}`}
            ref={gridRef}
            role="grid"
            aria-label={`${MONTHS[viewM]} ${viewY}`}
            onKeyDown={onGridKey}
            custom={dir}
            initial={reduce ? false : { x: dir * 40, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : { x: dir * -40, opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="grid grid-cols-7 gap-y-1 px-3 pb-3"
          >
            {cells.map((d, i) => {
              if (d === null) return <div key={`b${i}`} />;
              const v = { y: viewY, m: viewM, d };
              const out = isOut(v);
              const sel = !!value && value.y === viewY && value.m === viewM && value.d === d;
              const isToday = today.y === viewY && today.m === viewM && today.d === d;
              return (
                <button
                  key={d}
                  type="button"
                  data-day={d}
                  data-autofocus={d === focusDay ? 'true' : undefined}
                  tabIndex={d === focusDay ? 0 : -1}
                  disabled={out}
                  aria-pressed={sel}
                  aria-label={`${WEEKDAYS_LONG[weekday(v)]}, ${d} ${MONTHS[viewM]} ${viewY}`}
                  onClick={() => onPick(v)}
                  className={cx(
                    'relative mx-auto grid h-10 w-10 place-items-center rounded-full text-[15px] transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-neon-blue',
                    out ? 'text-white/15 cursor-not-allowed' : sel ? 'text-white font-semibold' : 'text-white/85 hover:bg-white/[0.07]',
                  )}
                >
                  {sel && (
                    <motion.span
                      layoutId={`${layoutGroup}-day`}
                      transition={{ type: 'spring', stiffness: 500, damping: 36 }}
                      className="absolute inset-0 rounded-full bg-gradient-to-br from-neon-purple-2 to-neon-purple shadow-[0_0_18px_rgba(176,38,255,0.65)]"
                    />
                  )}
                  <span className="relative">{d}</span>
                  {isToday && !sel && <span className="absolute bottom-1 h-1 w-1 rounded-full bg-neon-blue" />}
                </button>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

// ─── time wheels ────────────────────────────────────────────────────────────

const ITEM_H = 44;

function Wheel({ items, index, onChange, label }: { items: string[]; index: number; onChange: (i: number) => void; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const settling = useRef(false);

  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollTop = index * ITEM_H;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || settling.current) return;
    if (Math.round(el.scrollTop / ITEM_H) !== index) el.scrollTo({ top: index * ITEM_H, behavior: 'smooth' });
  }, [index]);

  const onScroll = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const el = ref.current;
      if (!el) return;
      const i = Math.max(0, Math.min(items.length - 1, Math.round(el.scrollTop / ITEM_H)));
      if (i !== index) {
        settling.current = true;
        onChange(i);
        window.setTimeout(() => (settling.current = false), 50);
      }
    }, 90);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const i = (index + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      onChange(i);
    }
  };

  return (
    <div
      ref={ref}
      role="listbox"
      aria-label={label}
      aria-activedescendant={`${label}-${index}`}
      tabIndex={0}
      onScroll={onScroll}
      onKeyDown={onKey}
      className="relative h-[220px] w-[72px] snap-y snap-mandatory overflow-y-scroll rounded-2xl outline-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden focus-visible:ring-2 focus-visible:ring-neon-purple/60 [mask-image:linear-gradient(to_bottom,transparent,black_30%,black_70%,transparent)]"
    >
      <div style={{ height: ITEM_H * 2 }} />
      {items.map((it, i) => (
        <div
          key={it}
          id={`${label}-${i}`}
          role="option"
          aria-selected={i === index}
          onClick={() => onChange(i)}
          style={{ height: ITEM_H }}
          className={cx(
            'snap-center flex cursor-pointer items-center justify-center tabular-nums transition-all duration-150',
            i === index ? 'text-[26px] font-semibold text-white' : Math.abs(i - index) === 1 ? 'text-[19px] text-white/45' : 'text-[16px] text-white/20',
          )}
        >
          {it}
        </div>
      ))}
      <div style={{ height: ITEM_H * 2 }} />
    </div>
  );
}

const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTES = Array.from({ length: 60 }, (_, i) => pad(i));

function TimeBody({ value, onChange }: { value: HM; onChange: (v: HM) => void }) {
  const pm = value.h >= 12;
  const hIdx = (value.h % 12 || 12) - 1;
  const setHour = (i: number) => onChange({ ...value, h: ((i + 1) % 12) + (pm ? 12 : 0) });
  const setPeriod = (toPm: boolean) => {
    if (toPm === pm) return;
    onChange({ ...value, h: (value.h + 12) % 24 });
  };
  return (
    <div className="flex items-center justify-center gap-3 px-4 pb-4 pt-1">
      <div className="relative flex items-center">
        {/* selection band */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 rounded-2xl border border-neon-purple/40 bg-gradient-to-r from-neon-purple/15 via-neon-pink/10 to-neon-purple/15" style={{ height: ITEM_H }} />
        <Wheel items={HOURS} index={hIdx} onChange={setHour} label="Hour" />
        <span className="relative -mx-1 text-2xl font-semibold text-neon-blue">:</span>
        <Wheel items={MINUTES} index={value.min} onChange={(i) => onChange({ ...value, min: i })} label="Minute" />
      </div>
      <div role="radiogroup" aria-label="AM or PM" className="flex flex-col gap-1.5 rounded-2xl bg-white/[0.04] p-1.5">
        {(['AM', 'PM'] as const).map((p) => {
          const on = (p === 'PM') === pm;
          return (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPeriod(p === 'PM')}
              className={cx(
                'h-11 w-14 rounded-xl text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple',
                on ? 'bg-gradient-to-br from-neon-purple-2 to-neon-purple text-white shadow-[0_0_14px_rgba(176,38,255,0.5)]' : 'text-white/50 hover:text-white',
              )}
            >
              {p}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── footer + trigger ───────────────────────────────────────────────────────

function Footer({ onCancel, onClear, onConfirm, confirmLabel, confirmDisabled, note }: { onCancel: () => void; onClear?: () => void; onConfirm?: () => void; confirmLabel?: string; confirmDisabled?: boolean; note?: string }) {
  return (
    <div className="border-t border-white/[0.06] px-4 pb-4 pt-3">
      {note && <p className="mb-2.5 px-1 text-xs text-neon-pink">{note}</p>}
      <div className="flex items-center gap-2">
        {onClear && (
          <button type="button" onClick={onClear} className="min-h-11 rounded-full px-3 py-2.5 text-sm font-medium text-white/50 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple">
            Clear
          </button>
        )}
        <div className="flex-1" />
        <button type="button" onClick={onCancel} className="min-h-11 min-w-11 rounded-full px-4 py-2.5 text-sm font-semibold text-white/70 hover:bg-white/5 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple">
          Cancel
        </button>
        {onConfirm && (
          <button
            type="button"
            onClick={onConfirm}
            disabled={confirmDisabled}
            className="min-h-11 rounded-full bg-gradient-to-r from-neon-purple-2 to-neon-purple px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_-8px_rgba(176,38,255,0.7)] transition-opacity disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neon-blue"
          >
            {confirmLabel}
          </button>
        )}
      </div>
    </div>
  );
}

interface TriggerProps {
  id?: string;
  className?: string;
  placeholder?: string;
  disabled?: boolean;
  title?: string;
}

function Trigger({ id, className, placeholder, disabled, title, display, icon: Icon, onOpen, label }: TriggerProps & { display: string; icon: React.ComponentType<{ className?: string }>; onOpen: () => void; label: string }) {
  return (
    <button
      id={id}
      type="button"
      disabled={disabled}
      title={title}
      onClick={onOpen}
      aria-haspopup="dialog"
      aria-label={display ? `${label}: ${display}` : label}
      className={cx('flex items-center justify-between gap-2 text-left disabled:opacity-50', className)}
    >
      <span className={cx('truncate', !display && 'text-white/40')}>{display || placeholder}</span>
      <Icon className="h-4 w-4 shrink-0 text-neon-purple/80" />
    </button>
  );
}

// ─── public components ──────────────────────────────────────────────────────

export interface DatePickerProps extends TriggerProps {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  /** Shown in the picker header and used as the accessible name. */
  label?: string;
  clearable?: boolean;
  /** 'birthday' opens on the year grid when empty, so a date of birth takes three taps. */
  variant?: 'default' | 'birthday';
}

export function DatePicker({ value, onChange, min, max, label = 'Date', clearable, variant = 'default', placeholder = 'Pick a date', ...trigger }: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const v = parseDate(value);
  const gid = React.useId();
  return (
    <>
      <Trigger {...trigger} placeholder={placeholder} display={formatDate(v)} icon={Calendar} onOpen={() => setOpen(true)} label={label} />
      <PickerShell open={open} onClose={() => setOpen(false)} label={label}>
        <Hero label={label}>
          {v ? (
            <p className="text-[30px] font-semibold leading-tight tracking-tight">
              <span className="block text-sm font-medium text-neon-blue/90">{WEEKDAYS_LONG[weekday(v)]}</span>
              {formatDate(v)}
            </p>
          ) : (
            <p className="text-[30px] font-semibold leading-tight tracking-tight text-white/75">{variant === 'birthday' ? 'When were you born?' : 'Choose a day'}</p>
          )}
        </Hero>
        <CalendarBody
          value={v}
          min={min}
          max={max}
          layoutGroup={gid}
          startView={variant === 'birthday' && !v ? 'years' : 'days'}
          onPick={(d) => {
            onChange(toIsoDate(d));
            setOpen(false);
          }}
        />
        <Footer
          onCancel={() => setOpen(false)}
          onClear={
            clearable && v
              ? () => {
                  onChange('');
                  setOpen(false);
                }
              : undefined
          }
        />
      </PickerShell>
    </>
  );
}

export interface TimePickerProps extends TriggerProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
}

export function TimePicker({ value, onChange, label = 'Time', placeholder = 'Pick a time', ...trigger }: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const v = parseTime(value);
  const [draft, setDraft] = useState<HM>(v ?? { h: 9, min: 0 });
  const openPicker = () => {
    setDraft(parseTime(value) ?? { h: 9, min: 0 });
    setOpen(true);
  };
  return (
    <>
      <Trigger {...trigger} placeholder={placeholder} display={formatTime(v)} icon={Clock} onOpen={openPicker} label={label} />
      <PickerShell open={open} onClose={() => setOpen(false)} label={label}>
        <Hero label={label}>
          <p className="text-[40px] font-semibold leading-none tracking-tight tabular-nums">{formatTime(draft)}</p>
        </Hero>
        <TimeBody value={draft} onChange={setDraft} />
        <Footer
          onCancel={() => setOpen(false)}
          confirmLabel="Set time"
          onConfirm={() => {
            onChange(toIsoTime(draft));
            setOpen(false);
          }}
        />
      </PickerShell>
    </>
  );
}

export interface DateTimePickerProps extends TriggerProps {
  value: string;
  onChange: (value: string) => void;
  /** 'YYYY-MM-DDTHH:MM'; earlier moments can't be confirmed. */
  min?: string;
  max?: string;
  label?: string;
  clearable?: boolean;
}

function defaultMoment(min?: string): { d: YMD; t: HM } {
  const now = new Date(Date.now() + 5 * 60000);
  now.setMinutes(Math.ceil(now.getMinutes() / 5) * 5, 0, 0);
  let d: YMD = { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() };
  let t: HM = { h: now.getHours(), min: now.getMinutes() };
  const md = parseDate(min);
  const mt = parseTime(min);
  if (md && mt && `${toIsoDate(md)}T${toIsoTime(mt)}` > `${toIsoDate(d)}T${toIsoTime(t)}`) {
    d = md;
    t = mt;
  }
  return { d, t };
}

export function DateTimePicker({ value, onChange, min, max, label = 'Date and time', clearable, placeholder = 'Pick a date and time', ...trigger }: DateTimePickerProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'date' | 'time'>('date');
  const vd = parseDate(value);
  const vt = parseTime(value);
  const [dDraft, setDDraft] = useState<YMD>(vd ?? defaultMoment(min).d);
  const [tDraft, setTDraft] = useState<HM>(vt ?? defaultMoment(min).t);
  const gid = React.useId();

  const openPicker = () => {
    const def = defaultMoment(min);
    setDDraft(parseDate(value) ?? def.d);
    setTDraft(parseTime(value) ?? def.t);
    setTab('date');
    setOpen(true);
  };

  const iso = `${toIsoDate(dDraft)}T${toIsoTime(tDraft)}`;
  const tooEarly = !!min && iso < min.slice(0, 16);
  const tooLate = !!max && iso > max.slice(0, 16);
  const display = vd && vt ? `${formatDate(vd)}, ${formatTime(vt)}` : '';

  const seg = (which: 'date' | 'time', text: string, sub: string) => (
    <button
      type="button"
      onClick={() => setTab(which)}
      aria-pressed={tab === which}
      className={cx('relative rounded-xl text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-neon-purple', tab === which ? 'text-white' : 'text-white/35 hover:text-white/70')}
    >
      <span className={cx('block text-xs font-medium', tab === which ? 'text-neon-blue/90' : '')}>{sub}</span>
      <span className="block text-[26px] font-semibold leading-tight tracking-tight tabular-nums">{text}</span>
      {tab === which && <motion.span layoutId={`${gid}-tab`} className="absolute -bottom-1.5 left-0 h-[3px] w-full rounded-full bg-gradient-to-r from-neon-purple-2 to-neon-purple" />}
    </button>
  );

  return (
    <>
      <Trigger {...trigger} placeholder={placeholder} display={display} icon={CalendarClock} onOpen={openPicker} label={label} />
      <PickerShell open={open} onClose={() => setOpen(false)} label={label}>
        <Hero label={label}>
          <div className="flex items-end gap-6">
            {seg('date', `${dDraft.d} ${MONTHS_SHORT[dDraft.m]}`, WEEKDAYS_LONG[weekday(dDraft)])}
            {seg('time', formatTime(tDraft), 'Time')}
          </div>
        </Hero>
        <div className="pt-2">
          {tab === 'date' ? (
            <CalendarBody
              value={dDraft}
              min={min?.slice(0, 10)}
              max={max?.slice(0, 10)}
              layoutGroup={gid}
              onPick={(d) => {
                setDDraft(d);
                setTab('time');
              }}
            />
          ) : (
            <TimeBody value={tDraft} onChange={setTDraft} />
          )}
        </div>
        <Footer
          onCancel={() => setOpen(false)}
          onClear={
            clearable && value
              ? () => {
                  onChange('');
                  setOpen(false);
                }
              : undefined
          }
          note={tooEarly ? `Pick a moment after ${formatTime(parseTime(min))} on ${formatDate(parseDate(min))}.` : tooLate ? 'That moment is past the latest allowed time.' : undefined}
          confirmLabel="Set"
          confirmDisabled={tooEarly || tooLate}
          onConfirm={() => {
            onChange(iso);
            setOpen(false);
          }}
        />
      </PickerShell>
    </>
  );
}

/** Converts a full ISO timestamp (e.g. '2026-10-23T11:52:00.000Z') to the picker's local 'YYYY-MM-DDTHH:MM' format. */
export function isoToLocalInput(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
