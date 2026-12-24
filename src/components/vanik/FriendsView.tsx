/**
 * Vanik with friends: make a room (or join one by code or from a chat's
 * invite card), pick the map and how you'll play, invite people from your
 * chats, then play turn by turn. The server runs the game and keeps the
 * season cards secret; this screen only sends your move and asks for news.
 *
 * No coins are paid for games with friends. The friends rating moves instead.
 */
import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { GameInviteModal } from '../GameInviteModal';
import { resolveMyUserId } from '../../lib/notificationsApi';
import { useVanikT, inr } from '../../lib/vanik/i18n';
import { forgetRoom, myPartyName, myRooms, party, rememberRoom, type BoardRow, type Mode, type PartyRoom } from '../../lib/vanik/partyApi';
import { REGIONS, regionsBuilt } from '../../lib/vanik/regions';
import { ageOfMap } from '../../lib/vanik/maps';
import { AGE_EMOJI } from '../../lib/vanik/ages';
import { pratishtha, type Action } from '../../lib/vanik/sim';
import type { GoodId } from '../../lib/vanik/goods';
import { loadFlag } from '../../lib/vanik/kit';
import { regionOpen, type RegionProgress } from '../../lib/vanik/progress';
import { VanikMap } from './VanikMap';
import { DigitalPanel, HundiPanel, Log, SeasonBanner, TownPanel } from '../../screens/VanikScreen';

/** Maps you've opened in solo play (the same check the server makes). */
export function openMaps(all: RegionProgress): { region: number; mapNo: number }[] {
  const out: { region: number; mapNo: number }[] = [];
  for (let r = 1; r <= regionsBuilt(); r++) {
    if (!regionOpen(all, r)) continue;
    const h = all[r - 1]?.highestLevel ?? 0;
    for (let m = 1; m <= 10; m++) if (m === 1 || h >= (m - 1) * 100) out.push({ region: r, mapNo: m });
  }
  return out;
}

