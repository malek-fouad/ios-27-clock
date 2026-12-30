import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

function publicFontsPlugin(base: string): Plugin {
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const fontsDir = path.resolve(process.cwd(), 'public/fonts');

  return {
    name: 'public-fonts-guard',
    transform(code, id) {
      const normalizedId = id.replace(/\\/g, '/').split('?')[0];
      if (!normalizedId.endsWith('/src/styles/fonts.css')) return null;

      const hasLocalFonts =
        existsSync(fontsDir) &&
        readdirSync(fontsDir).some((file) => file.endsWith('.woff2'));

      if (!hasLocalFonts) {
        return {
          code: '/* Local SF Pro fonts omitted in public build; using system font stack fallback. */\n',
          map: null,
        };
      }

      if (normalizedBase === '/') return null;

      return {
        code: code.replaceAll('url("/fonts/', `url("${normalizedBase}fonts/`),
        map: null,
      };
    },
  };
}

const base = process.env.BASE_PATH || '/';

// https://vite.dev/config/
export default defineConfig({
  base,
  plugins: [publicFontsPlugin(base), react()],
});
