import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  assetsInclude: ['**/*.glb', '**/*.gltf'],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/@dimforge/rapier3d-compat')) return 'rapier-wasm';
          if (id.includes('node_modules/three/') || id.includes('node_modules/three-stdlib/')) {
            return 'three-core';
          }
          if (
            id.includes('node_modules/@react-three/') ||
            id.includes('node_modules/react/') ||
            id.includes('node_modules/react-dom/') ||
            id.includes('node_modules/zustand/')
          ) {
            return 'react-r3f';
          }
          return undefined;
        },
      },
    },
  },
});
