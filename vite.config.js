import { defineConfig } from 'vite';

// Göreli yollar, sitenin github.io/<repo>/ altında da çalışmasını sağlar.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
});
