import * as THREE from 'three';
export function rng(seed) {
    let a = seed >>> 0 || 1;
    return () => { a ^= a << 13; a >>>= 0; a ^= a >>> 17; a ^= a << 5; a >>>= 0; return a / 4294967296; };
}
export function tileNoise(size, cells, seed) {
    const r = rng(seed);
    const grid = Array.from({ length: cells * cells }, () => r());
    const out = new Float32Array(size * size);
    const fade = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            const gx = (x / size) * cells, gy = (y / size) * cells;
            const x0 = Math.floor(gx), y0 = Math.floor(gy);
            const fx = fade(gx - x0), fy = fade(gy - y0);
            const at = (i, j) => grid[((j % cells) * cells) + (i % cells)];
            const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
            out[y * size + x] = (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
        }
    return out;
}
export function fbm(size, seed, octaves = 4) {
    const out = new Float32Array(size * size);
    let amp = 1, total = 0;
    for (let o = 0; o < octaves; o++) {
        const n = tileNoise(size, 4 << o, seed + o * 101);
        for (let i = 0; i < out.length; i++)
            out[i] += n[i] * amp;
        total += amp;
        amp *= 0.5;
    }
    for (let i = 0; i < out.length; i++)
        out[i] /= total;
    return out;
}
export function heightToNormal(h, size, strength) {
    const out = new Uint8ClampedArray(size * size * 4);
    const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
            const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
            let nx = -dx, ny = dy, nz = 1;
            const len = Math.hypot(nx, ny, nz);
            nx /= len;
            ny /= len;
            nz /= len;
            const i = (y * size + x) * 4;
            out[i] = Math.round((nx * 0.5 + 0.5) * 255);
            out[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
            out[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
            out[i + 3] = 255;
        }
    return out;
}
export function boxUvScale(geo, w, h, d, unit) {
    const uv = geo.getAttribute('uv');
    const spans = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++)
        for (let k = 0; k < 4; k++) {
            const i = f * 4 + k;
            if (i >= uv.count)
                return;
            uv.setXY(i, uv.getX(i) * spans[f][0] / unit, uv.getY(i) * spans[f][1] / unit);
        }
    uv.needsUpdate = true;
}
const LOOK = {
    soil: { strength: 2.5, rough: [0.85, 1] },
    top: { strength: 4, rough: [0.7, 0.95] },
    wood: { strength: 3, rough: [0.55, 0.8] },
    mud: { strength: 2.5, rough: [0.2, 0.45] },
};
export function surfaceHeight(kind, size, seed) {
    const base = fbm(size, seed);
    if (kind === 'wood') {
        const out = new Float32Array(size * size);
        for (let y = 0; y < size; y++)
            for (let x = 0; x < size; x++) {
                const n = base[y * size + x];
                out[y * size + x] = 0.5 + 0.5 * Math.sin((y / size) * Math.PI * 2 * 7 + n * 5);
            }
        return out;
    }
    if (kind === 'soil') {
        const r = rng(seed + 7), out = base.slice();
        for (let p = 0; p < 9; p++) {
            const cx = r() * size, cy = r() * size, rad = 1.5 + r() * 2.5;
            for (let y = Math.floor(cy - rad); y <= cy + rad; y++)
                for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
                    const dd = Math.hypot(x - cx, y - cy) / rad;
                    if (dd > 1)
                        continue;
                    const i = ((y + size) % size) * size + ((x + size) % size);
                    out[i] = Math.max(out[i], 0.55 + 0.25 * Math.sqrt(1 - dd * dd));
                }
        }
        return out;
    }
    if (kind === 'top') {
        const fine = tileNoise(size, 32, seed + 3), out = new Float32Array(size * size);
        for (let i = 0; i < out.length; i++)
            out[i] = base[i] * 0.6 + fine[i] * 0.4;
        return out;
    }
    return base;
}
export function paintSurface(kind, seed, size = 128) {
    const look = LOOK[kind];
    const h = surfaceHeight(kind, size, seed);
    const canvas = () => { const c = document.createElement('canvas'); c.width = size; c.height = size; return c; };
    const toTex = (c, srgb) => {
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
        t.anisotropy = 4;
        return t;
    };
    const cMap = canvas(), cg = cMap.getContext('2d'), img = cg.createImageData(size, size);
    const cRough = canvas(), rg = cRough.getContext('2d'), rImg = rg.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
        const v = Math.round(205 + h[i] * 50);
        img.data.set([v, v, v, 255], i * 4);
        const r = Math.round((look.rough[0] + (look.rough[1] - look.rough[0]) * h[i]) * 255);
        rImg.data.set([r, r, r, 255], i * 4);
    }
    cg.putImageData(img, 0, 0);
    rg.putImageData(rImg, 0, 0);
    const cNorm = canvas(), ng = cNorm.getContext('2d'), nImg = ng.createImageData(size, size);
    nImg.data.set(heightToNormal(h, size, look.strength));
    ng.putImageData(nImg, 0, 0);
    return { map: toTex(cMap, true), normalMap: toTex(cNorm, false), roughnessMap: toTex(cRough, false) };
}
export function surfaceMaterial(kind, color, seed, track) {
    const tex = paintSurface(kind, seed);
    track(tex.map);
    track(tex.normalMap);
    track(tex.roughnessMap);
    return track(new THREE.MeshStandardMaterial({ color, map: tex.map, normalMap: tex.normalMap, roughnessMap: tex.roughnessMap, roughness: 1, metalness: 0 }));
}
