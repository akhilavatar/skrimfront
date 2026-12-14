import React, { useState, useEffect } from 'react';
import { getAudience, type CreatorAudience } from '../../lib/creatorAnalyticsApi';
import { listResolvedContacts } from '../../lib/contactResolution';

/**
 * Resolves a Top Fan's display name/avatar the same way
 * groupChatMembership.ts's resolveGroupSenderDisplay / pulseContentApi.ts's
 * resolvePulseAuthorDisplay already do elsewhere in this app — there is no
 * server-side userId -> display-name endpoint anywhere in skrimchat-
 * signaling, so a fan this device has resolved via "Add Contact by
 * Username" gets a real name; everyone else gets a deterministic
 * placeholder derived from their own real userId (never invented).
 */
function resolveFanDisplay(userId: string): { name: string; avatar: string; username: string | null } {
  const resolvedContact = listResolvedContacts().find((c) => c.signalingUserId === userId);
  const avatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(userId)}`;
  if (resolvedContact) {
    return { name: resolvedContact.username, avatar, username: resolvedContact.username };
  }
  const shortId = userId.length > 6 ? userId.slice(-6) : userId;
  return { name: `Fan #${shortId}`, avatar, username: null };
}

export function AudienceTab() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [audience, setAudience] = useState<CreatorAudience | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await getAudience();
        if (active) setAudience(data);
      } catch (err) {
        console.warn('Creator audience fetch failed:', err);
        if (active) setError("Couldn't load your audience right now.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-24 px-6">
        <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-neon-blue animate-spin mb-4" />
        <p className="text-sm text-gray-500 font-mono tracking-wider">COMPILING AUDIENCE DATA...</p>
      </div>
    );
  }

  if (error || !audience) {
    return (
      <div className="flex flex-col items-center justify-center text-center py-20 px-6">
        <span className="text-4xl mb-3">⚠️</span>
        <p className="text-sm text-gray-500">{error || "Couldn't load your audience."}</p>
      </div>
    );
  }

  const { totalFollowers, locations, locationDataAvailable, topFans } = audience;

  return (
    <div className="p-4 flex flex-col gap-6">
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-bold text-white">{totalFollowers.toLocaleString()}</span>
        <span className="text-xs text-gray-500">total followers</span>
      </div>

      {/* Gender/Age demographics removed entirely — this app's user profiles
          have no gender or age/birthdate field anywhere, so there is no
          honest data to show here (see creatorAnalyticsService.ts's
          getCreatorAudience doc comment). Showing an empty chart would be
          as misleading as the old fabricated percentages. */}

      {/* Top locations — real, or an honest prompt when too few followers have set one. */}
      <div className="bg-skrim-surface rounded-2xl border border-white/5 p-4">
        <h3 className="text-xs font-bold uppercase text-gray-400 mb-3">Top Locations</h3>
        {!locationDataAvailable ? (
          <p className="text-xs text-gray-500 leading-relaxed">
            {totalFollowers === 0
              ? 'Get your first followers to see where your audience is from.'
              : "Not enough of your followers have set a location yet to show a breakdown. Ask them to add theirs in Settings — or add your own so others can see it."}
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {locations.map((loc) => {
              const pct = totalFollowers > 0 ? Math.round((loc.count / totalFollowers) * 100) : 0;
              return (
                <div key={loc.location} className="flex justify-between items-center text-sm">
                  <span className="font-medium text-white">📍 {loc.location}</span>
                  <span className="font-bold text-gray-300">{loc.count} ({pct}%)</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Top fans — real, ranked by real (reactions + comments) interaction count on the caller's own content. */}
      <div className="bg-skrim-surface rounded-2xl border border-white/5 p-4">
        <h3 className="text-xs font-bold uppercase text-gray-400 mb-3">Top Fans</h3>
        {topFans.length === 0 ? (
          <p className="text-xs text-gray-500">No interactions yet — once fans react or comment on your content, they'll show up here.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {topFans.map((fan) => {
              const display = resolveFanDisplay(fan.userId);
              return (
                <div key={fan.userId} className="flex items-center gap-3 text-left">
                  <img src={display.avatar} alt="" className="w-10 h-10 rounded-full object-cover" />
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-white">{display.name}</p>
                    <p className="text-[11px] text-gray-500">{fan.interactionCount} interactions</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
