#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { audit, catalog, compare, install } from '../src/skills.js';

const help = [
  'SkillFerry  |  Project-local agent skills',
  '',
  'skillferry list',
  'skillferry show <name>',
  'skillferry install <name> --target codex|cursor|antigravity|claude|all [--dry-run]',
  'skillferry check <name> --target codex|cursor|antigravity|claude|all',
  'skillferry audit [--json]',
  '',
  'Run from the target project root. Audit compares local SKILL.md copies.',
].join('\n');

function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean', short: 'h' },
      target: { type: 'string', short: 't' },
      'dry-run': { type: 'boolean' },
      json: { type: 'boolean' },
    },
  });
  const [command, name] = positionals;
  if (values.help || process.argv.length === 2) {
    console.log(help);
    return 0;
  }
  const usesTarget = command === 'check' || command === 'install';
  if (!usesTarget && !['list', 'show', 'audit'].includes(command)) {
    throw new Error('Unknown command. Run skillferry --help.');
  }
  if (positionals.length !== (usesTarget || command === 'show' ? 2 : 1)
      || (!usesTarget && values.target !== undefined)
      || (command !== 'install' && values['dry-run'])
      || (command !== 'audit' && values.json)) {
    throw new Error('Invalid arguments. Run skillferry --help.');
  }
  const root = process.cwd();
  if (command === 'audit') {
    const rows = audit(root);
    if (values.json) {
      process.stdout.write(JSON.stringify({ schemaVersion: 1, skills: rows }, null, 2) + '\n');
    } else {
      if (!rows.length) console.log('No project skills found.');
      for (const row of rows) console.log(row.status, row.name, row.folders.join(', '));
    }
    return Number(rows.some(row => row.status === 'different'));
  }
  const skills = catalog();
  if (command === 'list') {
    for (const skill of skills.values()) console.log(skill.name.padEnd(22), skill.description);
    return 0;
  }
  const skill = skills.get(name);
  if (!skill) throw new Error('Unknown skill. Run skillferry list.');
  if (command === 'show') {
    process.stdout.write(skill.content);
    return 0;
  }
  const rows = command === 'install'
    ? install(root, skill, values.target, values['dry-run'])
    : compare(root, skill, values.target);
  for (const row of rows) console.log(row.status, row.folder + '/SKILL.md');
  const conflict = rows.some(row => row.status === 'different');
  if (conflict && command === 'install') {
    console.error('Existing content differs. No files written. Use show to compare manually.');
  }
  return Number(conflict || rows.some(row => row.status === 'missing'));
}

try {
  process.exitCode = main();
} catch (error) {
  console.error('skillferry:', error.message);
  process.exitCode = 2;
}
