import { useMemo, useState, type ReactNode } from 'react';
import {
  User as UserIcon, MessageCircle, Coins, SlidersHorizontal, Shield, Archive, Bell, Eye,
  HardDrive, Timer, ShieldCheck, FileText, LogOut, Search, X, ChevronRight, BarChart3,
} from 'lucide-react';
import {
  SETTINGS_GROUPS, entriesInGroup, searchSettings,
  type SettingsEntry, type SettingsGroupId, type SettingsPageId,
} from '../../lib/settings/settingsIndex';
import { SetupStrip } from './Round8Panels';

const ICONS: Record<SettingsPageId, ReactNode> = {
  personal: <UserIcon className="w-5 h-5 text-neon-blue" />,
  status: <MessageCircle className="w-5 h-5 text-neon-blue" />,
  wallet: <Coins className="w-5 h-5 text-premium-gold" />,
  creator: <BarChart3 className="w-5 h-5 text-neon-purple" />,
  feed: <SlidersHorizontal className="w-5 h-5 text-neon-purple" />,
  privacy: <Shield className="w-5 h-5 text-neon-purple" />,
  retention: <Archive className="w-5 h-5 text-neon-blue" />,
  notifications: <Bell className="w-5 h-5 text-amber-300" />,
  accessibility: <Eye className="w-5 h-5 text-neon-blue" />,
  data: <HardDrive className="w-5 h-5 text-[#1DB954]" />,
  screen_time: <Timer className="w-5 h-5 text-neon-purple" />,
  devices: <ShieldCheck className="w-5 h-5 text-neon-blue" />,
  terms: <FileText className="w-5 h-5 text-white/80" />,
  logout: <LogOut className="w-5 h-5 text-red-400" />,
};

function Row({ entry, onOpen, active, extra }: { entry: SettingsEntry; onOpen: (id: SettingsPageId) => void; active?: boolean; extra?: string }) {
  const danger = entry.id === 'logout';
  return (
    <button
      type="button"
      onClick={() => onOpen(entry.id)}
      data-testid={`settings-row-${entry.id}`}
      aria-current={active ? 'true' : undefined}
      className={`w-full flex items-center gap-3 p-3 min-h-14 rounded-2xl text-left transition ${active ? 'bg-white/10' : danger ? 'hover:bg-red-500/10' : 'hover:bg-white/5'}`}
    >
      <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${danger ? 'bg-red-500/15' : 'bg-white/5'}`} aria-hidden="true">
        {ICONS[entry.id]}
      </span>
      <span className="flex-1 min-w-0">
        <span className={`block font-bold ${danger ? 'text-red-400' : 'text-white'}`}>{entry.title}</span>
        <span className="block text-white/50 text-sm truncate">{extra || entry.description}</span>
      </span>
      {!danger && <ChevronRight className="w-4 h-4 text-white/30 shrink-0" aria-hidden="true" />}
    </button>
  );
}

/**
 * Improvements round 2:
 *  - SET-I11: settings in five groups with a search box at the top;
 *    About/Help/Terms and Log Out at the bottom.
 *  - SET-I22: on a wide screen the home is a two-column panel, groups on
 *    the left and the chosen group's settings on the right.
 */
export function SettingsHome({ onOpen, statusMessage }: {
  onOpen: (id: SettingsPageId) => void;
  statusMessage?: string;
}) {
  const [query, setQuery] = useState('');
  const [wideGroup, setWideGroup] = useState<SettingsGroupId>('account');
  const results = useMemo(() => searchSettings(query), [query]);
  const extraFor = (e: SettingsEntry) => (e.id === 'status' && statusMessage ? `“${statusMessage}”` : undefined);

  const searchBox = (
    <div className="relative">
      <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search settings"
        aria-label="Search settings"
        data-testid="settings-search"
        className="w-full min-h-11 bg-white/5 border border-white/10 rounded-xl pl-9 pr-10 text-sm text-white placeholder:text-gray-500 focus:outline-none focus:border-neon-blue/40"
      />
      {query && (
        <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="absolute right-0 top-0 w-11 h-11 flex items-center justify-center text-white/50 hover:text-white">
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );

  const searchResults = (
    <div className="flex flex-col gap-1" data-testid="settings-search-results">
      {results.length === 0 ? (
        <p className="text-white/50 text-sm px-2 py-6 text-center">No setting matches “{query.trim()}”. Try a simpler word, like “data” or “blocked”.</p>
      ) : results.map((e) => <Row key={e.id} entry={e} onOpen={onOpen} extra={extraFor(e)} />)}
    </div>
  );

  const bottom = (
    <div className="flex flex-col gap-1 pt-2 mt-2 border-t border-white/5">
      {entriesInGroup('bottom').map((e) => <Row key={e.id} entry={e} onOpen={onOpen} />)}
    </div>
  );

  return (
    <div data-testid="settings-home">
      {/* Improvements round 8 (SET-I25) */}
      <SetupStrip onOpen={onOpen} />
      {/* Phones and narrow windows: one list with group headings. */}
      <div className="md:hidden flex flex-col gap-3">
        {searchBox}
        {query.trim() ? searchResults : (
          <>
            {SETTINGS_GROUPS.map((g) => (
              <section key={g.id} aria-label={g.title}>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-white/40 px-3 mb-1">{g.title}</h3>
                <div className="flex flex-col gap-0.5 bg-white/[0.03] rounded-2xl p-1">
                  {entriesInGroup(g.id).map((e) => <Row key={e.id} entry={e} onOpen={onOpen} extra={extraFor(e)} />)}
                </div>
              </section>
            ))}
            {bottom}
          </>
        )}
      </div>

      {/* Wide screens: groups on the left, the chosen group on the right. */}
      <div className="hidden md:grid grid-cols-[300px_1fr] gap-4 min-h-[420px]" data-testid="settings-wide">
        <nav aria-label="Settings groups" className="flex flex-col gap-1 border-r border-white/5 pr-3">
          {searchBox}
          <div className="h-2" />
          {SETTINGS_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => { setWideGroup(g.id); setQuery(''); }}
              aria-current={wideGroup === g.id && !query.trim() ? 'true' : undefined}
              className={`min-h-11 px-3 rounded-xl text-left font-semibold transition ${wideGroup === g.id && !query.trim() ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'}`}
            >
              {g.title}
            </button>
          ))}
          <div className="mt-auto">{bottom}</div>
        </nav>
        <div className="flex flex-col gap-1 min-w-0">
          {query.trim() ? searchResults : (
            <>
              <h3 className="text-lg font-bold text-white px-3 mb-1">{SETTINGS_GROUPS.find((g) => g.id === wideGroup)?.title}</h3>
              {entriesInGroup(wideGroup).map((e) => <Row key={e.id} entry={e} onOpen={onOpen} extra={extraFor(e)} />)}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
