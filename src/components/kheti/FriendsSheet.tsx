/**
 * Kheti Duniya — friends and sharing: friends whose farms you can visit
 * (people you follow who follow you back), your farm card to share in a chat
 * or on Vibes, and the pot challenge.
 */
import { useEffect, useState } from 'react';
import { PulseSendSheet } from '../PulseSheets';
import { setPendingVibeFile } from '../../lib/vibeHandoff';
import { saveFile, shareFile } from '../../lib/awaaz/clip';
import { farmCard } from '../../lib/kheti/card';
import { getFarm, listFriends, type FarmView, type KhetiFriend } from '../../lib/kheti/friendsApi';
import { streakNow } from '../../lib/kheti/diary';
import type { Tf } from '../../lib/kheti/i18n';
import type { WorldState } from '../../lib/kheti/state';
import { Btn } from './Sheet';

export function FriendsSheet({ t, world, onVisit, onVibes }: { t: Tf; world: WorldState; onVisit: (f: FarmView) => void; onVibes: () => void }) {
  const [tab, setTab] = useState<'friends' | 'share'>('friends');
  const [friends, setFriends] = useState<KhetiFriend[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [chat, setChat] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { listFriends().then(setFriends).catch((e: Error) => { setErr(e.message); setFriends([]); }); }, []);

  const link = `${window.location.origin}/games/kheti`;
  const shareText = t('shareText', { n: world.learn.passed.length });
  const card = async () => new File([await farmCard({
    title: t('title'), region: t(`region_${world.home}`), beds: world.farm.beds, footer: t('cardFooter'),
    lines: [t('cardLearned', { n: world.learn.passed.length }), t('cardStreak', { n: streakNow(world.streak) }), t('cardVisited', { n: world.visited.length })],
  })], 'kheti-duniya.png', { type: 'image/png' });

  const visit = async (u: string) => {
    setBusy(u);
    try { onVisit(await getFarm(u)); } catch (e) { setNote((e as Error).message); } finally { setBusy(null); }
  };

  return (
    <div className="space-y-3 text-sm">
      <div className="flex gap-1.5" role="tablist">
        {(['friends', 'share'] as const).map((x) => (
          <button key={x} role="tab" aria-selected={tab === x} onClick={() => setTab(x)} className={`flex-1 py-2 rounded-xl text-xs font-semibold ${tab === x ? 'bg-lime-500 text-black' : 'bg-white/10'}`}>{t(`ftab_${x}`)}</button>
        ))}
      </div>
      {tab === 'friends' && (
        <div className="space-y-2">
          <p className="text-white/70">{t('friendsIntro')}</p>
          {friends === null && <p className="text-white/50">{t('loading')}</p>}
          {err && <p className="text-amber-300 text-xs">{err}</p>}
          {friends && !friends.length && !err && <p className="text-white/60">{t('noFriends')}</p>}
          <ul className="space-y-1.5">
            {friends?.map((f) => (
              <li key={f.username} className="flex items-center gap-3 bg-white/5 rounded-xl px-3 py-2">
                {f.avatarUrl ? <img src={f.avatarUrl} alt="" className="w-8 h-8 rounded-full object-cover" /> : <span className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center" aria-hidden>👤</span>}
                <span className="flex-1 min-w-0 truncate">{f.displayName || f.username}</span>
                <Btn small kind="main" disabled={busy === f.username} onClick={() => void visit(f.username)}>{t('visitFarm')}</Btn>
              </li>
            ))}
          </ul>
        </div>
      )}
      {tab === 'share' && (
        <div className="space-y-2">
          <p className="text-white/70">{t('shareIntro')}</p>
          <div className="grid grid-cols-2 gap-2">
            <Btn kind="main" onClick={async () => { const f = await card(); if (!(await shareFile(f, `${shareText} ${link}`))) { saveFile(f); setNote(t('savedInstead')); } }}>📤 {t('shareCard')}</Btn>
            <Btn onClick={async () => { saveFile(await card()); setNote(t('saved')); }}>💾 {t('saveCard')}</Btn>
            <Btn onClick={async () => { setPendingVibeFile(await card(), shareText); onVibes(); }}>🎬 {t('toVibes')}</Btn>
            <Btn onClick={() => setChat(true)}>💬 {t('sendChat')}</Btn>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 p-3 mt-2">
            <p className="font-semibold">🪴 {t('potChallenge')}</p>
            <p className="text-xs text-white/60">{t('potChallengeLine')}</p>
            <div className="mt-2"><Btn small onClick={onVibes}>{t('potChallengeGo')}</Btn></div>
          </div>
        </div>
      )}
      {note && <p role="status" className="text-amber-200 text-xs">{note}</p>}
      <PulseSendSheet isOpen={chat} onClose={() => setChat(false)} post={{ id: 'kheti_duniya', caption: shareText }}
        linkShare={{ url: link, message: `${shareText}\n${link}`, title: t('title') }}
        onShareComplete={(_x: string, message: string) => { setChat(false); setNote(message || t('sent')); }} />
    </div>
  );
}
