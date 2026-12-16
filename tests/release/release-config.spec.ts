import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, test } from 'vitest';

const root = process.cwd();

type Releaserc = {
  plugins: (string | [string, Record<string, unknown>])[];
};

function presetFromConfig(config: Releaserc): string {
  const entry = config.plugins.find(
    plugin =>
      Array.isArray(plugin) && plugin[0].endsWith('release-notes-generator')
  );
  const preset = (entry as [string, { preset?: string }] | undefined)?.[1]
    ?.preset;
  if (!preset) {
    throw new Error('release-notes-generator has no preset configured');
  }
  return preset;
}

describe('.releaserc.json', () => {
  test('the configured preset renders release notes', async () => {
    const config = JSON.parse(
      await readFile(join(root, '.releaserc.json'), 'utf8')
    ) as Releaserc;
    const preset = presetFromConfig(config);
    const generator = await import(
      pathToFileURL(
        join(
          root,
          'node_modules/@semantic-release/release-notes-generator/index.js'
        )
      ).href
    );

    // semantic-release only reaches this step on `main`, so a dry run on a
    // pull-request branch cannot catch a preset the writer cannot render.
    const notes: string = await generator.generateNotes(
      { preset },
      {
        cwd: root,
        options: { repositoryUrl: 'https://github.com/cytario/viv.git' },
        lastRelease: { gitTag: 'v1.0.0', gitHead: 'a20ff7f' },
        nextRelease: { version: '1.0.1', gitTag: 'v1.0.1', type: 'patch' },
        commits: [{ hash: 'eec4b04', message: 'fix(ci): note the publisher' }]
      }
    );

    expect(notes).toContain('Bug Fixes');
    expect(notes).toContain('note the publisher');
  });
});
