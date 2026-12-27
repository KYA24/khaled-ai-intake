import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BriefcaseBusiness, CalendarDays, Check, Sparkles } from "lucide-react";
import {
  ensureWeeklyHelpSettings,
  saveWeeklyHelpSettings,
  saveWeeklyPlan,
  saveWeeklySelections,
  subscribeWeeklyHelpSettings,
  subscribeWeeklyPlans,
} from "./firebase";
import {
  DEFAULT_WEEKLY_CAPACITY,
  buildWeeklyRecommendation,
  completedCount,
  defaultFreeConsultation,
  helpedHistory,
  personKey,
  totalCapacity,
  weeklyRange,
} from "./weeklyPlanning";

const laneLabels = { short_session: "جلسة قصيرة", deep_session: "جلسة عميقة", service: "خدمة مدفوعة" };
const capacityOptions = { short_session: [0, 1, 2, 3, 4, 5], deep_session: [0, 1, 2, 3], service: [0, 1, 2] };
const stateLabels = { selected: "جاهز للتواصل", completed: "تمت مساعدته" };
const serviceStages = {
  candidate: "مرشح فقط",
  contacted: "تم التواصل",
  qualified: "تم فهم الاحتياج",
  agreed_priced: "تم الاتفاق والتسعير",
  started: "بدأ التنفيذ",
};

function displayName(row) {
  return row?.full_name || `${row?.first_name || ""} ${row?.last_name || ""}`.trim() || "بدون اسم";
}

