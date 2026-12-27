# Production layout

- Admin and Firebase client: `ai-intake-form/src/`.
- Live customer frontend: adjacent workspace checkout `deliverables/khaled-skills-live` (branch `maintenance/live-customer` of the skills site). The older default checkout is not the source for the live customer build.
- Worker under `worker/` serves request analysis independently; Studio manual approval does not depend on it or on the retired background generator.

Hosting uses two independent entry points: `index.html` for the customer site and `admin-shell.html` for `/admin` and subroutes. Do not publish either app's raw Vite output over the whole Hosting site.

For admin-only changes, run `npm test`, build to a fresh directory, and run
`node scripts/stage-admin-release.cjs <build-directory> <stage-directory>`.
The script reads live rules and preserves live Hosting files/configuration instead of reconstructing production from an old snapshot. Run
`node scripts/stage-admin-release.cjs --check <stage-directory>` just before deploying.
From the staged directory, deploy only Hosting using
`firebase deploy --only hosting --project khaled-ai-intake --non-interactive`.
Afterward verify the admin entry and chunks and compare the customer entry/assets to `baseline.json`.

Do not deploy Firestore rules en passant. For an intentional rules change, fetch live rules, diff the intended rules change, test owner-only Studio access and the public analytics/form allowance, and deploy rules separately. Preserve unrelated production sections; the repository version can contain undeployed matches. Do not publish an old Hosting config that rewrites every route to the same entry.

Studio: discuss ideas, then add an approved idea in the UI. Drafts and approved ideas use the existing owner-scoped Studio rules and review storage. The automatic generation unit is disabled; do not re-enable it to make manual approvals work.
