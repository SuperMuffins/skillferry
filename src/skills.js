import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const catalogRoot = fileURLToPath(new URL('../skills/', import.meta.url));
const shared = '.agents/skills';
const claude = '.claude/skills';
const targets = new Map([
  ['codex', [shared]],
  ['cursor', [shared]],
  ['antigravity', [shared]],
  ['claude', [claude]],
  ['all', [shared, claude]],
]);

export function rootsFor(target) {
  const roots = targets.get(target);
  if (!roots) throw new Error('Choose --target codex, cursor, antigravity, claude or all.');
  return roots;
}

// Inspect each component separately so a pre-existing directory link cannot redirect a write.
function directory(root, relative, create = false) {
  let path = root;
  for (const part of relative.split('/')) {
    path = join(path, part);
    let stat = lstatSync(path, { throwIfNoEntry: false });
    if (!stat && create) {
      mkdirSync(path);
      stat = lstatSync(path);
    }
    if (!stat) return false;
    if (!stat.isDirectory()) throw new Error('Expected a directory without links at ' + path);
  }
  return true;
}

function readSkill(root, folder) {
  if (!directory(root, folder)) return null;
  const path = join(root, folder, 'SKILL.md');
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return null;
  if (!stat.isFile()) throw new Error('Expected a regular file at ' + path);
  return readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
}

export function catalog() {
  const entries = new Map();
  for (const name of readdirSync(catalogRoot).sort()) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || name.length > 64) {
      throw new Error('Invalid catalog name ' + name);
    }
    const content = readSkill(catalogRoot, name);
    const header = content?.match(/^---\nname: ([^\n]+)\ndescription: ([^\n]+)\n---\n/);
    if (!header || header[1] !== name || !content.slice(header[0].length).trim()
        || readdirSync(join(catalogRoot, name)).length !== 1) {
      throw new Error('Expected a single, complete SKILL.md in ' + name);
    }
    entries.set(name, { name, description: header[2], content });
  }
  return entries;
}

export function compare(root, skill, target) {
  return rootsFor(target).map(base => {
    const folder = base + '/' + skill.name;
    const text = readSkill(root, folder);
    const status = text === null ? 'missing' : text === skill.content ? 'current' : 'different';
    return { folder, status };
  });
}

export function install(root, skill, target, dryRun) {
  const plan = compare(root, skill, target);
  // Check all destinations before creating anything.
  if (plan.some(row => row.status === 'different')) return plan;
  for (const row of plan) {
    if (row.status !== 'missing') continue;
    if (dryRun) {
      row.status = 'would-create';
      continue;
    }
    directory(root, row.folder, true);
    writeFileSync(join(root, row.folder, 'SKILL.md'), skill.content, { flag: 'wx' });
    row.status = 'created';
  }
  return plan;
}

export function audit(root) {
  const groups = new Map();
  for (const base of [shared, claude, '.cursor/skills']) {
    if (!directory(root, base)) continue;
    for (const entry of readdirSync(join(root, base), { withFileTypes: true })) {
      if (entry.isSymbolicLink()) throw new Error('Cannot audit linked skill ' + entry.name);
      if (!entry.isDirectory()) continue;
      const folder = base + '/' + entry.name;
      const content = readSkill(root, folder);
      if (content === null) continue;
      if (!groups.has(entry.name)) groups.set(entry.name, []);
      groups.get(entry.name).push({ folder, content });
    }
  }
  return [...groups.keys()].sort().map(name => {
    const copies = groups.get(name);
    const same = copies.every(copy => copy.content === copies[0].content);
    const status = copies.length === 1 ? 'single' : same ? 'identical' : 'different';
    return { name, status, folders: copies.map(copy => copy.folder) };
  });
}
