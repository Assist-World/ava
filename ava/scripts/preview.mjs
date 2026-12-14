#!/usr/bin/env node
// Shows a draft in the site's real look before anything is saved. It takes one existing post page
// (the profile's preview page), and writes a local copy of it with a small script that swaps that
// post's title, lead, image and article for the draft's, in the browser. Styles, header and footer
// come from the live site. Nothing is uploaded or committed.
//
//   node preview.mjs payload.json --profile profile.md [--image local.png] [--page saved.html] [--out preview.html] [--open]
//
// --page: a copy of the profile's preview page saved from a browser, for sites whose firewall
// blocks this script's own download (it prints FETCH_FAILED). Its links still point to the site.
//
// The profile's `## Checks` json block holds a "preview" object:
//   { "page": "https://example.com/an-existing-post/",   (or a saved .html file)
//     "rules": [ { "selector": "h1", "field": ["title"], "as": "text" }, ... ],
//     "remove": ["selector", ...] }
// Rule "as": text | html | src | list | toc | attr:<name>. "field" is a field name or a list (first
// one with a value wins). "ifEmpty": "remove" (default for text/list/src) removes the element, or
// the closest "removeClosest" ancestor; "keep" leaves the page's own content. "clearAfter": true
// (with "keepAfter": "selector") removes the element's later siblings, for pages that split the
// article into parts. "wrap": {"table": "<div class=\"tablewrap\"></div>"} wraps matching
// elements inside the replaced html. "faq": true appends the profile's faqField as questions.
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const payloadFile = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && args[i - 1] !== '--open'));
const profileFile = opt('profile');
if (!payloadFile || !profileFile) { console.error('usage: node preview.mjs payload.json --profile profile.md [--image file] [--page saved.html] [--out preview.html] [--open]'); process.exit(1); }

