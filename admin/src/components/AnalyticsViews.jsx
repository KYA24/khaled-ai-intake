import React, { useState } from "react";
import { BarChart3 } from "lucide-react";
import { AdminHeader } from "./AdminHeader";
import { aggregateByDay, focusTimeline } from "../analyticsTimeline";
import { summarizeJourney } from "../journeyAnalytics";

const sourceLabels = {
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  live: "Live",
  direct: "Direct",
  referral: "Referral",
  other: "Other",
};
const currentSiteServiceLabels = { short_session: "استشارة", service: "خدمة" };
const legacyServiceLabels = { short_session: "استشارة قصيرة", deep_session: "استشارة معمقة", service: "خدمة" };
const customerLabels = { individual: "فرد", organization_or_project_owner: "جهة / صاحب مشروع" };

function formatEventTime(timestamp) {
  const date = timestamp?.toDate?.();
  if (!date) return "الآن";
  return new Intl.DateTimeFormat("ar-SA", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function AnalyticsKpi({ label, value }) {
  return (
    <article>
      <small>{label}</small>
      <strong>{value}</strong>
    </article>
  );
}

function breakdown(events, key, labels) {
  const counts = {};
  events.forEach((event) => {
    const value = event[key] || "other";
    counts[value] = (counts[value] || 0) + 1;
  });
  return Object.entries(labels)
    .map(([value, label]) => ({ label, value: counts[value] || 0 }))
    .filter((row) => row.value);
}

function Breakdown({ title, rows }) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  return (
    <article className="analytics-card breakdown">
      <h2>{title}</h2>
      {rows.length ? (
        rows.map((row) => (
          <div key={row.label}>
            <span>
              <b>{row.label}</b>
              <strong>{row.value}</strong>
            </span>
            <i>
              <em style={{ width: `${(row.value / max) * 100}%` }} />
            </i>
          </div>
        ))
      ) : (
        <p className="mini-empty">لا توجد بيانات بعد.</p>
      )}
    </article>
  );
}

function TimelineChart({ days, canExpand, showFull, onToggleFull }) {
  const width = 720, height = 220, top = 18, bottom = 38, side = 52, end = 18;
  const plotHeight = height - top - bottom;
  const plotWidth = width - side - end;
  const x = (index) => side + (days.length > 1 ? (index / (days.length - 1)) * plotWidth : plotWidth / 2);
  const y = (value) => top + plotHeight - (value / days.max) * plotHeight;
  const points = (key) => days.map((day, index) => `${x(index)},${y(day[key])}`).join(" ");
  const area = `${side},${top + plotHeight} ${points("views")} ${side + plotWidth},${top + plotHeight}`;
  const labelIndexes = [...new Set([0, Math.round((days.length - 1) * 0.25), Math.round((days.length - 1) * 0.5), Math.round((days.length - 1) * 0.75), days.length - 1])];
  const yTicks = [1, 0.5, 0];
  const totalViews = days.reduce((sum, day) => sum + day.views, 0);
  const totalLeads = days.reduce((sum, day) => sum + day.leads, 0);
  const rangeLabel = days.length === 1 ? days[0].label : days.length ? `من ${days[0].label} إلى ${days[days.length - 1].label}` : "";
  return (
    <article className="analytics-card timeline-card">
      <header className="chart-heading">
        <div>
          <h2>الزيارات والطلبات</h2>
          <p>اتجاه النشاط · {rangeLabel}</p>
        </div>
        <div className="chart-totals">
          <span><b>{totalViews}</b> زيارة</span>
          <span><b>{totalLeads}</b> طلب</span>
        </div>
      </header>
      <div className="timeline-chart" role="img" aria-label={`مخطط الزيارات والطلبات: ${totalViews} زيارة و${totalLeads} طلب`}>
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
          {yTicks.map((ratio) => {
            const tickY = top + plotHeight * (1 - ratio);
            return (
              <g key={ratio}>
                <line className="chart-gridline" x1={side} x2={width - end} y1={tickY} y2={tickY} />
                <text className="chart-y-label" x={side - 10} y={tickY + 4} textAnchor="end">
                  {Math.round(days.max * ratio).toLocaleString("ar-SA")}
                </text>
              </g>
            );
          })}
          <polygon className="visits-area" points={area} />
          <polyline className="visits-line" points={points("views")} />
          <polyline className="leads-line" points={points("leads")} />
          {days.map((day, index) =>
            day.views || day.leads ? (
              <g key={day.key}>
                {day.views > 0 && <circle className="visits-point" cx={x(index)} cy={y(day.views)} r="3.5"><title>{`${day.label}: ${day.views} زيارة`}</title></circle>}
                {day.leads > 0 && <circle className="leads-point" cx={x(index)} cy={y(day.leads)} r="3.5"><title>{`${day.label}: ${day.leads} طلب`}</title></circle>}
              </g>
            ) : null,
          )}
          {labelIndexes.map((index) => (
            <text key={days[index].key} x={x(index)} y={height - 10} textAnchor={index === 0 ? "start" : index === days.length - 1 ? "end" : "middle"}>
              {days[index].label}
            </text>
          ))}
        </svg>
      </div>
      <footer className="chart-footer">
        <div className="chart-legend">
          <span><i />زيارات</span>
          <span><i className="lead" />طلبات</span>
        </div>
        {canExpand || showFull ? (
          <button type="button" className="timeline-range-toggle" onClick={onToggleFull}>
            {showFull ? "التركيز على النشاط" : "عرض الفترة كاملة"}
          </button>
        ) : null}
      </footer>
    </article>
  );
}

export function AIUsageDashboard({ user, events, error }) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const timeOf = (event) => event.created_at?.toMillis?.() || 0;
  const success = events.filter((event) => (event.status || "success") === "success");
  const today = success.filter((event) => timeOf(event) >= startOfToday);
  const month = success.filter((event) => timeOf(event) >= startOfMonth);
  const last = success.slice(0, 20);
  const model = success.find((event) => event.model)?.model || "luna-bridge";
  const provider = success.find((event) => event.provider)?.provider || "Luna / Workers AI";
  const nextReset = new Intl.DateTimeFormat("ar-SA", { dateStyle: "full" }).format(nextMonth);
  const featureLabel = (feature) =>
    ({ "request-analysis": "تحليل طلب", "whatsapp-draft": "مسودة واتساب", draft: "مسودة" })[feature] || feature || "استخدام";
  return (
    <main className="admin-shell analytics-shell">
      <AdminHeader user={user} />
      <section className="analytics-heading ws-animate-in">
        <div>
          <p className="admin-kicker">AI Usage</p>
          <h1>استخدام الذكاء</h1>
          <p>تتبع داخلي لمرات تحليل الطلبات أو توليد المسودات داخل هذا التطبيق، ويعرض المزوّد الفعلي من أحدث سجل.</p>
        </div>
      </section>
      {error && <div className="submit-error">تعذر تحميل استخدام الذكاء: {error}</div>}
      <section className="analytics-kpis ws-stagger">
        <AnalyticsKpi label="اليوم" value={today.length} />
        <AnalyticsKpi label="هذا الشهر" value={month.length} />
        <AnalyticsKpi label="كل المسجل" value={success.length} />
        <AnalyticsKpi label="النموذج" value={model.split("/").pop()} />
        <AnalyticsKpi label="المزود الفعلي" value={provider} />
        <AnalyticsKpi label="تجدد العداد الشهري" value={nextReset} />
      </section>
      <section className="analytics-grid">
        <article className="analytics-card">
          <h2>ملاحظة الحدود</h2>
          <p className="live-muted">تعرض هذه الصفحة الاستخدام المسجل داخل لوحة الإدارة فقط. الرصيد أو الحد الرسمي يبقى في لوحة مزود الخدمة الفعلي.</p>
          <p className="live-muted">إذا لم يظهر حدث جديد لتحليل الطلبات، تحقق من قواعد تسجيل `request-analysis` في Firestore.</p>
        </article>
        <article className="analytics-card">
          <h2>آخر العمليات المسجلة</h2>
          <div className="ai-usage-list">
            {last.length ? (
              last.map((event) => (
                <div key={event.id}>
                  <span>
                    <b>{event.model?.split("/").pop() || "model"} · {featureLabel(event.feature)}</b>
                    <small>{event.request_id || "—"}</small>
                  </span>
                  <strong>{formatEventTime(event.created_at)}</strong>
                </div>
              ))
            ) : (
              <p className="mini-empty">ما فيه استخدام مسجل بعد.</p>
            )}
          </div>
        </article>
      </section>
    </main>
  );
}

