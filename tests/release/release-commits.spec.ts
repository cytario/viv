import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';

const CHECK = resolve(process.cwd(), 'scripts/check-release-commits.mjs');

type Pkg = {
  dependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

const repos: string[] = [];

afterEach(() => {
  for (const dir of repos.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function git(dir: string, ...args: string[]) {
  return execFileSync('git', args, { cwd: dir, encoding: 'utf8' });
}

function makeRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'viv-release-check-'));
  repos.push(dir);
  git(dir, 'init', '-q');
  git(dir, 'config', 'user.email', 'test@example.com');
  git(dir, 'config', 'user.name', 'Test');
  writePackage(dir, { dependencies: { zod: '^3.22.4' } });
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'feat: initial');
  git(dir, 'branch', '-M', 'main');
  git(dir, 'checkout', '-qb', 'feature');
  return dir;
}

function writePackage(dir: string, pkg: Pkg) {
  writeFileSync(
    join(dir, 'package.json'),
    JSON.stringify({ name: 'fixture', version: '1.0.0', ...pkg }, null, 2)
  );
}

function commit(dir: string, subject: string, pkg: Pkg) {
  writePackage(dir, pkg);
  git(dir, 'commit', '-aqm', subject);
}

function runCheck(dir: string) {
  try {
    execFileSync('node', [CHECK, 'main'], { cwd: dir, encoding: 'utf8' });
    return { status: 0, output: '' };
  } catch (error) {
    const failed = error as { status?: number; stderr?: string };
    return { status: failed.status ?? 1, output: failed.stderr ?? '' };
  }
}

describe('check-release-commits', () => {
  test('accepts a runtime dependency bump under fix(deps)', () => {
    const dir = makeRepo();
    commit(dir, 'fix(deps): bump zod to v4', {
      dependencies: { zod: '^4.6.7' }
    });
    expect(runCheck(dir).status).toBe(0);
  });

  test('accepts a runtime bump under feat(deps) and breaking variants', () => {
    const dir = makeRepo();
    commit(dir, 'feat(deps): take zarrita 0.7', {
      dependencies: { zod: '^3.22.4', zarrita: '^0.7.7' }
    });
    expect(runCheck(dir).status).toBe(0);
  });

  test('rejects a runtime dependency bump under a hidden type', () => {
    const dir = makeRepo();
    commit(dir, 'chore(deps): bump zod to v4', {
      dependencies: { zod: '^4.6.7' }
    });
    const result = runCheck(dir);
    expect(result.status).toBe(1);
    expect(result.output).toContain('chore(deps): bump zod to v4');
    expect(result.output).toContain('dependencies.zod');
  });

  test('rejects peer dependency bumps under a hidden type', () => {
    const dir = makeRepo();
    commit(dir, 'refactor: move to deck.gl 10', {
      dependencies: { zod: '^4.6.7' },
      peerDependencies: { '@deck.gl/core': '~10.0.0' }
    });
    const result = runCheck(dir);
    expect(result.status).toBe(1);
    expect(result.output).toContain('peerDependencies.@deck.gl/core');
  });

  test('allows dev-only dependency bumps under chore(deps)', () => {
    const dir = makeRepo();
    commit(dir, 'chore(deps): bump dev tooling', {
      dependencies: { zod: '^3.22.4' },
      devDependencies: { vitest: '^4.1.12' }
    });
    expect(runCheck(dir).status).toBe(0);
  });

  test('accepts an unrelated hidden-type commit', () => {
    const dir = makeRepo();
    writeFileSync(join(dir, 'README.md'), 'docs\n');
    git(dir, 'add', '-A');
    git(dir, 'commit', '-qm', 'docs: clarify the fork');
    expect(runCheck(dir).status).toBe(0);
  });
});
