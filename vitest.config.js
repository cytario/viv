import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    setupFiles: [resolve(__dirname, './vitest.setup.js')],
    globals: true,
    environment: 'jsdom',
    include: ['tests/**/*.{spec,test}.{js,ts,jsx,tsx}'],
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
});
