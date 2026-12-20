import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

function collectDistFiles(rootDir: string, currentDir = rootDir): Array<{ path: string; sha256: string; size: number }> {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  const results: Array<{ path: string; sha256: string; size: number }> = [];
  for (const entry of entries) {
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectDistFiles(rootDir, full));
    } else if (entry.isFile()) {
      const rel = path.relative(rootDir, full).replace(/\\/g, '/');
      if (
        rel === 'patch-manifest.json' ||
        rel === 'sw.js' ||
        /^workbox-[^/]+\.js$/i.test(rel)
      ) {
        continue;
      }
      const buf = fs.readFileSync(full);
      const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
      results.push({ path: rel, sha256, size: buf.length });
    }
  }
  results.sort((a, b) => a.path.localeCompare(b.path));
  return results;
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'favicon.ico', 'ota-hook.js'],
        manifest: {
          id: '/',
          name: 'Who RU — FarFX Games',
          short_name: 'Who RU',
          description: 'First-person 3D maritime social deduction mystery game by FarFX Games.',
          theme_color: '#070b12',
          background_color: '#070b12',
          display: 'standalone',
          orientation: 'landscape',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          importScripts: ['/ota-hook.js'],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
          cleanupOutdatedCaches: true,
        },
        devOptions: {
          enabled: false,
        },
      }),
      {
        name: 'emit-ota-assets-and-manifest',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(import.meta.dirname, 'dist');
          const srcAssets = path.resolve(import.meta.dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
          if (fs.existsSync(distDir)) {
            let version = '5.2.1';
            let build = 521;
            try {
              const verPath = path.resolve(import.meta.dirname, 'public/version.json');
              if (fs.existsSync(verPath)) {
                const verJson = JSON.parse(fs.readFileSync(verPath, 'utf8'));
                version = String(verJson.version || version);
                build = Number(verJson.build || build);
              }
            } catch {
              // ignore version read error
            }
            const files = collectDistFiles(distDir);
            const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
            fs.writeFileSync(
              path.join(distDir, 'patch-manifest.json'),
              JSON.stringify({ version, build, totalBytes, files }, null, 2),
            );
          }
        },
      },
    ],
    build: {
      chunkSizeWarningLimit: 1200,
      rolldownOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/three/') || id.includes('node_modules\\three\\')) {
              return 'vendor-three';
            }
            if (
              id.includes('node_modules/firebase/') ||
              id.includes('node_modules/@firebase/') ||
              id.includes('node_modules\\firebase\\') ||
              id.includes('node_modules\\@firebase\\')
            ) {
              return 'vendor-firebase';
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'vendor-icons';
            }
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/scheduler/') ||
              id.includes('node_modules\\react\\') ||
              id.includes('node_modules\\react-dom\\')
            ) {
              return 'vendor-react';
            }
            return undefined;
          },
        },
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      hmr: false,
      watch: null,
    },
  };
});
