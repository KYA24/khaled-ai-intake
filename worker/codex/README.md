# Request analysis bridge
This is the private Codex bridge used by the Cloudflare worker for intake analysis only. The Studio approval flow does not depend on it.

Build context: `docker build -t khaled-intake-codex:0.155.1-luna-high worker/codex`.
The container listens behind the authenticated loopback route; do not expose its port or print the bridge token. The existing Codex data mount stays separate from the project. `bridge.mjs` pins `gpt-6-luna` with `high`; its single-job guard rejects concurrent work. Studio generation remains disabled independently.
