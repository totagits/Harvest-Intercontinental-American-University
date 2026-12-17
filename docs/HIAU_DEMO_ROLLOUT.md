# HIAU isolated university demonstration

Deploy only the branch `demo/hiau-university-isolated` as a separate Coolify application using `/Dockerfile.demo`, internal port 3000 and one replica. Keep PR 181 separate from institutional staging and main. Route HTTPS only to `https://hiau-demo.totag.network`. The root redirects to `/demo/`. Check `/api/health` for demo and isolated flags, then verify the running revision against Coolify.

The image sets production mode, the exact demo URL, `HIAU_DEMO_MODE=isolated` and `DATA_DIR=/var/lib/hiau-demo-data`. Use only an empty dedicated directory or fresh named volume. Do not attach university data, shared variables, identity bootstrap, messaging, payment or cloud credentials. A nonempty directory or linked path prevents startup. The server builds a fresh SQLite operations and identity database in memory per visit. No visitor records are stored on the volume. Restarting the container ends all visits.

## Visitor boundaries

One browser profile shares a visit across tabs. Use a separate browser profile or private window for an independent visitor. Role changes rotate the secure session cookie. Reset and logout release both databases. Idle visits expire after 30 minutes and total visit length is 45 minutes. Up to 48 visits may run concurrently with 400 writes per visit. Capacity exhaustion fails closed. The server mounts only the role, academic, finance, student and task workflows. Institutional intake, invitations, backups, external integrations and publishing are unavailable. Use fictional data only.

## Acceptance

Run `npm ci`, `npm audit`, `npm audit --omit=dev`, `npm run lint`, `npm test` and `npm run build` with Node 24. The server/demoServer.test.ts integration test exercises two independent sessions, all seven roles, authorization, reset and expiry.

1. Check HTTPS, host routing, no indexing, root redirect, role entry and refresh on desktop and mobile.
2. Approve Jordan Sample in Admissions. Verify a second visitor still sees a submitted application. Admit and register Jordan as Registrar. Post a tuition invoice in Finance and check duplicate protection.
3. Record a fictional receipt for Amina against the $300 balance. Reconcile as Administrator and verify the reduced student balance.
4. Submit a DEMO-110 grade as Lecturer. Confirm it remains hidden until the Registrar publishes it. Add DEMO-120 as Student, review and commit as Registrar, then verify the Dean roster.
5. Reset and verify pristine records. Do not treat a passing build as live acceptance.

If isolation, routing or health fails, stop only the demo application. Redeploy a previously verified isolated commit or leave the demo stopped. Never redirect visitors to institutional staging.
