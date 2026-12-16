import { defineBuildConfig } from 'unbuild';

export default defineBuildConfig({
  entries: ['src/index.ts'],
  outDir: 'dist',
  declaration: true,
  clean: true,
  failOnWarn: false,
  rollup: {
    emitCJS: false
  }
});
