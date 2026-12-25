/**
 * Bharat 2047 City Builder — plan a clean, green future city. Every city is
 * made up; no politics, nobody moved out for points, every faith's
 * buildings equal. Built-in game at /games/bharat2047, on the arcade kit's
 * shared screen.
 */
import { ArcadeGame } from '../components/arcade/ArcadeGame';
import { CITY } from '../lib/city/spec';

export default function Bharat2047Screen() {
  return <ArcadeGame spec={CITY} />;
}
