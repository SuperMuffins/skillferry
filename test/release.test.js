import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { catalog } from '../src/skills.js';

const cli = fileURLToPath(new URL('../bin/skillferry.js', import.meta.url));
const shared = '.agents/skills/cli-compat/SKILL.md';
const claude = '.claude/skills/cli-compat/SKILL.md';
const lines = text => (text.trim() ? text.trimEnd().split(/\r?\n/) : []);

function project(t) {
  const root = mkdtempSync(join(tmpdir(), 'skillferry-release-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function exec(expected, ...args) {
    const { error, status, stdout, stderr } = spawnSync(process.execPath, [cli, ...args], {
      cwd: root, encoding: 'utf8', timeout: 10000,
    });
    if (error) throw error;
    assert.equal(status, expected, [args.join(' '), stdout, stderr].join('\n'));
    return { stdout, stderr };
  }
  function put(file, content) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), content);
  }
  return { root, exec, put };
}

test('human audit and audit --json agree across 3 copies including CRLF', t => {
  const { exec, put } = project(t);
  const alignedFolders = ['.agents/skills/aligned', '.claude/skills/aligned', '.cursor/skills/aligned'];
  const divergedFolders = ['.agents/skills/diverged', '.claude/skills/diverged', '.cursor/skills/diverged'];

  put('.agents/skills/aligned/SKILL.md', 'same\nline 2\n');
  put('.claude/skills/aligned/SKILL.md', 'same\r\nline 2\r\n');
  put('.cursor/skills/aligned/SKILL.md', 'same\r\nline 2\n');

  const okHuman = exec(0, 'audit');
  const okJson = exec(0, 'audit', '--json');
  assert.equal(okHuman.stderr, '');
  assert.equal(okJson.stderr, '');
  const okData = JSON.parse(okJson.stdout);
  assert.deepEqual(okData, {
    schemaVersion: 1,
    skills: [{ name: 'aligned', status: 'identical', folders: alignedFolders }],
  });
  assert.deepEqual(
    lines(okHuman.stdout),
    okData.skills.map(s => `${s.status} ${s.name} ${s.folders.join(', ')}`),
  );

  put('.agents/skills/diverged/SKILL.md', 'copy A\r\nline 2\r\n');
  put('.claude/skills/diverged/SKILL.md', 'copy B\nline 2\n');
  put('.cursor/skills/diverged/SKILL.md', 'copy C\r\nline 2\n');

  const diffHuman = exec(1, 'audit');
  const diffJson = exec(1, 'audit', '--json');
  assert.equal(diffHuman.stderr, '');
  assert.equal(diffJson.stderr, '');
  const diffData = JSON.parse(diffJson.stdout);
  assert.deepEqual(diffData, {
    schemaVersion: 1,
    skills: [
      { name: 'aligned', status: 'identical', folders: alignedFolders },
      { name: 'diverged', status: 'different', folders: divergedFolders },
    ],
  });
  assert.deepEqual(
    lines(diffHuman.stdout),
    diffData.skills.map(s => `${s.status} ${s.name} ${s.folders.join(', ')}`),
  );
});

test('empty existing skill contents remain untouched and are detected by check and audit', t => {
  const { root, exec, put } = project(t);
  put(shared, '');

  const checked = exec(1, 'check', 'cli-compat', '-t', 'codex');
  assert.equal(checked.stderr, '');
  assert.deepEqual(lines(checked.stdout), [`different ${shared}`]);

  const singleInstall = exec(1, 'install', 'cli-compat', '-t', 'codex');
  assert.deepEqual(lines(singleInstall.stdout), [`different ${shared}`]);
  assert.match(singleInstall.stderr, /Existing content differs\. No files written\./);
  assert.equal(readFileSync(join(root, shared), 'utf8'), '');

  const allInstall = exec(1, 'install', 'cli-compat', '-t', 'all');
  assert.deepEqual(lines(allInstall.stdout), [`different ${shared}`, `missing ${claude}`]);
  assert.match(allInstall.stderr, /Existing content differs\. No files written\./);
  assert.equal(readFileSync(join(root, shared), 'utf8'), '');
  assert.ok(!existsSync(join(root, '.claude')));

  const audited = exec(0, 'audit', '--json');
  assert.equal(audited.stderr, '');
  assert.deepEqual(JSON.parse(audited.stdout), {
    schemaVersion: 1,
    skills: [{ name: 'cli-compat', status: 'single', folders: ['.agents/skills/cli-compat'] }],
  });

  const second = project(t);
  second.put(claude, '');
  const blocked = second.exec(1, 'install', 'cli-compat', '-t', 'all');
  assert.deepEqual(lines(blocked.stdout), [`missing ${shared}`, `different ${claude}`]);
  assert.match(blocked.stderr, /Existing content differs\. No files written\./);
  assert.equal(readFileSync(join(second.root, claude), 'utf8'), '');
  assert.ok(!existsSync(join(second.root, '.agents')));
});

