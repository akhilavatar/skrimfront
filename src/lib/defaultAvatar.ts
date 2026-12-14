/**
 * Neutral default avatar (a simple silhouette) for users without a profile
 * photo. Replaces the random stock photos of real strangers
 * (pravatar.cc / unsplash) that the app used to show instead.
 */
export const DEFAULT_AVATAR =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">' +
      '<rect width="100" height="100" fill="#2a2a3a"/>' +
      '<circle cx="50" cy="38" r="18" fill="#6b6b80"/>' +
      '<path d="M16 92c4-20 18-30 34-30s30 10 34 30z" fill="#6b6b80"/>' +
      '</svg>'
  );
