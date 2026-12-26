/**
 * 2.5D round 1 — shared SVG filters that give flat drawings depth: a soft
 * shadow under raised parts, a glow round lit things, and a gentle bevel.
 * Put <DepthDefs id="…"/> inside an <svg> and refer to the filters with
 * depthFilter(id, 'shadow' | 'glow' | 'bevel'). Each svg gets its own id so
 * two views on one screen never share (and break) each other's filters.
 */
import React from 'react';

export type DepthFilter = 'shadow' | 'glow' | 'bevel' | 'lift';

export const depthFilter = (id: string, kind: DepthFilter) => `url(#${id}-${kind})`;

export function DepthDefs({ id }: { id: string }) {
  return (
    <defs>
      <filter id={`${id}-shadow`} x="-30%" y="-30%" width="160%" height="170%">
        <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000" floodOpacity="0.55" />
      </filter>
      <filter id={`${id}-lift`} x="-40%" y="-40%" width="180%" height="190%">
        <feDropShadow dx="0" dy="7" stdDeviation="6" floodColor="#000" floodOpacity="0.6" />
      </filter>
      <filter id={`${id}-glow`} x="-80%" y="-80%" width="260%" height="260%">
        <feGaussianBlur stdDeviation="3.2" result="b" />
        <feMerge>
          <feMergeNode in="b" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <filter id={`${id}-bevel`} x="-10%" y="-10%" width="120%" height="120%">
        <feGaussianBlur in="SourceAlpha" stdDeviation="1.6" result="blur" />
        <feSpecularLighting in="blur" surfaceScale="2" specularConstant="0.55" specularExponent="18" lightingColor="#ffffff" result="spec">
          <fePointLight x="-120" y="-180" z="220" />
        </feSpecularLighting>
        <feComposite in="spec" in2="SourceAlpha" operator="in" result="lit" />
        <feComposite in="SourceGraphic" in2="lit" operator="arithmetic" k1="0" k2="1" k3="0.5" k4="0" />
      </filter>
      <radialGradient id={`${id}-night`} cx="50%" cy="42%" r="65%">
        <stop offset="0%" stopColor="#1b2160" />
        <stop offset="70%" stopColor="#0b0f2e" />
        <stop offset="100%" stopColor="#070a1f" />
      </radialGradient>
    </defs>
  );
}

export default DepthDefs;
