import assert from "node:assert/strict";

const PROJECT_ID = "demo-khaled-ai-intake-qa";
const AUTH_BASE = "http://127.0.0.1:9099";
const FIRESTORE_BASE = "http://127.0.0.1:8080";
const QA_EMAIL = "antigravity-qa@khaled-ai-intake.local";
const QA_DISPLAY_NAME = "Antigravity QA";
const QA_UID = "antigravity-qa-user";

async function req(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(10000),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`${options.method || "GET"} ${url} -> ${res.status}: ${text}`);
  }
  return text ? JSON.parse(text) : null;
}

async function seedAuth() {
  await req(`${AUTH_BASE}/emulator/v1/projects/${PROJECT_ID}/accounts`, {
    method: "DELETE",
  });

  // Create verified Google-provider account in the Auth Emulator so signInWithPopup shows "Antigravity QA".
  await req(`${AUTH_BASE}/identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:batchCreate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer owner",
    },
    body: JSON.stringify({
      users: [
        {
          localId: QA_UID,
          email: QA_EMAIL,
          emailVerified: true,
          displayName: QA_DISPLAY_NAME,
          providerUserInfo: [
            {
              providerId: "google.com",
              rawId: "qa-google-sub-001",
              email: QA_EMAIL,
              displayName: QA_DISPLAY_NAME,
            },
          ],
        },
      ],
    }),
  });
  console.log(`Seeded Auth Emulator user: ${QA_DISPLAY_NAME} <${QA_EMAIL}>`);
}

function toValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === "boolean") return { booleanValue: value };
  if (typeof value === "number") {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toValue) } };
  if (typeof value === "object") {
    const fields = {};
    for (const [k, v] of Object.entries(value)) fields[k] = toValue(v);
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

async function putDoc(path, data) {
  const fields = {};
  for (const [k, v] of Object.entries(data)) fields[k] = toValue(v);
  await req(
    `${FIRESTORE_BASE}/v1/projects/${PROJECT_ID}/databases/(default)/documents/${path}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer owner",
      },
      body: JSON.stringify({ fields }),
    },
  );
}

async function seedFirestore() {
  await req(
    `${FIRESTORE_BASE}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`,
    { method: "DELETE" },
  );

  const now = new Date();
  const hourAgo = new Date(now.getTime() - 3600_000);
  const dayAgo = new Date(now.getTime() - 86400_000);

  await putDoc("intake_submissions/qa-req-001", {
    intake_format: "skills_site_v1",
    full_name: "سارة العتيبي (بيانات وهمية QA)",
    phone: "+966500000101",
    service_type: "short_session",
    service_kind: "consultation",
    request_area: "الذكاء الاصطناعي والأتمتة",
    request_priority: "normal",
    request_description: "طلب تجريبي وهمي في بيئة Antigravity QA المعزولة للتحقق من عرض الطلبات.",
    status: "new",
    submitted_at: hourAgo,
  });

  await putDoc("intake_submissions/qa-req-002", {
    intake_format: "skills_site_v1",
    full_name: "عبدالله الحربي (بيانات وهمية QA)",
    phone: "+966500000102",
    service_type: "service",
    service_kind: "website",
    request_area: "بناء المواقع والواجهات",
    request_priority: "urgent",
    request_description: "نموذج طلب وهمي ثاني لاختبار التصفية والتفاصيل بدون أي تأثير على الإنتاج.",
    status: "reviewed",
    submitted_at: dayAgo,
  });

  const sessionId = "qa_session_isolated_0000000001";
  for (const [idx, eventName] of [
    "site_visit",
    "site_home",
    "site_library",
    "site_request_open",
  ].entries()) {
    await putDoc(`analytics_events/${sessionId}_${eventName}`, {
      event_name: eventName,
      session_id: sessionId,
      customer_type: null,
      service_type: null,
      form_step: null,
      source: "direct",
      created_at: new Date(hourAgo.getTime() + idx * 60_000),
    });
  }

  await putDoc("ai_usage_events/qa-ai-001", {
    provider: "qa-mock",
    model: "demo-local-model",
    feature: "whatsapp-draft",
    request_id: "qa-req-001",
    status: "success",
    created_at: hourAgo,
  });

  await putDoc("live_sessions/2026-12-20_qa", {
    id: "2026-12-20_qa",
    date: "2026-12-20",
    title: "بث تجريبي وهمي (Antigravity QA)",
    platform: "tiktok",
    duration_minutes: 45,
    viewers_peak: 120,
    total_views: 980,
    new_followers: 18,
    notes: "بيانات وهمية معزولة لاختبار شاشة تقارير البث.",
    updated_at: dayAgo,
  });

  await putDoc("content_studio/current", {});

  const seedBatchId = "11111111-1111-4111-8111-111111111111";
  await putDoc(`content_studio_reviews/${seedBatchId}-0`, {
    batchId: seedBatchId,
    index: 0,
    decision: "approved",
    hookRating: "",
    note: "فكرة وهمية مهيأة مسبقًا في بيئة QA.",
    title: "فكرة تجريبية مسبقة في الاستوديو (QA)",
    reason: "مثال وهمي للتحقق من قائمة المحتوى الجاي.",
    hook: "كيف تختصر وقتك اليومي بأداة ذكاء اصطناعي بسيطة؟",
    plan: "مقدمة سريعة ثم تطبيق عملي مختصر ثم دعوة للتجربة.",
    evidence: [],
    updatedAt: dayAgo,
  });

  console.log(`Seeded Firestore Emulator dummy data for project=${PROJECT_ID}`);
}

assert(PROJECT_ID.startsWith("demo-"), "QA seed must only run against a demo-* emulator project");
await seedAuth();
await seedFirestore();
