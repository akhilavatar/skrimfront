/**
 * Speaking Krishna round 3: loads the cast file (Krishna, Arjuna, horses)
 * once, with progress, and keeps it on the phone (Cache Storage) so the next
 * visit opens straight away, offline too. Compressed with meshopt; the
 * decoder comes with three.js, nothing from another site.
 */
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** Bump the version when the file changes, so phones fetch the new one. */
export const CAST_VERSION = 1;
export const CAST_URL = `/dharma/models/gita-cast.glb?v=${CAST_VERSION}`;
const CACHE = 'skrim-gita-models';

/** The bytes of a file: from the phone's cache if kept, otherwise downloaded (with progress) and kept. */
export async function fetchKept(url: string, onProgress?: (done: number, total: number) => void, signal?: AbortSignal): Promise<ArrayBuffer> {
  const store = typeof caches !== 'undefined' ? await caches.open(CACHE).catch(() => null) : null;
  const hit = store ? await store.match(url).catch(() => undefined) : undefined;
  if (hit) {
    const buf = await hit.arrayBuffer();
    onProgress?.(buf.byteLength, buf.byteLength);
    return buf;
  }
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`cast ${res.status}`);
  const total = Number(res.headers.get('content-length')) || 0;
  let buf: ArrayBuffer;
  if (res.body && onProgress) {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let done = 0;
    for (;;) {
      const { value, done: end } = await reader.read();
      if (end) break;
      if (value) { chunks.push(value); done += value.byteLength; onProgress(done, total); }
    }
    const all = new Uint8Array(done);
    let at = 0;
    for (const c of chunks) { all.set(c, at); at += c.byteLength; }
    buf = all.buffer;
  } else {
    buf = await res.arrayBuffer();
  }
  if (store) {
    // Old versions of the file go; the new one stays.
    try {
      for (const k of await store.keys()) if (k.url.includes('/dharma/models/') && !k.url.endsWith(url.replace(/^.*\/dharma\/models\//, ''))) await store.delete(k);
      await store.put(url, new Response(buf.slice(0), { headers: { 'content-type': 'model/gltf-binary' } }));
    } catch { /* storage full or private mode: it just downloads next time */ }
  }
  return buf;
}

let pending: Promise<GLTF> | null = null;

/** The cast, loaded once per visit. */
export function loadGitaCast(onProgress?: (fraction: number) => void): Promise<GLTF> {
  if (!pending) {
    pending = (async () => {
      const buf = await fetchKept(CAST_URL, (d, t) => onProgress?.(t ? Math.min(1, d / t) : 0));
      await MeshoptDecoder.ready;
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      return new Promise<GLTF>((resolve, reject) => loader.parse(buf, '/dharma/models/', resolve, reject));
    })().catch((e) => { pending = null; throw e; });
  } else if (onProgress) {
    void pending.then(() => onProgress(1)).catch(() => undefined);
  }
  return pending;
}
