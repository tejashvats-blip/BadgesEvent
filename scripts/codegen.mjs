import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const url =
  process.env.CODEGEN_START_URL ?? 'https://eventupgrades.engagifii.in/login';
const output = path.resolve(root, process.argv[2] || 'codegen/badges.raw.ts');
const cli = path.join(root, 'node_modules', '@playwright', 'test', 'cli.js');

fs.mkdirSync(path.dirname(output), { recursive: true });

const args = [
  cli,
  'codegen',
  '--target',
  'typescript',
  '--viewport-size',
  '1440,900',
  '--output',
  output,
];

const storage = path.join(root, '.auth', 'codegen-user.json');
if (fs.existsSync(storage)) {
  args.push('--load-storage', storage);
}
args.push('--save-storage', storage, url);

console.log(`
Codegen tips (if the file stays empty):
  1. Inspector Record must be ON (red).
  2. Perform actions, then click Stop (square) BEFORE closing the browser.
  3. Output: ${output}
Plan B (MCP + you act) is preferred — see docs/plan-b-mcp-recording.md
`);

const child = spawn(process.execPath, args, { stdio: 'inherit', cwd: root });

child.on('exit', (code) => {
  process.exit(code ?? 1);
});
