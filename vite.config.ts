import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2022',
    // Rapier carries its WebAssembly inline, so its chunk is large; it is cached apart from the game code.
    chunkSizeWarningLimit: 2600,
    rolldownOptions: { output: { codeSplitting: { groups: [
      { name: 'rapier', test: /node_modules[\\/]@dimforge/ },
      { name: 'three', test: /node_modules[\\/]three[\\/]/ },
    ] } } },
  },
  test: { include: ['tests/unit/**/*.test.ts'] },
});
