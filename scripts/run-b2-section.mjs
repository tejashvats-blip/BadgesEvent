import { spawnSync } from 'node:child_process';

const section = process.argv[2]?.trim();
const failOnly = process.argv.includes('--fail-only');

if (section) {
  process.env.B2_SECTION = section;
}
if (failOnly) {
  process.env.B2_FAIL_ONLY = '1';
}

const args = ['playwright', 'test', 'tests/b2/b2-isolated.spec.ts', '--workers=1'];
const result = spawnSync('npx', args, {
  stdio: 'inherit',
  shell: true,
  env: process.env,
});

process.exit(result.status ?? 1);