/**
 * Gaadi Park Karo — park a small car in tight Indian spots without a
 * scratch. Built-in game at /games/gaadipark (also /games/gaadi-park), on the
 * arcade kit's shared screen.
 */
import { ArcadeGame } from '../components/arcade/ArcadeGame';
import { PARK } from '../lib/park/spec';

export default function GaadiParkScreen() {
  return <ArcadeGame spec={PARK} />;
}
