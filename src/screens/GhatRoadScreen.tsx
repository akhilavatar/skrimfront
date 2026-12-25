/**
 * Ghat Road Rider — ride made-up mountain roads safely. Built-in game at
 * /games/ghatroad (also /games/ghat-road), on the arcade kit's shared screen.
 */
import { ArcadeGame } from '../components/arcade/ArcadeGame';
import { GHAT } from '../lib/ghat/spec';

export default function GhatRoadScreen() {
  return <ArcadeGame spec={GHAT} />;
}
