/**
 * Indus Seal Decoder — a logic puzzle of made-up clay seals in a made-up
 * Indus city. Built-in game at /games/indusseal (also /games/indus-seal), on
 * the arcade kit's shared screen.
 */
import { ArcadeGame } from '../components/arcade/ArcadeGame';
import { INDUS } from '../lib/indus/spec';

export default function IndusSealScreen() {
  return <ArcadeGame spec={INDUS} />;
}
