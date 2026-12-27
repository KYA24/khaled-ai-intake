export const PRODUCTION_OWNER_EMAIL = "k.alateeq.cis@gmail.com";
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

export function resolveEmulatorConfig(env, hostname) {
  const host = env?.VITE_FIREBASE_EMULATOR_HOST;
  const projectId = env?.VITE_FIREBASE_PROJECT_ID;
  const active = Boolean(
    host &&
      LOCAL_HOSTS.has(host) &&
      LOCAL_HOSTS.has(hostname) &&
      typeof projectId === "string" &&
      projectId.startsWith("demo-"),
  );
  if (!active) {
    return {
      active: false,
      adminEmail: PRODUCTION_OWNER_EMAIL,
      authUrl: "",
      firestoreHost: "",
      firestorePort: 0,
    };
  }
  const authPort = Number(env.VITE_FIREBASE_AUTH_EMULATOR_PORT || 9099);
  const firestorePort = Number(env.VITE_FIREBASE_FIRESTORE_EMULATOR_PORT || 8080);
  const qaEmail =
    typeof env.VITE_QA_ADMIN_EMAIL === "string" && env.VITE_QA_ADMIN_EMAIL.trim()
      ? env.VITE_QA_ADMIN_EMAIL.trim()
      : PRODUCTION_OWNER_EMAIL;
  return {
    active: true,
    adminEmail: qaEmail,
    authUrl: `http://${host}:${authPort}`,
    firestoreHost: host,
    firestorePort,
  };
}
