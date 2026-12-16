import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          setupFiles: ['./vitest.setup.js'],
          globals: true,
          environment: 'jsdom',
          include: ['tests/**/*.{spec,test}.{js,ts,jsx,tsx}'],
          exclude: ['tests/render/**'],
          deps: {
            optimizer: {
              web: {
                include: ['vitest-canvas-mock']
              }
            }
          },
          environmentOptions: {
            jsdom: {
              resources: 'usable'
            }
          }
        }
      },
      {
        optimizeDeps: {
          entries: ['src/index.ts', 'tests/render/**/*.spec.ts']
        },
        test: {
          name: 'render',
          globals: true,
          include: ['tests/render/**/*.spec.ts'],
          testTimeout: 30_000,
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            instances: [
              { browser: 'chromium', viewport: { width: 512, height: 512 } }
            ]
          }
        }
      }
    ]
  }
});
