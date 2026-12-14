#!/usr/bin/env node
// Checks an entry before it is sent to Pages CMS (entries_create or entries_update).
//
//   node check-post.mjs payload.json [--model model.json] [--profile profile.md]
//                                    [--keyword "search phrase"] [--update] [--supplied]
// --supplied    the user's own finished article: style and length rules (dashes, field lengths,
//               required blocks) are suggestions (warnings); site rules and broken markup stay errors.
//
// payload.json  { "filename": "my-post.md", "content": { ...fields... } }
// model.json    model_read's result (or just the collection's definition) for the target branch
// profile.md    the site's publishing profile; its "## Checks" json block adds site rules
// --update      the entry already exists: older content may break newer rules, so most content
//               rules warn instead of failing
//
// Exit code 1 when there is an error. Warnings never fail; read them and decide.
// No dependencies: Node 18 or later. Draft-quality checks adapt ideas from Sam
// (github.com/every-app/sam, MIT); see NOTICE.
import { readFileSync } from 'node:fs';

// ---------- arguments ----------
const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? undefined : args[i + 1];
};
const payloadFile = args.find((a, i) => !a.startsWith('--') && !['--model', '--profile', '--keyword'].includes(args[i - 1]));
if (!payloadFile) {
  console.error('Usage: node check-post.mjs payload.json [--model model.json] [--profile profile.md] [--keyword "phrase"] [--update] [--supplied]');
  process.exit(2);
}
// A bad payload or profile value is a setup problem (exit 2), never "errors found" (exit 1).
process.on('uncaughtException', (e) => { console.error(`the checker could not run: ${e.message} (check the payload file and the profile's Checks block)`); process.exit(2); });
const update = args.includes('--update');
const keyword = flag('--keyword')?.trim();
const payload = JSON.parse(readFileSync(payloadFile, 'utf8'));
if (!payload || typeof payload !== 'object' || Array.isArray(payload) || !payload.content || typeof payload.content !== 'object' || Array.isArray(payload.content)) {
  console.error('payload must be {"filename": "...", "content": { ...fields } }');
  process.exit(2);
}
const c = payload.content;
const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);
const supplied = args.includes('--supplied'); // the user's own finished article
const rule = (m) => (update ? warn : err)(m); // content rules: errors on new entries only
const style = (m) => (update || supplied ? warn : err)(m); // style and length: suggestions on the user's own text

