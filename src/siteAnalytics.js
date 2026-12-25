const storageKey = 'khaled-site-session';
const ttl = 30 * 60 * 1000;
let session;

function visitSession() {
  const now = Date.now();
  if (!session) {
    try { session = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
  }
  const fresh = !session || now - session.last >= ttl;
  if (fresh) session = { id: crypto.randomUUID().replaceAll('-', ''), last: now };
  session.last = now;
  try { sessionStorage.setItem(storageKey, JSON.stringify(session)); } catch {}
  return { id: session.id, fresh };
}

function record(event, id) {
  const project = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const key = import.meta.env.VITE_FIREBASE_API_KEY;
  if (!import.meta.env.PROD || project !== 'khaled-ai-intake' || !key) return;
  const db = `projects/${project}/databases/(default)`;
  fetch(`https://firestore.googleapis.com/v1/${db}/documents:commit?key=${encodeURIComponent(key)}`, {
    method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ writes: [{
      update: { name: `${db}/documents/site_activity/${event === 'site_visit' ? id : crypto.randomUUID().replaceAll('-', '')}`, fields: {
        event_name: { stringValue: event }, session_id: { stringValue: id },
      }},
      currentDocument: { exists: false },
      updateTransforms: [{ fieldPath: 'created_at', setToServerValue: 'REQUEST_TIME' }],
    }] }),
  }).catch(() => {});
}

export function trackSite(event) {
  if (!import.meta.env.PROD) return;
  try {
    const { id, fresh } = visitSession();
    if (fresh) record('site_visit', id);
    if (event !== 'site_visit') record(event, id);
  } catch { /* Metrics must never interrupt visits, downloads, or submissions. */ }
}
