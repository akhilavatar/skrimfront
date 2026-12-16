/**
 * Low round 12 (VIS-B04): one set of icon sizes for the whole app.
 * sm = 16px (inside text and chips), md = 20px (list rows, menus),
 * lg = 24px (top-bar actions such as Back and Close).
 */
export const ICON_SIZE = {
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
} as const;
export type IconSize = keyof typeof ICON_SIZE;
