import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { Operations } from './operations';
import { installIdentity } from './identity';
import { assertDemoDeployment, demoMode, DEMO_ROLES, seedDemoUniversity } from './demo';
import { installWorkspaces } from './workspaces';

function setEnv(updates: Record<string, string | undefined>) {
  const prior = Object.fromEntries(Object.keys(updates).map(key => [key, process.env[key]]));
  for (const [key, value] of Object.entries(updates)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  return () => {
    for (const [key, value] of Object.entries(prior)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
}

test('isolated demo rejects institutional data and unsafe deployment configuration', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hiau-demo-db-'));
  const restore = setEnv({
    HIAU_DEMO_MODE: 'isolated',
    NODE_ENV: 'production',
    APP_URL: 'https://hiau-demo.totag.network',
    DATA_DIR: dir,
    INITIAL_ADMIN_EMAIL: undefined,
    INITIAL_ADMIN_TOKEN_HASH: undefined,
  });
  try {
    assert.ok(demoMode());
    assert.doesNotThrow(assertDemoDeployment);
    process.env.APP_URL = 'https://hiau-staging.totag.network';
    assert.throws(assertDemoDeployment);
    process.env.APP_URL = 'https://hiau-demo.totag.network';
    process.env.DATA_DIR = path.join(process.cwd(), 'data');
    assert.throws(assertDemoDeployment);
    process.env.DATA_DIR = dir;
    const store = new Operations(dir);
    store.migrateLegacy();
    seedDemoUniversity(store);
    assert.equal(store.one('SELECT COUNT(*) AS count FROM users').count, DEMO_ROLES.length);
    assert.equal(store.one('SELECT COUNT(*) AS count FROM applications').count, 2);
    assert.equal(store.one('SELECT COUNT(*) AS count FROM students').count, 1);
    assert.equal(store.one('SELECT COUNT(*) AS count FROM payments').count, 1);
    const seeded = store.one("SELECT value FROM settings WHERE key='hiau_isolated_demo_seed_v1'");
    assert.ok(seeded);
    seedDemoUniversity(store); // idempotent
    assert.equal(store.one('SELECT COUNT(*) AS count FROM students').count, 1);
    store.run("INSERT INTO users(id,email,name,role,title,department) VALUES(?,?,?,?,?,?)",
      'outside-account','outside@institution.example','Private Account','student','Student','');
    store.run("DELETE FROM settings WHERE key='hiau_isolated_demo_seed_v1'");
    assert.throws(() => seedDemoUniversity(store), /isolation violation/i);
    store.sql.close();
  } finally {
    restore();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('demo role entry creates real RBAC sessions only on approved demo host', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hiau-demo-session-'));
  const restore = setEnv({ HIAU_DEMO_MODE: 'isolated' });
  const store = new Operations(dir);
  store.migrateLegacy();
  seedDemoUniversity(store);
  const app = express();
  app.use(express.json());
  const identity = installIdentity(app, {
    directory: dir, users: () => store.users(), save: () => {},
    origin: 'http://localhost', secure: false,
  });
  installWorkspaces(app, store);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const base = 'http://127.0.0.1:' + (server.address() as any).port;
  const call = async (url: string, method = 'GET', body?: object, session?: { cookie: string, csrf: string }, hostname = 'hiau-demo.totag.network') => {
    const response = await fetch(base + url, {
      method,
      headers: {
        Origin: 'http://localhost', Host: hostname,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(session ? { Cookie: session.cookie, 'X-CSRF-Token': session.csrf } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    let data: any = {};
    try { data = await response.json(); } catch {}
    return { status: response.status, data, cookie: response.headers.get('set-cookie') || '' };
  };
  try {
    assert.equal((await call('/api/demo/status', 'GET', undefined, undefined, 'hiau-staging.totag.network')).status, 404);
    assert.equal((await call('/api/demo/status')).status, 200);
    assert.equal((await call('/api/demo/enter', 'POST', { role: 'hacker' })).status, 400);
    assert.equal((await call('/api/workspaces/state')).status, 401);
    const student = await call('/api/demo/enter', 'POST', { role: 'student' });
    assert.equal(student.status, 200);
    assert.equal(student.data.user.role, 'student');
    assert.match(student.cookie, /HttpOnly/);
    assert.match(student.cookie, /SameSite=Strict/i);
    const session = { cookie: student.cookie.split(';')[0], csrf: student.data.csrf };
    const current = await call('/api/auth/me', 'GET', undefined, session);
    assert.equal(current.status, 200);
    const workspace = await call('/api/workspaces/state', 'GET', undefined, session);
    assert.equal(workspace.status, 200);
    assert.equal(workspace.data.permissions.student, true);
    assert.equal(workspace.data.permissions.finance, false);
    const other = await call('/api/demo/enter', 'POST', { role: 'bursar' }, session);
    assert.equal(other.status, 200);
    const old = await call('/api/auth/me', 'GET', undefined, session);
    assert.equal(old.status, 401);
    const finance = await call('/api/workspaces/state', 'GET', undefined,
      { cookie: other.cookie.split(';')[0], csrf: other.data.csrf });
    assert.equal(finance.status, 200);
    assert.equal(finance.data.permissions.finance, true);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    identity.sql.close();
    store.sql.close();
    restore();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
