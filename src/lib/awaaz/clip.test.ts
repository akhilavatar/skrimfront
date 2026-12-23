import { describe, expect, it } from 'vitest';
import { clipStartStep } from './clip';
import { setPendingVibeFile, takePendingVibeFile } from '../vibeHandoff';

describe('Awaaz Uchhal — clips', () => {
  it('a clip is the last 15 seconds of the run (or all of a short run)', () => {
    expect(clipStartStep(60 * 40, 15)).toBe(60 * 25);
    expect(clipStartStep(300, 15)).toBe(0);
  });
  it('a file handed to New Vibe is taken once', () => {
    const f = { name: 'clip.webm' } as unknown as File;
    setPendingVibeFile(f, 'hi');
    expect(takePendingVibeFile()?.caption).toBe('hi');
    expect(takePendingVibeFile()).toBeNull();
  });
});
