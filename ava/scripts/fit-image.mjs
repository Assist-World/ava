#!/usr/bin/env node
// Fits an image to the site's featured-image shape before upload, with the tools the computer
// already has: sips (macOS) or ImageMagick (`magick`). No dependencies.
//
//   node fit-image.mjs <in> <out.jpg> [--content 1774x887] [--canvas 1774x1218] [--background FAF8FE] [--quality 85]
//   node fit-image.mjs <in> --info
//
// --content  crop the middle of the image to this shape and size first (cover: fills it, cuts the
//            edges that do not fit).
// --canvas   then place it in the middle of a canvas this size, filled with --background (pad).
//            Without --content the image is scaled to fit inside the canvas, then padded.
// Output format follows the out file's extension (.jpg/.jpeg or .png). Prints the final size and
// bytes. Exit 2 when neither sips nor magick is available.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const flags = new Set(['--info']);
const files = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && !flags.has(args[i - 1])));
const [input, output] = files;
if (!input) { console.error('usage: node fit-image.mjs <in> <out.jpg> [--content WxH] [--canvas WxH] [--background HEX] | <in> --info'); process.exit(1); }

const has = (cmd) => { try { execFileSync(cmd, ['--help'], { stdio: 'ignore' }); return true; } catch (e) { return e.code !== 'ENOENT'; } };
// ImageMagick 7 is `magick`; ImageMagick 6 (e.g. Ubuntu) is `convert` and `identify`.
const im6 = process.platform !== 'win32' && !has('magick') && has('convert') && has('identify');
const tool = process.platform === 'darwin' && has('sips') ? 'sips' : has('magick') || im6 ? 'magick' : null;
const run = (cmd, a) => {
  if (cmd === 'magick' && im6) [cmd, a] = a[0] === 'identify' ? ['identify', a.slice(1)] : ['convert', a];
  return execFileSync(cmd, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
};

function size(file) {
  if (tool === 'sips') {
    const out = run('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file]);
    const w = out.match(/pixelWidth: (\d+)/), h = out.match(/pixelHeight: (\d+)/);
    if (!w || !h) { console.error(`cannot read ${file} as an image (sips: ${out.trim().split('\n').pop()})`); process.exit(1); }
    return { w: +w[1], h: +h[1] };
  }
  const [w, h] = run('magick', ['identify', '-format', '%w %h', `${file}[0]`]).trim().split(' ').map(Number);
  return { w, h };
}
const dims = (s, name) => {
  if (s === undefined) return null;
  const m = /^(\d+)x(\d+)$/.exec(s);
  if (!m || +m[1] < 1 || +m[2] < 1) { console.error(`--${name} must be WIDTHxHEIGHT with a plain x, e.g. 1600x1000 (got "${s}")`); process.exit(1); }
  return { w: +m[1], h: +m[2] };
};

if (!tool) { console.error('NO_TOOL: neither sips (macOS) nor ImageMagick is installed; upload the image as it is if it is under 4 MiB, or resize it in an image editor.'); process.exit(2); }
if (args.includes('--info')) { const s = size(input); console.log(`${s.w}x${s.h} ${statSync(input).size} bytes`); process.exit(0); }
if (!output) { console.error('give an output file'); process.exit(1); }

const content = dims(opt('content'), 'content');
const canvas = dims(opt('canvas'), 'canvas');
if (!existsSync(input)) { console.error(`no file at ${input}`); process.exit(1); }
let bg = (opt('background') ?? 'FFFFFF').replace(/^#/, '').toUpperCase();
if (/^[0-9A-F]{3}$/.test(bg)) bg = bg.replace(/./g, '$&$&');
if (!/^[0-9A-F]{6}$/.test(bg)) { console.error(`--background must be a hex colour like FAF8FE (got "${opt('background')}")`); process.exit(1); }
const quality = opt('quality') ?? '85';
const ext = extname(output).toLowerCase();
const format = ext === '.png' ? 'png' : 'jpeg';
if (!['.png', '.jpg', '.jpeg'].includes(ext)) { console.error('output must be .jpg, .jpeg or .png'); process.exit(1); }

const tmp = mkdtempSync(join(tmpdir(), 'fit-'));
const step = (n) => join(tmp, `${n}${ext}`);
try {
  let cur = join(tmp, `in${extname(input) || '.png'}`);
  copyFileSync(input, cur);
  let s = size(cur);
  // 1. Cover-crop to the content shape.
  if (content) {
    const scale = Math.max(content.w / s.w, content.h / s.h);
    const w = Math.round(s.w * scale), h = Math.round(s.h * scale);
    const next = step('content');
    if (tool === 'sips') {
      run('sips', ['-z', String(h), String(w), cur, '--out', next]);
      run('sips', ['-c', String(content.h), String(content.w), next, '--out', next]);
    } else {
      run('magick', [cur, '-resize', `${content.w}x${content.h}^`, '-gravity', 'center', '-extent', `${content.w}x${content.h}`, next]);
    }
    cur = next; s = size(cur);
  }
  // 2. Fit inside the canvas, then pad it.
  if (canvas) {
    const next = step('canvas');
    if (s.w > canvas.w || s.h > canvas.h || !content) {
      const scale = Math.min(canvas.w / s.w, canvas.h / s.h);
      const w = Math.round(s.w * scale), h = Math.round(s.h * scale);
      if (tool === 'sips') run('sips', ['-z', String(h), String(w), cur, '--out', next]);
      else run('magick', [cur, '-resize', `${w}x${h}!`, next]);
      cur = next;
    }
    if (tool === 'sips') run('sips', ['-p', String(canvas.h), String(canvas.w), '--padColor', bg, cur, '--out', step('pad')]);
    else run('magick', [cur, '-background', `#${bg}`, '-gravity', 'center', '-extent', `${canvas.w}x${canvas.h}`, step('pad')]);
    cur = step('pad');
  }
  // 3. Write in the output format.
  if (tool === 'sips') run('sips', ['-s', 'format', format, ...(format === 'jpeg' ? ['-s', 'formatOptions', quality] : []), cur, '--out', output]);
  else run('magick', [cur, ...(format === 'jpeg' ? ['-background', `#${bg}`, '-flatten', '-quality', quality] : []), output]);
  const f = size(output);
  const bytes = statSync(output).size;
  console.log(`OK ${output} ${f.w}x${f.h} ${bytes} bytes${bytes > 4 * 1024 * 1024 ? ' (over the 4 MiB upload limit: use .jpg or a lower --quality)' : ''}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
