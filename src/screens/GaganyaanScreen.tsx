/**
 * Gaganyaan Docking — dock a crew capsule gently at a space station.
 * Inspired by Indian human spaceflight; not an official ISRO game. Built-in
 * game at /games/gaganyaan, on the arcade kit's shared screen.
 */
import { ArcadeGame } from '../components/arcade/ArcadeGame';
import { DOCK } from '../lib/dock/spec';

export default function GaganyaanScreen() {
  return <ArcadeGame spec={DOCK} />;
}
