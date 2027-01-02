/**
 * Gyana Kosha (the knowledge library of the Sanatana Dharma World): one
 * record for every subject, following the owner's blueprint. Everything is
 * written in our own words, with the text (and chapter or verse where we
 * can) named, and shown as a draft until a Sanskrit scholar has checked it.
 */

export type EntryType =
  | 'scripture' | 'deity' | 'avatar' | 'graha' | 'temple' | 'circuit' | 'sage' | 'person' | 'dynasty'
  | 'being' | 'place' | 'loka' | 'time' | 'event' | 'darshana' | 'tradition' | 'science' | 'ritual' | 'festival' | 'concept';

/**
 * The blueprint's evidence labels, kept apart so a traditional account, a
 * dated inscription and a scholar's view are never merged into one claim.
 */
export type Lens = 'scripture' | 'tradition' | 'history' | 'academic' | 'disputed' | 'devotional';

export interface LensNote {
  lens: Lens;
  text: string;
  /** Where it comes from: a text and verse, a tradition, a body such as the ASI or UNESCO. */
  source?: string;
}

export interface Relation {
  /** Another entry's id. */
  id: string;
  /** How it is related, in a few words ("consort", "son", "avatar of", "part of"). */
  how: string;
}

export interface Place {
  state?: string;
  town?: string;
  country?: string;
  /** Approximate, town-level (about a kilometre); only where we're confident. */
  lat?: number;
  lng?: number;
}

export interface KoshaEntry {
  /** Unique id, "<kind>.<slug>" (scripture.rigveda, deity.shiva, temple.somnath). */
  id: string;
  /** Which of the 17 volumes it belongs to. */
  vol: number;
  type: EntryType;
  name: string;
  /** Sanskrit (or Tamil, for Tamil works) in its own script. */
  sa?: string;
  alt?: string[];
  /** One line. */
  short: string;
  /** Plain-words paragraphs. */
  body?: string[];
  lenses?: LensNote[];
  sources?: string[];
  rel?: Relation[];
  /** A period, with the chronology system named ("Treta Yuga, in the Puranic count"). */
  period?: string;
  place?: Place;
  /** Links into the rest of the World and app. */
  links?: { story?: string; gita?: string; jyotish?: boolean; yuga?: 'satya' | 'treta' | 'dvapara' | 'kali' };
  /** Short list items (the 12 Jyotirlingas, the six Vedangas...). */
  list?: { name: string; note?: string; id?: string }[];
}

export interface Volume {
  n: number;
  name: string;
  sanskrit: string;
  blurb: string;
  icon: string;
}
