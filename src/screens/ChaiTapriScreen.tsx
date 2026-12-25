/**
 * Chai Tapri Tycoon — serve rush hour at a roadside tea stall and grow one
 * cart into a chain. Built-in game at /games/chaitapri (also
 * /games/chai-tapri), on the arcade kit's shared screen.
 */
import { ArcadeGame } from '../components/arcade/ArcadeGame';
import { CHAI } from '../lib/chai/spec';

export default function ChaiTapriScreen() {
  return <ArcadeGame spec={CHAI} />;
}
