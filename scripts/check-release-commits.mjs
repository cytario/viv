#!/usr/bin/env node
// A runtime dependency change ships in the published package, so it must use a
// releasing commit type: a hidden type (`chore(deps)`, `refactor`, …) cuts no
// release and lands in no changelog.
import { execFileSync } from 'node:child_process';

const HIDDEN_TYPES = new Set([
  'docs',
  'style',
  'chore',
  'refactor',
  'test',
  'build',
  'ci'
]);
const RUNTIME_FIELDS = ['dependencies', 'peerDependencies'];

function git(...args) {
  return execFileSync('git', args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024
  });
}

function resolveBase(explicit) {
  const candidates = [
    explicit,
    process.env.GITHUB_BASE_REF && `origin/${process.env.GITHUB_BASE_REF}`,
    process.env.GITHUB_BASE_REF,
    'origin/main',
    'main'
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      git('rev-parse', '--verify', '--quiet', `${candidate}^{commit}`);
      return candidate;
    } catch {
      // try the next candidate
    }
  }
  throw new Error(`Cannot resolve base ref (tried: ${candidates.join(', ')})`);
}

function packageJsonAt(rev) {
  try {
    return JSON.parse(git('show', `${rev}:package.json`));
  } catch {
    return null;
  }
}

function runtimeDependencies(pkg) {
  const result = {};
  for (const field of RUNTIME_FIELDS) {
    for (const [name, range] of Object.entries(pkg?.[field] ?? {})) {
      result[`${field}.${name}`] = range;
    }
  }
  return result;
}

function commitType(subject) {
  const match = /^(\w+)(?:\([^)]*\))?(!)?:/.exec(subject);
  return match ? { type: match[1], breaking: Boolean(match[2]) } : null;
}

const base = resolveBase(process.argv[2]);
// Merge commits carry no change of their own; the analyser ignores them too.
const commits = git('log', '--no-merges', '--format=%H%x1f%s', `${base}..HEAD`)
  .split('\n')
  .filter(Boolean)
  .map(line => {
    const [hash, subject] = line.split('\x1f');
    return { hash, subject };
  });

const problems = [];
for (const { hash, subject } of commits) {
  const before = packageJsonAt(`${hash}^`);
  const after = packageJsonAt(hash);
  if (!before || !after) continue;

  const wasDeps = runtimeDependencies(before);
  const nowDeps = runtimeDependencies(after);
  const changed = [
    ...new Set([...Object.keys(wasDeps), ...Object.keys(nowDeps)])
  ].filter(key => wasDeps[key] !== nowDeps[key]);
  if (changed.length === 0) continue;

  const parsed = commitType(subject);
  const hidden = parsed ? HIDDEN_TYPES.has(parsed.type) : true;
  if (hidden && !parsed?.breaking) {
    problems.push(`${hash.slice(0, 7)} ${subject}`);
    problems.push(`   changed: ${changed.join(', ')}`);
  }
}

if (problems.length > 0) {
  console.error(
    'Runtime dependency changes need a releasing commit type — `fix(deps): …` or `feat(deps): …` (or a `!` breaking variant). A hidden type cuts no release and appears in no changelog:\n'
  );
  console.error(problems.join('\n'));
  process.exit(1);
}

console.log(
  `Release commit check passed (${commits.length} commits against ${base}).`
);
