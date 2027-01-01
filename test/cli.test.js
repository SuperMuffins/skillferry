import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { catalog } from '../src/skills.js';

const cli = fileURLToPath(new URL('../bin/skillferry.js', import.meta.url));
const shared = '.agents/skills/cli-compat/SKILL.md';
const claude = '.claude/skills/cli-compat/SKILL.md';

function project(t) {
  const root = mkdtempSync(join(tmpdir(), 'skillferry test ü-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function exec(expected, ...args) {
    const { error, status, stdout, stderr } = spawnSync(process.execPath, [cli, ...args], {
      cwd: root, encoding: 'utf8', timeout: 10000,
    });
    if (error) throw error;
    assert.equal(status, expected, [args.join(' '), stdout, stderr].join('\n'));
    return { stdout, stderr };
  }
  function run(expected, ...args) {
    const { stdout, stderr } = exec(expected, ...args);
    return stdout + stderr;
  }
  function put(file, content) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
  }
  return { root, exec, run, put };
}

test('every bundled skill can be previewed and installed byte for byte', t => {
  const { root, run } = project(t);
  const list = run(0, 'list');
  assert.ok(catalog().size >= 3);
  for (const { name, content } of catalog().values()) {
    assert.ok(list.includes(name));
    assert.equal(run(0, 'show', name), content);
    run(0, 'install', name, '--target', 'all');
    for (const base of ['.agents', '.claude']) {
      assert.equal(readFileSync(join(root, base, 'skills', name, 'SKILL.md'), 'utf8'), content);
    }
    run(0, 'check', name, '-t', 'all');
  }
});

test('dry run and missing checks leave the working tree untouched', t => {
  const { root, run } = project(t);
  assert.match(run(0, 'install', 'cli-compat', '-t', 'all', '--dry-run'), /would-create/);
  assert.match(run(1, 'check', 'cli-compat', '-t', 'all'), /missing/);
  for (const dir of ['.agents', '.claude']) assert.ok(!existsSync(join(root, dir)));
});

test('Codex and Cursor share a destination and tolerate CRLF', t => {
  const { root, run, put } = project(t);
  run(0, 'install', 'cli-compat', '-t', 'codex');
  const crlf = readFileSync(join(root, shared), 'utf8').replaceAll('\n', '\r\n');
  put(shared, crlf);
  assert.match(run(0, 'install', 'cli-compat', '-t', 'cursor'), /current/);
  assert.equal(readFileSync(join(root, shared), 'utf8'), crlf);
  assert.ok(!existsSync(join(root, claude)));
});

test('an edited second destination prevents writes to both targets', t => {
  const { root, run, put } = project(t);
  put(claude, 'keep this');
  assert.match(run(1, 'install', 'cli-compat', '-t', 'all'), /different/);
  run(1, 'check', 'cli-compat', '-t', 'claude');
  assert.equal(readFileSync(join(root, claude), 'utf8'), 'keep this');
  assert.ok(!existsSync(join(root, shared)));
});

test('audit checks custom copies independently of the bundled catalog', t => {
  const { run, put } = project(t);
  assert.match(run(0, 'audit'), /No project skills/);
  put('.cursor/skills/custom/SKILL.md', 'local\r\n');
  assert.match(run(0, 'audit'), /single custom/);
  put('.agents/skills/custom/SKILL.md', 'local\n');
  assert.match(run(0, 'audit'), /identical custom/);
  put('.claude/skills/custom/SKILL.md', 'changed');
  assert.match(run(1, 'audit'), /different custom/);
});

test('rejects unknown targets, path arguments and misplaced flags', t => {
  const { run } = project(t);
  run(2, 'install', '../cli-compat', '-t', 'all');
  run(2, 'install', 'cli-compat', '-t', 'constructor');
  run(2, 'install', 'cli-compat');
  run(2, 'check', 'cli-compat', '-t', 'all', '--dry-run');
  run(2, 'audit', 'unexpected');
  run(2, 'show', 'unknown');
});

test('directory junctions cannot redirect installation or audit', t => {
  const { root, run } = project(t);
  const other = project(t);
  mkdirSync(join(root, '.agents'));
  symlinkSync(other.root, join(root, '.agents', 'skills'), process.platform === 'win32' ? 'junction' : 'dir');
  run(2, 'install', 'cli-compat', '-t', 'all');
  run(2, 'audit');
  assert.ok(!existsSync(join(other.root, 'cli-compat')));
});

