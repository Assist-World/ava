#!/usr/bin/env node
// Turns a checked payload into the entry's file text, for entries_create / entries_update with
// `source` (YAML front matter collections, e.g. format: yaml-frontmatter, Markdown or HTML body).
//
//   node build-source.mjs payload.json [--body-field body] --out entry.md
//
// Only for front matter delimited by `---` (Pages CMS's default). Use --out rather than `>`:
// Windows PowerShell 5.1 writes redirected output as UTF-16.
//
// Strings are written as JSON-style double-quoted YAML scalars, which every YAML parser reads
// back unchanged; booleans and numbers stay bare; lists and objects are written as blocks. The
// body field (default "body") becomes the text after the closing ---. Fields are written in the
// payload's order. No dependencies.
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const file = args.find((a, i) => !a.startsWith('--') && !['--body-field', '--out'].includes(args[i - 1]));
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : undefined;
if (!file) {
  console.error('Usage: node build-source.mjs payload.json [--body-field body]');
  process.exit(2);
}
const bodyField = args.includes('--body-field') ? args[args.indexOf('--body-field') + 1] : 'body';
let content;
try { ({ content } = JSON.parse(readFileSync(file, 'utf8'))); } catch (e) { console.error(`cannot read the payload ${file}: ${e.message}`); process.exit(2); }
if (!content || typeof content !== 'object' || Array.isArray(content)) {
  console.error('payload.content must be an object');
  process.exit(2);
}

const KEY = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const scalar = (v) => {
  if (v === null) return 'null';
  if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) return String(v);
  if (typeof v === 'string') return JSON.stringify(v);
  throw new Error(`cannot write ${typeof v} as a YAML scalar`);
};
const isEmptyObject = (v) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0;

function emit(value, indent) {
  const pad = ' '.repeat(indent);
  const lines = [];
  for (const [key, v] of Object.entries(value)) {
    if (!KEY.test(key)) throw new Error(`field name "${key}" is not a plain YAML key`);
    if (v === undefined) continue;
    if (Array.isArray(v)) {
      if (!v.length) { lines.push(`${pad}${key}: []`); continue; }
      lines.push(`${pad}${key}:`);
      for (const item of v) {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          if (isEmptyObject(item)) { lines.push(`${pad}  - {}`); continue; }
          const inner = emit(item, indent + 4);
          lines.push(`${pad}  - ${inner[0].trimStart()}`, ...inner.slice(1));
        } else if (Array.isArray(item)) throw new Error(`nested lists in "${key}" are not supported`);
        else lines.push(`${pad}  - ${scalar(item)}`);
      }
    } else if (v && typeof v === 'object') {
      if (isEmptyObject(v)) { lines.push(`${pad}${key}: {}`); continue; }
      lines.push(`${pad}${key}:`, ...emit(v, indent + 2));
    } else lines.push(`${pad}${key}: ${scalar(v)}`);
  }
  return lines;
}

const { [bodyField]: body = '', ...front } = content;
if (typeof body !== 'string') {
  console.error(`${bodyField} must be a string`);
  process.exit(2);
}
const text = `---\n${emit(front, 0).join('\n')}\n---\n${body.replace(/^\n+/, '')}${body.endsWith('\n') ? '' : '\n'}`;
if (out) { writeFileSync(out, text, 'utf8'); console.log(`OK ${out}`); } else process.stdout.write(text);
