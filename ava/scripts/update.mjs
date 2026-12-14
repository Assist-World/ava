#!/usr/bin/env node
// Installs, updates and checks this skill for Claude Code (~/.claude/skills) and Codex
// (~/.agents/skills). Profiles in the skill's profiles/ folder are always kept. No dependencies;
// needs Node 18+ and, for downloads, `tar` (built into macOS, Windows 10+ and Linux).
//
//   node update.mjs check [--force]       Is a newer version out? At most once a day unless --force.
//   node update.mjs install [--from <folder|zip>] [--profile <file>] [--only claude|codex]
//                                         Install this copy (or --from) into the agents' skill folders.
//   node update.mjs update                Download the latest release from GitHub and install it.
//   node update.mjs status                Installed copies, versions, profiles, Pages CMS connection.
//
// Output lines start with a word the agent can act on: OK, INSTALLED, SKIPPED, UP_TO_DATE,
// UPDATE_AVAILABLE, CHECK_FAILED, MCP_MISSING, ERROR.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(dirname(fileURLToPath(import.meta.url)));
// Downloaded on its own (the one-line install), it has no release.json beside it: use the defaults.
const release = (() => { try { return JSON.parse(readFileSync(join(here, 'release.json'), 'utf8')); } catch { return { name: 'ava', version: '0.0.0', repo: 'Assist-World/ava', branch: 'main' }; } })();
const NAME = release.name;
const args = process.argv.slice(2);
const cmd = args[0] ?? 'status';
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const DAY = 24 * 60 * 60 * 1000;

const homes = { claude: join(homedir(), '.claude', 'skills'), codex: join(homedir(), '.agents', 'skills') };
const targets = () => {
  const only = opt('only');
  return Object.entries(homes).filter(([k]) => !only || only === k).map(([agent, dir]) => ({ agent, dir: join(dir, NAME) }));
};

const newer = (a, b) => {
  const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
};
const readRelease = (dir) => { try { return JSON.parse(readFileSync(join(dir, 'release.json'), 'utf8')); } catch { return null; } };
const isLink = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };

async function fetchText(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10000), headers: { 'user-agent': `${NAME}-updater` } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}

async function check() {
  const stampFile = join(here, '.update-check');
  let stamp = {};
  try { stamp = JSON.parse(readFileSync(stampFile, 'utf8')); } catch {}
  if (!args.includes('--force') && stamp.checked && Date.now() - stamp.checked < DAY && stamp.latest) {
    return report(stamp.latest, stamp.notes, true);
  }
  try {
    const url = `https://raw.githubusercontent.com/${release.repo}/${release.branch}/${NAME}/release.json`;
    const remote = await (await fetchText(url)).json();
    try { writeFileSync(stampFile, JSON.stringify({ checked: Date.now(), latest: remote.version, notes: remote.notes ?? '' })); } catch {}
    report(remote.version, remote.notes);
  } catch (e) {
    console.log(`CHECK_FAILED ${e.message}. Version ${release.version} is installed; carry on.`);
  }
}
function report(latest, notes, cached) {
  if (newer(latest, release.version)) {
    console.log(`UPDATE_AVAILABLE ${release.version} -> ${latest}${notes ? `: ${notes}` : ''}`);
    console.log(`To update: node "${join(here, 'scripts', 'update.mjs')}" update`);
  } else console.log(`UP_TO_DATE ${release.version}${cached ? ' (checked in the last day)' : ''}`);
}

// Finds the skill folder (one holding SKILL.md and release.json) at or under dir.
function findSkill(dir, depth = 3) {
  if (existsSync(join(dir, 'SKILL.md')) && existsSync(join(dir, 'release.json'))) return dir;
  if (depth === 0) return null;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules') {
      const found = findSkill(join(dir, e.name), depth - 1);
      if (found) return found;
    }
  }
  return null;
}

const temps = []; // download and extraction folders, removed at the end
function extract(archive) {
  const out = mkdtempSync(join(tmpdir(), `${NAME}-`));
  temps.push(out);
  try { execFileSync('tar', ['-xf', archive, '-C', out], { stdio: 'pipe' }); }
  catch (e) {
    if (!/\.zip$/i.test(archive)) throw e;
    execFileSync('unzip', ['-q', archive, '-d', out], { stdio: 'pipe' });
  }
  return out;
}

async function download() {
  const url = `https://codeload.github.com/${release.repo}/tar.gz/refs/heads/${release.branch}`;
  const res = await fetchText(url);
  const tmp = mkdtempSync(join(tmpdir(), `${NAME}-dl-`));
  temps.push(tmp);
  const file = join(tmp, 'release.tar.gz');
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return extract(file);
}

// Profiles and their files (logos) from every source, newest copy of each file name wins.
// A copy that loses and has different content is kept in profiles/.replaced/, never lost.
const replaced = [];
const same = (a, b) => readFileSync(a).equals(readFileSync(b));
function gatherProfiles(sources, extra) {
  const found = new Map();
  const add = (file) => {
    if (/^(readme\.md|\.ds_store)$/i.test(basename(file)) || !statSync(file).isFile()) return;
    const prev = found.get(basename(file));
    if (!prev) return found.set(basename(file), file);
    if (same(prev, file)) return;
    const [win, lose] = statSync(file).mtimeMs > statSync(prev).mtimeMs ? [file, prev] : [prev, file];
    found.set(basename(file), win);
    replaced.push(lose);
  };
  for (const dir of sources) {
    const p = join(dir, 'profiles');
    if (existsSync(p)) for (const f of readdirSync(p)) add(join(p, f));
  }
  if (extra) {
    if (!existsSync(extra)) throw new Error(`no profile at ${extra}`);
    const prev = found.get(basename(extra));
    if (prev && !same(prev, extra)) replaced.push(prev);
    found.set(basename(extra), resolve(extra)); // the one the user handed over wins
  }
  return found;
}

