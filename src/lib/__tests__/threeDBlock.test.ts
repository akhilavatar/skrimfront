/** Why 3D is off on a device (shown in Settings > Accessibility), and Skrim Rail on by default. */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { threeDBlock, can3D } from '../threeD';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

/** A pretend browser: reduced motion on or off, cores, memory, and whether WebGL works. */
function fakeDevice(o: { reduce?: boolean; cores?: number; memory?: number; webgl?: boolean }) {
  vi.stubGlobal('window', {
    matchMedia: (q: string) => ({ matches: !!o.reduce && q.includes('reduce'), media: q }),
  });
  vi.stubGlobal('navigator', { hardwareConcurrency: o.cores ?? 8, deviceMemory: o.memory ?? 8 });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => (o.webgl === false ? null : {}) }) });
}

describe('3D check', () => {
  it('is on when WebGL works and nothing blocks it', () => {
    fakeDevice({});
    expect(threeDBlock()).toBeNull();
    expect(can3D()).toBe(true);
  });

  it('names the reason when 3D is off', () => {
    fakeDevice({ reduce: true });
    expect(threeDBlock()).toBe('reduced-motion');
    expect(can3D()).toBe(false);
    fakeDevice({ cores: 2 });
    expect(threeDBlock()).toBe('few-cores');
    fakeDevice({ memory: 2 });
    expect(threeDBlock()).toBe('low-memory');
    fakeDevice({ webgl: false });
    expect(threeDBlock()).toBe('no-webgl');
  });
});

describe('Skrim Rail entry', () => {
  it('shows unless the build says false', async () => {
    const { railEntryShown } = await import('../rail/entry');
    vi.stubEnv('VITE_RAIL_ENABLED', '');
    expect(railEntryShown()).toBe(true);
    vi.stubEnv('VITE_RAIL_ENABLED', 'true');
    expect(railEntryShown()).toBe(true);
    vi.stubEnv('VITE_RAIL_ENABLED', 'false');
    expect(railEntryShown()).toBe(false);
  });
});