test('repeat installs in reverse target order remain idempotent and complete missing targets', t => {
  const expected = catalog().get('cli-compat').content;
  const { root, exec } = project(t);

  const first = exec(0, 'install', 'cli-compat', '-t', 'claude');
  assert.equal(first.stderr, '');
  assert.deepEqual(lines(first.stdout), [`created ${claude}`]);
  assert.equal(readFileSync(join(root, claude), 'utf8'), expected);
  assert.ok(!existsSync(join(root, '.agents')));

  const repeatClaude = exec(0, 'install', 'cli-compat', '-t', 'claude');
  assert.equal(repeatClaude.stderr, '');
  assert.deepEqual(lines(repeatClaude.stdout), [`current ${claude}`]);
  assert.ok(!existsSync(join(root, '.agents')));

  const partialDryRun = exec(0, 'install', 'cli-compat', '-t', 'all', '--dry-run');
  assert.equal(partialDryRun.stderr, '');
  assert.deepEqual(lines(partialDryRun.stdout), [`would-create ${shared}`, `current ${claude}`]);
  assert.ok(!existsSync(join(root, '.agents')));

  const reverseShared = exec(0, 'install', 'cli-compat', '-t', 'antigravity');
  assert.equal(reverseShared.stderr, '');
  assert.deepEqual(lines(reverseShared.stdout), [`created ${shared}`]);
  assert.equal(readFileSync(join(root, shared), 'utf8'), expected);

  for (const target of ['cursor', 'codex']) {
    const res = exec(0, 'install', 'cli-compat', '-t', target);
    assert.equal(res.stderr, '');
    assert.deepEqual(lines(res.stdout), [`current ${shared}`]);
  }

  const repeatAll = exec(0, 'install', 'cli-compat', '-t', 'all');
  assert.equal(repeatAll.stderr, '');
  assert.deepEqual(lines(repeatAll.stdout), [`current ${shared}`, `current ${claude}`]);

  const partial = project(t);
  partial.exec(0, 'install', 'cli-compat', '-t', 'claude');
  const completed = partial.exec(0, 'install', 'cli-compat', '-t', 'all');
  assert.equal(completed.stderr, '');
  assert.deepEqual(lines(completed.stdout), [`created ${shared}`, `current ${claude}`]);
  assert.equal(readFileSync(join(partial.root, shared), 'utf8'), expected);
  assert.equal(readFileSync(join(partial.root, claude), 'utf8'), expected);
});

test('identical local edits pass audit and audit --json but fail catalog check', t => {
  const { root, exec, put } = project(t);
  exec(0, 'install', 'cli-compat', '-t', 'all');

  const edited = catalog().get('cli-compat').content + '\nLocal project customization.\n';
  put(shared, edited);
  put(claude, edited);

  const humanAudit = exec(0, 'audit');
  const jsonAudit = exec(0, 'audit', '--json');
  assert.equal(humanAudit.stderr, '');
  assert.equal(jsonAudit.stderr, '');
  assert.deepEqual(lines(humanAudit.stdout), [
    'identical cli-compat .agents/skills/cli-compat, .claude/skills/cli-compat',
  ]);
  assert.deepEqual(JSON.parse(jsonAudit.stdout), {
    schemaVersion: 1,
    skills: [{
      name: 'cli-compat',
      status: 'identical',
      folders: ['.agents/skills/cli-compat', '.claude/skills/cli-compat'],
    }],
  });

  const allCheck = exec(1, 'check', 'cli-compat', '-t', 'all');
  assert.equal(allCheck.stderr, '');
  assert.deepEqual(lines(allCheck.stdout), [`different ${shared}`, `different ${claude}`]);

  for (const [target, file] of [['codex', shared], ['antigravity', shared], ['claude', claude]]) {
    const res = exec(1, 'check', 'cli-compat', '-t', target);
    assert.equal(res.stderr, '');
    assert.deepEqual(lines(res.stdout), [`different ${file}`]);
  }

  const blockedInstall = exec(1, 'install', 'cli-compat', '-t', 'all');
  assert.deepEqual(lines(blockedInstall.stdout), [`different ${shared}`, `different ${claude}`]);
  assert.match(blockedInstall.stderr, /Existing content differs\. No files written\./);
  assert.equal(readFileSync(join(root, shared), 'utf8'), edited);
  assert.equal(readFileSync(join(root, claude), 'utf8'), edited);
});

