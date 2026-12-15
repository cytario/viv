import { fileURLToPath } from 'node:url';
import { defineBuildConfig } from 'unbuild';

// The @vivjs/* workspace packages are internal: only @cytario/viv is published,
// so their sources are aliased (inlined) into the single public bundle.
const source = (pkg, entry) =>
  fileURLToPath(new URL(`../${pkg}/src/${entry}`, import.meta.url));

export default defineBuildConfig({
  entries: ['src/index.ts'],
  outDir: 'dist',
  declaration: true,
  clean: true,
  // @vivjs/* are workspaces, not dependencies; unbuild warns about inlining them.
  failOnWarn: false,
  rollup: {
    emitCJS: false,
    alias: {
      '@vivjs/constants': source('constants', 'index.ts'),
      '@vivjs/extensions': source('extensions', 'index.ts'),
      '@vivjs/layers': source('layers', 'index.js'),
      '@vivjs/loaders': source('loaders', 'index.ts'),
      '@vivjs/types': source('types', 'index.d.ts'),
      '@vivjs/viewers': source('viewers', 'index.js'),
      '@vivjs/views': source('views', 'index.js')
    }
  }
});
