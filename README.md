# Khaled AI Intake — unified workspace

- `customer/`: landing page, skills library, and customer request form.
- `admin/`: admin, analytics, Content Studio, Firestore source, and standalone Luna bridge in `worker/codex/`.
- Root `firebase.json`: the only Hosting config for the unified release. It keeps / (customer) and /admin (admin) on separate entry pages; it does not publish Firestore rules.

Run `npm ci --prefix customer` and `npm ci --prefix admin`. Configure each app from its own `.env.example` with approved values stored locally. Then run `npm test` and `npm run build` in the root. The output is `dist-hosting/`, with both entry pages. A collision between different assets fails the build; the previous output is not replaced until the new build is ready.

Preview using the Firebase Hosting emulator from the root. Before switching production, disable the old automatic Hosting deployment in the customer repository, preserve the current release for rollback, and validate real customer submission, tracking, and Studio. Do not deploy the nested apps individually. Use the live Firestore rules as the baseline for intentional, separate rules changes. `admin/DEPLOYMENT.md` documents the prior admin-only release process.

The Studio generator stays off. Approved ideas are added in the UI. Request analysis uses the independent Luna High bridge.