export function FriendsView({ all, joinCode, roomParam, onBack }: { all: RegionProgress; joinCode?: string | null; roomParam?: string | null; onBack: () => void }) {
  const { t } = useVanikT();
  const [room, setRoom] = useState<PartyRoom | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState(joinCode ?? '');
  const [board, setBoard] = useState<BoardRow[] | null>(null);
  const maps = openMaps(all);
  const [pick, setPick] = useState(0);
  const run = async (fn: () => Promise<PartyRoom>) => {
    setBusy(true); setErr(null);
    try { const r = await fn(); setRoom(r); rememberRoom(r.roomId, r.code); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  // a link from a chat joins straight away; a notification opens the room
  useEffect(() => {
    if (joinCode) void run(() => party.join(joinCode, myPartyName()));
    else if (roomParam) void run(() => party.get(roomParam));
    party.board().then(setBoard).catch(() => setBoard([]));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (room && room.status !== 'lobby' && room.game) return <FriendsGame first={room} onBack={() => setRoom(null)} />;
  if (room) return <Lobby room={room} onRoom={setRoom} onBack={() => { setRoom(null); }} />;

  const mine = myRooms();
  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-[calc(var(--bottom-nav-h)+3rem)]">
      <div className="max-w-xl mx-auto">
        <div className="flex items-center gap-2 py-3">
          <button onClick={onBack} aria-label={t('back')} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
          <p className="text-white font-black">👥 {t('friends')}</p>
        </div>
        <p className="text-white/60 text-xs mb-3">{t('friendsLine')}</p>
        {err && <p className="mb-3 rounded-xl bg-red-500/15 border border-red-400/30 text-red-200 text-xs px-3 py-2">{err}</p>}
        <div className="rounded-2xl bg-white/5 border border-white/10 p-3 mb-3">
          <p className="text-white text-sm font-black mb-2">{t('newRoom')}</p>
          <div className="flex gap-1.5 overflow-x-auto pb-2">
            {maps.map((m, i) => (
              <button key={`${m.region}-${m.mapNo}`} onClick={() => setPick(i)} className={`shrink-0 px-3 py-2 rounded-xl text-xs font-bold border ${pick === i ? 'border-amber-300 bg-amber-300/15 text-white' : 'border-white/10 text-white/70'}`}>
                {AGE_EMOJI[ageOfMap(m.mapNo)]} {t(REGIONS[m.region - 1].maps[m.mapNo - 1].key)}
              </button>
            ))}
          </div>
          <button disabled={busy || !maps.length} onClick={() => run(() => party.create(myPartyName(), maps[pick].region, maps[pick].mapNo))} className="w-full py-3 rounded-xl bg-amber-400 text-black font-black disabled:opacity-50">{t('makeRoom')}</button>
        </div>
        <div className="rounded-2xl bg-white/5 border border-white/10 p-3 mb-3">
          <p className="text-white text-sm font-black mb-2">{t('joinRoom')}</p>
          <div className="flex gap-2">
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))} placeholder="ABC123" aria-label={t('roomCode')}
              className="flex-1 min-w-0 rounded-xl bg-black/30 border border-white/15 px-3 py-2.5 text-white font-black tracking-widest" />
            <button disabled={busy || code.length < 4} onClick={() => run(() => party.join(code, myPartyName()))} className="px-4 rounded-xl bg-white/15 text-white font-black disabled:opacity-40">{t('join')}</button>
          </div>
        </div>
        {mine.length > 0 && (
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3 mb-3">
            <p className="text-white text-sm font-black mb-2">{t('yourRooms')}</p>
            {mine.map((r) => (
              <button key={r.roomId} onClick={() => run(() => party.get(r.roomId)).catch(() => forgetRoom(r.roomId))} className="w-full text-left px-3 py-2 rounded-xl bg-black/20 text-white text-sm font-bold mb-1.5">🏠 {r.code}</button>
            ))}
          </div>
        )}
        <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
          <p className="text-white text-sm font-black mb-1">🏆 {t('friendsBoard')}</p>
          <p className="text-white/50 text-[11px] mb-2">{t('friendsBoardLine')}</p>
          {board === null ? <p className="text-white/50 text-xs">{t('loading')}</p> : board.length === 0 ? <p className="text-white/50 text-xs">{t('noBoard')}</p> : board.map((b, i) => (
            <p key={b.userId} className={`flex justify-between text-sm py-1 ${b.me ? 'text-amber-300 font-black' : 'text-white'}`}><span>{i + 1}. {b.me ? t('you') : b.name}</span><span>{inr(b.rating)} · {t('gamesWins', { g: b.games, w: b.wins })}</span></p>
          ))}
        </div>
        <p className="text-center text-white/40 text-[11px] mt-3">{t('noCoinsFriends')}</p>
      </div>
    </div>
  );
}

