export const DEFAULT_WEEKLY_CAPACITY = Object.freeze({
  short_session: 2,
  deep_session: 1,
  service: 0,
});

const DAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function riyadhParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Riyadh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(date);
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
}

function isoDateFromUtc(date) {
  return date.toISOString().slice(0, 10);
}

export function weeklyRange(date = new Date()) {
  const parts = riyadhParts(date);
  const local = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
  const start = new Date(local);
  start.setUTCDate(local.getUTCDate() - DAY_INDEX[parts.weekday]);
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);
  return { key: isoDateFromUtc(start), start: isoDateFromUtc(start), end: isoDateFromUtc(end) };
}

export function defaultFreeConsultation(date = new Date()) {
  const parts = riyadhParts(date);
  const start = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 14);
  return { free_mode: true, free_trial_started_on: isoDateFromUtc(start), free_trial_ends_on: isoDateFromUtc(end) };
}

export function rawDescription(row) {
  return String(row?.request_description || row?.ai_need || "").trim();
}

export function personKey(row) {
  const phone = String(row?.phone || "").replace(/\D/g, "");
  if (phone.length >= 9) return `p:${phone.slice(-9)}`;
  const email = String(row?.email || "").trim().toLowerCase();
  return email.includes("@") ? `e:${email}` : "";
}

export function submissionDate(row) {
  if (row?.submitted_at?.toDate) return row.submitted_at.toDate();
  if (typeof row?.submitted_at?.seconds === "number") return new Date(row.submitted_at.seconds * 1000);
  const parsed = new Date(row?.submitted_at || 0);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function isDelivered(row) {
  return ["reviewed", "approved", "consultation_delivered"].includes(row?.status);
}

function servedPeople(rows, plans) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const people = new Map();
  rows.filter(isDelivered).forEach((row) => {
    const key = personKey(row);
    if (key) people.set(key, { count: 1, lastDate: "", verifiedDate: false });
  });
  plans.forEach((plan) => (plan.selections || []).forEach((selection) => {
    if (selection.state !== "completed" && selection.service_stage !== "started") return;
    const row = byId.get(selection.request_id);
    const key = personKey(row);
    if (!key) return;
    const date = String(selection.completed_at || plan.week_start || "").slice(0, 10);
    const current = people.get(key) || { count: 0, lastDate: "", verifiedDate: false };
    people.set(key, { count: current.count + 1, lastDate: date > current.lastDate ? date : current.lastDate, verifiedDate: Boolean(date) });
  }));
  return people;
}

export function helpedHistory(rows, plans) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return plans.flatMap((plan) => (plan.selections || []).filter((selection) => selection.state === "completed" || selection.service_stage === "started").map((selection) => ({
    row: byId.get(selection.request_id),
    request_id: selection.request_id,
    lane: selection.lane,
    completed_at: selection.completed_at || `${plan.week_start || plan.id}T12:00:00+03:00`,
    week: plan.id,
  }))).filter((item) => item.row).sort((a, b) => String(b.completed_at).localeCompare(String(a.completed_at)));
}

export function rankWeeklyCandidates(rows, plans = [], now = new Date()) {
  const served = servedPeople(rows, plans);
  const completedRequests = new Set(plans.flatMap((plan) => (plan.selections || [])
    .filter((selection) => selection.state === "completed" || selection.service_stage === "started")
    .map((selection) => selection.request_id)));
  const ranked = rows.filter((row) => !isDelivered(row) && !completedRequests.has(row.id)).map((row, index) => {
    const description = rawDescription(row);
    const submitted = submissionDate(row);
    const ageDays = submitted ? Math.max(0, Math.floor((now.getTime() - submitted.getTime()) / 86400000)) : 0;
    const review = row.ai_review?.status === "ready" ? row.ai_review : null;
    const clear = Boolean(review && ["high", "medium"].includes(review.signals?.clarity) && review.suggested_type !== "unclear");
    const fit = review?.signals?.fit === "high";
    const caseStudy = review?.signals?.case_study === "high";
    const key = personKey(row);
    const priorHelp = key ? served.get(key) : null;
    const servedBefore = Boolean(priorHelp);
    const reasons = [];
    let score = Math.min(ageDays, 25);
    if (ageDays > 0) reasons.push(`بانتظار ${ageDays} يوم`);
    if (key && !servedBefore) { score += 20; reasons.push("لم تتم مساعدته سابقًا"); }
    if (clear) { score += 20; reasons.push("الاحتياج واضح"); }
    if (fit) { score += 20; reasons.push("متوافق مع تخصصك"); }
    if (caseStudy) { score += 10; reasons.push("قابل للتنفيذ أو التوثيق"); }
    const aiLane = ["short_session", "deep_session", "service"].includes(review?.suggested_type) ? review.suggested_type : null;
    const lane = row.service_type_source === "manual" ? row.service_type : (aiLane || row.service_type);
    return {
      row,
      lane,
      score,
      clear,
      servedBefore,
      priorHelp,
      needSummary: review?.need_summary || description,
      reasons,
      submittedAt: submitted?.getTime() || Number.MAX_SAFE_INTEGER,
      originalIndex: index,
    };
  });

  ranked.sort((a, b) => b.score - a.score || a.submittedAt - b.submittedAt || a.originalIndex - b.originalIndex);
  const seen = new Set();
  return ranked.filter((candidate) => {
    const key = personKey(candidate.row);
    if (!key) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function buildWeeklyRecommendation(rows, plans, capacity = DEFAULT_WEEKLY_CAPACITY, now = new Date()) {
  const ranked = rankWeeklyCandidates(rows, plans, now);
  const ready = ranked.filter((candidate) => candidate.clear);
  const waiting = ranked.filter((candidate) => !candidate.clear);
  const thisWeek = [];
  const nextWeek = [];
  for (const lane of ["short_session", "deep_session", "service"]) {
    const candidates = ready.filter((candidate) => candidate.lane === lane);
    const limit = Number(capacity[lane] || 0);
    thisWeek.push(...candidates.slice(0, limit));
    const overflowStart = limit;
    const overflowLimit = lane === "service" && limit === 0 ? 1 : 2;
    nextWeek.push(...candidates.slice(overflowStart, overflowStart + overflowLimit));
  }
  return { thisWeek, nextWeek, waiting };
}

export function completedCount(plan) {
  return (plan?.selections || []).filter((item) => item.state === "completed" || item.service_stage === "started").length;
}

export function totalCapacity(capacity = DEFAULT_WEEKLY_CAPACITY) {
  return ["short_session", "deep_session", "service"].reduce((sum, key) => sum + Number(capacity[key] || 0), 0);
}
