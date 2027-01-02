/**
 * Speaking Krishna round 4: the camera, like a film. A shot for each moment:
 * the wide field for Sanjaya's telling, over Arjuna's shoulder onto Krishna
 * when he teaches (background softly blurred), over Krishna's shoulder onto
 * Arjuna when he asks, a slow push-in on the verses people hold dearest, a
 * low shot looking up in chapter 11, and the armies when the conches sound.
 */
import * as THREE from 'three';
import type { GitaSpeaker } from '../gita/types';

export type ShotKind = 'wide' | 'krishna' | 'arjuna' | 'pushin' | 'hero' | 'armies';

export interface Shot { kind: ShotKind; pos: THREE.Vector3; look: THREE.Vector3; fov: number; /** depth of field: 0 off */ blur: number }

/** Verses for a slow push-in onto Krishna. */
export const PUSH_IN = new Set(['2.47', '4.7', '4.8', '9.22', '9.26', '9.34', '18.65', '18.66']);

/** Which shot a verse gets. */
export function shotKind(speaker: GitaSpeaker, chapter: number, verse: number): ShotKind {
  if (chapter === 1 && verse >= 12 && verse <= 19) return 'armies';
  if (chapter === 11 && verse >= 9 && verse <= 50) return 'hero';
  if (speaker === 'K') return PUSH_IN.has(`${chapter}.${verse}`) ? 'pushin' : 'krishna';
  if (speaker === 'A') return 'arjuna';
  return 'wide';
}

const v = () => new THREE.Vector3();

/**
 * Where the camera should be for a shot, t seconds into it. krishnaHead and
 * arjunaHead are world positions (stand-in heights when the figures aren't loaded).
 */
export function shotFor(kind: ShotKind, t: number, krishnaHead: THREE.Vector3, arjunaHead: THREE.Vector3, portrait: boolean): Shot {
  const drift = Math.sin(t * 0.15) * 0.15;
  switch (kind) {
    case 'krishna':
    case 'pushin': {
      // Over Arjuna's right shoulder, looking at Krishna's face.
      const dir = v().subVectors(krishnaHead, arjunaHead).setY(0).normalize();
      const side = v().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      const back = kind === 'pushin' ? 1.35 - Math.min(0.45, t * 0.03) : 1.35;
      const pos = arjunaHead.clone().addScaledVector(dir, -back).addScaledVector(side, 0.6 + drift * 0.3).add(new THREE.Vector3(0, 0.12, 0));
      const look = krishnaHead.clone().add(new THREE.Vector3(0, -0.08, 0));
      return { kind, pos, look, fov: (kind === 'pushin' ? 30 - Math.min(8, t * 0.5) : 32) + (portrait ? 14 : 0), blur: 1 };
    }
    case 'arjuna': {
      const dir = v().subVectors(arjunaHead, krishnaHead).setY(0).normalize();
      const side = v().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
      const pos = krishnaHead.clone().addScaledVector(dir, -1.35).addScaledVector(side, -0.6 - drift * 0.3).add(new THREE.Vector3(0, 0.1, 0));
      return { kind, pos, look: arjunaHead.clone().add(new THREE.Vector3(0, -0.1, 0)), fov: 32 + (portrait ? 14 : 0), blur: 1 };
    }
    case 'hero': {
      // Low, in front and to the side of Krishna, looking up at him and the light behind.
      const pos = krishnaHead.clone().add(new THREE.Vector3(1.6 + drift, -1.5, 2.6));
      return { kind, pos, look: krishnaHead.clone().add(new THREE.Vector3(0, 0.3, 0)), fov: 44 + (portrait ? 14 : 0), blur: 0 };
    }
    case 'armies': {
      // High behind the chariot, looking across at the Kaurava army as the conches sound.
      const a = 2.4 + t * 0.02;
      const pos = new THREE.Vector3(Math.sin(a) * 7, 4.2, Math.cos(a) * 7 + 1);
      return { kind, pos, look: new THREE.Vector3(-18, 1.5, 0), fov: 42 + (portrait ? 14 : 0), blur: 0 };
    }
    default: {
      const yaw = 0.9 + t * 0.04;
      const look = new THREE.Vector3(0, 2.2, 1.2);
      const pos = new THREE.Vector3(look.x + Math.sin(yaw) * 9.5 * 0.98, look.y + 1.7, look.z + Math.cos(yaw) * 9.5 * 0.98);
      return { kind: 'wide', pos, look, fov: 45 + (portrait ? 13 : 0), blur: 0 };
    }
  }
}
