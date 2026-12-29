import { defineConfig } from 'vite';

// Paylaşım resmi tam adres ister. GitHub Actions'ta adres deponun sahibinden
// hesaplanır, depo başka hesaba taşınınca burada değişiklik gerekmez.
const [owner, repo] = (process.env.GITHUB_REPOSITORY ?? '').split('/');
process.env.VITE_SITE_URL ??= repo ? `https://${owner.toLowerCase()}.github.io/${repo}/` : './';

// Göreli yollar, sitenin github.io/<repo>/ altında da çalışmasını sağlar.
export default defineConfig({
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900, license: { fileName: 'lisanslar.md' } },
});
