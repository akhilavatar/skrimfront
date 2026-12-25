/**
 * Skrim Rail 3D: the 3D frame's button words (Scene3D asks with Jyotish keys)
 * in the reader's Skrim Rail language.
 */
const MAP: Record<string, string> = {
  'ui.3d.full': 'v3_full',
  'ui.3d.close_full': 'v3_close',
  'ui.3d.reset': 'v3_reset',
  'ui.3d.to_2d': 'v3_to2d',
  'ui.3d.to_3d': 'v3_to3d',
  'ui.3d.loading': 'v3_loading',
};

export function railSceneWords(t: (key: string) => string): (key: string, english: string) => string {
  return (key, english) => (MAP[key] ? t(MAP[key]) : english);
}