function formatDate(row) {
  const date = row?.submitted_at?.toDate?.();
  if (!date) return "تاريخ غير متاح";
  return new Intl.DateTimeFormat("ar-SA", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function formatIsoDate(value) {
  if (!value) return "غير محدد";
  return new Intl.DateTimeFormat("ar-SA", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value}T12:00:00+03:00`));
}

function capacityLabel(value, singular, dual, plural) {
  if (value === 0) return `0 ${plural}`;
  if (value === 1) return singular;
  if (value === 2) return dual;
  return `${value} ${plural}`;
}

function SelectionCard({ candidate, selection, onOpen, onStateChange, busy }) {
  const row = candidate.row;
  const lane = selection?.lane || candidate.lane;
  const state = selection?.state || (candidate.clear ? "selected" : "waiting");
  const completedOn = selection?.completed_at ? formatIsoDate(selection.completed_at.slice(0, 10)) : "";
  const previousHelp = candidate.priorHelp?.lastDate ? `سبق مساعدته · ${formatIsoDate(candidate.priorHelp.lastDate)}` : candidate.servedBefore ? "سبق مساعدته" : "أول مرة";
  return (
    <article className={`weekly-candidate ${state}`}>
      <button type="button" className="weekly-candidate-main" onClick={() => onOpen(row)}>
        <span className="weekly-avatar">{displayName(row).slice(0, 1)}</span>
        <span className="weekly-candidate-copy">
          <span className="weekly-candidate-title"><b>{displayName(row)}</b><em>{laneLabels[lane]}</em></span>
          <span className="weekly-problem">{candidate.needSummary || "يحتاج مراجعة الطلب"}</span>
          <span className="weekly-meta">{candidate.reasons.find((reason) => reason.startsWith("بانتظار")) || formatDate(row)} · {previousHelp}</span>
        </span>
        <ArrowLeft size={17} />
      </button>
      <div className="weekly-reasons">
        {candidate.reasons.filter((reason) => !reason.startsWith("بانتظار") && !reason.includes("مساعدته")).slice(0, 2).map((reason) => <span key={reason}>{reason}</span>)}
      </div>
      <div className="weekly-card-actions">
        {lane === "service" ? (
          <label>
            <span>مرحلة الخدمة</span>
            <select value={selection?.service_stage || "candidate"} disabled={busy} onChange={(event) => onStateChange(row, lane, event.target.value === "started" ? "completed" : "selected", event.target.value)}>
              {Object.entries(serviceStages).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        ) : (
          <label>
            <span>الإجراء المقترح</span>
            <select value={state} disabled={busy} onChange={(event) => onStateChange(row, lane, event.target.value, null)}>
              {Object.entries(stateLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        )}
        <span className={`weekly-state ${state}`}>{state === "completed" ? <Check size={14} /> : lane === "service" ? <BriefcaseBusiness size={14} /> : null}{stateLabels[state]}{completedOn ? ` · ${completedOn}` : ""}</span>
      </div>
    </article>
  );
}

export default function WeeklySupportSection({ rows, onOpen }) {
  const range = useMemo(() => weeklyRange(), []);
  const defaultSettings = useMemo(() => defaultFreeConsultation(), []);
  const [plans, setPlans] = useState([]);
  const [settings, setSettings] = useState(undefined);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => subscribeWeeklyPlans(setPlans, () => setMessage("تعذر تحميل تخطيط الأسابيع")), []);
  useEffect(() => subscribeWeeklyHelpSettings(setSettings, () => setMessage("تعذر تحميل إعداد الاستشارات")), []);
  useEffect(() => {
    if (settings !== null) return;
    ensureWeeklyHelpSettings(defaultSettings).catch(() => setMessage("تعذر تهيئة إعداد الاستشارات"));
  }, [settings, defaultSettings]);

  const plan = plans.find((item) => item.id === range.key);
  const capacity = { ...DEFAULT_WEEKLY_CAPACITY, ...(plan?.capacity || {}) };
  const selections = plan?.selections || [];
  const rowsById = useMemo(() => new Map(rows.map((row) => [row.id, row])), [rows]);
  const recommendation = useMemo(() => buildWeeklyRecommendation(rows, plans, capacity), [rows, plans, capacity.short_session, capacity.deep_session, capacity.service]);
  const persistedCards = selections.map((selection) => {
    const row = rowsById.get(selection.request_id);
    if (!row) return null;
    const candidate = [...recommendation.thisWeek, ...recommendation.nextWeek, ...recommendation.waiting].find((item) => item.row.id === row.id) || { row, lane: selection.lane, clear: true, servedBefore: false, reasons: [] };
    return { candidate, selection };
  }).filter(Boolean);
  const currentCards = persistedCards.filter(({ selection }) => selection.state === "selected");
  const selectedIds = new Set(selections.map((selection) => selection.request_id));
  const recommendedPool = recommendation.thisWeek;
  const recommendedFill = [];
  for (const lane of ["short_session", "deep_session", "service"]) {
    const used = persistedCards.filter(({ candidate, selection }) => candidate.lane === lane && ["selected", "completed"].includes(selection.state)).length;
    recommendedFill.push(...recommendedPool.filter((candidate) => candidate.lane === lane && !selectedIds.has(candidate.row.id)).slice(0, Math.max(0, capacity[lane] - used)).map((candidate) => ({ candidate, selection: null })));
  }
  const cardsThisWeek = [...currentCards, ...recommendedFill];
  const finished = completedCount(plan);
  const limit = totalCapacity(capacity);
  const remaining = Math.max(0, limit - finished);
  const percent = limit ? Math.min(100, Math.round((finished / limit) * 100)) : 0;
  const activeSettings = settings || defaultSettings;
  const trialExpired = new Date(`${activeSettings.free_trial_ends_on}T23:59:59+03:00`).getTime() < Date.now();
  const history = plans.filter((item) => item.id !== range.key).sort((a, b) => b.id.localeCompare(a.id)).slice(0, 4);
  const serviceCandidate = cardsThisWeek.find(({ candidate }) => candidate.lane === "service");
  const helped = helpedHistory(rows, plans);
  const helpCounts = helped.reduce((map, item) => {
    const key = personKey(item.row) || item.request_id;
    map.set(key, (map.get(key) || 0) + 1);
    return map;
  }, new Map());

  const saveCapacity = async (lane, value) => {
    setBusy(true); setMessage("");
    try {
      await saveWeeklyPlan(range.key, { week_start: range.start, week_end: range.end, capacity: { ...capacity, [lane]: Number(value) } });
    } catch { setMessage("تعذر حفظ السعة الأسبوعية"); } finally { setBusy(false); }
  };

  const adoptRecommendation = async () => {
    const now = new Date().toISOString();
    const selected = cardsThisWeek.filter(({ candidate }) => !selections.some((item) => item.request_id === candidate.row.id)).map(({ candidate }) => ({
      request_id: candidate.row.id,
      lane: candidate.lane,
      state: "selected",
      service_stage: candidate.lane === "service" ? "candidate" : null,
      selected_at: now,
      completed_at: null,
    }));
    setBusy(true); setMessage("");
    try { await saveWeeklySelections(range.key, range, [...selections, ...selected]); setMessage("تم اعتماد اقتراح الأسبوع"); }
    catch { setMessage("تعذر اعتماد اقتراح الأسبوع"); }
    finally { setBusy(false); }
  };

  const updateSelection = async (row, lane, state, serviceStage) => {
    const existing = selections.find((item) => item.request_id === row.id);
    const now = new Date().toISOString();
    const entry = {
      request_id: row.id,
      lane,
      state,
      service_stage: lane === "service" ? (serviceStage || existing?.service_stage || "candidate") : null,
      selected_at: existing?.selected_at || now,
      completed_at: state === "completed" ? (existing?.completed_at || now) : null,
    };
    const next = existing ? selections.map((item) => item.request_id === row.id ? entry : item) : [...selections, entry];
    setBusy(true); setMessage("");
    try { await saveWeeklySelections(range.key, range, next); }
    catch { setMessage("تعذر تحديث قرار هذا الطلب"); }
    finally { setBusy(false); }
  };

  const toggleFreeMode = async () => {
    setBusy(true); setMessage("");
    try { await saveWeeklyHelpSettings({ ...activeSettings, free_mode: !activeSettings.free_mode }); }
    catch { setMessage("تعذر تحديث وضع الاستشارات المجانية"); }
    finally { setBusy(false); }
  };

  return (
    <section className="weekly-support" aria-labelledby="weekly-support-title">
      <header className="weekly-support-head">
        <div><p className="admin-kicker">قرار الأسبوع</p><h2 id="weekly-support-title">مين تبي تساعد هذا الأسبوع؟</h2><span>من {formatIsoDate(range.start)} إلى {formatIsoDate(range.end)}</span></div>
        <div className="weekly-answer-strip">
          <span><b>{cardsThisWeek.length}</b> هذا الأسبوع</span><span><b>{finished}</b> تم</span><span><b>{remaining}</b> باقي</span><strong className={finished >= limit && limit ? "reached" : ""}>{limit ? (finished >= limit ? "وصلت للحد" : "الحد لم يكتمل") : "لا توجد سعة محددة"}</strong>
        </div>
      </header>

      {message && <p className="weekly-message" role="status">{message}</p>}
      {trialExpired && activeSettings.free_mode && <div className="weekly-expired">انتهت فترة الاستشارات المجانية — راجع نموذج التسعير قبل قبول جلسات جديدة.</div>}

      <div className="weekly-layout">
        <aside className="weekly-planner">
          <div className="weekly-column-title"><CalendarDays size={18} /><div><h3>تخطيط الأسبوع</h3><p>حدد قدرتك الواقعية قبل اختيار الطلبات.</p></div></div>
          <div className="capacity-controls">
            {[
              ["short_session", "كم جلسة قصيرة تبي تقدم هذا الأسبوع؟"],
              ["deep_session", "كم جلسة عميقة تبي تقدم هذا الأسبوع؟"],
              ["service", "كم خدمة/مشروع مدفوع تبي تبدأ هذا الأسبوع؟"],
            ].map(([lane, label]) => <fieldset key={lane}><legend>{label}</legend><div>{capacityOptions[lane].map((value) => <button type="button" key={value} className={capacity[lane] === value ? "active" : ""} disabled={busy} onClick={() => saveCapacity(lane, value)}>{value}</button>)}</div></fieldset>)}
          </div>
          <div className="capacity-summary"><h4>قدرتك هذا الأسبوع</h4><p>{capacityLabel(capacity.short_session, "جلسة قصيرة واحدة", "جلستان قصيرتان", "جلسات قصيرة")} · {capacityLabel(capacity.deep_session, "جلسة عميقة واحدة", "جلستان عميقتان", "جلسات عميقة")} · {capacityLabel(capacity.service, "خدمة جديدة واحدة", "خدمتان جديدتان", "خدمات جديدة")}</p><div className="weekly-progress"><i style={{ width: `${percent}%` }} /></div><strong>{finished} من {limit} تمت مساعدتهم فعليًا هذا الأسبوع</strong></div>
          <div className="free-mode-box"><div><span>مرحلة الاستشارات المجانية التجريبية</span><small>تنتهي في {formatIsoDate(activeSettings.free_trial_ends_on)}</small></div><button type="button" className={activeSettings.free_mode ? "on" : ""} aria-pressed={activeSettings.free_mode} disabled={busy} onClick={toggleFreeMode}><i />{activeSettings.free_mode ? "ON" : "OFF"}</button></div>
          {history.length > 0 && <div className="weekly-history"><h4>آخر الأسابيع</h4>{history.map((item) => <span key={item.id}><b>{formatIsoDate(item.week_start || item.id)}</b><em>{completedCount(item)} تمت مساعدتهم</em></span>)}</div>}
        </aside>

        <div className="weekly-candidates">
          <div className="weekly-column-title"><Sparkles size={18} /><div><h3>المرشحون لهذا الأسبوع</h3><p>ترتيب مبني فقط على المعلومات المتاحة في الطلبات.</p></div></div>
          <section className="weekly-recommendation"><div><h4>اقتراح هذا الأسبوع</h4><p>{cardsThisWeek.length ? cardsThisWeek.map(({ candidate }) => `${displayName(candidate.row)} — ${laneLabels[candidate.lane]}`).join(" · ") : "لا توجد طلبات واضحة تناسب السعة المحددة حاليًا."}</p></div>{cardsThisWeek.some(({ candidate }) => !selectedIds.has(candidate.row.id)) && <button type="button" disabled={busy} onClick={adoptRecommendation}>اعتماد الاقتراح</button>}</section>
          <div className="weekly-card-list">{cardsThisWeek.map(({ candidate, selection }) => <SelectionCard key={candidate.row.id} candidate={candidate} selection={selection} onOpen={onOpen} onStateChange={updateSelection} busy={busy} />)}</div>

          <section className="helped-people"><div className="helped-people-title"><Check size={16} /><div><h4>تمت مساعدتهم</h4><p>سجل واضح يبقى محفوظًا للمتابعة.</p></div></div>{helped.length ? <div className="helped-people-list">{helped.slice(0, 8).map((item, index) => { const key = personKey(item.row) || item.request_id; const count = helpCounts.get(key) || 1; return <button type="button" key={`${item.week}-${item.request_id}-${index}`} onClick={() => onOpen(item.row)}><span><b>{displayName(item.row)}</b><small>{laneLabels[item.lane] || "مساعدة"}</small></span><span><strong>✓ {formatIsoDate(String(item.completed_at).slice(0, 10))}</strong>{count > 1 && <em>المرة {count}</em>}</span></button>; })}</div> : <p className="helped-empty">عند إنهاء أول مساعدة ستظهر هنا بتاريخها.</p>}</section>
          <div className="paid-service-insight"><BriefcaseBusiness size={18} /><div><b>هل يوجد طلب خدمة يستحق المتابعة؟</b><p>{serviceCandidate ? `${displayName(serviceCandidate.candidate.row)} مرشح لهذا الأسبوع، لكنه يحتاج التواصل وفهم الاحتياج والاتفاق والتسعير قبل اعتباره مشروعًا مؤكدًا.` : "لا يوجد ضمن سعة هذا الأسبوع طلب خدمة واضح بما يكفي للترشيح."}</p></div></div>
        </div>
      </div>
    </section>
  );
}
