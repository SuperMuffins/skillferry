import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/skillferry.js', import.meta.url));
const root = mkdtempSync(join(tmpdir(), 'skillferry-demo-'));

function run(args, expected = 0) {
  console.log('\n$ skillferry ' + args.join(' '));
  const result = spawnSync(process.execPath, [cli, ...args], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== expected) throw new Error('Unexpected exit status ' + result.status);
}

try {
  run(['install', 'env-contract', '--target', 'all', '--dry-run']);
  run(['install', 'env-contract', '--target', 'all']);
  run(['check', 'env-contract', '--target', 'antigravity']);
  run(['audit']);
  console.log('\nEditing the Claude copy in the temporary project...');
  appendFileSync(join(root, '.claude/skills/env-contract/SKILL.md'), '\nCheck the staging environment too.\n');
  run(['audit'], 1);
  run(['audit', '--json'], 1);
  run(['check', 'env-contract', '--target', 'all'], 1);
  console.log('\nThe local edit was detected and preserved.');
} finally {
  rmSync(root, { recursive: true, force: true });
}
