/**
 * 3D round G1 — one place for the shared 3D pieces, so new sections (Orbit,
 * Worlds, Identity, Spark and Pulse, Vyapora, Coins) don't import from the
 * Jyotish folders. The files themselves stay where Jyotish Mitra and
 * Skrim Rail already use them, so nothing that works today moves.
 */
export { Scene3D, can3D, prefers3D, setPrefers3D } from '../jyotish/Scene3D';
export type { SceneHandle, SceneContext, SceneLoader, SceneItem, Words } from '../jyotish/Scene3D';
export { Tilt3D, Tilt3DLayer } from './Tilt3D';
export {
  reducedMotion, preloadThree, motionNeedsPermission, askMotionPermission,
  IDENTITY_3D_KEY, COINS_3D_KEY, ORBIT_3D_KEY, SPARK_3D_KEY, WORLDS_3D_KEY, VOICE_ROOM_3D_KEY,
} from '../../lib/threeD';
