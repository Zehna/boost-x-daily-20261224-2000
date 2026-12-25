import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const ROOT = resolve(import.meta.dirname, '..');
const ENTRY = join(ROOT, 'main.ts');

function runWith(content) {
  const dir = mkdtempSync(join(tmpdir(), 'boost-x-'));
  try {
    const out1 = join(dir, 'out1');
    const out2 = join(dir, 'out2');
    writeFileSync(join(dir, 'POSTS.json'), content, 'utf8');
    const r1 = spawnSync(process.execPath, [ENTRY], {
      env: { ...process.env, MAKEFUN_BOT_DIR: dir, MAKEFUN_OUTPUT_DIR: out1 },
      encoding: 'utf8',
    });
    const r2 = spawnSync(process.execPath, [ENTRY], {
      env: { ...process.env, MAKEFUN_BOT_DIR: dir, MAKEFUN_OUTPUT_DIR: out2 },
      encoding: 'utf8',
    });
    let identical = false;
    if (r1.status === 0 && r2.status === 0) {
      const hSrc = createHash('sha256').update(readFileSync(join(dir, 'POSTS.json'))).digest('hex');
      const h1 = createHash('sha256').update(readFileSync(join(out1, 'POSTS.json'))).digest('hex');
      const h2 = createHash('sha256').update(readFileSync(join(out2, 'POSTS.json'))).digest('hex');
      identical = hSrc === h1 && h1 === h2;
    }
    return { status: r1.status, stderr: r1.stderr, identical };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('accepts valid 1-4 posts list and produces byte-identical double-run output', () => {
  const payload = JSON.stringify({
    posts: [
      'https://x.com/example_user/status/2135000000000000001',
      'https://twitter.com/example_user/status/2135000000000000002?s=20',
    ],
  }, null, 2) + '\n';
  const res = runWith(payload);
  assert.equal(res.status, 0);
  assert.equal(res.identical, true);
});

test('rejects legacy {"url": ...} shape, empty list, and >4 items', () => {
  assert.notEqual(runWith('{"url":"https://x.com/example_user/status/123456"}').status, 0);
  assert.notEqual(runWith('{"posts":[]}').status, 0);
  const five = Array.from({ length: 5 }, (_, i) => `https://x.com/u/status/${100 + i}`);
  assert.notEqual(runWith(JSON.stringify({ posts: five })).status, 0);
});

test('rejects @makefunai posts and non-digit status IDs', () => {
  assert.notEqual(runWith('{"posts":["https://x.com/makefunai/status/2134386836470653401"]}').status, 0);
  assert.notEqual(runWith('{"posts":["https://x.com/MakeFunAI/status/2134386836470653401"]}').status, 0);
  assert.notEqual(runWith('{"posts":["https://x.com/example_user/status/abc"]}').status, 0);
  assert.notEqual(runWith('{"posts":["http://x.com/example_user/status/12345"]}').status, 0);
});

test('rejects oversized POSTS.json (>16 KiB) and invalid JSON', () => {
  assert.notEqual(runWith('{not json').status, 0);
  const big = JSON.stringify({ posts: ['https://x.com/u/status/1'], pad: 'x'.repeat(17000) });
  assert.notEqual(runWith(big).status, 0);
});

test('rejects extra top-level keys outside posts', () => {
  assert.notEqual(runWith('{"posts":["https://x.com/u/status/1"],"extra":true}').status, 0);
});
