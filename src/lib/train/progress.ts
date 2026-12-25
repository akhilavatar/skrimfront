/**
 * Local Train Rush progress: one record per line (train_l1 … train_l10 on the
 * server), each with up to 1,000 stations. Station numbers shown to players
 * run on from line to line (line 2 starts at station 1,001).
 */
import { levelProgress, starsOf, type Progress } from '../levelProgress';
import { LINE_COUNT, LINE_SIZE } from './levels';

/** A line opens once you've cleared this many stations of the line before it. */
export const UNLOCK_AFTER = 100;
const stores = Array.from({ length: LINE_COUNT }, (_, i) => levelProgress(`train_l${i + 1}`, `train_l${i + 1}_progress`));
export type TrainProgress = Progress[];
export function cachedAll(): TrainProgress { return stores.map((s) => s.cachedProgress()); }
export async function loadAll(): Promise<TrainProgress> { return Promise.all(stores.map((s) => s.loadProgress().catch(() => s.cachedProgress()))); }
const lOf = (level: number) => Math.ceil(level / LINE_SIZE);
export function saveLevel(level: number, stars: 1 | 2 | 3, score: number): Promise<Progress> { const l = lOf(level); return stores[l - 1].saveLevel(level - (l - 1) * LINE_SIZE, stars, score); }
export function lineOpen(all: TrainProgress, l: number): boolean { return l === 1 || (all[l - 2]?.highestLevel ?? 0) >= UNLOCK_AFTER; }
export function nextInLine(all: TrainProgress, l: number): number { return (l - 1) * LINE_SIZE + Math.min(LINE_SIZE, (all[l - 1]?.highestLevel ?? 0) + 1); }
export function levelOpen(all: TrainProgress, level: number): boolean { const l = lOf(level); return lineOpen(all, l) && level <= nextInLine(all, l); }
export function starsAt(all: TrainProgress, level: number): number { const l = lOf(level); return starsOf(all[l - 1], level - (l - 1) * LINE_SIZE); }
export function totalStars(all: TrainProgress): number { return all.reduce((t, p) => t + (p?.totalStars ?? 0), 0); }
export function stationsDone(all: TrainProgress): number { return all.reduce((t, p) => t + (p?.highestLevel ?? 0), 0); }
