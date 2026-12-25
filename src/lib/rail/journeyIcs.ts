/**
 * Skrim Rail round 10 — a calendar entry for your train: leaves your boarding
 * station at its timetable time, reaches your destination at its timetable
 * time (both in India time on the run date, past-midnight days counted).
 * Uses the same .ics writer as Jyotish Mitra.
 */
import { buildIcs, type IcsItem } from '../jyotishIcs';
import { runTimeMs } from './time';

export interface IcsStop { code: string; name: string; arr: number | null; dep: number | null }

export function journeyIcsItem(input: { trainNumber: string; trainName: string; runDate: string; from: IcsStop; to: IcsStop; link?: string }): IcsItem | null {
  const startMin = input.from.dep ?? input.from.arr;
  const endMin = input.to.arr ?? input.to.dep;
  if (startMin === null || endMin === null || endMin <= startMin) return null;
  return {
    uid: `rail-${input.trainNumber}-${input.runDate}-${input.from.code}-${input.to.code}`,
    title: `${input.trainNumber} ${input.trainName}: ${input.from.name} → ${input.to.name}`,
    description: input.link ? `Skrim Rail: ${input.link}` : 'Skrim Rail',
    start: new Date(runTimeMs(input.runDate, startMin)).toISOString(),
    end: new Date(runTimeMs(input.runDate, endMin)).toISOString(),
  };
}

export function journeyIcs(item: IcsItem): string {
  return buildIcs('Skrim Rail', [item]).replace('PRODID:-//Skrim//Jyotish Mitra//EN', 'PRODID:-//Skrim//Skrim Rail//EN');
}
