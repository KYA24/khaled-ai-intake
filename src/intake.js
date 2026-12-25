export const requestAreas = ['الأدوات الرقمية', 'الذكاء الاصطناعي والأتمتة', 'المنصات والواجهات', 'المحتوى والعروض', 'أخرى'];

export const services = [
  { id: 'consultation', title: 'استشارة', hint: 'مناقشة فكرة أو الحصول على توجيه.', prompt: 'وش الموضوع اللي حاب تناقشه؟' },
  { id: 'guide', title: 'إعداد دليل', hint: 'دليل مصوّر لأداة أو نظام.', prompt: 'وش النظام أو الأداة؟ ومن بيستخدم الدليل؟' },
  { id: 'design', title: 'تصميم وتنظيم', hint: 'تصميم محتوى أو ترتيب مادة موجودة.', prompt: 'وش المحتوى اللي تبغى تصممه أو ترتّبه؟' },
];

export function buildRequest(service, form) {
  const value = (name) => String(form.get(name) ?? '').trim();
  const name = value('name');
  const phone = value('phone')
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x6f0))
    .replace(/[\s().-]/g, '');
  const description = value('description');
  if (name.length < 2 || name.length > 120) throw new Error('اكتب اسمك بحرفين على الأقل.');
  if (!/^\+?[0-9]{9,15}$/.test(phone)) throw new Error('اكتب رقم تواصل صحيح من ٩ إلى ١٥ رقمًا.');
  if (!description || description.length > 5000) throw new Error('اكتب وصفًا للطلب لا يتجاوز ٥٠٠٠ حرف.');

  return {
    intake_format: 'skills_site_v1',
    full_name: name,
    phone,
    service_type: service.id === 'consultation' ? 'short_session' : 'service',
    service_kind: service.id,
    request_area: value('area'),
    request_priority: value('priority') === 'عاجل' ? 'urgent' : 'normal',
    request_description: description,
    status: 'new',
  };
}

export async function submitRequest(payload, id) {
  const project = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  const key = import.meta.env.VITE_FIREBASE_API_KEY;
  const emulator = import.meta.env.DEV && import.meta.env.VITE_INTAKE_EMULATOR_URL;
  // Emulator builds run only against an isolated local demo project.
  const firestore = emulator && /^http:\/\/127\.0\.0\.1:\d+$/.test(emulator) && project?.startsWith('demo-')
    ? emulator
    : !emulator && project === 'khaled-ai-intake' && key ? 'https://firestore.googleapis.com' : null;
  if (!firestore) throw new Error('intake-not-configured');

  const database = `projects/${project}/databases/(default)`;
  const endpoint = `${firestore}/v1/${database}/documents:commit${emulator ? '' : `?key=${encodeURIComponent(key)}`}`;
  const fields = Object.fromEntries(Object.entries(payload).map(([name, value]) => [name, { stringValue: value }]));
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ writes: [{
      update: { name: `${database}/documents/intake_submissions/${id}`, fields },
      currentDocument: { exists: false },
      updateTransforms: [{ fieldPath: 'submitted_at', setToServerValue: 'REQUEST_TIME' }],
    }] }),
  });
  const result = await response.json();
  // Reusing the same random ID for the same payload makes an ambiguous retry create-only.
  if (result.error?.status === 'ALREADY_EXISTS') return;
  if (!response.ok || !result.commitTime || result.writeResults?.length !== 1) throw new Error('intake-not-confirmed');
}