function install(source) {
  const src = findSkill(resolve(source));
  if (!src) { console.log(`ERROR no skill folder (SKILL.md and release.json) in ${source}`); process.exit(1); }
  const version = readRelease(src)?.version ?? '?';
  const list = targets();
  const profiles = gatherProfiles([src, ...list.map((t) => t.dir).filter(existsSync)], opt('profile'));
  // Copy the chosen profiles aside first: the install replaces the folders they may live in.
  const keep = mkdtempSync(join(tmpdir(), `${NAME}-profiles-`));
  for (const [name, file] of profiles) cpSync(file, join(keep, name), { preserveTimestamps: true });
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
  replaced.forEach((file, i) => { const to = join(keep, '.replaced', `${stamp}-${i}-${basename(file)}`); mkdirSync(dirname(to), { recursive: true }); cpSync(file, to, { preserveTimestamps: true }); });
  for (const { agent, dir } of list) {
    if (isLink(dir)) { console.log(`SKIPPED ${agent}: ${dir} is a link to a developer copy; update that copy with git pull`); continue; }
    if (resolve(dir) !== resolve(src)) {
      mkdirSync(dirname(dir), { recursive: true });
      const next = `${dir}.new-${process.pid}`;
      cpSync(src, next, { recursive: true, filter: (p) => !/[\\/](\.update-check|\.DS_Store|profiles)$/.test(p) && !/[\\/]profiles[\\/]/.test(p.slice(src.length)) });
      // Profiles go into the new copy before it replaces the old one, so a failure leaves the old
      // install (and its profiles) in place.
      cpSync(keep, join(next, 'profiles'), { recursive: true, preserveTimestamps: true });
      if (existsSync(join(dir, 'profiles', '.replaced'))) cpSync(join(dir, 'profiles', '.replaced'), join(next, 'profiles', '.replaced'), { recursive: true, preserveTimestamps: true });
      const prev = `${dir}.old-${process.pid}`;
      if (existsSync(dir)) renameSync(dir, prev);
      renameSync(next, dir);
      rmSync(prev, { recursive: true, force: true });
    } else {
      mkdirSync(join(dir, 'profiles'), { recursive: true });
      cpSync(keep, join(dir, 'profiles'), { recursive: true, preserveTimestamps: true, force: true });
    }
    console.log(`INSTALLED ${agent}: ${dir} (version ${version}${profiles.size ? `, profiles: ${[...profiles.keys()].join(', ')}` : ''})`);
  }
  rmSync(keep, { recursive: true, force: true });
  for (const f of replaced) console.log(`KEPT_OLD a different copy of profiles/${basename(f)} was replaced by a newer one; the older copy is in profiles/.replaced/`);
  mcpStatus();
  console.log('Start a new conversation (or restart the app) so the agent loads the skill.');
}

function mcpStatus() {
  const read = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };
  const claude = /"pagescms"\s*:/.test(read(join(homedir(), '.claude.json')));
  const codex = /\[mcp_servers\.pagescms\]/.test(read(join(homedir(), '.codex', 'config.toml')));
  console.log(`${claude ? 'OK' : 'MCP_MISSING'} Claude Code: Pages CMS ${claude ? 'is set up' : 'is not set up in Claude Code itself (fine if it is added as a connector in the Claude app)'}`);
  console.log(`${codex ? 'OK' : 'MCP_MISSING'} Codex: Pages CMS ${codex ? 'is set up' : 'is not set up'}`);
}

function status() {
  console.log(`This copy: ${here} (version ${release.version}, updates from github.com/${release.repo})`);
  for (const { agent, dir } of targets()) {
    if (!existsSync(dir)) { console.log(`- ${agent}: not installed`); continue; }
    const r = readRelease(dir);
    const profs = existsSync(join(dir, 'profiles')) ? readdirSync(join(dir, 'profiles')) : [];
    console.log(`- ${agent}: ${dir}${isLink(dir) ? ' (link)' : ''}, version ${r?.version ?? '?'}, profiles: ${profs.join(', ') || 'none'}`);
  }
  mcpStatus();
  console.log(`Node ${process.version}`);
}

try {
  if (cmd === 'check') await check();
  else if (cmd === 'install') {
    const from = opt('from');
    // Downloaded on its own (no skill folder around it), "install" fetches the latest release.
    const standalone = !from && !existsSync(join(here, 'SKILL.md'));
    install(standalone ? await download() : from && /\.(zip|tgz|tar\.gz|tar)$/i.test(from) ? extract(resolve(from)) : from ?? here);
  } else if (cmd === 'update') install(await download());
  else if (cmd === 'status') status();
  else { console.log('ERROR usage: node update.mjs check|install|update|status'); process.exit(1); }
} catch (e) {
  console.log(`ERROR ${e.message}`);
  process.exitCode = 1;
} finally {
  for (const t of temps) rmSync(t, { recursive: true, force: true });
}