function Lobby({ room, onRoom, onBack }: { room: PartyRoom; onRoom: (r: PartyRoom) => void; onBack: () => void }) {
  const { t } = useVanikT();
  const [invite, setInvite] = useState(false);
  const [seats, setSeats] = useState(Math.max(2, room.players.length));
  const [mode, setMode] = useState<Mode>('turns');
  const [hours, setHours] = useState<1 | 12 | 24>(24);
  const [err, setErr] = useState<string | null>(null);
  const isHost = room.hostId === resolveMyUserId();
  // poll for friends joining and for the host starting
  useEffect(() => {
    const id = window.setInterval(() => { party.get(room.roomId).then(onRoom).catch(() => {}); }, 3000);
    return () => window.clearInterval(id);
  }, [room.roomId, onRoom]);
  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-[calc(var(--bottom-nav-h)+3rem)]">
      <div className="max-w-xl mx-auto">
        <div className="flex items-center gap-2 py-3">
          <button onClick={onBack} aria-label={t('back')} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
          <p className="text-white font-black">🏠 {t('room')} · <span className="tracking-widest">{room.code}</span></p>
        </div>
        <p className="text-white/70 text-xs mb-2">{AGE_EMOJI[ageOfMap(room.mapNo)]} {t(REGIONS[room.region - 1].maps[room.mapNo - 1].key)}</p>
        <div className="rounded-2xl bg-white/5 border border-white/10 p-3 mb-3">
          {room.players.filter((p) => !p.left).map((p) => <p key={p.userId} className="text-white text-sm py-1">👤 {p.name}{p.userId === room.hostId ? ` · ${t('host')}` : ''}</p>)}
          {Array.from({ length: Math.max(0, seats - room.players.filter((p) => !p.left).length) }, (_, i) => <p key={i} className="text-white/50 text-sm py-1">🤖 {t('botSeat')}</p>)}
        </div>
        <button onClick={() => setInvite(true)} className="w-full py-3 rounded-xl bg-white/10 text-white font-black mb-3">💬 {t('inviteFromChat')}</button>
        <GameInviteModal isOpen={invite} onClose={() => setInvite(false)} gameId="vanik" gameLabel="Vanik" gameEmoji="🐂" link={`/games/vanik?party=${room.code}`} message={t('inviteMessage', { code: room.code })} />
        {isHost ? (
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3">
            <p className="text-white/70 text-xs font-bold mb-1">{t('seats')}</p>
            <div className="flex gap-2 mb-3">{[2, 3, 4].map((n) => <button key={n} disabled={n < room.players.filter((p) => !p.left).length} onClick={() => setSeats(n)} className={`flex-1 py-2 rounded-xl text-sm font-black ${seats === n ? 'bg-amber-400 text-black' : 'bg-white/10 text-white'} disabled:opacity-30`}>{n}</button>)}</div>
            <p className="text-white/70 text-xs font-bold mb-1">{t('howPlay')}</p>
            <div className="flex gap-2 mb-2">
              <button onClick={() => setMode('turns')} className={`flex-1 py-2 rounded-xl text-xs font-black ${mode === 'turns' ? 'bg-amber-400 text-black' : 'bg-white/10 text-white'}`}>📨 {t('modeTurns')}</button>
              <button onClick={() => setMode('live')} className={`flex-1 py-2 rounded-xl text-xs font-black ${mode === 'live' ? 'bg-amber-400 text-black' : 'bg-white/10 text-white'}`}>⚡ {t('modeLive')}</button>
            </div>
            {mode === 'turns' && <div className="flex gap-2 mb-2">{([24, 12, 1] as const).map((h) => <button key={h} onClick={() => setHours(h)} className={`flex-1 py-2 rounded-xl text-xs font-bold ${hours === h ? 'bg-white text-black' : 'bg-white/10 text-white'}`}>{t('hoursN', { n: h })}</button>)}</div>}
            <p className="text-white/50 text-[11px] mb-3">{mode === 'turns' ? t('turnsLine', { n: hours }) : t('liveLine')}</p>
            {err && <p className="mb-2 text-red-300 text-xs">{err}</p>}
            <button onClick={() => party.start(room.roomId, seats, mode, hours).then(onRoom).catch((e) => setErr((e as Error).message))} className="w-full py-3 rounded-xl bg-amber-400 text-black font-black">{t('startGame')}</button>
          </div>
        ) : <p className="text-white/60 text-sm text-center">{t('waitHost')}</p>}
      </div>
    </div>
  );
}