test('rejects a directory in place of a regular skill file', t => {
  const { root, run } = project(t);
  mkdirSync(join(root, shared), { recursive: true });
  run(2, 'install', 'cli-compat', '-t', 'all');
  run(2, 'audit');
});

test('Antigravity target supports dry run, installation, shared cross-client checks and local edits', t => {
  const { root, exec, run, put } = project(t);
  const help = run(0, '--help');
  assert.match(help, /install <name> --target codex\|cursor\|antigravity\|claude\|all/);
  assert.match(help, /check <name> --target codex\|cursor\|antigravity\|claude\|all/);
  assert.match(help, /audit \[--json\]/);
  assert.match(run(2, 'install', 'cli-compat', '-t', 'unknown'), /antigravity/);
  assert.match(run(2, 'check', 'cli-compat', '-t', 'unknown'), /antigravity/);

  assert.match(run(0, 'install', 'cli-compat', '-t', 'antigravity', '--dry-run'), /^would-create \.agents\/skills\/cli-compat\/SKILL\.md\r?\n$/);
  assert.match(run(1, 'check', 'cli-compat', '-t', 'antigravity'), /^missing \.agents\/skills\/cli-compat\/SKILL\.md\r?\n$/);
  assert.ok(!existsSync(join(root, '.agents')));
  assert.ok(!existsSync(join(root, '.claude')));

  assert.match(run(0, 'install', 'cli-compat', '-t', 'antigravity'), /^created \.agents\/skills\/cli-compat\/SKILL\.md\r?\n$/);
  assert.equal(readFileSync(join(root, shared), 'utf8'), catalog().get('cli-compat').content);
  assert.ok(!existsSync(join(root, claude)));

  assert.match(run(0, 'check', 'cli-compat', '-t', 'antigravity'), /^current \.agents\/skills\/cli-compat\/SKILL\.md\r?\n$/);
  assert.match(run(0, 'check', 'cli-compat', '-t', 'codex'), /^current \.agents\/skills\/cli-compat\/SKILL\.md\r?\n$/);
  assert.match(run(0, 'check', 'cli-compat', '-t', 'cursor'), /^current \.agents\/skills\/cli-compat\/SKILL\.md\r?\n$/);
  assert.match(run(1, 'check', 'cli-compat', '-t', 'claude'), /^missing \.claude\/skills\/cli-compat\/SKILL\.md\r?\n$/);
  const allCheck = exec(1, 'check', 'cli-compat', '-t', 'all');
  assert.equal(allCheck.stderr, '');
  assert.deepEqual(allCheck.stdout.trim().split(/\r?\n/), [
    'current .agents/skills/cli-compat/SKILL.md',
    'missing .claude/skills/cli-compat/SKILL.md',
  ]);

  put(shared, 'local edit\n');
  assert.match(run(1, 'check', 'cli-compat', '-t', 'antigravity'), /^different \.agents\/skills\/cli-compat\/SKILL\.md\r?\n$/);
  assert.match(run(1, 'check', 'cli-compat', '-t', 'codex'), /^different \.agents\/skills\/cli-compat\/SKILL\.md\r?\n$/);
  assert.match(run(1, 'check', 'cli-compat', '-t', 'cursor'), /^different \.agents\/skills\/cli-compat\/SKILL\.md\r?\n$/);
  assert.match(run(1, 'install', 'cli-compat', '-t', 'antigravity'), /different/);
  assert.match(run(1, 'install', 'cli-compat', '-t', 'all'), /different/);
  assert.equal(readFileSync(join(root, shared), 'utf8'), 'local edit\n');
  assert.ok(!existsSync(join(root, claude)));
});

