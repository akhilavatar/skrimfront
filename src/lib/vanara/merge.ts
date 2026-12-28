/**
 * Vanara Veer — fewer draw calls for cheap phones. Things that never move
 * (background trees, houses, hills, ground blocks) are joined into one shape
 * per material, so the phone draws a handful of big shapes instead of
 * hundreds of small ones. Parts that move or sway are left alone.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * A key for "can these two be joined": materials that look the same (same
 * kind, colour, glow, texture, see-through-ness, side) and the same kind of
 * shape data. The scenery makes many look-alike materials, so this joins far
 * more than matching the material object itself would.
 */
function matKey(m: THREE.Material): string {
  const x = m as THREE.MeshLambertMaterial & THREE.MeshBasicMaterial;
  return [m.type, x.color?.getHexString() ?? '', x.emissive?.getHexString?.() ?? '', (x as { emissiveIntensity?: number }).emissiveIntensity ?? '', x.map?.uuid ?? '', m.transparent ? `t${m.opacity}` : 'o', m.side, x.vertexColors ? 'v' : '', x.fog === false ? 'nf' : ''].join(':');
}
function keyOf(mesh: THREE.Mesh): string {
  const g = mesh.geometry;
  const attrs = Object.keys(g.attributes).sort().join(',');
  return `${matKey(mesh.material as THREE.Material)}|${g.index ? 'i' : 'n'}|${attrs}`;
}

/**
 * Joins the meshes under `roots` that `ok` allows into one mesh per material,
 * adds the joined meshes to `scene`, and removes the originals. Returns how
 * many meshes went in and how many came out.
 */
export function mergeStatic(scene: THREE.Scene, roots: THREE.Object3D[], ok: (m: THREE.Mesh) => boolean, opts: { receiveShadow?: boolean } = {}): { before: number; after: number } {
  scene.updateMatrixWorld(true);
  const groups = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[] }>();
  for (const root of roots) {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || Array.isArray(m.material) || !ok(m)) return;
      // anything with a moving or swaying part above it stays as it is
      for (let p: THREE.Object3D | null = m; p; p = p.parent) if (p.userData.sway !== undefined || p.userData.keep) return;
      const k = keyOf(m);
      let gr = groups.get(k);
      if (!gr) { gr = { mat: m.material as THREE.Material, geos: [], meshes: [] }; groups.set(k, gr); }
      const g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld);
      gr.geos.push(g); gr.meshes.push(m);
    });
  }
  let before = 0, after = 0;
  for (const gr of groups.values()) {
    if (gr.geos.length < 2) { gr.geos.forEach((g) => g.dispose()); continue; }
    const merged = mergeGeometries(gr.geos, false);
    gr.geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, gr.mat);
    mesh.receiveShadow = !!opts.receiveShadow; mesh.name = 'merged';
    scene.add(mesh);
    for (const m of gr.meshes) { m.parent?.remove(m); m.geometry.dispose(); }
    before += gr.meshes.length; after += 1;
  }
  return { before, after };
}
