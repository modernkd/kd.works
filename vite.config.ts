import { defineConfig } from 'vite-plus';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    host: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rolldownOptions: {
      output: {
        manualChunks: (id) => {
          if (id.includes('node_modules')) {
            if (
              id.includes('/react/') ||
              id.includes('/react-dom/') ||
              id.includes('/scheduler/') ||
              id.includes('react-router') ||
              id.includes('i18next')
            ) {
              return 'vendor';
            }
            if (id.includes('howler')) return 'sounds';
            if (id.includes('partysocket')) return 'partykit';
            if (id.includes('emoji-picker')) return 'emoji';
          }
        },
      },
    },
  },
  fmt: {
    semi: true,
    trailingComma: 'es5',
    singleQuote: true,
    printWidth: 120,
    tabWidth: 2,
    useTabs: false,
    ignorePatterns: [
      'dist/**',
      'storybook-static/**',
      'node_modules/**',
      'package-lock.json',
      'public/**',
      'netlify.toml',
      'wrangler*.jsonc',
    ],
  },
  lint: {
    ignorePatterns: ['dist/**', 'storybook-static/**', 'node_modules/**', 'public/**'],
    plugins: ['react', 'typescript', 'react-perf'],
    rules: {
      'react/rules-of-hooks': 'error',
      'react/exhaustive-deps': 'warn',
    },
  },
  test: {
    include: ['tests/**/*.test.{ts,tsx,js,mjs}'],
    environment: 'node',
    server: {
      deps: {
        inline: ['partyserver'],
      },
    },
    alias: {
      'cloudflare:workers': new URL('./tests/cloudflare-workers.mock.ts', import.meta.url).pathname,
    },
  },
});
