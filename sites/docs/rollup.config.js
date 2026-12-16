import resolve from '@rollup/plugin-node-resolve';
import sucrase from '@rollup/plugin-sucrase';

import * as path from 'node:path';
import * as url from 'node:url';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

export default {
  // The docs are generated from source so documentation.js can read the JSDoc.
  input: path.resolve(__dirname, '../../src/index.ts'),
  output: {
    file: path.resolve(__dirname, './dist/index.js'),
    format: 'esm'
  },
  external: id => !id.startsWith('.') && !path.isAbsolute(id),
  plugins: [
    resolve({ extensions: ['.js', '.ts', '.jsx'] }),
    sucrase({ transforms: ['typescript', 'jsx'] })
  ]
};
