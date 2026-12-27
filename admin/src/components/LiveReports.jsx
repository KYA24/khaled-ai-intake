import React, { useEffect, useState } from "react";
import { AdminHeader } from "./AdminHeader";
import { saveLiveSession, subscribeLiveSessions } from "../firebase";
import {
  derivedMetrics,
  LIVE_REPORT_JSON_SCHEMA,
  LIVE_REPORT_JSON_TEMPLATE,
  normalizeAudienceDistribution,
  prepareLiveSessionImport,
  summarizeSessions,
} from "../liveReports";

const LIVE_REPORT_JSON_SCHEMA_TEXT = JSON.stringify(LIVE_REPORT_JSON_SCHEMA, null, 2);
const audienceColors = ["#146c51", "#d87845", "#5963a9", "#b99a39", "#8a5c93", "#4d8797"];
const audienceLabels = {
  gender: { male: "ذكور", female: "إناث" },
  age: { "18-24": "18–24", "25-34": "25–34", "35+": "+35" },
  countries_or_regions: { "Saudi Arabia": "السعودية" },
};
const derivedMetricLabels = {
  followConversion: "تحويل المتابعة",
  commentIntensity: "كثافة التعليقات",
  likeAffinity: "نسبة الإعجابات",
  shareIntent: "نية المشاركة",
  peakRetention: "احتفاظ الذروة",
};

function chartPoints(values, width = 720, height = 260) {
  const pad = { left: 52, right: 20, top: 18, bottom: 38 };
  const max = Math.max(...values, 1);
  const step = values.length > 1 ? (width - pad.left - pad.right) / (values.length - 1) : 0;
  return values
    .map((v, i) => `${pad.left + i * step},${height - pad.bottom - ((Number(v) || 0) / max) * (height - pad.top - pad.bottom)}`)
    .join(" ");
}

function ChartGrid({ values, width = 720, height = 260 }) {
  const max = Math.max(...values, 1);
  const pad = { left: 52, right: 20, top: 18, bottom: 38 };
  return [0, 0.25, 0.5, 0.75, 1].map((r) => (
    <g key={r}>
      <line
        x1={pad.left}
        x2={width - pad.right}
        y1={height - pad.bottom - r * (height - pad.top - pad.bottom)}
        y2={height - pad.bottom - r * (height - pad.top - pad.bottom)}
        className="chart-grid"
      />
      <text x={pad.left - 9} y={height - pad.bottom - r * (height - pad.top - pad.bottom) + 4} textAnchor="end">
        {Math.round(max * r).toLocaleString("ar-SA")}
      </text>
    </g>
  ));
}

