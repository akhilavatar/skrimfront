/**
 * Auto Wala — drive an auto-rickshaw through a made-up city: the fair way,
 * the meter always on, every rule kept. Built-in game at /games/autowala
 * (also /games/auto-wala), on the arcade kit's shared screen.
 */
import { ArcadeGame } from '../components/arcade/ArcadeGame';
import { AUTO } from '../lib/auto/spec';

export default function AutoWalaScreen() {
  return <ArcadeGame spec={AUTO} />;
}
