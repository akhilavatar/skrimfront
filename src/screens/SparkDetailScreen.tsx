import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { SparkViewer } from '../components/SparkViewer';
import { useCurrentUser } from '../hooks/useCurrentUser';
import { deleteRecord } from '../lib/services/mediaStorage';
import { getSpark, deleteSpark, sparkViewToLegacyShape, PulseContentApiError } from '../lib/pulseContentApi';
import { resolveMyUserId } from '../lib/mock/skrimAlgorithm';

/**
 * Opens a single Spark directly by ID — reached by tapping a "Spark" bubble
 * shared in Connect (DM), or any other /spark/:sparkId deep link. Builds a
 * one-item groupedSparks array so the existing SparkViewer can render it
 * without needing to be inside the Pulse feed.
 */
export default function SparkDetailScreen() {
  const { sparkId } = useParams<{ sparkId: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const openInsights = searchParams.get('insights') === '1';
  const [reloadTick, setReloadTick] = useState(0);
  const currentUser = useCurrentUser();
  const [group, setGroup] = useState<any[] | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const fetchSpark = async () => {
      try {
        if (!sparkId) throw new Error("No sparkId in route");
        const myUserId = resolveMyUserId();
        const view = await getSpark(sparkId);
        const spark = sparkViewToLegacyShape(view, myUserId);
        if (!active) return;
        if (!spark) {
          setNotFound(true);
          setLoading(false);
          return;
        }
        let viewedSet = new Set<string>();
        try {
          viewedSet = new Set(JSON.parse(localStorage.getItem('skrimchat_viewed_sparks') || '[]'));
        } catch {}
        setGroup([
          {
            id: spark.user?.id || spark.user?.username || 'unknown',
            userId: spark.user?.id || spark.user?.username || 'unknown',
            user: spark.user,
            isOwn: !!spark.isOwn,
            sparks: [{ ...spark, hasViewed: spark.hasViewed || viewedSet.has(spark.id) }],
            maxEnergy: spark.energy,
            hasViewed: spark.hasViewed || viewedSet.has(spark.id),
            energy: spark.energy || 'COLD',
            expiresAt: spark.expiresAt || 0,
          },
        ]);
        setLoading(false);
      } catch (err: any) {
        // No sample Sparks any more — a gone Spark says so, and a network
        // problem says so (with Try again).
        if (!active) return;
        // Low round 6 (SPK-B26): a bad link or one you can't see is "not
        // available", and a signed-out session says so; only real network
        // trouble asks you to check your connection.
        if (!sparkId || (err instanceof PulseContentApiError && (err.code === 'not_found' || err.code === 'invalid' || err.code === 'forbidden'))) {
          setNotFound(true);
        } else if (err instanceof PulseContentApiError && err.code === 'unknown' && /HTTP 401/.test(String(err.message))) {
          setError("You're signed out. Sign in again to see this Spark.");
        } else {
          setError("We couldn't load this Spark. Check your connection and try again.");
        }
        setLoading(false);
      }
    };

    fetchSpark();

    return () => { active = false; };
  }, [sparkId, reloadTick]);

  const handleSparkViewed = (id: string) => {
    try {
      const viewed = new Set(JSON.parse(localStorage.getItem('skrimchat_viewed_sparks') || '[]'));
      viewed.add(id);
      localStorage.setItem('skrimchat_viewed_sparks', JSON.stringify([...viewed]));
    } catch {}
  };

  if (error) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-black text-white gap-4 p-6 text-center">
        <span className="text-5xl text-red-500">⚠️</span>
        <h2 className="text-lg font-bold">Error Loading Spark</h2>
        <p className="text-sm text-gray-400 max-w-xs">{error}</p>
        <div className="flex gap-2 mt-2">
          <button onClick={() => setReloadTick((t) => t + 1)} className="px-6 py-3 bg-neon-purple text-white font-bold rounded-xl text-sm">
            Try again
          </button>
          <button onClick={() => navigate('/')} className="px-6 py-3 bg-white/10 text-white font-bold rounded-xl text-sm">
            Back to Pulse
          </button>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-black text-white gap-4 p-6 text-center">
        <span className="text-5xl">⚡</span>
        <h2 className="text-lg font-bold">This Spark isn't available</h2>
        <p className="text-sm text-gray-400 max-w-xs">It may have expired (Sparks last 24 hours), been deleted, or only be visible to certain people.</p>
        <button onClick={() => navigate('/')} className="px-6 py-3 bg-neon-purple text-white font-bold rounded-xl text-sm mt-2">
          Back to Pulse
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-black text-white gap-3">
        <div className="w-8 h-8 rounded-full border-2 border-t-transparent border-neon-purple animate-spin" />
        <span className="text-xs text-gray-500 font-mono tracking-wider">LOADING SPARK...</span>
      </div>
    );
  }

  if (!group) {
    return <div className="w-full h-full bg-black" />;
  }

  return (
    <SparkViewer
      groupedSparks={group}
      initialUserIndex={0}
      onClose={() => navigate(-1)}
      currentUser={currentUser}
      onSparkViewed={handleSparkViewed}
      initialShowInsights={openInsights}
      onDelete={async (id: string) => {
        // Also used for "collab accepted/declined" — only a real delete of
        // your own Spark goes to the server.
        const own = group?.[0]?.sparks?.[0];
        if (String(id).startsWith('__collab_accepted__')) return;
        // Medium round 5 (SPK-B19): server first; keep it if that fails.
        if (own?.isOwn && own?.serverSparkId === id) {
          try { await deleteSpark(id); } catch (e) { console.warn('Spark delete failed', e); return false; }
        }
        try {
          await deleteRecord('sparks', id);
        } catch (e) {
          console.error("Failed to delete spark:", e);
        }
        navigate(-1);
      }}
    />
  );
}
