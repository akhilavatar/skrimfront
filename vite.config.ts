import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    define: {
      global: 'window',
    },
    build: {
      rollupOptions: {
        output: {
          // Big shared libraries in their own files: they rarely change, so
          // returning users keep them cached across app updates.
          manualChunks(id: string) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('livekit')) return 'vendor-livekit';
            if (id.includes('country-state-city')) return 'data-places';
            if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'vendor-react';
            if (id.includes('motion') || id.includes('framer')) return 'vendor-motion';
            if (id.includes('lucide-react')) return 'vendor-icons';
            // Skrim Rail's map: only downloaded when a train's map is opened.
            if (id.includes('maplibre-gl') || id.includes('/pmtiles/')) return 'vendor-maps';
            // three.js (3D games, and the optional 3D buttons in Jyotish Mitra): one shared,
            // cached file, only downloaded when a 3D view or 3D game opens.
            // three.js's add-ons (Awaaz Uchhal's high quality glow): their own small file, so
            // only players who pick High quality download them.
            if (id.includes('/node_modules/three/examples/')) return 'vendor-three-extras';
            if (id.includes('/node_modules/three/')) return 'vendor-three';
            return undefined;
          },
        },
      },
      // The one chunk above this is the country/state/city list, which is
      // only downloaded when someone opens Promote → targeting.
      chunkSizeWarningLimit: 1600,
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
