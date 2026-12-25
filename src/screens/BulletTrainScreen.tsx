/**
 * Bullet Train Sprint — drive a high-speed train and stop exactly at each
 * station's mark. Built-in game at /games/bullettrain (also
 * /games/bullet-train), on the arcade kit's shared screen.
 */
import { ArcadeGame } from '../components/arcade/ArcadeGame';
import { BULLET } from '../lib/bullet/spec';

export default function BulletTrainScreen() {
  return <ArcadeGame spec={BULLET} />;
}
