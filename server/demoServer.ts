import express from 'express';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { assertDemoDeployment, DEMO_HOST, DEMO_ROLES, demoMode, isDemoHost, seedDemoUniversity } from './demo';
import { installIdentity } from './identity';
import { Operations } from './operations';
import { installWorkspaces } from './workspaces';
import { installStudentPlanning } from './studentPlanning';
import { installStudentAddDrop } from './studentAddDrop';
import { installStudentAssistance } from './studentAssistance';

// Never attach the site's public intake, CMS, messaging, backups or integrations.
function newVisit(now: number) {
  const app = express();
  const store = new Operations(':memory:');
  let identity: ReturnType<typeof installIdentity> | undefined;
  try {
    store.sql.exec('PRAGMA max_page_count=1024; PRAGMA temp_store=MEMORY');
    seedDemoUniversity(store);
    identity = installIdentity(app, {
      directory: ':memory:', users: () => store.users(), secure: true,
      save() { throw Error('Demo accounts are read only'); },
    });
    identity.sql.exec('PRAGMA max_page_count=512; PRAGMA temp_store=MEMORY');
    installWorkspaces(app, store);
    installStudentPlanning(app, store);
    installStudentAddDrop(app, store);
    installStudentAssistance(app, store);
    return { app, created: now, last: now, writes: 0,
      close() { identity?.close(); store.close(); } };
  } catch (error) {
    identity?.close();
    store.close();
    throw error;
  }
}

export function createDemoServer(now = Date.now, capacity = 48) {
  if (!demoMode()) throw Error('Demo mode required');
  assertDemoDeployment();
  const root = process.env.DATA_DIR!;
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  if (fs.realpathSync(root) !== path.resolve(root) || fs.readdirSync(root).length)
    throw Error('Expected a dedicated empty demo directory. Refusing to open existing data.');
  // Smoke-test the schema and fixtures before advertising health.
  newVisit(now()).close();
  const visits = new Map<string, ReturnType<typeof newVisit>>();
  function expire() {
    const time = now();
    for (const [key, visit] of visits) {
      if (time - visit.last >= 30 * 60000 || time - visit.created >= 45 * 60000) {
        visits.delete(key);
        visit.close();
      }
    }
  }
  const timer = setInterval(expire, 30000);
  timer.unref();
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.set({
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'private, no-store',
      'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    });
    if (req.path === '/api/health' && req.method === 'GET') {
      const sha = process.env.SOURCE_COMMIT || '';
      return res.json({ status: 'ok', demo: true, isolated: true, commit: /^[a-f0-9]{40}$/.test(sha) ? sha : null });
    }
    if (!isDemoHost(req.get('host'))) return res.sendStatus(404);
    if (!['GET','HEAD'].includes(req.method) && req.get('origin') !== 'https://' + DEMO_HOST)
      return res.status(403).json({ error: 'Untrusted request origin.' });
    next();
  });
  app.get('/', (_, res) => res.redirect('/demo/'));
  app.get('/demo/', (_, res) => res.sendFile(path.resolve('dist/index.html')));
  app.get('/api/localization/published', (_, res) => res.json({languages:[]}));
  app.get('/api/demo/status', (_, res) => res.json({
    enabled: true, fictional: true, sharedPilot: false,
    roles: DEMO_ROLES.map(({role,label}) => ({role,label})),
  }));
  app.use('/api', (req, res, next) => {
    const allowed = /^\/(?:demo\/enter|auth\/(?:me|logout)|workspaces\/(?:state|action|student-activity|student-links|transcript\/[\w-]+)|student\/[\w/-]+|notifications(?:\/[\w/-]+)?)$/;
    const readOnly = /^\/identity\/(?:accounts|authority|audit)$/;
    if (!(allowed.test(req.path) || (req.method === 'GET' && readOnly.test(req.path))))
      return res.status(403).json({ error: 'This feature is disabled in the fictional demo.' });
    if (req.method !== 'GET' && !req.is('application/json') && req.path !== '/auth/logout')
      return res.sendStatus(415);
    next();
  });
  // Parse before looking up a session so a slow upload cannot keep a retired store alive.
  app.use(express.json({ limit: '64kb', inflate: false }));
  app.use((req, res, next) => {
    if (!req.path.startsWith('/api/')) return next();
    expire();
    const entering = req.path === '/api/demo/enter' && req.method === 'POST';
    if (entering && !DEMO_ROLES.some(person => person.role === req.body?.role))
      return res.status(400).json({error:'Choose a supported fictional role.'});
    const token = req.headers.cookie?.match(/(?:^|;\s*)__Host-gu_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    const key = token ? createHash('sha256').update(token).digest('hex') : '';
    const current = visits.get(key);
    if (!current && !entering) return res.status(401).json({error:'Choose a demo role to begin.'});
    if (!current && visits.size >= capacity)
      return res.status(503).json({error:'All demo spaces are in use. Please try again later.'});
    const visit = current ?? newVisit(now());
    if (req.method !== 'GET' && req.path !== '/api/auth/logout' && ++visit.writes > 400)
      return res.status(429).json({error:'Demo limit reached. Reset your demo to continue.'});
    visit.last = now();
    // The identity handler rotates the session on every role switch. Only the
    // new server-issued digest can find this visitor's pair of SQLite stores.
    res.locals.onDemoSession = (hash: string) => {
      visits.delete(key);
      visits.set(hash, visit);
    };
    res.locals.onDemoLogout = () => {
      visits.delete(key);
      visit.close();
    };
    res.once('finish', () => {
      if (!current && !res.locals.demoEntered) visit.close();
    });
    visit.app(req, res, next);
  });
  app.use('/api', (_, res) => res.sendStatus(404));
  app.use(express.static(path.resolve('dist'), { index: false, redirect: false }));
  app.use((error: any, _req: express.Request, res: express.Response, _next: express.NextFunction) =>
    res.status(error.status === 413 ? 413 : 500).json({ error: 'Unable to complete this demo operation.' }));
  return { app, close() {
    clearInterval(timer);
    for (const visit of visits.values()) visit.close();
    visits.clear();
  }};
}
