import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { getAnalytics, isSupported, logEvent } from "firebase/analytics";
import { feedbackLabels, filmingPlan } from "./contentStudio";
import { buildIntakePayload } from "./intakeSubmission";
import { resolveEmulatorConfig } from "./qaEmulator";
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};
const emulatorConfig = resolveEmulatorConfig(
  import.meta.env,
  typeof window !== "undefined" ? window.location.hostname : "",
);
const configured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId),
  app = configured ? initializeApp(firebaseConfig) : null,
  auth = app ? getAuth(app) : null,
  db = app
    ? emulatorConfig.active
      ? initializeFirestore(app, { experimentalForceLongPolling: true })
      : getFirestore(app)
    : null;
if (emulatorConfig.active && auth && db) {
  connectAuthEmulator(auth, emulatorConfig.authUrl, { disableWarnings: true });
  connectFirestoreEmulator(db, emulatorConfig.firestoreHost, emulatorConfig.firestorePort);
}
export const ADMIN_EMAIL = emulatorConfig.adminEmail;
export { auth };
let analyticsPromise;
const field = (value) => {
    if (value === null) return { nullValue: null };
    if (typeof value === "object") {
      const fields = {};
      for (const [key, nested] of Object.entries(value)) fields[key] = field(nested);
      return { mapValue: { fields } };
    }
    return { stringValue: String(value ?? "") };
  },
  bool = (value) => ({ booleanValue: Boolean(value) });
