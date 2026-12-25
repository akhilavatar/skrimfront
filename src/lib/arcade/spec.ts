/**
 * The arcade kit: what a game built on it gives the shared screen
 * (components/arcade/ArcadeGame.tsx). The screen does the map of parts and
 * levels, the ready and result panels, daily, weekly, group and friend
 * challenges, sharing, settings and saving; the game gives its levels, its
 * text and a Play view that runs one level and says how it went.
 */
import type { ComponentType } from 'react';
import type { RealScoreGameType } from '../gamesApi';
import type { Lang, TFn } from './i18n';
import type { ArcadeProgress } from './progress';
import type { ArcadeShare } from './share';
import type { PickGroup, Settings } from './settings';
import type { Input } from './inputs';

export type LevelKind = 'normal' | 'challenge' | 'boss' | 'finale';

export interface ArcadeResult {
  won: boolean;
  stars: number;
  score: number;
  /** the one extra number the group board shows (seconds to spare, metres from the mark) */
  x: number;
  /** the result panel's title and, if any, a tip under it (already in the player's language) */
  headline: string;
  tip?: string;
  /** a few short lines about the run */
  lines: string[];
  /** the score card's big line, and the word over the end of the clip */
  cardLine: string;
  clipLabel: string;
}

export interface PlayProps<L> {
  level: L;
  /** false before the start (the level is drawn but nothing moves) */
  running: boolean;
  settings: Settings;
  quality: 'low' | 'medium' | 'high';
  soundOn: boolean;
  t: TFn;
  lang: Lang;
  title: string;
  /** called once, when the level is over, with every recorded move */
  onEnd(r: ArcadeResult, inputs: Input[]): void;
}

export interface ArcadeSpec<L> {
  /** the server's name for the game (bullet → bullet_play, bullet_l1, /games/bullet/daily) */
  key: string;
  /** the id in the games list (bullettrain) and the route (/games/bullettrain) */
  id: string;
  route: string;
  emoji: string;
  /** the main colour, and the score card's two background colours */
  accent: string;
  bg: [string, string];
  useT: () => { t: TFn; lang: Lang };
  progress: ArcadeProgress;
  share: ArcadeShare;
  /** each part's colour (its name and line are the text keys part_N and partLine_N) */
  partColor(n: number): string;
  levelsAvailable(): number;
  getLevel(n: number): L;
  /** the daily level, once the server can check it (round 3) */
  dailyLevel?(day: string): L;
  weeklyLevel(week: string): L;
  kindOf(level: L): LevelKind;
  goalText(t: TFn, level: L): string;
  /** what opens after clearing level n, if anything */
  unlockText?(t: TFn, n: number): string | null;
  helpKeys: string[];
  /** a line saying what is made up (places, lines, names) */
  madeUpKey?: string;
  Play: ComponentType<PlayProps<L>>;
  settingsKey: string;
  picks?: PickGroup[];
  /** applies your picks to a level (a daily or group level keeps the first pick, so everyone plays it the same way) */
  applySettings?(level: L, s: Settings, done: number, fixed: boolean): L;
  /** draws the game's picture on the score card */
  cardArt?(g: CanvasRenderingContext2D, size: number, level: L, r: ArcadeResult, s: Settings): void;
  clip?(o: { level: L; inputs: Input[]; title: string; label: string; settings: Settings; onProgress(f: number): void }): Promise<Blob>;
  /** an extra place on the map screen (a free city to build), with its text keys */
  extra?: { route: string; emoji: string; titleKey: string; lineKey: string };
  /** the group board's extra number, in words */
  xText(t: TFn, x: number): string;
  xMax: number;
  scoreTypes: { play: RealScoreGameType; weekly: RealScoreGameType };
}