export function AnalyticsDashboard({ user, events, error }) {
  const [range, setRange] = useState("30");
  const [source, setSource] = useState("all");
  const [customer, setCustomer] = useState("all");
  const [service, setService] = useState("all");
  const [showFullTimeline, setShowFullTimeline] = useState(false);
  const [currentSite, setCurrentSite] = useState(true);
  const now = new Date();
  const cutoff =
    range === "all"
      ? 0
      : range === "1"
        ? new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
        : Date.now() - Number(range) * 86400000;
  const { rows: filtered, stages, views, sessions, contact, leads, browse, startedDescription, conversion } =
    summarizeJourney(events, { cutoff, source, customer: currentSite ? "all" : customer, service, currentSite });
  const normalizedEvents = currentSite
    ? filtered.map((event) => ({
        ...event,
        event_name: ({ site_visit: "form_view", site_request_sent: "generate_lead" })[event.event_name] || event.event_name,
      }))
    : filtered;
  const byDay = aggregateByDay(normalizedEvents, range === "all" ? "all" : range === "1" ? 1 : range === "7" ? 7 : 30);
  const activeServiceLabels = currentSite ? currentSiteServiceLabels : legacyServiceLabels;
  return (
    <main className="admin-shell analytics-shell">
      <AdminHeader user={user} />
      <section className="analytics-heading ws-animate-in">
        <div>
          <p className="admin-kicker">التحليلات</p>
          <h1>رحلة العميل</h1>
          <p>
            {currentSite
              ? "رحلة الزائر في الموقع الحالي، من الزيارة وتصفّح المهارات حتى إرسال الطلب، بدون بيانات شخصية."
              : "من دخول نموذج الطلب السابق إلى تأكيد الإرسال، بدون بيانات شخصية."}
          </p>
        </div>
      </section>
      <div className="journey-modes" aria-label="مصدر الرحلة">
        <button type="button" className="timeline-range-toggle" aria-pressed={currentSite} onClick={() => { setCurrentSite(true); setService("all"); }}>
          الموقع الحالي
        </button>
        <button type="button" className="timeline-range-toggle" aria-pressed={!currentSite} onClick={() => { setCurrentSite(false); setService("all"); }}>
          النموذج السابق
        </button>
      </div>
      <section className="analytics-filters" aria-label="فلاتر التحليلات">
        <select value={range} onChange={(e) => setRange(e.target.value)}>
          <option value="1">اليوم</option>
          <option value="7">7 أيام</option>
          <option value="30">30 يومًا</option>
          <option value="all">كل الوقت</option>
        </select>
        <select value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="all">كل المصادر</option>
          {Object.entries(sourceLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        {!currentSite && (
          <select value={customer} onChange={(e) => setCustomer(e.target.value)}>
            <option value="all">كل العملاء</option>
            {Object.entries(customerLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        )}
        <select value={service} onChange={(e) => setService(e.target.value)}>
          <option value="all">كل الخدمات</option>
          {Object.entries(activeServiceLabels).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </section>
      {error && <div className="submit-error">تعذر تحميل التحليلات: {error}</div>}
      <section className="analytics-kpis ws-stagger">
        <AnalyticsKpi label="جلسات نشطة" value={sessions} />
        <AnalyticsKpi label={currentSite ? "زيارات الموقع" : "جلسات دخلت النموذج"} value={views} />
        <AnalyticsKpi label={currentSite ? "فتحوا صفحة الطلب" : "وصلوا للتواصل"} value={currentSite ? stages[0].value : contact} />
        <AnalyticsKpi label="جلسات أرسلت طلبًا" value={leads} />
        <AnalyticsKpi label="تحويل جلسات الدخول" value={conversion === null ? "—" : `${conversion}%`} />
      </section>
      {currentSite && (
        <article className="analytics-card journey-pages">
          <h2>صفحات الموقع والتفاعل</h2>
          <div className="analytics-kpis">
            {browse.map(({ name, label, value }) => <AnalyticsKpi key={name} label={label} value={value} />)}
          </div>
          <p className="journey-note">العدّ مرة لكل جلسة. الصفحات مسارات مستقلة، وبعض الزوّار يبدأ طلبه من المكتبة مباشرة.</p>
        </article>
      )}
      {!filtered.length && !error ? (
        <section className="analytics-empty">
          <BarChart3 />
          <h2>ما فيه بيانات ضمن الفلاتر الحالية</h2>
          <p>تبدأ الأرقام بالظهور مع زيارات الموقع الجديدة.</p>
        </section>
      ) : (
        <>
          <section className="analytics-grid">
            <article className="analytics-card funnel-card">
              <h2>مراحل نموذج الطلب</h2>
              <div className="funnel-list">
                {stages.map(({ name, label, value, rate }, index) => (
                  <div key={name}>
                    <span>
                      <b>{label}</b>
                      <small>
                        {index === 0
                          ? "نقطة البداية"
                          : rate === null
                            ? "لا توجد بيانات كافية"
                            : name === "contact_step_reached"
                              ? `${rate}% ممن اختاروا الخدمة`
                              : `${rate}% ممن سُجّلوا في المرحلة السابقة`}
                      </small>
                    </span>
                    <strong>{value}</strong>
                    <i aria-hidden="true" style={{ width: `${views ? Math.min((value / views) * 100, 100) : 0}%` }} />
                  </div>
                ))}
              </div>
              {!currentSite && (
                <>
                  <div className="journey-optional">
                    <span>
                      <b>بدأوا كتابة وصف الطلب</b>
                      <small>الوصف اختياري، وتخطّيه ما يُحسب انسحابًا.</small>
                    </span>
                    <strong>{startedDescription}</strong>
                  </div>
                  <p className="journey-note">الأرقام للجلسات المسجّلة ضمن الفترة. السجلات الأقدم قد لا تتضمن خطوة اختيار طريقة رفع الطلب.</p>
                </>
              )}
            </article>
            <TimelineChart
              days={showFullTimeline ? byDay : focusTimeline(byDay)}
              canExpand={focusTimeline(byDay).length < byDay.length}
              showFull={showFullTimeline}
              onToggleFull={() => setShowFullTimeline((value) => !value)}
            />
          </section>
          <section className="analytics-grid three">
            <Breakdown title="مصادر الزيارة" rows={breakdown(filtered.filter((e) => e.event_name === (currentSite ? "site_visit" : "form_view")), "source", sourceLabels)} />
            <Breakdown title="الطلب على الخدمات" rows={breakdown(filtered.filter((e) => e.event_name === (currentSite ? "site_request_type" : "service_type_selected")), "service_type", activeServiceLabels)} />
            {!currentSite && <Breakdown title="نوع العميل" rows={breakdown(filtered.filter((e) => e.event_name === "customer_type_selected"), "customer_type", customerLabels)} />}
          </section>
        </>
      )}
    </main>
  );
}