test('audit --json emits deterministic CI output for empty, custom, CRLF, non-ASCII and conflicting skills', t => {
  const { exec, put } = project(t);
  const empty = exec(0, 'audit', '--json');
  assert.equal(empty.stderr, '');
  assert.deepEqual(JSON.parse(empty.stdout), { schemaVersion: 1, skills: [] });

  put('.cursor/skills/zeta/SKILL.md', 'SECRET_ZETA\r\n');
  put('.cursor/skills/ø-skill/SKILL.md', 'SECRET_NAÏVE_Ü\r\nline 2\r\n');
  put('.agents/skills/ø-skill/SKILL.md', 'SECRET_NAÏVE_Ü\nline 2\n');
  put('.agents/skills/alpha/SKILL.md', 'SECRET_ALPHA_Ω\n');
  const ok = exec(0, 'audit', '--json');
  assert.equal(ok.stderr, '');
  assert.doesNotMatch(ok.stdout, /SECRET_|NAÏVE|Ω|\\/);
  assert.deepEqual(JSON.parse(ok.stdout), {
    schemaVersion: 1,
    skills: [
      { name: 'alpha', status: 'single', folders: ['.agents/skills/alpha'] },
      { name: 'zeta', status: 'single', folders: ['.cursor/skills/zeta'] },
      { name: 'ø-skill', status: 'identical', folders: ['.agents/skills/ø-skill', '.cursor/skills/ø-skill'] },
    ],
  });

  put('.claude/skills/ø-skill/SKILL.md', 'SECRET_CONFLICT_Ü\n');
  const conflict = exec(1, 'audit', '--json');
  assert.equal(conflict.stderr, '');
  assert.doesNotMatch(conflict.stdout, /SECRET_|CONFLICT|\\/);
  assert.deepEqual(JSON.parse(conflict.stdout), {
    schemaVersion: 1,
    skills: [
      { name: 'alpha', status: 'single', folders: ['.agents/skills/alpha'] },
      { name: 'zeta', status: 'single', folders: ['.cursor/skills/zeta'] },
      {
        name: 'ø-skill',
        status: 'different',
        folders: ['.agents/skills/ø-skill', '.claude/skills/ø-skill', '.cursor/skills/ø-skill'],
      },
    ],
  });
});

test('audit --json rejects CLI misuse and emits no partial stdout on errors', t => {
  const { root, exec, put } = project(t);
  for (const args of [
    ['--json'],
    ['list', '--json'],
    ['show', 'cli-compat', '--json'],
    ['install', 'cli-compat', '-t', 'all', '--json'],
    ['check', 'cli-compat', '-t', 'all', '--json'],
    ['audit', '--json', '--dry-run'],
    ['audit', '--json', '-t', 'all'],
    ['audit', 'unexpected', '--json'],
  ]) {
    const res = exec(2, ...args);
    assert.equal(res.stdout, '');
    assert.match(res.stderr, /^skillferry: /);
  }

  put('.agents/skills/valid/SKILL.md', 'ok\n');
  mkdirSync(join(root, '.claude/skills/broken/SKILL.md'), { recursive: true });
  const err = exec(2, 'audit', '--json');
  assert.equal(err.stdout, '');
  assert.match(err.stderr, /^skillferry: /);

  const linked = project(t);
  const target = project(t);
  linked.put('.agents/skills/valid/SKILL.md', 'ok\n');
  mkdirSync(join(linked.root, '.claude', 'skills'), { recursive: true });
  symlinkSync(target.root, join(linked.root, '.claude', 'skills', 'linked'), process.platform === 'win32' ? 'junction' : 'dir');
  const linkErr = linked.exec(2, 'audit', '--json');
  assert.equal(linkErr.stdout, '');
  assert.match(linkErr.stderr, /^skillferry: /);
});

test('catalog checks device names even on systems where they are legal', t => {
  const { root, put } = project(t);
  if (process.platform !== 'win32') {
    for (const name of ['aux', 'con', 'prn', 'nul', 'com1', 'com9', 'lpt1', 'lpt9']) {
      put(name + '/' + name + '/SKILL.md', '---\nname: ' + name + '\ndescription: Valid text\n---\nBody');
      assert.throws(() => catalog(join(root, name)), new RegExp('reserved.*' + name, 'i'));
    }
  }
  for (const name of ['console', 'com10', 'lpt1-guide']) {
    put('valid/' + name + '/SKILL.md', '---\nname: ' + name + '\ndescription: Valid text\n---\nBody');
  }
  assert.equal(catalog(join(root, 'valid')).size, 3);
});

test('catalog accepts plain text and identifies ambiguous YAML descriptions', t => {
  const { root, put } = project(t);
  function write(description) {
    put('sample/SKILL.md', '---\nname: sample\ndescription: ' + description + '\n---\nBody');
  }
  for (const text of ['true', 'Null', '~', '0x1f', '-42', '1.25e3', '.NaN', '2026-10-01',
    '[a, b]', '{a: b}', '*alias', '|', 'a: b', 'text # comment', '  ']) {
    write(text);
    assert.throws(() => catalog(root), /description.*sample/i, text);
  }
  for (const text of ['Review C# projects', 'Check https://example.org', '3 ways to check a CLI']) {
    write(text);
    assert.equal(catalog(root).get('sample').description, text);
  }
});
