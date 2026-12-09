import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative paths so the build works under https://<user>.github.io/<repo>/
  build: { chunkSizeWarningLimit: 1500 }, // Phaser alone is ~1.3 MB (~360 KB gzipped); that's expected
});
