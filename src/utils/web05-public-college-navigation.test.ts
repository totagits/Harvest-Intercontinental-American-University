import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
const colleges = readFileSync(new URL('../components/public/PublicColleges.tsx', import.meta.url), 'utf8');
const login = readFileSync(new URL('../components/portal/PortalLoginModal.tsx', import.meta.url), 'utf8');
const identity = readFileSync(new URL('../../server/identity.ts', import.meta.url), 'utf8');

test('WEB-05: Explore academic colleges stays a public anchor to the directory', () => {
  assert.match(colleges, /href="#hiau-college-directory"/);
  assert.match(colleges, /id="hiau-college-directory"/);
  assert.match(colleges, /Explore academic colleges/);
});

test('WEB-05: public hash navigation cannot re-open an admin login dialog', () => {
  const begin = app.indexOf('const handleUrlRouting = () => {');
  const end = app.indexOf('handleUrlRouting();', begin);
  assert.ok(begin >= 0 && end > begin);
  const router = app.slice(begin, end);
  assert.doesNotMatch(router, /setIsLoginModalOpen\(true\)/);
  assert.match(app, /const activationRequested = params\.has\('activate'\)/);
  assert.match(app, /const handleNavigateSection = \(sectionId: string\) => \{/);
  assert.match(app, /url\.searchParams\.delete\('portal'\)/);
  assert.match(app, /onBackToPublic=\{\(\) => \{/);
});

test('WEB-05: normal sign-in still prompts only on protected routes', () => {
  assert.match(app, /fetch\('\/api\/auth\/me', \{ credentials: 'same-origin' \}\)/);
  assert.match(app, /if \(active && \(params\.has\('portal'\) \|\| activationRequested \|\| appKind!==null\) && !isDemoRoute\) setIsLoginModalOpen\(true\)/);
  assert.match(app, /\(params\.has\('portal'\)\|\|appKind!==null\|\|isDemoRoute\)\&\&canUseInstalledApp\(session\.user\.role\)/);
  assert.match(app, /setSessionCsrf\(session\.csrf\)/);
  assert.match(app, /setCurrentUser\(session\.user\)/);
});

test('WEB-05: demo entry requires an isolated server session and cannot open normal ERP by URL alone', () => {
  assert.match(app, /const isDemoRoute = window\.location\.pathname === '\/demo'/);
  assert.match(app, /fetch\('\/api\/demo\/status', \{ credentials: 'same-origin', cache: 'no-store' \}\)/);
  assert.match(app, /demoStatus === 'enabled'/);
  assert.match(app, /viewMode === 'portal' && currentUser && canUseInstalledApp\(currentUser\.role\)/);
  assert.match(identity, /if \(!demoMode\(\) \|\| !isDemoHost\(req\.get\('host'\)\)\)/);
  assert.match(identity, /if \(!sameOrigin\(req\)\)/);
  assert.match(identity, /setCookie\(res, token, 45 \* 60000\)/);
});

test('WEB-05: portal sign-in is readable and does not render literal slash-n text', () => {
  assert.doesNotMatch(login, /\\n\s*<div className/);
  assert.match(login, /hiau-dashboard-selected mt-1 rounded-md/);
  assert.match(login, /className="hiau-dashboard-selected[^"]*text-white/);
});
