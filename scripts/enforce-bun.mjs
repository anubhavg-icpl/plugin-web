#!/usr/bin/env bun
const ua = process.env.npm_config_user_agent ?? '';
const isBun = Boolean(process.versions?.bun) || ua.startsWith('bun/');

if (!isBun) {
  console.error('\n[plugin-web] This repository is Bun-only.');
  console.error('Please use `bun install` instead of npm/yarn/pnpm.\n');
  process.exit(1);
}