export async function submitIntake(values, visit) {
  if (!configured) throw new Error("firebase-not-configured");
  const payload = buildIntakePayload(values, visit),
    documentId = crypto.randomUUID().replaceAll("-", ""),
    endpoint = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents:commit?key=${firebaseConfig.apiKey}`,
    controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const fields = {};
    for (const [key, value] of Object.entries(payload))
      fields[key] = typeof value === "boolean" ? bool(value) : field(value);
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        writes: [
          {
            update: {
              name: `projects/${firebaseConfig.projectId}/databases/(default)/documents/intake_submissions/${documentId}`,
              fields,
            },
            updateTransforms: [
              { fieldPath: "submitted_at", setToServerValue: "REQUEST_TIME" },
            ],
          },
        ],
      }),
    });
    if (!response.ok) throw new Error(`firebase-submit-${response.status}`);
    return response.json();
  } finally {
    clearTimeout(timeout);
  }
}
export async function recordAnalyticsEvent(event) {
  if (!db) return;
  const id = `${event.session_id}_${event.event_name}`.replace(/[^a-zA-Z0-9_-]/g, "");
  await setDoc(doc(db, "analytics_events", id), {
    event_name: event.event_name,
    session_id: event.session_id,
    customer_type: event.customer_type || null,
    service_type: event.service_type || null,
    form_step: event.form_step || null,
    source: event.source || null,
    created_at: serverTimestamp(),
  });
}
async function browserAnalytics() {
  if (emulatorConfig.active || !app || !firebaseConfig.measurementId) return null;
  analyticsPromise ||= isSupported().then((supported) =>
    supported ? getAnalytics(app) : null,
  );
  return analyticsPromise;
}
export async function recordGoogleAnalyticsEvent(eventName, parameters) {
  const analytics = await browserAnalytics();
  if (analytics) logEvent(analytics, eventName, parameters);
}
export function onAdminAuth(next, error) {
  if (!auth) {
    error(new Error("Firebase غير مهيأ"));
    return () => {};
  }
  return onAuthStateChanged(auth, next, error);
}
export async function signInAdmin() {
  if (!auth) throw new Error("Firebase غير مهيأ");
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({
    login_hint: ADMIN_EMAIL,
    prompt: "select_account",
  });
  return signInWithPopup(auth, provider);
}
export function signOutAdmin() {
  return auth ? signOut(auth) : Promise.resolve();
}
export function subscribeSubmissions(next, error) {
  const q = query(
    collection(db, "intake_submissions"),
    orderBy("submitted_at", "desc"),
    limit(500),
  );
  return onSnapshot(
    q,
    (snap) => next(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    error,
  );
}
export function subscribeWeeklyPlans(next, error) {
  if (!db) return () => {};
  return onSnapshot(
    collection(db, "weekly_help_plans"),
    (snap) => next(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    error,
  );
}
export function subscribeWeeklyHelpSettings(next, error) {
  if (!db) return () => {};
  return onSnapshot(
    doc(db, "admin_settings", "weekly_help"),
    (snap) => next(snap.exists() ? snap.data() : null),
    error,
  );
}
export function ensureWeeklyHelpSettings(defaults) {
  if (!db) throw new Error("Firebase غير مهيأ");
  const reference = doc(db, "admin_settings", "weekly_help");
  return runTransaction(db, async (transaction) => {
    const current = await transaction.get(reference);
    if (!current.exists()) transaction.set(reference, { ...defaults, created_at: serverTimestamp(), updated_at: serverTimestamp() });
  });
}
export function saveWeeklyHelpSettings(changes) {
  if (!db) throw new Error("Firebase غير مهيأ");
  return setDoc(doc(db, "admin_settings", "weekly_help"), { ...changes, updated_at: serverTimestamp() }, { merge: true });
}
export function saveWeeklyPlan(weekKey, changes) {
  if (!db) throw new Error("Firebase غير مهيأ");
  const reference = doc(db, "weekly_help_plans", weekKey);
  return runTransaction(db, async (transaction) => {
    const current = await transaction.get(reference);
    const base = current.exists() ? {} : {
      week_start: changes.week_start,
      week_end: changes.week_end,
      capacity: { short_session: 2, deep_session: 1, service: 0 },
      selections: [],
      created_at: serverTimestamp(),
    };
    transaction.set(reference, { ...base, ...changes, updated_at: serverTimestamp() }, { merge: true });
  });
}
export function saveWeeklySelections(weekKey, range, selections) {
  if (!db) throw new Error("Firebase غير مهيأ");
  const reference = doc(db, "weekly_help_plans", weekKey);
  return runTransaction(db, async (transaction) => {
    const current = await transaction.get(reference);
    const base = current.exists() ? {} : {
      week_start: range.start,
      week_end: range.end,
      capacity: { short_session: 2, deep_session: 1, service: 0 },
      created_at: serverTimestamp(),
    };
    transaction.set(reference, { ...base, selections, updated_at: serverTimestamp() }, { merge: true });
  });
}
export function subscribeAnalyticsEvents(next, error) {
  const q = query(
    collection(db, "analytics_events"),
    orderBy("created_at", "desc"),
    limit(10000),
  );
  return onSnapshot(
    q,
    (snap) => next(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    error,
  );
}
export function subscribeAIUsageEvents(next, error) {
  const q = query(
    collection(db, "ai_usage_events"),
    orderBy("created_at", "desc"),
    limit(5000),
  );
  return onSnapshot(
    q,
    (snap) => next(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    error,
  );
}
export async function recordAIUsageEvent(event) {
  if (!db) return;
  const id = crypto.randomUUID().replaceAll("-", "");
  await setDoc(doc(db, "ai_usage_events", id), {
    provider: event.provider || "cloudflare",
    model: event.model || "",
    feature: event.feature || "draft",
    request_id: event.request_id || "",
    status: event.status || "success",
    created_at: serverTimestamp(),
  });
}
export function updateSubmission(id, changes) {
  if (!db) throw new Error("Firebase غير مهيأ");
  return updateDoc(doc(db, "intake_submissions", id), {
    ...changes,
    reviewed_at: serverTimestamp(),
  });
}
export function deleteSubmission(id) {
  if (!db) throw new Error("Firebase غير مهيأ");
  return deleteDoc(doc(db, "intake_submissions", id));
}
export function subscribeLiveSessions(next, error) {
  if (!db) return () => {};
  return onSnapshot(query(collection(db, "live_sessions"), orderBy("date", "desc"), limit(200)), (snap) => next(snap.docs.map((d) => ({ id: d.id, ...d.data() }))), error);
}
export function saveLiveSession(session) {
  if (!db) throw new Error("Firebase غير مهيأ");
  const reference = doc(db, "live_sessions", session.id);
  return runTransaction(db, async (transaction) => {
    const existing = await transaction.get(reference);
    if (existing.exists()) throw new Error("live-session-duplicate");
    transaction.set(reference, { ...session, updated_at: serverTimestamp() });
  });
}

export function subscribeContentStudio(next, error) {
  if (!db) {
    error(new Error("firebase-not-configured"));
    return () => {};
  }
  return onSnapshot(doc(db, "content_studio", "current"), (snapshot) => next(snapshot.data() ?? {}), error);
}

export function subscribeStudioReviews(field, value, next, error) {
  if (!db) {
    error(new Error("firebase-not-configured"));
    return () => {};
  }
  const ref = query(collection(db, "content_studio_reviews"), where(field, "==", value));
  return onSnapshot(ref, (snapshot) => {
    next(snapshot.docs.map((row) => ({ ...row.data(), id: row.id }))
      .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0)));
  }, error);
}

export function saveStudioReview({ batchId, index, idea, example, evidence }, decision, hookRating, note) {
  if (decision && !Object.hasOwn(feedbackLabels, decision)) throw new Error("invalid-studio-review");
  const ref = doc(db, "content_studio_reviews", `${batchId}-${index}`);
  const review = { decision, hookRating, note: note.trim(), updatedAt: serverTimestamp() };
  const plan = { hook: idea.hooks[0], plan: filmingPlan(idea, example) };
  return runTransaction(db, async (transaction) => {
    if ((await transaction.get(ref)).exists()) {
      transaction.update(ref, { ...review, ...(decision === "approved" && plan) });
    } else {
      transaction.set(ref, { batchId, index, title: idea.title, reason: idea.reason, evidence, ...review, ...plan });
    }
  });
}

export function saveApprovedStudioIdea(entry) {
  if (!db) throw new Error("firebase-not-configured");
  const ref = doc(db, "content_studio_reviews", `${entry.batchId}-0`);
  // The form keeps the same random ID when retrying identical input.
  // Merge preserves any work on that record and avoids a Firestore read.
  return setDoc(ref, { ...entry, updatedAt: serverTimestamp() }, { merge: true });
}

export function updateStudioReview(id, decision, hookRating, note) {
  return updateDoc(doc(db, "content_studio_reviews", id), { decision, hookRating, note: note.trim(), updatedAt: serverTimestamp() });
}

export function saveStudioWork(id, work, expected) {
  const ref = doc(db, "content_studio_reviews", id);
  return runTransaction(db, async (transaction) => {
    const review = (await transaction.get(ref)).data();
    if (review?.decision !== "approved") throw new Error("studio-not-approved");
    const current = review.work ?? {};
    if (Object.keys(work).some((key) => !sameStudioWorkValue(current[key], expected[key]))
      || (work.script && current.pinnedHook !== work.script.basedOn)) {
      throw new Error("studio-work-conflict");
    }
    transaction.update(ref, { work: { ...current, ...work } });
  });
}

function sameStudioWorkValue(current, expected) {
  if (current == null || expected == null) return current == null && expected == null;
  if (typeof current !== "object" || typeof expected !== "object") return current === expected;
  return Object.keys(current).length === Object.keys(expected).length
    && Object.keys(current).every((key) => current[key] === expected[key]);
}
