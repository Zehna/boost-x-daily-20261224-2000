// Entry validator and deterministic copier for boost-x-daily-20261224-2000 (Node 22.18+, stdlib only).
// Reads POSTS.json from MAKEFUN_BOT_DIR (default /bot), validates {"posts": [...]} structure,
// and writes byte-identical bytes to MAKEFUN_OUTPUT_DIR/POSTS.json (default /output).

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const MAX_BYTES = 16_384;
const POST_URL_PATTERN = /^https:\/\/(?:(?:www|mobile)\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15}|i\/web)\/status\/([0-9]+)(?:[?#].*)?$/;

function readAndValidate(sourcePath: string): Buffer {
  const raw = readFileSync(sourcePath);
  if (raw.byteLength === 0 || raw.byteLength > MAX_BYTES) {
    throw new Error(`POSTS.json size out of bounds (${raw.byteLength} bytes; max ${MAX_BYTES})`);
  }
  const parsed: unknown = JSON.parse(raw.toString('utf8'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('POSTS.json must be a JSON object with a "posts" array');
  }
  const keys = Object.keys(parsed);
  if (keys.length !== 1 || keys[0] !== 'posts') {
    throw new Error(`POSTS.json must contain only the "posts" key, got: ${keys.join(', ')}`);
  }
  const posts = (parsed as { posts?: unknown }).posts;
  if (!Array.isArray(posts) || posts.length < 1 || posts.length > 4) {
    throw new Error('POSTS.json "posts" must contain 1 to 4 post URLs');
  }
  for (const item of posts) {
    if (typeof item !== 'string') {
      throw new Error(`POSTS.json entry must be a string URL: ${String(item)}`);
    }
    const match = POST_URL_PATTERN.exec(item.trim());
    if (!match) {
      throw new Error(`Invalid X status URL: ${item}`);
    }
    const handle = match[1].toLowerCase();
    if (handle === 'makefunai') {
      throw new Error(`POSTS.json must list your own posts, not @makefunai: ${item}`);
    }
  }
  return raw;
}

const srcPath = join(BOT_DIR, 'POSTS.json');
const dstPath = join(OUTPUT_DIR, 'POSTS.json');

try {
  const bytes = readAndValidate(srcPath);
  mkdirSync(OUTPUT_DIR, { recursive: true });
  writeFileSync(dstPath, bytes);
} catch (err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`Failed processing POSTS.json: ${msg}`);
  process.exit(1);
}