// ---------- profile ----------
let profile = {};
const profileFile = flag('--profile');
if (profileFile) {
  const text = readFileSync(profileFile, 'utf8');
  const section = text.split(/^##\s+Checks\s*$/m)[1] ?? '';
  const block = section.match(/```json\s*\n([\s\S]*?)```/);
  if (block) {
    try { profile = JSON.parse(block[1]); } catch (e) { console.error(`profile: the Checks json block does not parse: ${e.message}`); process.exit(2); }
  } else warn('profile has no "## Checks" json block; only general checks run');
  for (const k of ['banned', 'requireInBody', 'requiredFields', 'neverSet', 'allowedClasses', 'internalHosts']) {
    if (profile[k] !== undefined && !Array.isArray(profile[k])) { console.error(`profile: "${k}" in the Checks block must be a list`); process.exit(2); }
  }
}

// ---------- model ----------
let collection;
let mediaOutputs = [];
let mediaByName = {};
const modelFile = flag('--model');
if (modelFile) {
  const model = JSON.parse(readFileSync(modelFile, 'utf8'));
  const collections = model.collections ?? (model.fields ? [model] : []);
  const wanted = payload.collection ?? profile.collection;
  collection = wanted ? collections.find((x) => x.name === wanted) : collections.length === 1 ? collections[0] : undefined;
  if (!collection) { console.error(`model: collection "${wanted ?? '?'}" not found`); process.exit(2); }
  const media = model.media ?? [];
  const list = Array.isArray(media) ? media : [media];
  mediaOutputs = list.map((m) => (typeof m === 'string' ? `/${m}` : m.output)).filter(Boolean);
  mediaByName = Object.fromEntries(list.filter((m) => m && typeof m === 'object' && m.name && m.output).map((m) => [m.name, m.output]));
} else warn('no --model given: fields are not checked against the content model');
const fields = collection?.fields ?? [];
const fieldByName = Object.fromEntries(fields.map((f) => [f.name, f]));
const bodyFieldName = profile.bodyField ?? fields.find((f) => f.type === 'rich-text')?.name ?? 'body';
const bodyField = fieldByName[bodyFieldName];
// Pages CMS stores a rich-text field as Markdown unless its format is "html".
const bodyIsHtml = !bodyField || bodyField.options?.format === 'html';
const listedAttributes = (bodyField?.options?.html?.attributes ?? []).map((a) => a.toLowerCase());

// ---------- helpers ----------
// A start tag; a ">" inside a quoted attribute value does not end it.
const TAG = /<\s*([a-zA-Z][a-zA-Z0-9-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
const text = (v) => (typeof v === 'string' ? v.trim() : '');
const isEmpty = (v) => v == null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && v.length === 0);
const decode = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;|&lsquo;/g, "'").replace(/&[a-z]+;|&#\d+;/g, ' ');
const plain = (html) => decode(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const words = (s) => s.match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) ?? [];
const nowIn = (zone) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}`;
};
const dateRegex = (format = 'yyyy-MM-dd') => new RegExp(`^${format.replace(/'([^']*)'/g, (_, lit) => lit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).replace(/yyyy/g, '\\d{4}').replace(/MM|dd|HH|mm|ss/g, '\\d{2}')}$`);
const selectValues = (f) => (f.options?.values ?? []).map((v) => (v && typeof v === 'object' ? String(v.value ?? v.name) : String(v)));
// The date as yyyy-MM-ddTHH:mm:ss (as far as the format has parts), to compare with now.
const isoOf = (value, format = 'yyyy-MM-dd') => {
  const f = format.replace(/'[^']*'/g, (m) => 'x'.repeat(m.length - 2));
  const at = (t) => { const i = f.indexOf(t); return i < 0 ? undefined : value.slice(i, i + t.length); };
  const parts = [at('yyyy'), at('MM'), at('dd')];
  const time = [at('HH'), at('mm'), at('ss')].filter((x) => x !== undefined);
  return parts.filter(Boolean).join('-') + (time.length ? `T${time.join(':')}` : '');
};
// A date that matches the format but does not exist (2025-02-31).
const realDate = (value, format = 'yyyy-MM-dd') => {
  const at = (token) => { const i = format.replace(/'[^']*'/g, (m) => 'x'.repeat(m.length - 2)).indexOf(token); return i < 0 ? undefined : Number(value.slice(i, i + token.length)); };
  const y = at('yyyy'), mo = at('MM'), d = at('dd'), h = at('HH') ?? 0, mi = at('mm') ?? 0, se = at('ss') ?? 0;
  if (y === undefined || mo === undefined || d === undefined) return true;
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d && h < 24 && mi < 60 && se < 60;
};
const mediaOk = (v, outputs = mediaOutputs) => !outputs.length || outputs.some((o) => v.startsWith(o.endsWith('/') ? o : `${o}/`));

// ---------- file name ----------
if (!update) {
  const filename = payload.filename;
  if (filename !== undefined && !String(filename).trim()) err('filename is empty; give <slug>.<extension>');
  else if (filename !== undefined) {
    const ext = collection?.extension ?? (collection?.filename?.match?.(/\.([a-z0-9]+)$/i)?.[1]);
    const m = String(filename).match(/^([\s\S]+?)(?:\.([a-z0-9]+))?$/i);
    const slug = m[1];
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) err(`filename "${filename}": use lowercase letters, digits and single hyphens`);
    if (ext && m[2] !== ext) err(`filename "${filename}" must end in .${ext} (Pages CMS rejects it otherwise)`);
    if (slug.length > (profile.slugMaxLength ?? 70)) warn(`slug is ${slug.length} characters; shorter addresses read better`);
    if (keyword && !keyword.toLowerCase().split(/\s+/).filter((w) => w.length > 3).every((w) => slug.includes(w.replace(/[^a-z0-9]/g, '')))) warn(`slug "${slug}" does not carry the search phrase`);
  } else if (collection) warn('no filename: the name will come from the collection template; check the returned path');
}

// ---------- fields against the model ----------
function checkField(f, value, where) {
  if (value == null || value === '') return;
  const label = `${where}${f.name}`; // lists are unrolled by checkFields
  switch (f.type) {
    case 'string': case 'text': case 'rich-text': case 'code': case 'uuid':
      if (typeof value !== 'string') err(`${label} must be text`);
      break;
    case 'number':
      if (typeof value !== 'number') err(`${label} must be a number`);
      break;
    case 'boolean':
      if (typeof value !== 'boolean') err(`${label} must be true or false`);
      break;
    case 'date':
      if (/[^yMdHms'\s:\-./T,]|M{3,}|(^|[^d])d([^d]|$)|(^|[^M])M([^M]|$)/.test((f.options?.format ?? 'yyyy-MM-dd').replace(/'[^']*'/g, ''))) { if (typeof value !== 'string') err(`${label} must be text`); else warn(`${label}: the date format ${f.options.format} is not checked; make sure ${value} matches it`); break; }
      if (typeof value !== 'string' || !dateRegex(f.options?.format).test(value)) err(`${label} must match the format ${f.options?.format ?? 'yyyy-MM-dd'} (e.g. ${(f.options?.format ?? 'yyyy-MM-dd').replace(/'/g, '').replace('yyyy', '2027').replace('MM', '01').replace('dd', '15').replace('HH', '09').replace('mm', '00').replace('ss', '00')})`);
      else if (!realDate(value, f.options?.format)) err(`${label} ${value} is not a real date`);
      else if (profile.noFutureDates && !update) {
        const iso = isoOf(value, f.options?.format);
        const now = nowIn(profile.timezone ?? 'UTC').slice(0, iso.length);
        if (iso > now) err(`${label} ${value} is in the future (${profile.timezone ?? 'UTC'} now: ${now}); the site has no scheduling`);
      }
      break;
    case 'select': {
      const allowed = selectValues(f);
      const vals = f.options?.multiple ? (Array.isArray(value) ? value : [value]) : [value];
      if (f.options?.multiple && !Array.isArray(value)) err(`${label} must be a list`);
      if (allowed.length && !f.options?.creatable) for (const v of vals) if (!allowed.includes(String(v))) err(`${label}: "${v}" is not one of ${allowed.join(', ')}`);
      break;
    }
    case 'image': case 'file':
      for (const v of Array.isArray(value) ? value : [value]) {
        if (typeof v !== 'string') err(`${label} must be a path`);
        else if (/^(data:|file:)/i.test(v) || !mediaOk(v, f.options?.media && mediaByName[f.options.media] ? [mediaByName[f.options.media]] : mediaOutputs) || (/^(https?:)?\/\//i.test(v) && !mediaOutputs.some((o) => /^(https?:)?\/\//i.test(o)))) err(`${label} "${v.slice(0, 80)}" must be an uploaded media path (${mediaOutputs.join(' or ') || 'the media output prefix'}/...)`);
      }
      break;
    case 'object':
      if (typeof value !== 'object' || Array.isArray(value)) return err(`${label} must be an object`);
      checkFields(f.fields ?? [], value, `${label}.`);
      break;
    default:
      break;
  }
}
function checkFields(defs, obj, where = '') {
  const known = new Set(defs.map((f) => f.name));
  for (const key of Object.keys(obj)) if (!known.has(key)) (update ? warn : err)(`${where}${key} is not a field of this collection${update ? ' (an existing key; leave it as it is)' : ''}`);
  for (const f of defs) {
    const v = obj[f.name];
    if (f.required && isEmpty(v) && !(update && where)) err(`${where}${f.name} is required`);
    if (f.list && v != null && !Array.isArray(v)) { err(`${where}${f.name} must be a list`); continue; }
    if (f.list && Array.isArray(v)) v.forEach((item, i) => checkField({ ...f, list: false, name: `${f.name}[${i}]` }, item, where));
    else checkField(f, v, where);
  }
}
if (collection) {
  checkFields(fields, c);
  if (!update) for (const f of fields) if (f.hidden && c[f.name] != null) warn(`${f.name} is a hidden field; editors never set it`);
}
for (const name of profile.requiredFields ?? []) if (isEmpty(c[name])) rule(`${name} is required by the site profile`);
if (!update) for (const name of profile.neverSet ?? []) if (name in c) err(`${name} is never set on a new entry (site profile)`);
for (const [name, lim] of Object.entries(profile.limits ?? {})) {
  const v = text(c[name]);
  if (!v) continue;
  const report = lim.level === 'warn' ? warn : style;
  if (lim.max && v.length > lim.max) report(`${name} is ${v.length} characters; at most ${lim.max}`);
  if (lim.min && v.length < lim.min) report(`${name} is ${v.length} characters; at least ${lim.min}`);
}

// ---------- article HTML ----------
const body = typeof c[bodyFieldName] === 'string' ? c[bodyFieldName] : '';
const PAGE_TAGS = { html: 'the page wrapper', head: 'the page head', body: 'the page wrapper', header: 'a site header', footer: 'a site footer', nav: 'navigation', aside: 'a sidebar', noscript: 'a no-script fallback' };
const WRAPPER_TAGS = ['main', 'article', 'section', 'span', 'font', 'center'];
const FORBIDDEN_TAGS = ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'meta', 'link', 'base', 'math', 'template', 'foreignobject', 'use', 'image', 'animate', 'animatemotion', 'animatetransform', 'set', 'h1'];
const SAFE_ATTRIBUTES = ['class', 'id', 'href', 'src', 'alt', 'title', 'width', 'height', 'colspan', 'rowspan', 'start', 'open'];
const SVG_TAGS = new Set(['svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon', 'text', 'tspan', 'defs', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask', 'title', 'desc']);
const SVG_ATTRIBUTES = ['xmlns', 'viewbox', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'd', 'points', 'fill', 'fill-rule', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity', 'opacity', 'transform', 'preserveaspectratio', 'offset', 'stop-color', 'stop-opacity', 'gradientunits', 'gradienttransform', 'spreadmethod', 'fx', 'fy', 'text-anchor', 'dominant-baseline', 'font-size', 'clip-path', 'mask', 'role', 'aria-label', 'aria-labelledby', 'aria-describedby', 'aria-hidden', 'focusable'];
const HARMLESS = { a: ['type'], table: ['style'], col: ['style'] }; // the editor's own table widths; WordPress leftovers
const ALLOWED_CLASSES = profile.allowedClasses ? new Set(profile.allowedClasses) : null;
const INTERNAL = (profile.internalHosts ?? (profile.site ? [new URL(profile.site).host.replace(/^www\./, '')] : [])).map((h) => h.toLowerCase());
const isInternal = (url) => {
  try {
    const host = new URL(url).host.replace(/^www\./, '').toLowerCase();
    return INTERNAL.some((h) => host === h || host.endsWith(`.${h}`));
  } catch { return false; }
};

// Other fields that carry HTML (a FAQ answer, a lead) get the same tag and attribute checks.
for (const [name, v] of Object.entries(c)) {
  if (name === bodyFieldName) continue;
  for (const s of (function all(x) { return typeof x === 'string' ? [x] : Array.isArray(x) ? x.flatMap(all) : x && typeof x === 'object' ? Object.values(x).flatMap(all) : []; })(v)) {
    for (const m of s.matchAll(TAG)) {
      const tag = m[1].toLowerCase();
      if (FORBIDDEN_TAGS.includes(tag) && tag !== 'h1' || tag in PAGE_TAGS) err(`<${tag}> is not allowed in ${name}`);
      if (/\son[a-z]+\s*=|\sstyle\s*=/i.test(m[2])) err(`event handlers and inline styles are not allowed in ${name} (<${tag}>)`);
      if (/\bsrcset\s*=/i.test(m[2]) && !listedAttributes.includes('srcset')) err(`srcset on <${tag}> in ${name} is removed by Pages CMS's editor`);
      const src = m[2].match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/);
      const srcv = src && (src[1] ?? src[2] ?? src[3]);
      if (srcv && /^data:/i.test(srcv)) err(`${name}: an image is embedded as a data: URL; upload it`);
      if (srcv && /^(https?:)?\/\//i.test(srcv) && !isInternal(srcv.startsWith('//') ? `https:${srcv}` : srcv)) err(`${name}: image hotlinked from ${srcv.slice(0, 80)}`);
    }
  }
}

if (body && bodyIsHtml) {
  if (/<!doctype/i.test(body)) err('the article contains a doctype from a whole page; keep only the article');
  if (/<!--/.test(body)) warn('the article contains HTML comments; remove them');
  for (const m of body.matchAll(TAG)) {
    const tag = m[1].toLowerCase();
    const before = body.slice(0, m.index);
    const inSvg = before.lastIndexOf('<svg') > before.lastIndexOf('</svg>');
    if (tag in PAGE_TAGS) err(`<${tag}> is ${PAGE_TAGS[tag]} from a whole page; keep only the article`);
    if (tag === 'title' && !inSvg) err('<title> is the page title from a whole page; use the title field');
    if (WRAPPER_TAGS.includes(tag) && !/\bclass\s*=/.test(m[2]) && !update) warn(`<${tag}> without a class is a layout wrapper; unwrap it and keep what is inside`);
    if (FORBIDDEN_TAGS.includes(tag)) (tag === 'h1' ? rule : err)(`<${tag}> is not allowed in the article${tag === 'h1' ? ' (the layout prints the h1)' : ' (Pages CMS\'s editor removes it)'}`);
    if (FORBIDDEN_TAGS.includes(tag) || tag in PAGE_TAGS) continue;
    for (const a of m[2].matchAll(/([^\s=/"']+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g)) {
      const name = a[1].toLowerCase();
      const value = (a[2] ?? '').replace(/^["']|["']$/g, '');
      if (HARMLESS[tag]?.includes(name)) warn(`${name} on <${tag}> does nothing; leave it out of new HTML`);
      else if (!SAFE_ATTRIBUTES.includes(name) && !listedAttributes.includes(name) && !(SVG_TAGS.has(tag) && SVG_ATTRIBUTES.includes(name))) {
        if (!collection && !/^on|^style$/.test(name)) warn(`${name} on <${tag}> is removed by Pages CMS's editor unless the field lists it under html.attributes (pass --model to check)`);
        else err(`${name} on <${tag}> is removed by Pages CMS's editor (allowed extra attributes: ${listedAttributes.join(', ') || 'none'})`);
      }
      if (name === 'class' && ALLOWED_CLASSES) for (const cls of value.split(/\s+/).filter(Boolean)) if (!ALLOWED_CLASSES.has(cls)) warn(`class "${cls}" on <${tag}> is not one of the site's blocks; it will have no style`);
      if (name === 'href' || name === 'src') {
        if (/^data:/i.test(value)) err('an image is embedded as a data: URL; save it as a file and upload it');
        else if (/^(file:|[a-z]:\\|~\/)/i.test(value) || /^(?!https?:|mailto:|tel:|#|\/)/i.test(value)) err(`relative or local address "${value.slice(0, 80)}"; upload images and use full links`);
        else if (/^https?:\/\/(www\.)?google\.[a-z.]+\/url\?/i.test(value)) err(`Google redirect link "${value.slice(0, 80)}"; use the real URL from its q= parameter`);
        else if (/^http:\/\//i.test(value)) warn(`${value.slice(0, 80)} uses http; use https`);
        if (isInternal(value) && /[?&]utm_/i.test(value)) warn(`tracking parameters on ${value.slice(0, 80)}; remove them`);
      }
      if (name === 'href' && /^https?:\/\//.test(value) && !isInternal(value) && !/\brel\s*=/.test(m[2]) && (!collection || listedAttributes.includes('rel'))) warn(`external link ${value.slice(0, 80)} has no rel="noopener"`);
    }
    if (tag === 'img') {
      const alt = m[2].match(/\balt\s*=\s*("([^"]*)"|'([^']*)')/);
      if (!alt || !(alt[2] ?? alt[3] ?? '').trim()) err('every <img> needs a non-empty alt');
      const sm = m[2].match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/);
      const src = (sm && (sm[1] ?? sm[2] ?? sm[3])) ?? '';
      if (/^(https?:)?\/\//i.test(src) && !isInternal(src.startsWith('//') ? `https:${src}` : src)) err(`image hotlinked from ${src.slice(0, 80)}; download it (if you may use it) and upload a copy`);
      else if (src.startsWith('/') && !mediaOk(src)) warn(`image ${src} is not under the media output prefix; upload it first`);
    }
  }
  if (/(^|>)\s*#{1,6}\s|\*\*[^*\n]+\*\*|\]\(https?:/m.test(body)) err('the article contains Markdown; this field is HTML');
  if (/<p[^>]*>\s*(&nbsp;|\s|<br\s*\/?>)*\s*<\/p>/i.test(body)) warn('empty paragraphs; remove them');
  if (/<p[^>]*>\s*(•|&bull;|-\s|\d+[.)]\s)/i.test(body)) warn('paragraphs that start with a bullet or number; make them a real list');
  if (/^\s*<h[2-6]\b/i.test(body)) warn('the article starts with a heading; open with a paragraph that answers the question');
  if (!/<h2\b/i.test(body)) warn('no <h2> sections');
  if (c.title && body.includes(`>${c.title}<`)) warn('the article repeats the title; the layout prints it');
  const faqField = profile.faqField ?? (fieldByName.faq ? 'faq' : undefined);
  const inArticleFaq = /<details\b/i.test(body) || /<h2[^>]*>\s*(frequently asked questions|faqs?)\b/i.test(body);
  if (faqField && inArticleFaq && !isEmpty(c[faqField])) rule(`FAQ is both in the article and in the ${faqField} field; keep one`);
  for (const r of profile.requireInBody ?? []) if (!new RegExp(r.pattern, 'i').test(body)) (r.level === 'error' ? style : warn)(r.message ?? `the article should contain ${r.pattern}`);
}

// A Markdown body: raw HTML in it still reaches the page, and images are Markdown links.
if (body && !bodyIsHtml) {
  for (const m of body.matchAll(TAG)) {
    const tag = m[1].toLowerCase();
    if (FORBIDDEN_TAGS.includes(tag) && tag !== 'h1' || tag in PAGE_TAGS) err(`<${tag}> is not allowed in the article`);
    if (/\son[a-z]+\s*=|\sstyle\s*=/i.test(m[2])) err(`event handlers and inline styles are not allowed in the article (<${tag}>)`);
  }
  for (const m of body.matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)/g)) {
    if (!m[1].trim()) err(`image ${m[2].slice(0, 80)} needs alt text: ![what it shows](...)`);
    if (/^(https?:)?\/\//i.test(m[2]) && !isInternal(m[2].startsWith('//') ? `https:${m[2]}` : m[2])) err(`image hotlinked from ${m[2].slice(0, 80)}; upload a copy`);
    else if (/^data:/i.test(m[2])) err('an image is embedded as a data: URL; upload it');
  }
  if (/^#\s/m.test(body)) rule('a top-level # heading in the article; the layout prints the title');
}

// ---------- language and quality ----------
const textFields = fields.length ? fields.filter((f) => ['string', 'text', 'rich-text'].includes(f.type)).map((f) => f.name) : Object.keys(c);
const strings = (v) => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []);
const allText = [...textFields.flatMap((n) => strings(c[n])), ...(profile.faqField || fieldByName.faq ? strings(c[profile.faqField ?? 'faq']) : [])].map((s) => (s === body ? plain(s) : s)).join('\n');

for (const b of profile.banned ?? []) {
  const hits = allText.match(new RegExp(b.pattern, 'gi'));
  if (hits) rule(`${b.message ?? `banned: ${b.pattern}`} (found "${hits[0]}")`);
}
if (profile.noRatings) {
  const hits = allText.match(/[^.\n]*(\b[0-5](\.\d)?\s*(\/\s*5|out of 5|stars?)\b|\b(top-rated|rated\s+[0-5])\b)[^.\n]*/gi);
  if (hits) rule(`review ratings are not allowed (${hits.length}), e.g. "${hits[0].trim().slice(0, 100)}"`);
}
if (profile.noDashes) {
  const n = (allText.match(/[—–]/g) ?? []).length;
  if (n) style(`${n} em/en dash(es); use commas, colons, parentheses, or "to" for ranges`);
}
const STOCK = /\b(in today'?s (fast-paced|digital|ever-changing)|it'?s important to note|let'?s dive in|delve|navigate the (complex )?landscape|game[- ]changer|unlock the (power|potential)|seamless(ly)?|elevate your|in conclusion|comprehensive guide)\b/gi;
const stock = [...new Set((allText.match(STOCK) ?? []).map((s) => s.toLowerCase()))];
if (stock.length) warn(`stock phrases: ${stock.join(', ')}`);

const bodyText = body ? (bodyIsHtml ? plain(body) : body) : '';
if (bodyText && !update) {
  const PROCESS = /\b(this (guide|article|post|roundup) (will|covers|explains)|at the time of writing|methodolog(y|ical)|inclusion criteria|we (chose|picked|left out|excluded))\b/gi;
  const proc = [...new Set((bodyText.match(PROCESS) ?? []).map((s) => s.toLowerCase()))];
  if (proc.length) warn(`process language reads like notes, not an article: ${proc.join(', ')}`);
  const firstH2 = bodyIsHtml ? body.search(/<h2\b/i) : body.search(/^##\s/m);
  const intro = firstH2 > 0 ? (bodyIsHtml ? plain(body.slice(0, firstH2)) : body.slice(0, firstH2)) : '';
  if (words(intro).length > 220) warn(`intro runs ${words(intro).length} words before the first H2; get to the answer sooner`);
  const sentences = bodyText.split(/(?<=[.!?])\s+/).filter((s) => words(s).length > 3);
  const long = sentences.filter((s) => words(s).length >= 30).length;
  if (sentences.length && long / sentences.length > 0.15) warn(`${long} of ${sentences.length} sentences run 30 words or more`);
}

if (keyword && bodyText) {
  const pattern = new RegExp(`(^|[^a-z0-9])${keyword.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}(?=$|[^a-z0-9])`, 'gi');
  const has = (s) => new RegExp(pattern.source, 'i').test(s ?? '');
  const count = (bodyText.match(pattern) ?? []).length;
  const density = (count / Math.max(words(bodyText).length, 1)) * 100;
  if (!has(c.title)) warn(`search phrase "${keyword}" is not in the title`);
  if (!has(words(bodyText).slice(0, 100).join(' '))) warn('search phrase is not in the first 100 words');
  const desc = text(c.description) || text(c.excerpt) || text(c.summary);
  if (desc && !has(desc)) warn('search phrase is not in the description');
  const h2s = bodyIsHtml ? [...body.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => plain(m[1])) : [...body.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1]);
  if (h2s.length && !h2s.some(has)) warn('search phrase (or a close variant) is in no H2');
  if (density > 2.5) warn(`search phrase density ${density.toFixed(1)}%; it reads as stuffed above about 2%`);
}

// ---------- report ----------
for (const w of warnings) console.log(`warning: ${w}`);
for (const e of errors) console.log(`error: ${e}`);
console.log(errors.length ? `\n${errors.length} error(s), ${warnings.length} warning(s). Fix the errors before saving.` : `\nOK: no errors, ${warnings.length} warning(s).`);
process.exit(errors.length ? 1 : 0);
