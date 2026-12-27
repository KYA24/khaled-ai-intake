export const journeyStages = [
  ["form_view", "دخول النموذج"],
  ["customer_type_selected", "من أنت؟"],
  ["service_type_selected", "وش تحتاج؟"],
  ["description_mode_selected", "كيف تبي ترفع طلبك؟"],
  ["contact_step_reached", "كيف نتواصل معك؟"],
  ["generate_lead", "تأكيد إرسال الطلب"],
];

export const siteStages = [
  ["site_request_open", "فتح صفحة طلب خدمة"],
  ["site_request_type", "اختيار استشارة أو خدمة"],
  ["site_request_scope", "اختيار المجال أو نوع الخدمة"],
  ["site_request_attempt", "محاولة إرسال طلب صالح"],
  ["site_request_sent", "تأكيد وصول الطلب"],
];

export const siteBrowseStages = [
  ["site_home", "الصفحة الرئيسية"],
  ["site_library", "مكتبة المهارات"],
  ["site_skill_detail", "صفحة تفاصيل المهارة"],
  ["site_skill_download", "ضغط تنزيل المهارة"],
  ["site_testimonials", "ضغط تجارب العملاء"],
  ["site_request_details", "بدء تعبئة تفاصيل الطلب"],
];

export function summarizeJourney(events, { cutoff = 0, source = "all", customer = "all", service = "all", currentSite = false } = {}) {
  const bySession = new Map();
  for (const event of events) {
    if (!event.session_id || currentSite !== event.event_name?.startsWith("site_")) continue;
    const time = event.created_at?.toMillis?.() || 0;
    if (!bySession.has(event.session_id)) bySession.set(event.session_id, []);
    bySession.get(event.session_id).push({ event, time });
  }

  const rows = [];
  const sessions = [];
  for (const history of bySession.values()) {
    history.sort((a,b) => b.time - a.time);
    const latest = (field) => history.find(({event}) => event[field])?.event[field];
    const submitted = history.find(({event}) => event.event_name === (currentSite ? "site_request_sent" : "generate_lead"))?.event;
    if ((source !== "all" && latest("source") !== source)
      || (customer !== "all" && (submitted?.customer_type || latest("customer_type")) !== customer)
      || (service !== "all" && (submitted?.service_type || latest("service_type")) !== service)) continue;

    const steps = new Map();
    for (const {event, time} of history) {
      if (time >= cutoff && !steps.has(event.event_name)) steps.set(event.event_name, event);
    }
    if (!steps.size) continue;
    sessions.push(steps);
    rows.push(...steps.values());
  }
  const count = (name) => sessions.filter((steps) => steps.has(name)).length;
  const stages = (currentSite ? siteStages : journeyStages).map(([name, label], index) => {
    // The upload-mode question was added later, so use service as the
    // denominator for contact to include journeys recorded before that question.
    const previous = name === "contact_step_reached" ? "service_type_selected" : (currentSite ? siteStages : journeyStages)[index - 1]?.[0];
    const total = previous ? count(previous) : 0;
    const continued = previous ? sessions.filter((steps) => steps.has(previous) && steps.has(name)).length : 0;
    return { name, label, value: count(name), rate: total ? Math.round(100 * continued / total) : null };
  });
  const entry = currentSite ? "site_visit" : "form_view";
  const lead = currentSite ? "site_request_sent" : "generate_lead";
  const views = count(entry);
  const converted = sessions.filter((steps) => steps.has(entry) && steps.has(lead)).length;
  return { rows, stages, sessions: sessions.length, views, contact: count("contact_step_reached"),
    leads: count(lead), browse: currentSite ? siteBrowseStages.map(([name,label]) => ({name,label,value:count(name)})) : [], startedDescription: count("request_started"),
    conversion: views ? Math.round(100 * converted / views) : null };
}
