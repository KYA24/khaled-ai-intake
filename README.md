# Khaled AI Intake — unified workspace

- `customer/`: landing page, skills library, and customer request form.
- `admin/`: admin, analytics, Content Studio, Firestore source, and standalone Luna bridge in `worker/codex/`.
- Root `firebase.json`: the only Hosting config for the unified release. It keeps / (customer) and /admin (admin) on separate entry pages; it does not publish Firestore rules.

Run `npm ci --prefix customer` and `npm ci --prefix admin`. Configure each app from its own `.env.example` with approved values stored locally. Then run `npm test` and `npm run build` in the root. The output is `dist-hosting/`, with both entry pages. A collision between different assets fails the build; the previous output is not replaced until the new build is ready.

## Production Hosting

The canonical branch is `main` in `KYA24/khaled-ai-intake`. The [Hosting workflow](.github/workflows/hosting.yml) runs on pushes to `main` or via manual dispatch from that branch. It audits, tests, and builds before using a short-lived Google identity restricted to this repository and workflow. It deploys Hosting only, then verifies the live routes. The retired customer repository’s GitHub Actions stay disabled.

For an emergency local release, use Node 24, npm, and a signed-in Firebase CLI with access to `khaled-ai-intake`. From a clean, up-to-date checkout of `main`, run:

```sh
npm run deploy:hosting
```

This installs both lockfiles, audits dependencies, runs tests, builds both apps, and deploys Hosting only. Verify the customer and admin routes after deployment; if needed, roll back to the previous Hosting release in Firebase Console. Preview locally with the Firebase Hosting emulator using the root configuration.

Do not deploy either nested app individually. Firestore rules and the Luna bridge are separate release surfaces; use live Firestore rules as the baseline for intentional, separately tested rules changes. See `admin/DEPLOYMENT.md` for admin-specific notes.

The Studio generator stays off. Approved ideas are added in the UI. Request analysis uses the independent Luna High bridge.
