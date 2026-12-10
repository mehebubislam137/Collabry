import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { resolveClientEnv } from '../src/lib/env.ts';
import { cn } from '../src/lib/cn.ts';

test('Client environment resolver provides safe defaults and trims trailing slashes', () => {
  const defaults = resolveClientEnv({});
  assert.equal(defaults.appName, 'COLLABRY');
  assert.equal(defaults.apiBaseUrl, '/api/v1');
  assert.equal(defaults.wsPath, '/socket.io');

  const custom = resolveClientEnv({
    VITE_APP_NAME: '  COLLABRY Studio  ',
    VITE_API_BASE_URL: 'https://api.collabry.app/v1///',
    VITE_WS_PATH: '/realtime',
  });
  assert.equal(custom.appName, 'COLLABRY Studio');
  assert.equal(custom.apiBaseUrl, 'https://api.collabry.app/v1');
  assert.equal(custom.wsPath, '/realtime');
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