test('dry-run blocked by a differing second copy stays completely read-only', t => {
  const { root, exec, put } = project(t);
  const keep = 'custom claude copy\n';
  put(claude, keep);

  const res = exec(1, 'install', 'cli-compat', '-t', 'all', '--dry-run');
  assert.deepEqual(lines(res.stdout), [`missing ${shared}`, `different ${claude}`]);
  assert.doesNotMatch(res.stdout, /would-create/);
  assert.match(res.stderr, /Existing content differs\. No files written\./);

  assert.ok(!existsSync(join(root, '.agents')));
  assert.deepEqual(readdirSync(root), ['.claude']);
  assert.deepEqual(readdirSync(join(root, '.claude', 'skills', 'cli-compat')), ['SKILL.md']);
  assert.equal(readFileSync(join(root, claude), 'utf8'), keep);
});

test('audit ignores stray files and skill directories without SKILL.md', t => {
  const { root, exec, put } = project(t);
  put('.agents/skills/README.md', 'not a skill directory\n');
  put('.claude/skills/incomplete/notes.md', 'missing SKILL.md\n');
  mkdirSync(join(root, '.cursor', 'skills', 'empty-dir'), { recursive: true });

  const human = exec(0, 'audit');
  const json = exec(0, 'audit', '--json');
  assert.equal(human.stderr, '');
  assert.equal(json.stderr, '');
  assert.deepEqual(lines(human.stdout), ['No project skills found.']);
  assert.deepEqual(JSON.parse(json.stdout), { schemaVersion: 1, skills: [] });
});

test('no-arg invocation, -h alias, and unknown commands follow CLI exit contracts', t => {
  const { exec } = project(t);
  const help = exec(0, '--help');
  const bare = exec(0);
  const shortHelp = exec(0, '-h');
  assert.equal(bare.stderr, '');
  assert.equal(shortHelp.stderr, '');
  assert.equal(bare.stdout, help.stdout);
  assert.equal(shortHelp.stdout, help.stdout);

  const unknown = exec(2, 'bogus');
  assert.equal(unknown.stdout, '');
  assert.match(unknown.stderr, /^skillferry: Unknown command\. Run skillferry --help\./);
});

test('the website example yields the same audit results on disk without changing either file', t => {
  const { root, put, exec } = project(t);
  const html = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');
  const samples = [...html.matchAll(/<textarea\b[^>]*>([\s\S]*?)<\/textarea>/g)].map(m => m[1]);
  assert.equal(samples.length, 2);
  const paths = ['.agents', '.claude'].map(base => base + '/skills/db-migrations/SKILL.md');
  paths.forEach((file, i) => put(file, samples[i]));
  const { stdout } = exec(1, 'audit', '--json');
  assert.equal(JSON.parse(stdout).skills[0].status, 'different');
  paths.forEach((file, i) => assert.equal(readFileSync(join(root, file), 'utf8'), samples[i]));
  put(paths[0], samples[1]);
  assert.match(exec(0, 'audit').stdout, /^identical db-migrations /);
});

test('audit ignores differing supporting files and normalizes CRLF only for comparison', t => {
  const { root, put, exec } = project(t);
  put(shared, 'line one\r\nline two\r\n');
  put(claude, 'line one\nline two\n');
  put(dirname(shared) + '/notes.txt', 'first');
  put(dirname(claude) + '/notes.txt', 'second');
  assert.match(exec(0, 'audit').stdout, /^identical cli-compat /);
  assert.equal(readFileSync(join(root, shared), 'utf8'), 'line one\r\nline two\r\n');
});
