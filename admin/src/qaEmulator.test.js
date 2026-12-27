import { describe, expect, it } from "vitest";
import { PRODUCTION_OWNER_EMAIL, resolveEmulatorConfig } from "./qaEmulator";

describe("resolveEmulatorConfig", () => {
  it("stays disabled for production project IDs even on localhost", () => {
    const config = resolveEmulatorConfig(
      {
        VITE_FIREBASE_PROJECT_ID: "khaled-ai-intake",
        VITE_FIREBASE_EMULATOR_HOST: "127.0.0.1",
        VITE_QA_ADMIN_EMAIL: "antigravity-qa@khaled-ai-intake.local",
      },
      "127.0.0.1",
    );
    expect(config.active).toBe(false);
    expect(config.adminEmail).toBe(PRODUCTION_OWNER_EMAIL);
  });

  it("stays disabled on non-local hostnames even with a demo project ID", () => {
    const config = resolveEmulatorConfig(
      {
        VITE_FIREBASE_PROJECT_ID: "demo-khaled-ai-intake-qa",
        VITE_FIREBASE_EMULATOR_HOST: "127.0.0.1",
        VITE_QA_ADMIN_EMAIL: "antigravity-qa@khaled-ai-intake.local",
      },
      "khaled-ai-intake.web.app",
    );
    expect(config.active).toBe(false);
    expect(config.adminEmail).toBe(PRODUCTION_OWNER_EMAIL);
  });

  it("enables isolated emulator endpoints and QA admin email on localhost with a demo project", () => {
    const config = resolveEmulatorConfig(
      {
        VITE_FIREBASE_PROJECT_ID: "demo-khaled-ai-intake-qa",
        VITE_FIREBASE_EMULATOR_HOST: "127.0.0.1",
        VITE_FIREBASE_AUTH_EMULATOR_PORT: "9099",
        VITE_FIREBASE_FIRESTORE_EMULATOR_PORT: "8080",
        VITE_QA_ADMIN_EMAIL: "antigravity-qa@khaled-ai-intake.local",
      },
      "localhost",
    );
    expect(config).toEqual({
      active: true,
      adminEmail: "antigravity-qa@khaled-ai-intake.local",
      authUrl: "http://127.0.0.1:9099",
      firestoreHost: "127.0.0.1",
      firestorePort: 8080,
    });
  });
});
