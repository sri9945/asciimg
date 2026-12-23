import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Strip the raw GitHub Pages root redirect whenever Vite serves or builds the app.
      {
        name: 'strip-gh-pages-redirect',
        transformIndexHtml(html: string): string {
          return html.replace(
            /\s*<!--gh-pages-raw-redirect-->[\s\S]*?<!--\/gh-pages-raw-redirect-->/,
            ''
          );
        },
      },
      // Inject strict CSP only in production builds so Vite dev preview continues to run cleanly.
      {
        name: 'inject-production-csp',
        apply: 'build',
        transformIndexHtml(html: string): string {
          const csp =
            `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' blob: data:; object-src 'none'; base-uri 'self'; form-action 'self';" />`;
          return html.replace('<meta name="referrer" content="no-referrer" />', `${csp}\n    <meta name="referrer" content="no-referrer" />`);
        },
      },
      // Mirror compiled production output into /docs so GitHub Pages branch deploys work without Actions.
      {
        name: 'sync-docs-for-gh-pages',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const docsDir = path.resolve(__dirname, 'docs');
          const distIndex = path.resolve(distDir, 'index.html');
          const distAssets = path.resolve(distDir, 'assets');
          if (!fs.existsSync(distIndex)) {
            return;
          }
          if (fs.existsSync(docsDir)) {
            fs.rmSync(docsDir, {recursive: true, force: true});
          }
          fs.mkdirSync(docsDir, {recursive: true});
          fs.copyFileSync(distIndex, path.resolve(docsDir, 'index.html'));
          if (fs.existsSync(distAssets)) {
            fs.cpSync(distAssets, path.resolve(docsDir, 'assets'), {
              recursive: true,
              force: true,
              filter: (src: string) => !src.includes(`${path.sep}aistudio`),
            });
          }
          fs.writeFileSync(path.resolve(docsDir, '.nojekyll'), '');
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    // Pre-bundle pre-installed React hook libraries at boot so lazy discovery
    // with HMR disabled cannot split React across mismatched .vite/deps hashes.
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
