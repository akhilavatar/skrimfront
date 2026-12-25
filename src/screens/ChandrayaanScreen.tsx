/**
 * Chandrayaan Rover Run — drive a small rover near the Moon's south pole.
 * Inspired by India's Moon missions; not an official ISRO game. Built-in
 * game at /games/chandrayaan, on the arcade kit's shared screen.
 */
import { ArcadeGame } from '../components/arcade/ArcadeGame';
import { ROVER } from '../lib/rover/spec';

export default function ChandrayaanScreen() {
  return <ArcadeGame spec={ROVER} />;
}
