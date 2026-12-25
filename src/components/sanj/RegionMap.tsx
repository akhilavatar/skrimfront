/**
 * Sanjeevani — a region's map: its 10 districts along a winding road, each
 * coloured by how far the player has taken it back (abandoned, contested,
 * secured, recovering, rebuilt). Tapping a district shows its missions.
 * No mission counts are shown.
 */
import { STATE_COLOUR, STATE_EMOJI, districtName, type DistrictInfo } from '../../lib/sanj/districts';
import { useSanjT } from '../../lib/sanj/i18n';

/** Where each district sits on the 360 x 200 map. */
const SPOTS: [number, number][] = [[40, 165], [100, 135], [70, 80], [140, 45], [195, 100], [250, 62], [312, 40], [320, 115], [262, 155], [190, 172]];

export default function RegionMap({ region, info, current, made, onPick, ground, road }: {
  region: number; info: DistrictInfo[]; current: number; made: (d: number) => boolean; onPick: (d: number) => void; ground: string; road: string;
}) {
  const { t } = useSanjT();
  const path = SPOTS.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  const cur = info[current - 1];
  return (
    <div className="rounded-2xl overflow-hidden mb-3 border border-white/10" style={{ background: ground }}>
      <svg viewBox="0 0 360 200" className="w-full block" role="group" aria-label={t('regionMap', { r: t(`region_${region}`) })}>
        <path d="M0,20 C80,60 120,10 200,30 S320,90 360,70" stroke="#3b82f6" strokeOpacity="0.45" strokeWidth="10" fill="none" />
        <path d={path} stroke={road} strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={path} stroke="#f5f0e1" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="4 5" fill="none" />
        {info.map((d, i) => {
          const [x, y] = SPOTS[i], can = made(d.d), sel = d.d === current;
          return (
            <g key={d.d} onClick={() => can && onPick(d.d)} style={{ cursor: can ? 'pointer' : 'default' }} opacity={can ? 1 : 0.45}
              role="button" aria-label={`${districtName(region, d.d)} · ${t(`dstate_${d.state}`)}`} tabIndex={can ? 0 : -1}
              onKeyDown={(e) => { if (can && (e.key === 'Enter' || e.key === ' ')) onPick(d.d); }}>
              <circle cx={x} cy={y} r={sel ? 17 : 14} fill={STATE_COLOUR[d.state]} stroke={sel ? '#bef264' : '#1c1917'} strokeWidth={sel ? 3 : 2} />
              <text x={x} y={y + 5} textAnchor="middle" fontSize="14">{can ? STATE_EMOJI[d.state] : '🔒'}</text>
            </g>
          );
        })}
      </svg>
      {cur && (
        <div className="px-3 py-2 bg-black/40 flex items-center gap-2">
          <span className="text-lg" aria-hidden>{STATE_EMOJI[cur.state]}</span>
          <div className="flex-1 min-w-0">
            <p className="text-white font-black text-sm truncate">{districtName(region, cur.d)}</p>
            <p className="text-white/70 text-[11px]">{t(`dstate_${cur.state}`)} · ★ {cur.stars.toLocaleString('en-IN')}</p>
          </div>
          {!cur.boss && cur.state !== 'abandoned' && <span className="text-[10px] text-amber-200/90 font-bold">{t('bossAhead')}</span>}
        </div>
      )}
    </div>
  );
}