function FriendsGame({ first, onBack }: { first: PartyRoom; onBack: () => void }) {
  const { t } = useVanikT();
  const [room, setRoom] = useState(first);
  const [selected, setSelected] = useState<number | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [flag] = useState(loadFlag);
  const [now, setNow] = useState(Date.now());
  const s = room.game!;
  const me = room.me;
  const myTurn = !s.over && s.current === me && !room.botSeats.includes(me);
  const nameOf = useCallback((seat: number) => {
    if (seat === me) return t('you');
    const p = room.players.find((x) => x.seat === seat);
    return p && !s.players[seat]?.bot ? p.name : t(s.players[seat]?.name ?? '');
  }, [room, me, s, t]);

  // ask the server for news: often in the live mode, less often turn by turn
  useEffect(() => {
    if (s.over) return;
    const every = room.mode === 'live' ? 2000 : myTurn ? 15000 : 5000;
    const id = window.setInterval(() => { party.get(room.roomId).then((r) => { if (r.version !== room.version) setRoom(r); }).catch(() => {}); setNow(Date.now()); }, every);
    return () => window.clearInterval(id);
  }, [room.roomId, room.version, room.mode, myTurn, s.over]);
  useEffect(() => { if (selected === null && s.players[me]) setSelected(s.players[me].start); }, [s, me, selected]);

  const doAction = (a: Action) => {
    party.act(room.roomId, a).then(setRoom).catch((e) => { setNote((e as Error).message); window.setTimeout(() => setNote(null), 2500); });
  };
  const left = room.turnEndsAt ? Math.max(0, new Date(room.turnEndsAt).getTime() - now) : 0;
  const leftText = room.mode === 'live' ? t('secondsLeft', { n: Math.ceil(left / 1000) }) : t('hoursLeft', { n: Math.max(1, Math.ceil(left / 3_600_000)) });
  const mine = s.players[me];
  const goodName = (g: GoodId) => t(g);
  const ranked = [...s.players].sort((a, b) => pratishtha(s, b.id).total - pratishtha(s, a.id).total);

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="flex items-center gap-2 px-3 pt-3 pb-2 shrink-0">
        <button onClick={onBack} aria-label={t('back')} className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center"><ChevronLeft className="w-6 h-6 text-white" /></button>
        <div className="flex-1 min-w-0">
          <p className="text-white font-black text-sm truncate">👥 {room.code} · {t('season', { n: s.turn, m: s.def.turns })}</p>
          <p className="text-amber-300 text-[11px] font-bold truncate">{s.over ? t('gameOver') : myTurn ? `${t('yourTurn')} · ${leftText}` : t('theirTurn', { name: nameOf(s.current) })}</p>
        </div>
        {mine && <div className="px-3 py-1.5 rounded-xl bg-orange-500/20 border border-orange-400/40 text-white text-sm font-black">₹{inr(mine.money)}</div>}
      </div>
      <SeasonBanner card={s.card} def={s.def} turn={s.turn} />
      <VanikMap def={s.def} s={s} selected={selected} onSelect={setSelected} me={me} flag={flag} note={note} nameOf={nameOf} />
      <div className="shrink-0 max-h-[46vh] overflow-y-auto bg-[#2a1d12] border-t border-white/10 px-3 pt-3 pb-[calc(var(--bottom-nav-h,0px)+0.75rem)]">
        {s.over ? (
          <div className="text-center">
            <p className="text-white font-black text-lg">🏆 {t('winnerIs', { name: nameOf(ranked[0].id) })}</p>
            {ranked.map((p, i) => <p key={p.id} className="text-white/80 text-sm">{i + 1}. {nameOf(p.id)} · {inr(pratishtha(s, p.id).total)}</p>)}
            <p className="text-white/50 text-xs mt-2">{t('ratingMoved')}</p>
            <button onClick={onBack} className="mt-3 w-full py-3 rounded-2xl bg-amber-400 text-black font-black">{t('back')}</button>
          </div>
        ) : myTurn ? (
          <>
            <p className="text-white/70 text-xs font-bold mb-2">{t('yourTurn')} · {s.actionsLeft === 1 ? t('actionLeft') : t('actionsLeft', { n: s.actionsLeft })}</p>
            {selected !== null && <TownPanel s={s} town={selected} onAction={doAction} goodName={goodName} me={me} />}
            <DigitalPanel s={s} onAction={doAction} />
            <HundiPanel s={s} onAction={doAction} seat={me} />
            <button onClick={() => doAction({ kind: 'pass' })} className="mt-2 w-full py-2.5 rounded-xl bg-white/5 text-white/70 text-xs font-bold">{t('pass')}</button>
            <Log s={s} nameOf={nameOf} />
          </>
        ) : (
          <>
            <p className="text-white/80 text-sm font-bold">{t('theirTurn', { name: nameOf(s.current) })}</p>
            <p className="text-white/50 text-xs">{room.mode === 'live' ? leftText : t('weTell')}</p>
            {room.botSeats.includes(me) && <p className="text-amber-200 text-xs mt-1">{t('botHasSeat')}</p>}
            <Log s={s} nameOf={nameOf} />
          </>
        )}
      </div>
    </div>
  );
}