function MetricLineChart({ sessions }) {
  const ordered = [...sessions].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const views = ordered.map((s) => Number(s.metrics?.views) || 0);
  const unique = ordered.map((s) => Number(s.metrics?.unique_viewers) || 0);
  const all = [...views, ...unique];
  return (
    <section className="live-card live-chart-card">
      <div className="chart-heading">
        <div>
          <h2>المشاهدات عبر الأيام</h2>
          <p>مقارنة إجمالي المشاهدات بالمشاهدين الفريدين لكل بث</p>
        </div>
        <span className="chart-count">{ordered.length} بثوث</span>
      </div>
      <div className="live-line-chart">
        <svg viewBox="0 0 720 260" role="img" aria-label="مخطط المشاهدات والمشاهدين الفريدين">
          <ChartGrid values={all} />
          <polyline points={chartPoints(views)} className="broadcast-line views-line" />
          <polyline points={chartPoints(unique)} className="broadcast-line unique-line" />
          {ordered.map((s, i) => {
            const x = 52 + (ordered.length > 1 ? (i * 648) / (ordered.length - 1) : 0);
            return (
              <g key={s.id}>
                <circle cx={x} cy={208 - (views[i] / Math.max(...all, 1)) * 190} r="5" className="chart-point views-point">
                  <title>{`${s.title}: ${views[i].toLocaleString("ar-SA")} مشاهدة`}</title>
                </circle>
                <circle cx={x} cy={208 - (unique[i] / Math.max(...all, 1)) * 190} r="5" className="chart-point unique-point">
                  <title>{`${s.title}: ${unique[i].toLocaleString("ar-SA")} مشاهد فريد`}</title>
                </circle>
                <text x={x} y="238" textAnchor="middle">{s.date}</text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="chart-legend">
        <span><i />المشاهدات</span>
        <span><i className="unique-dot" />المشاهدون الفريدون</span>
      </div>
    </section>
  );
}

function SessionMetricChart({ sessions, label, metricKey }) {
  const ordered = [...sessions].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const values = ordered.map((s) => Number(s.metrics?.[metricKey]) || 0);
  return (
    <section className="live-card live-mini-chart">
      <div className="mini-chart-heading">
        <h3>{label}</h3>
        <span>{Math.max(...values, 0).toLocaleString("ar-SA")}</span>
      </div>
      <div className="live-line-chart">
        <svg viewBox="0 0 720 210" role="img" aria-label={`${label} لكل بث`}>
          <ChartGrid values={values} height={210} />
          <polyline points={chartPoints(values, 720, 210)} className="broadcast-line metric-line" />
          {ordered.map((s, i) => {
            const x = 52 + (ordered.length > 1 ? (i * 648) / (ordered.length - 1) : 0);
            return (
              <circle key={s.id} cx={x} cy={172 - (values[i] / Math.max(...values, 1)) * 154} r="5" className="chart-point metric-point">
                <title>{`${s.title}: ${values[i].toLocaleString("ar-SA")}`}</title>
              </circle>
            );
          })}
        </svg>
      </div>
    </section>
  );
}

function audienceLabel(group, key) {
  return audienceLabels[group]?.[key] || key.replaceAll("_", " ");
}

function AudienceEmpty() {
  return <div className="audience-empty"><span>—</span><p>لا توجد بيانات رقمية</p></div>;
}

function AudienceDonut({ entries, hasData }) {
  if (!hasData) return <AudienceEmpty />;
  let cursor = 0;
  const gradient = entries
    .map((entry, index) => {
      const start = cursor;
      cursor += entry.share;
      return `${audienceColors[index % audienceColors.length]} ${start}% ${cursor}%`;
    })
    .join(", ");
  return (
    <div className="audience-donut-wrap">
      <div
        className="audience-donut"
        style={{ background: `conic-gradient(${gradient})` }}
        role="img"
        aria-label={entries.map((entry) => `${audienceLabel("gender", entry.key)} ${entry.percentage}%`).join("، ")}
      >
        <span><b>{entries.length}</b><small>فئات</small></span>
      </div>
      <div className="audience-legend">
        {entries.map((entry, index) => (
          <div key={entry.key}>
            <i style={{ background: audienceColors[index % audienceColors.length] }} />
            <span>{audienceLabel("gender", entry.key)}</span>
            <b>{entry.percentage}%</b>
          </div>
        ))}
      </div>
    </div>
  );
}

function AudienceBars({ group, entries, hasData }) {
  if (!hasData) return <AudienceEmpty />;
  return (
    <div className="audience-bars">
      {entries.map((entry, index) => (
        <div className="audience-bar" key={entry.key}>
          <div><span>{audienceLabel(group, entry.key)}</span><b>{entry.percentage}%</b></div>
          <i><em style={{ width: `${entry.share}%`, background: audienceColors[index % audienceColors.length] }} /></i>
        </div>
      ))}
    </div>
  );
}

function AudienceCharts({ audience }) {
  const gender = normalizeAudienceDistribution(audience?.gender);
  const age = normalizeAudienceDistribution(audience?.age);
  const countries = normalizeAudienceDistribution(audience?.countries_or_regions);
  return (
    <section className="live-card audience-card">
      <div className="audience-heading">
        <div><p className="admin-kicker">الجمهور</p><h2>توزيع الجمهور</h2></div>
        <span>تظهر النسب عند توفر قياسات رقمية</span>
      </div>
      <div className="audience-grid">
        <article><h3>الجنس</h3><AudienceDonut {...gender} /></article>
        <article><h3>الفئات العمرية</h3><AudienceBars group="age" {...age} /></article>
        <article><h3>الدول والمناطق</h3><AudienceBars group="countries_or_regions" {...countries} /></article>
      </div>
    </section>
  );
}

function DerivedMetricsCard({ session }) {
  const metrics = derivedMetrics(session);
  return (
    <section className="live-card live-panel derived-card">
      <h3>المؤشرات المشتقة</h3>
      <div className="metric-pairs">
        {Object.entries(derivedMetricLabels).map(([key, label]) => (
          <span key={key}><b>{label}</b>{metrics[key] == null ? "—" : `${metrics[key].toLocaleString("ar-SA")}%`}</span>
        ))}
      </div>
      <details>
        <summary>عرض JSON الخام</summary>
        <button className="live-copy" onClick={() => navigator.clipboard.writeText(JSON.stringify(session, null, 2))}>نسخ JSON</button>
        <pre>{JSON.stringify(session, null, 2)}</pre>
      </details>
    </section>
  );
}

function formatLiveItem(item) {
  if (item == null) return "";
  if (typeof item === "string") return item;
  return item.text || item.title || item.label || JSON.stringify(item);
}

function formatLiveList(items) {
  return Array.isArray(items) ? items.map(formatLiveItem).filter(Boolean).join(" · ") : formatLiveItem(items);
}

function LiveImportPreview({ items }) {
  return (
    <section className="live-preview" aria-live="polite">
      <div className="live-preview-head">
        <div><h3>مخرج التحقق والمعاينة</h3><p className="live-muted">لم يُحفظ بعد. راجع هذه البيانات ثم اضغط «تأكيد وحفظ».</p></div>
        <strong>{items.length} تقرير</strong>
      </div>
      {items.map((item) => (
        <article className="live-preview-item" key={item.id}>
          <div className="live-preview-title"><strong>{item.title}</strong><span dir="ltr">{item.date} · {item.id}</span></div>
          <div className="live-preview-metrics">
            {[["المشاهدات", "views"], ["المشاهدون الفريدون", "unique_viewers"], ["متابعون جدد", "new_followers"], ["التعليقات", "comments"]].map(([label, key]) => (
              <span key={key}><small>{label}</small><b>{item.metrics?.[key] == null ? "—" : Number(item.metrics[key]).toLocaleString("ar-SA")}</b></span>
            ))}
          </div>
          {(item.observations.length || item.insights.length) ? (
            <p className="live-muted">
              {item.observations.length ? `ملاحظات: ${formatLiveList(item.observations)}` : ""}
              {item.insights.length ? `${item.observations.length ? " · " : ""}قراءات: ${formatLiveList(item.insights)}` : ""}
            </p>
          ) : null}
        </article>
      ))}
    </section>
  );
}

function LiveReportBlock({ title, items }) {
  const list = Array.isArray(items)
    ? items
    : items && typeof items === "object"
      ? Object.entries(items).map(([key, value]) => `${key}: ${formatLiveItem(value)}`)
      : items
        ? [items]
        : [];
  if (!list.length) return null;
  return (
    <section className="live-card">
      <h3>{title}</h3>
      {list.map((item, i) => <p className="live-insight" key={i}>{formatLiveItem(item)}</p>)}
    </section>
  );
}

export default function LiveReports({ user }) {
  const [sessions, setSessions] = useState([]);
  const [tab, setTab] = useState("overview");
  const [selectedId, setSelectedId] = useState(null);
  const [json, setJson] = useState("");
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState([]);
  const [search, setSearch] = useState("");

  useEffect(() => subscribeLiveSessions(setSessions, (e) => setMessage(e.message)), []);

  const selected = sessions.find((s) => s.id === selectedId) || sessions[0];
  const summary = summarizeSessions(sessions);
  const filteredSessions = sessions.filter((s) => `${s.title} ${s.date} ${s.id}`.toLowerCase().includes(search.toLowerCase()));
  const qualitative = sessions.filter((session) => session.observations?.length || session.insights?.length || session.report_sections?.decision_summary?.length);

  const validateImport = () => {
    setMessage("");
    setPreview([]);
    const result = prepareLiveSessionImport(json, sessions.map((session) => session.id));
    if (result.errors.length) return setMessage(result.errors.join(" · "));
    setPreview(result.items);
  };

  const importJson = async () => {
    if (!preview.length) return validateImport();
    setMessage("");
    try {
      for (const item of preview) await saveLiveSession(item);
      setJson("");
      setPreview([]);
      setMessage("تم حفظ التقرير وتحديث لوحة البيانات");
      setTab("sessions");
    } catch (error) {
      setMessage(error.message === "live-session-duplicate" ? "هذا المعرّف موجود مسبقًا. حدّث القائمة وغيّر المعرّف." : "تعذر حفظ التقرير. تحقق من الاتصال والصلاحيات.");
    }
  };

  const loadFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith(".json")) return setMessage("اختر ملف JSON فقط");
    setJson(await file.text());
    setPreview([]);
    setMessage("");
  };

  const copyText = async (text, successMessage) => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage(successMessage);
    } catch {
      setMessage("تعذر النسخ تلقائيًا. حدّد النص وانسخه يدويًا.");
    }
  };

  const copyAiTemplate = () => copyText(LIVE_REPORT_JSON_TEMPLATE, "تم نسخ قالب JSON صالح");
  const downloadText = (filename, text) => {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    setMessage(`تم تنزيل ${filename}`);
  };

  const metric = (label, value, suffix = "") => (
    <article className="live-card">
      <small>{label}</small>
      <strong>{value == null ? "—" : `${value.toLocaleString("ar-SA")}${suffix}`}</strong>
    </article>
  );

  return (
    <main className="admin-shell">
      <AdminHeader user={user} />
      <section className="live-reports">
        <div className="live-head">
          <div>
            <p className="admin-kicker">تحليل البثوث</p>
            <h1>تقارير البثوث</h1>
            <p className="live-muted">قراءات تشغيلية مبنية على التقارير المستوردة فقط.</p>
          </div>
          <button className="live-action" onClick={() => setTab("import")}>+ إضافة تقرير</button>
        </div>
        <nav className="live-tabs">
          {[["overview", "نظرة عامة"], ["sessions", "البثوث"], ["report", "التقرير"], ["insights", "القراءات والقرارات"], ["import", "استيراد"]].map(([key, label]) => (
            <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)}>{label}</button>
          ))}
        </nav>
        {message && <p className="live-status" role="status">{message}</p>}
        {tab === "overview" && (
          <>
            <div className="live-grid">
              {metric("إجمالي البثوث", summary.count)}
              {metric("المشاهدات", summary.views)}
              {metric("المشاهدون الفريدون", summary.unique_viewers)}
              {metric("متوسط المشاهدة", summary.average_watch_seconds, " ثانية")}
              {metric("Peak concurrent", summary.peak_concurrent)}
              {metric("متابعون جدد", summary.new_followers)}
              {metric("التعليقات", summary.comments)}
              {metric("الإعجابات", summary.likes)}
            </div>
            {sessions.length ? (
              <>
                <MetricLineChart sessions={sessions} />
                <div className="live-chart-grid">
                  {[["المتابعون الجدد", "new_followers"], ["ذروة المشاهدين", "peak_concurrent"], ["متوسط مدة المشاهدة", "average_watch_seconds"], ["التعليقات", "comments"], ["الإعجابات", "likes"]].map(([label, key]) => (
                    <SessionMetricChart key={key} sessions={sessions} label={label} metricKey={key} />
                  ))}
                </div>
              </>
            ) : (
              <section className="live-card live-panel">
                <h2>لا توجد تقارير بعد</h2>
                <p className="live-muted">أضف أول تقرير JSON لبدء لوحة البثوث.</p>
              </section>
            )}
          </>
        )}
        {tab === "sessions" && (
          <section>
            <input className="live-search" type="search" placeholder="ابحث بالعنوان أو التاريخ أو المعرّف" value={search} onChange={(e) => setSearch(e.target.value)} />
            <div className="live-session-list">
              {filteredSessions.length ? (
                filteredSessions.map((s) => (
                  <button className={`live-session ${selected?.id === s.id ? "selected" : ""}`} key={s.id} onClick={() => { setSelectedId(s.id); setTab("report"); }}>
                    <span><b>{s.title}</b><small>{s.date} · {s.duration_minutes || "—"} دقيقة</small></span>
                    <span>{Number(s.metrics?.views || 0).toLocaleString("ar-SA")} مشاهدة</span>
                  </button>
                ))
              ) : (
                <p className="live-muted">لا توجد بثوث مطابقة.</p>
              )}
            </div>
          </section>
        )}
        {tab === "report" && (
          <section className="live-panel">
            {selected ? (
              <>
                <div className="live-card">
                  <p className="admin-kicker">{selected.date}</p>
                  <h2>{selected.title}</h2>
                  <div className="live-grid">
                    {metric("المشاهدات", selected.metrics?.views)}
                    {metric("المشاهدون الفريدون", selected.metrics?.unique_viewers)}
                    {metric("Peak concurrent", selected.metrics?.peak_concurrent)}
                    {metric("متابعون جدد", selected.metrics?.new_followers)}
                  </div>
                </div>
                <AudienceCharts audience={selected.audience} />
                <div className="live-report-columns">
                  <LiveReportBlock title="الملاحظات" items={selected.observations} />
                  <LiveReportBlock title="القراءات" items={selected.insights} />
                  <LiveReportBlock title="اقتراحات البث القادم" items={selected.report_sections?.next_live_suggestions} />
                  <LiveReportBlock title="أفكار المحتوى" items={selected.report_sections?.tofu_content_ideas} />
                  <LiveReportBlock title="ملخص القرارات" items={selected.report_sections?.decision_summary} />
                  <LiveReportBlock title="ملاحظات تنظيمية" items={selected.report_sections?.regulatory_notes} />
                </div>
                <DerivedMetricsCard session={selected} />
              </>
            ) : (
              <p className="live-muted">اختر بثًا من قسم البثوث.</p>
            )}
          </section>
        )}
        {tab === "insights" && (
          <section className="live-card">
            <h2>البيانات ← الملاحظة ← القراءة ← القرار</h2>
            {qualitative.length ? (
              qualitative.map((session) => (
                <div className="decision-flow" key={session.id}>
                  <span><b>البيانات</b>{session.metrics?.views != null ? `${session.metrics.views.toLocaleString("ar-SA")} مشاهدة` : "لا يوجد قياس رقمي مرتبط"}</span>
                  <span><b>الملاحظة</b>{formatLiveList(session.observations) || "لا توجد ملاحظات"}</span>
                  <span><b>القراءة</b>{formatLiveList(session.insights) || "لا توجد قراءة"}</span>
                  <span><b>القرار</b>{formatLiveList(session.report_sections?.decision_summary) || "يحتاج قرارًا"}</span>
                </div>
              ))
            ) : (
              <p className="live-muted">لا توجد قراءات نوعية بعد.</p>
            )}
            <p className="live-muted">تُعرض الإشارات المتكررة كفرص نوعية، ولا تتحول إلى نسب دون قياس صريح.</p>
          </section>
        )}
        {tab === "import" && (
          <section className="live-card live-import">
            <h2>إضافة تقرير JSON</h2>
            <p className="live-muted">استخدم القالب، عبّئ القيم، ثم ارفع الملف أو الصق JSON. التحقق والمعاينة منفصلان عن الحفظ.</p>
            <section className="live-template">
              <div className="live-template-head">
                <div><h3>القالب canonical</h3><p className="live-muted">JSON صالح ومتوافق مع مخطط تقارير TikTok Live الحالي.</p></div>
                <div className="live-template-actions">
                  <button type="button" className="live-copy" onClick={copyAiTemplate}>نسخ القالب</button>
                  <button type="button" className="live-copy" onClick={() => downloadText("tiktok-live-report-template.json", LIVE_REPORT_JSON_TEMPLATE)}>تنزيل القالب</button>
                </div>
              </div>
              <textarea className="live-template-text" readOnly value={LIVE_REPORT_JSON_TEMPLATE} aria-label="قالب JSON canonical لتقرير TikTok Live" />
              <details className="live-schema">
                <summary>عرض مخطط التحقق</summary>
                <p className="live-muted">الحقول الأساسية: <code>id</code> و<code>date</code> و<code>title</code> و<code>metrics</code> و<code>observations</code> و<code>insights</code>. القيم الرقمية غير السالبة، والتاريخ بصيغة YYYY-MM-DD.</p>
                <div className="live-template-actions">
                  <button type="button" className="live-copy" onClick={() => copyText(LIVE_REPORT_JSON_SCHEMA_TEXT, "تم نسخ مخطط التحقق")}>نسخ المخطط</button>
                  <button type="button" className="live-copy" onClick={() => downloadText("tiktok-live-report.schema.json", LIVE_REPORT_JSON_SCHEMA_TEXT)}>تنزيل المخطط</button>
                </div>
                <pre>{LIVE_REPORT_JSON_SCHEMA_TEXT}</pre>
              </details>
            </section>
            <div className="live-import-divider"><span>إدخال التقرير</span></div>
            <label className="live-file-label">رفع ملف JSON<input type="file" accept="application/json,.json" onChange={loadFile} /></label>
            <label className="live-input-label" htmlFor="live-json-input">JSON التقرير</label>
            <textarea id="live-json-input" value={json} onChange={(e) => { setJson(e.target.value); setPreview([]); setMessage(""); }} placeholder={'{"id":"live-001","date":"2026-09-17","title":"مثال","metrics":{"views":1200},"observations":[],"insights":[]}'} aria-label="JSON التقرير المراد التحقق منه" />
            {preview.length > 0 && <LiveImportPreview items={preview} />}
            {preview.length === 0 && json && <p className="live-hint">اضغط «تحقق ومعاينة» لإظهار المخرج المنظم أسفل الإدخال.</p>}
            <div className="live-import-actions">
              <button className="live-action" onClick={importJson}>{preview.length ? "تأكيد وحفظ" : "تحقق ومعاينة"}</button>
              {(json || preview.length > 0) && <button className="live-copy" onClick={() => { setJson(""); setPreview([]); setMessage(""); }}>إلغاء</button>}
            </div>
          </section>
        )}
      </section>
    </main>
  );
}
