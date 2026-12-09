#!/usr/bin/env node
// Optional helper: checks the review JSON and fills assets/template.html with it.
// Usage: node build.mjs <data.json> [out.html]
// Without [out.html] the page goes to the OS temp folder as change-review-<yyyymmdd-hhmmss>.html.
// Needs only Node (no packages). The skill also works without it; see SKILL.md step 7.
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const PLACEHOLDER = '{"_placeholder": true}';
const STATUSES = ['added', 'modified', 'removed', 'unchanged'];
const KINDS = ['structure', 'flow', 'state', 'data', 'api'];
const VIEWS = ['overlay', 'before-after', 'walkthrough'];
const LIMIT = { label: 34, sub: 42, row: 42, edge: 24 };

const [dataPath, outArg] = process.argv.slice(2);
if (!dataPath) {
  console.error('Usage: node build.mjs <data.json> [out.html]');
  process.exit(2);
}

const errors = [];
const warnings = [];
let data;
try {
  data = JSON.parse(readFileSync(dataPath, 'utf8').replace(/^﻿/, ''));
} catch (err) {
  console.error(`ERROR: ${dataPath} is not valid JSON: ${err.message}`);
  process.exit(1);
}

const list = (v) => (Array.isArray(v) ? v : []);
const long = (text, max, what) => {
  if (typeof text === 'string' && text.length > max) warnings.push(`${what} is ${text.length} characters and will be cut off near ${max}: "${text}"`);
};
const status = (v, what) => {
  if (v !== undefined && !STATUSES.includes(v)) errors.push(`${what} has status "${v}"; use one of ${STATUSES.join(', ')}.`);
};

if (!data.title) warnings.push('No "title".');
if (!data.source) warnings.push('No "source" line.');
if (!list(data.lenses).length) errors.push('"lenses" is missing or empty.');
if (list(data.lenses).length > 3) warnings.push(`${data.lenses.length} lenses; one to three reads best.`);

const lensIds = new Set();
const nodesByLens = new Map();
list(data.lenses).forEach((lens, i) => {
  const name = lens.id || `lens ${i + 1}`;
  if (!lens.id) errors.push(`Lens ${i + 1} has no "id".`);
  if (lensIds.has(lens.id)) errors.push(`Lens id "${lens.id}" is used twice.`);
  lensIds.add(lens.id);
  if (lens.kind && !KINDS.includes(lens.kind)) warnings.push(`Lens "${name}" has kind "${lens.kind}"; the usual kinds are ${KINDS.join(', ')}.`);
  if (lens.view && !VIEWS.includes(lens.view)) errors.push(`Lens "${name}" has view "${lens.view}"; use one of ${VIEWS.join(', ')}.`);
  if (!lens.takeaway) warnings.push(`Lens "${name}" has no "takeaway".`);

  const ids = new Set();
  list(lens.nodes).forEach((n) => {
    if (n.id === undefined || n.id === '') { errors.push(`Lens "${name}" has a node with no "id".`); return; }
    const id = String(n.id);
    if (ids.has(id)) errors.push(`Lens "${name}": node id "${id}" is used twice.`);
    ids.add(id);
    status(n.status, `Lens "${name}" node "${id}"`);
    long(n.label, LIMIT.label, `Lens "${name}" node "${id}" label`);
    long(n.sub, LIMIT.sub, `Lens "${name}" node "${id}" sub`);
    list(n.rows).forEach((r) => {
      const row = typeof r === 'string' ? { text: r } : r;
      status(row.status, `Lens "${name}" node "${id}" row "${row.text}"`);
      long(row.text, LIMIT.row, `Lens "${name}" node "${id}" row`);
    });
    if (n.status && n.status !== 'unchanged' && !n.note) warnings.push(`Lens "${name}" node "${id}" is ${n.status} but has no "note".`);
    if (n.status && n.status !== 'unchanged' && !n.ref) warnings.push(`Lens "${name}" node "${id}" is ${n.status} but has no "ref".`);
  });
  nodesByLens.set(lens.id, ids);
  if (!ids.size) errors.push(`Lens "${name}" has no nodes.`);

  list(lens.edges).forEach((e) => {
    const edge = `${e.from} -> ${e.to}`;
    if (!ids.has(String(e.from)) || !ids.has(String(e.to))) errors.push(`Lens "${name}": edge ${edge} names a node that does not exist.`);
    status(e.status, `Lens "${name}" edge ${edge}`);
    long(e.label, LIMIT.edge, `Lens "${name}" edge ${edge} label`);
  });
  list(lens.steps).forEach((s, k) => {
    list(s.nodes).forEach((id) => {
      if (!ids.has(String(id))) errors.push(`Lens "${name}" step ${k + 1} names node "${id}", which does not exist.`);
    });
  });
  if (lens.view === 'walkthrough' && !list(lens.steps).length) errors.push(`Lens "${name}" is a walkthrough but has no "steps".`);
  const count = (skip) => list(lens.nodes).filter((n) => n.status !== skip).length;
  const shown = lens.view === 'before-after' ? Math.max(count('added'), count('removed')) : ids.size;
  if (shown > 20 && !list(lens.steps).length) warnings.push(`Lens "${name}" shows ${shown} nodes in one picture. Fold related parts into one node, or make it a walkthrough.`);
});

list(data.flags).forEach((f, i) => {
  if (!f.text) errors.push(`Flag ${i + 1} has no "text".`);
  if (f.lens !== undefined && !lensIds.has(f.lens)) errors.push(`Flag ${i + 1} names lens "${f.lens}"; "lens" must be a lens id (${[...lensIds].join(', ')}).`);
  if (f.node !== undefined) {
    const where = f.lens !== undefined ? [nodesByLens.get(f.lens)] : [...nodesByLens.values()];
    if (!where.some((ids) => ids && ids.has(String(f.node)))) errors.push(`Flag ${i + 1} names node "${f.node}", which does not exist${f.lens ? ` in lens "${f.lens}"` : ''}.`);
  }
});
if (list(data.flags).length > 7) warnings.push(`${data.flags.length} flags; more than about seven stops being a short list.`);
if (data.linkTemplate !== undefined && !/^https?:\/\/.*\{path\}/.test(String(data.linkTemplate))) {
  errors.push('"linkTemplate" must be an http(s) URL containing {path} (and usually {line}).');
}

warnings.forEach((w) => console.error(`warning: ${w}`));
if (errors.length) {
  errors.forEach((e) => console.error(`ERROR: ${e}`));
  console.error(`\n${errors.length} error(s). Nothing was written.`);
  process.exit(1);
}

const here = dirname(fileURLToPath(import.meta.url));
const template = readFileSync(join(here, '..', 'assets', 'template.html'), 'utf8');
if (!template.includes(PLACEHOLDER)) {
  console.error('ERROR: assets/template.html has no placeholder line. Reinstall the skill.');
  process.exit(1);
}
const now = new Date();
const two = (n) => String(n).padStart(2, '0');
const stamp = `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
const out = resolve(outArg || join(tmpdir(), `change-review-${stamp}.html`));
const json = JSON.stringify(data).replace(/</g, '\\u003c');
writeFileSync(out, template.replace(PLACEHOLDER, () => json), 'utf8');
const count = (key) => list(data.lenses).reduce((a, lens) => a + list(lens[key]).length, 0);
console.error(`Checked: ${list(data.lenses).length} lens(es), ${count('nodes')} nodes, ${count('edges')} edges, ${list(data.flags).length} flag(s). 0 errors, ${warnings.length} warning(s).`);
console.log(out);