let payload;
try { payload = JSON.parse(readFileSync(payloadFile, 'utf8')); } catch (e) { console.error(`cannot read the payload ${payloadFile}: ${e.message}`); process.exit(2); }
const profileText = readFileSync(profileFile, 'utf8');
// Read the Checks block the same way the checker does.
const block = (profileText.split(/^##\s+Checks\s*$/m)[1] ?? '').match(/```json\s*\n([\s\S]*?)```/);
let checks = {};
try { checks = block ? JSON.parse(block[1]) : {}; } catch (e) { console.error(`the profile's Checks json block does not parse: ${e.message}`); process.exit(2); }
const preview = checks.preview;
if (!preview?.page || !Array.isArray(preview.rules)) {
  console.error('NO_PREVIEW: the profile has no "preview" settings (page and rules). Show the draft as text instead, or add them (references/profile.md).');
  process.exit(2);
}

let html;
let base = preview.page;
const savedPage = opt('page');
if (savedPage) {
  try { html = readFileSync(resolve(savedPage), 'utf8'); } catch (e) { console.error(`cannot read the saved page ${savedPage}: ${e.message}`); process.exit(2); }
  base = /^https?:\/\//.test(preview.page) ? preview.page : (preview.base ?? checks.site ?? '');
} else if (/^https?:\/\//.test(preview.page)) {
  try {
    const res = await fetch(preview.page, { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'ava-preview' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    html = await res.text();
  } catch (e) {
    console.error(`FETCH_FAILED ${preview.page}: ${e.message}. The preview needs network access to the site (or open ${preview.page} in a browser, save its HTML and pass it with --page saved.html).`);
    process.exit(3);
  }
} else {
  html = readFileSync(resolve(preview.page), 'utf8');
  base = preview.base ?? '';
}

const content = { ...(payload.content ?? payload) };
const image = opt('image');
if (image) content[checks.imageField ?? 'image'] = pathToFileURL(resolve(image)).href;
const faqField = checks.faqField;
// Values the site computes, for rules to use: "$date" (Month D, YYYY), "$minutes" (reading time),
// "$meta" ([date, "N min read"]).
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dateValue = String(content[checks.dateField ?? 'date'] ?? '');
const dm = dateValue.match(/^(\d{4})-(\d{2})-(\d{2})/);
const words = String(content[checks.bodyField ?? 'body'] ?? '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
const minutes = Math.max(1, Math.round(words / (preview.wordsPerMinute ?? 200)));
if (dm) content.$date = `${MONTHS[+dm[2] - 1]} ${+dm[3]}, ${dm[1]}`;
content.$minutes = `${minutes} min read`;
content.$meta = [content.$date, content.$minutes].filter(Boolean);
const data = { content, rules: preview.rules, remove: preview.remove ?? [], faqField, label: preview.label ?? 'Draft preview: not saved, not published' };

// Runs in the browser, on the copied page.
function apply({ content, rules, remove, faqField, label }) {
  const value = (field) => [].concat(field ?? []).map((f) => content[f]).find((v) => v != null && v !== '' && !(Array.isArray(v) && !v.length));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // Draft HTML is parsed inert, then scripts, frames and event handlers are removed before it is
  // shown, so nothing in a draft runs.
  const clean = (html) => {
    const t = document.createElement('template');
    t.innerHTML = html;
    t.content.querySelectorAll('script, iframe, object, embed, form, base, meta, link').forEach((e) => e.remove());
    t.content.querySelectorAll('*').forEach((e) => [...e.attributes].forEach((a) => { if (/^on/i.test(a.name) || /^(javascript|vbscript|data):/i.test(a.value.replace(/[\s\u0000-\u001f]/g, '')) && a.name !== 'src') e.removeAttribute(a.name); }));
    return t.content;
  };
  const failed = [];
  const drop = (el, rule) => (rule.removeClosest ? el.closest(rule.removeClosest) ?? el : el).remove();
  for (const sel of remove) document.querySelectorAll(sel).forEach((el) => el.remove());
  const tocs = [];
  const bodies = [];
  for (const rule of rules) {
    let els;
    try { els = [...document.querySelectorAll(rule.selector)]; } catch { failed.push(rule.selector); continue; }
    if (!els.length) { console.warn('preview: no element for', rule.selector); continue; }
    if (rule.as === 'toc') { tocs.push(...els); continue; }
    let v = value(rule.field);
    if (rule.faq && faqField && Array.isArray(content[faqField]) && content[faqField].length) {
      v = (v ?? '') + '<h2>Frequently Asked Questions</h2>' + content[faqField].map((q) => `<details open><summary>${esc(q.question)}</summary><div>${/<[a-z]/i.test(q.answer) ? q.answer : `<p>${esc(q.answer)}</p>`}</div></details>`).join('');
    }
    els.forEach((el, n) => {
      if (!el.isConnected) return;
      if (n === 0 && rule.clearAfter) {
        let sib = el.nextElementSibling;
        while (sib) { const next = sib.nextElementSibling; if (!(rule.keepAfter && sib.matches(rule.keepAfter))) sib.remove(); sib = next; }
      }
      if (v == null) { if ((rule.ifEmpty ?? (rule.as === 'html' ? 'keep' : 'remove')) === 'remove') drop(el, rule); return; }
      const as = rule.as ?? 'text';
      if (as === 'html') {
        el.replaceChildren(clean(v));
        bodies.push(el);
        for (const [sel, wrapper] of Object.entries(rule.wrap ?? {})) {
          el.querySelectorAll(sel).forEach((t) => { const w = document.createElement('div'); w.innerHTML = wrapper; const box = w.firstElementChild; t.replaceWith(box); box.append(t); });
        }
      } else if (as === 'src') {
        el.removeAttribute('srcset'); el.removeAttribute('sizes'); el.src = v;
        el.closest('picture')?.querySelectorAll('source').forEach((s) => s.remove());
        if (content.imageAlt) el.alt = content.imageAlt;
      } else if (as === 'list') {
        const items = [].concat(v); const tpl = el.firstElementChild;
        if (!tpl) return;
        el.replaceChildren(...items.map((item) => { const li = tpl.cloneNode(true); li.textContent = typeof item === 'string' ? item : Object.values(item).join(' '); return li; }));
      } else if (as.startsWith('attr:')) {
        el.setAttribute(as.slice(5), String(v));
      } else {
        const text = String(v);
        const accent = rule.accent && value(rule.accent);
        const span = el.querySelector('span');
        if (accent && text.includes(accent)) {
          const a = text.indexOf(accent);
          const s = span ? span.cloneNode(false) : document.createElement('span');
          s.textContent = accent;
          el.replaceChildren(text.slice(0, a), s, text.slice(a + accent.length));
        } else if (el.children.length && !rule.accent) {
          // Keep decoration (an icon, a dot): change only the last piece of text.
          const nodes = [...el.childNodes].filter((c) => c.nodeType === 3 && c.textContent.trim());
          if (nodes.length) nodes[nodes.length - 1].textContent = text; else el.append(text);
        } else {
          el.textContent = text;
        }
      }
    });
  }
  // Contents lists, rebuilt from the article's h2s.
  const h2s = bodies.flatMap((b) => [...b.querySelectorAll('h2')]);
  h2s.forEach((h, i) => { if (!h.id) h.id = 'h-' + (h.textContent || i).toString().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); });
  for (const list of tocs) {
    const tpl = list.querySelector('li');
    if (!tpl) continue;
    list.replaceChildren(...h2s.map((h) => { const li = tpl.cloneNode(true); const a = li.querySelector('a') ?? li; a.textContent = h.textContent; if (a.tagName === 'A') a.setAttribute('href', '#' + h.id); return li; }));
  }
  // With <base> pointing at the live page, "#x" links would leave the preview: keep them here.
  const here = document.URL.split('#')[0];
  document.querySelectorAll('a[href^="#"]').forEach((a) => a.setAttribute('href', here + a.getAttribute('href')));
  // Cloudflare's email protection needs a script that was removed: decode its addresses here.
  document.querySelectorAll('[data-cfemail]').forEach((e) => {
    const h = e.getAttribute('data-cfemail'); const k = parseInt(h.slice(0, 2), 16); let t = '';
    for (let i = 2; i < h.length; i += 2) t += String.fromCharCode(parseInt(h.slice(i, i + 2), 16) ^ k);
    e.textContent = t;
  });
  if (content.title) document.title = content.title;
  const desc = content.description ?? content.excerpt;
  if (desc) document.querySelector('meta[name="description"]')?.setAttribute('content', desc);
  const bar = document.createElement('div');
  bar.textContent = failed.length ? `${label} (preview rules that failed: ${failed.join(', ')})` : label;
  bar.setAttribute('style', 'position:relative;z-index:2147483647;padding:8px 12px;background:#b42318;color:#fff;font:600 14px/1.3 system-ui,sans-serif;text-align:center');
  // In the page flow at the top, so it never covers the article.
  document.body.prepend(bar);
}

const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const inject = `<script>(${apply.toString()})(${json});</script>`;
// The copied page's own scripts and frames are removed (no third-party code sees the draft); its
// styles, header and footer stay.
let out = html
  .replace(/<script\b[\s\S]*?<\/script\s*>/gi, '')
  .replace(/<iframe\b[\s\S]*?<\/iframe\s*>/gi, '')
  .replace(/<link\b[^>]*\brel=["']?(modulepreload|preload)["']?[^>]*\bas=["']?script[^>]*>/gi, '')
  .replace(/<meta[^>]+http-equiv=["']?content-security-policy["']?[^>]*>/gi, '')
  .replace(/<base\b[^>]*>/gi, '');
// Inline event handlers on the copied page (onload, onclick...), repeated until none are left.
for (let prev; prev !== out;) { prev = out; out = out.replace(/(<[a-zA-Z][^>]*?)\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/g, '$1'); }
if (base) out = out.replace(/<head([^>]*)>/i, (_, attrs) => `<head${attrs}><base href="${base.replace(/"/g, '&quot;')}">`);
out = /<\/body>/i.test(out) ? out.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => `${inject}</body>`) : out + inject;

const outFile = resolve(opt('out') ?? 'preview.html');
writeFileSync(outFile, out);
console.log(`OK ${outFile}`);
if (args.includes('--open')) {
  const [cmd, a] = process.platform === 'darwin' ? ['open', [outFile]] : process.platform === 'win32' ? ['explorer.exe', [outFile]] : ['xdg-open', [outFile]];
  // explorer.exe exits 1 even when it opened the file.
  execFile(cmd, a, (err) => { if (err && process.platform !== 'win32') console.log(`OPEN_FAILED ${err.message.split('\n')[0]}: open ${outFile} for the user another way, or give them the path.`); });
}
