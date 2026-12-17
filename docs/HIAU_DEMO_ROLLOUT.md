# HIAU university operations demonstration — isolated rollout

## Status
Feature branch: `demo/hiau-university-isolated` based on staging. Not approved for public deployment until isolation and live acceptance tests pass.

This demo **reuses HIAU's existing operational React workspaces and the server-side role permission checks**. It is not a stand-alone static mock-up.

## Intended environment
- Dedicated Coolify application, separate volume/storage and no production/staging database mounts.
- Set `NODE_ENV=production`, `HIAU_DEMO_MODE=isolated`, `APP_URL=https://hiau-demo.totag.network`, `DATA_DIR=/var/lib/hiau-demo-data`.
- DNS and TLS for `hiau-demo.totag.network` must be configured independently.
- Do not set institutional bootstrap values `INITIAL_ADMIN_EMAIL` or `INITIAL_ADMIN_TOKEN_HASH`; keep SMTP, SMS, payment provider, AWS and other external integration credentials absent.
- App startup must refuse invalid host, data path or credential configuration. Demo API must be unavailable in other deployments.
- For the initial pilot, restrict access to TOTAG staff and supervised prospects: the database is shared across visitors. **Do not publish publicly** until per-visitor isolation and safe reset are implemented.

## Entry
Navigate to `https://hiau-demo.totag.network/demo/` after isolated deployment. Select a fictional university role. A dedicated server endpoint mints a short-lived session only for accounts seeded into the demo database. Browser input cannot pick arbitrary user IDs.

## Seven roles
University Administrator, Admissions Officer, Registrar, Academic Dean, Lecturer, Bursar / Finance, University Student.

## Fictional test records
- Fictional Information Systems program, Spring 2027 term and two demo course sections.
- Fictional admitted student Amina Example with one published grade, registrations, a demo invoice and partial demo payment.
- Fictional applicant Jordan Sample ready for admissions review.
- All numbers are simulated illustrations, **not HIAU's authorized tuition, curriculum, admission or accreditation information**.

## Required end-to-end acceptance
- Admissions: submitted application → review/decision, consistent state in registrar queue.
- Registrar: student linking → registration/planning → add/drop → grade/transcript handling.
- Finance: invoice → simulated payment/reconciliation → statement update.
- Faculty: section → grading/attendance assessment, student-visible result only when published.
- Student: own records only, course plan, statement, grades and printable material clearly marked demo.
- Role switching preserves DB state for guided demos while server APIs enforce authorization; negative tests must reject cross-role/cross-student requests.
- Browser refresh and login/session expiry work; mobile/tablet/desktop layouts, loading/errors and TLS validated.
- CI and live browser acceptance recorded, including cross-environment isolation and blocked integration egress.

## Release gates
No claim of production readiness before automated tests, live browser inspection and review. Do not merge demo work to institutional staging/main by default. Run a distinct Coolify app from the demo branch only.

## Outstanding
Per-visitor tenant isolation and reset, full financial/admissions inter-role workflow acceptance, simulated external integration lockout tests, and verified deployment. Until then this is a controlled pilot.
