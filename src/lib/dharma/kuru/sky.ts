/**
 * Speaking Krishna round 2: the dawn sky over Kurukshetra. A physical sky
 * (three.js's own Sky shader: air scattering with a low sun in the east)
 * lights the whole scene too: it is turned into an environment map, so gold,
 * silk and skin pick up the sky's colour and reflections without a
 * downloaded HDRI. Warm haze joins the field to the horizon.
 */
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';

export interface DawnSky {
  /** Direction towards the sun (unit). */
  sunDir: THREE.Vector3;
  /** Colour of the haze at the horizon, for fog and distant things. */
  haze: THREE.Color;
  dispose: () => void;
}

/** Sun 4° above the horizon, a little to the left of the chariot's front. */
export const SUN_ELEVATION = 4;
export const SUN_AZIMUTH = 200;

export function sunDirection(elevationDeg = SUN_ELEVATION, azimuthDeg = SUN_AZIMUTH): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - elevationDeg);
  const theta = THREE.MathUtils.degToRad(azimuthDeg);
  return new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
}

export function createDawnSky(scene: THREE.Scene, renderer: THREE.WebGLRenderer, envSize: 'small' | 'large'): DawnSky {
  const sky = new Sky();
  sky.scale.setScalar(900);
  const u = sky.material.uniforms;
  u.turbidity.value = 8;
  u.rayleigh.value = 2.6;
  u.mieCoefficient.value = 0.005;
  u.mieDirectionalG.value = 0.8;
  const sunDir = sunDirection();
  u.sunPosition.value.copy(sunDir);
  scene.add(sky);

  // Light the scene from the same sky (an environment map made once).
  const pm = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new Sky();
  envSky.scale.setScalar(900);
  envSky.material.uniforms.turbidity.value = 8;
  envSky.material.uniforms.rayleigh.value = 2.6;
  envSky.material.uniforms.mieCoefficient.value = 0.005;
  envSky.material.uniforms.mieDirectionalG.value = 0.8;
  envSky.material.uniforms.sunPosition.value.copy(sunDir);
  envScene.add(envSky);
  // Warm ground bounce under the horizon, so the underside of things isn't black.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(800, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#4a3220' }));
  floor.position.y = -5;
  envScene.add(floor);
  const rt = pm.fromScene(envScene, 0.02, 0.1, 1000);
  scene.environment = rt.texture;
  (scene as THREE.Scene & { environmentIntensity?: number }).environmentIntensity = envSize === 'large' ? 1.6 : 1.4;
  envSky.geometry.dispose(); envSky.material.dispose();
  floor.geometry.dispose(); (floor.material as THREE.Material).dispose();
  pm.dispose();

  const haze = new THREE.Color('#d99a72');
  scene.fog = new THREE.FogExp2(haze, 0.0085);

  return {
    sunDir,
    haze,
    dispose() {
      scene.remove(sky);
      sky.geometry.dispose();
      sky.material.dispose();
      rt.dispose();
      if (scene.environment === rt.texture) scene.environment = null;
    },
  };
}
