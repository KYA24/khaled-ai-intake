const key = 'khaled-journey-v1';
let session;
const pending = new Set();

function getSession() {
  const now = Date.now();
  if (!session) {
    try { session = JSON.parse(sessionStorage.getItem(key)); } catch {}
  }
  if (!session || now - session.last >= 30 * 60 * 1000) {
    const explicit = new URLSearchParams(location.search).get('source')?.toLowerCase();
    let source = 'direct';
    if (explicit) source = ['tiktok','linkedin','live','direct','referral'].includes(explicit) ? explicit : 'other';
    else if (document.referrer) {
      const host = new URL(document.referrer).hostname;
      if (host !== location.hostname) source = host.includes('tiktok') ? 'tiktok' : host.includes('linkedin') ? 'linkedin' : 'referral';
    }
    session = { id: crypto.randomUUID().replaceAll('-', ''), last: now, source, sent: [] };
  }
  session.last = now;
  save(session);
  return session;
}

function save(current) {
  if (current !== session) return;
  try { sessionStorage.setItem(key, JSON.stringify(current)); } catch {}
}

export async function trackSite(event, kind) {
  try {
    const project = import.meta.env.VITE_FIREBASE_PROJECT_ID;
    const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
    if (!import.meta.env.PROD || project !== 'khaled-ai-intake' || !apiKey) return;
    const current = getSession();
    const id = current.id + '_' + event;
    if (current.sent.includes(event) || pending.has(id)) return;
    pending.add(id);
    try {
      const value = (v) => v ? { stringValue: v } : { nullValue: null };
      const db = `projects/${project}/databases/(default)`;
      const response = await fetch(`https://firestore.googleapis.com/v1/${db}/documents:commit?key=${encodeURIComponent(apiKey)}`, {
        method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ writes: [{
          update: { name: `${db}/documents/analytics_events/${id}`, fields: {
            event_name: value(event), session_id: value(current.id), source: value(current.source),
            customer_type: value(null), form_step: value(null),
            service_type: value(kind === 'consultation' ? 'short_session' : kind === 'service' ? 'service' : null),
          }},
          currentDocument: { exists: false },
          updateTransforms: [{ fieldPath: 'created_at', setToServerValue: 'REQUEST_TIME' }],
        }] }),
      });
      const result = await response.json();
      if (response.ok && result.commitTime || result.error?.status === 'ALREADY_EXISTS') {
        current.sent.push(event);
        save(current);
      }
    } finally { pending.delete(id); }
  } catch { /* Analytics must not interrupt any user action. */ }
}
