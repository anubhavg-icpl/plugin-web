#!/usr/bin/env bun
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pluginArg = process.argv[2];

if (!pluginArg || pluginArg === '--help' || pluginArg === '-h') {
  const pluginsDir = resolve(root, 'plugins');
  const available = existsSync(pluginsDir)
    ? readdirSync(pluginsDir).filter((name) => existsSync(resolve(pluginsDir, name, 'src/index.ts')))
    : [];
  console.log('Usage: bun run harness -- <plugin-folder>');
  if (available.length > 0) {
    console.log('Available plugins:', available.join(', '));
  }
  process.exit(pluginArg ? 0 : 1);
}

const entry = resolve(root, 'plugins', pluginArg, 'src/index.ts');
if (!existsSync(entry)) {
  console.error(`Plugin "${pluginArg}" not found at ${entry}`);
  process.exit(1);
}

console.log(`[harness] Mounting plugin "${pluginArg}" in standalone dev harness (Bun)...`);
const child = spawn('bun', ['--bun', '--filter', '@plugin-web/plugin-harness', 'dev'], {
  cwd: root,
  stdio: 'inherit',
  env: { ...process.env, HARNESS_PLUGIN: pluginArg },
});

child.on('exit', (code) => process.exit(code ?? 0));
