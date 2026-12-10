import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { apiUrl, resolveClientEnv } from '../src/lib/env.ts';
import { cn } from '../src/lib/cn.ts';
import { APP_METADATA, DESIGN_TOKENS } from '../src/styles/tokens.ts';

test('Client environment resolver provides safe defaults, trims trailing slashes, and builds API URLs', () => {
  const defaults = resolveClientEnv({});
  assert.equal(defaults.appName, 'COLLABRY');
  assert.equal(defaults.apiBaseUrl, '/api/v1');
  assert.equal(defaults.wsPath, '/socket.io');
  assert.equal(apiUrl('/auth/login', defaults), '/api/v1/auth/login');
  assert.equal(apiUrl('auth/me', defaults), '/api/v1/auth/me');

  const custom = resolveClientEnv({
    VITE_APP_NAME: '  COLLABRY Studio  ',
    VITE_API_BASE_URL: 'https://api.collabry.app/v1///',
    VITE_WS_PATH: '/realtime',
  });
  assert.equal(custom.appName, 'COLLABRY Studio');
  assert.equal(custom.apiBaseUrl, 'https://api.collabry.app/v1');
  assert.equal(custom.wsPath, '/realtime');
  assert.equal(apiUrl('/health', custom), 'https://api.collabry.app/v1/health');
});

test('Class name composer omits falsy and blank entries cleanly', () => {
  assert.equal(cn('px-4', false, null, undefined, '  ', 'py-2'), 'px-4 py-2');
});

test('TypeScript and Vite aliases stay aligned across core configuration files', () => {
  const tsconfig = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'tsconfig.json'), 'utf8'));
  const viteConfig = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.ts'), 'utf8');
  const expectedAliases = ['@', '@src', '@ui', '@views', '@domain', '@context', '@lib', '@styles', '@server'];

  for (const alias of expectedAliases) {
    assert.ok(tsconfig.compilerOptions.paths[`${alias}/*`], `Missing ${alias}/* in tsconfig.json`);
    assert.ok(viteConfig.includes(`'${alias}':`), `Missing '${alias}' alias in vite.config.ts`);
  }
});

test('Application metadata and Purple Accent design tokens stay synced with metadata.json and tokens.css', () => {
  const metadata = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'metadata.json'), 'utf8'));
  const tokensCss = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/tokens.css'), 'utf8');
  const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');

  assert.equal(APP_METADATA.name, metadata.name);
  assert.ok(tokensCss.includes(DESIGN_TOKENS.light.background));
  assert.ok(tokensCss.includes(DESIGN_TOKENS.light.primary));
  assert.ok(tokensCss.includes(DESIGN_TOKENS.dark.background));
  assert.ok(tokensCss.includes(DESIGN_TOKENS.dark.primary));
  assert.ok(indexCss.includes('@custom-variant dark'));
  assert.ok(indexCss.includes('@custom-variant compact'));
  assert.ok(indexCss.includes('@theme inline'));
});
