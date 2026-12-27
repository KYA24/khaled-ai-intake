import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  CircleCheckBig,
  CircleDashed,
  Columns3,
  LogOut,
  Maximize2,
  Minimize2,
  Search,
  Table2,
  UsersRound,
  Zap,
} from "lucide-react";
import {
  ADMIN_EMAIL,
  onAdminAuth,
  signInAdmin,
  signOutAdmin,
  subscribeAIUsageEvents,
  subscribeAnalyticsEvents,
  subscribeSubmissions,
  updateSubmission,
} from "./firebase";
import { CONTENT_STUDIO_PATH } from "./contentStudio";
import { aiTypeSuggestion } from "./requestAI";
import { summarizeRequestStates } from "./requestMetrics";
import {
  applyAdminPrefsToDocument,
  formatHonorificName,
  loadAdminPrefs,
  optionalSourceLabel,
  saveAdminPrefs,
  TABLE_COLUMN_OPTIONS,
} from "./adminPreferences";
import {
  displayName,
  requestDescription,
  requestState,
  saveTypeSuggestionDecision,
  serviceRequestLabel,
  standardContactMessage,
  stateLabels,
  statusFilterMatches,
  statusFilterOptions,
} from "./requestHelpers";
import { AdminHeader, AdminLoading, AdminLogin } from "./components/AdminHeader";
import {
  FocusDetailCanvas,
  FocusQueueCard,
  KanbanBoardView,
  LayoutGridIcon,
  RequestCompactMobileCard,
  RequestDrawer,
  RequestMobileCard,
  RequestRow,
  TypeSuggestionsPanel,
} from "./components/RequestViews";
import "./styles.css";
import "./enhancements.css";
import "./motion.css";
import "./admin-review.css";
import "./admin-analytics.css";
import "./admin-navigation.css";
import "./liveReports.css";
import "./admin-workspace.css";

const ContentStudio = lazy(() => import("./ContentStudio"));
const LiveReports = lazy(() => import("./components/LiveReports"));
const SettingsView = lazy(() => import("./components/SettingsView"));
const AnalyticsDashboard = lazy(() =>
  import("./components/AnalyticsViews").then((m) => ({ default: m.AnalyticsDashboard })),
);
const AIUsageDashboard = lazy(() =>
  import("./components/AnalyticsViews").then((m) => ({ default: m.AIUsageDashboard })),
);

const OWNER_EMAIL = ADMIN_EMAIL;

function AdminApp() {
  const [prefs, setPrefs] = useState(() => loadAdminPrefs());
  const [auth, setAuth] = useState({ loading: true, user: null, error: "" });
  const [rows, setRows] = useState([]);
  const [queryText, setQueryText] = useState("");
  const [statusFilter, setStatusFilter] = useState("active");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [kindFilter, setKindFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [sort, setSort] = useState("priority");
  const [viewMode, setViewMode] = useState(() => loadAdminPrefs().defaultView);
  const [mobileCardMode, setMobileCardMode] = useState(() => loadAdminPrefs().mobileCardMode);
  const [selectedId, setSelectedId] = useState(null);
  const [focusId, setFocusId] = useState(null);
  const [showColPicker, setShowColPicker] = useState(false);
  const [toast, setToast] = useState("");
  const [dataError, setDataError] = useState("");
  const [analyticsEvents, setAnalyticsEvents] = useState([]);
  const [analyticsError, setAnalyticsError] = useState("");
  const [aiUsageEvents, setAIUsageEvents] = useState([]);
  const [aiUsageError, setAIUsageError] = useState("");

  const toastTimerRef = useRef(null);
  const showToast = (message) => {
    setToast(message);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 2400);
  };

  const updatePrefs = (patch) => {
    setPrefs((prev) => {
      const next = saveAdminPrefs({ ...prev, ...patch });
      applyAdminPrefsToDocument(next);
      return next;
    });
  };

  useEffect(() => {
    applyAdminPrefsToDocument(prefs);
  }, [prefs]);

  useEffect(() => {
    document.title = "طلبات خالد · AI Workflow";
    const manifest = document.createElement("link");
    manifest.rel = "manifest";
    manifest.href = "/admin-manifest-v2.webmanifest";
    document.head.appendChild(manifest);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(
            registrations
              .filter((registration) => registration.scope === `${location.origin}/`)
              .map((registration) => registration.unregister()),
          ),
        )
        .then(() =>
          navigator.serviceWorker.register("/admin-sw-v4.js", { scope: "/admin/" }),
        )
        .catch(() => {});
    }
    const checkVersion = () => {
      fetch("/app-version.json", { cache: "no-store" })
        .then((response) => response.json())
        .then(({ version }) => {
          const key = "khaled-admin-version";
          const loaded = localStorage.getItem(key);
          if (loaded && loaded !== version) {
            localStorage.setItem(key, version);
            location.reload();
          } else if (!loaded) {
            localStorage.setItem(key, version);
          }
        })
        .catch(() => {});
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") checkVersion();
    };
    const versionTimer = window.setInterval(checkVersion, 60_000);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.clearInterval(versionTimer);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      manifest.remove();
    };
  }, []);

  useEffect(
    () =>
      onAdminAuth(
        (user) => setAuth({ loading: false, user, error: "" }),
        (err) => setAuth({ loading: false, user: null, error: err.message }),
      ),
    [],
  );

  useEffect(() => {
    if (auth.user?.email !== OWNER_EMAIL) return;
    const path = window.location.pathname;
    if (
      path.startsWith("/admin/live-reports") ||
      path.startsWith("/admin/settings") ||
      path === CONTENT_STUDIO_PATH ||
      path === CONTENT_STUDIO_PATH + "/"
    ) {
      return;
    }
    if (path.startsWith("/admin/ai-usage")) {
      return subscribeAIUsageEvents(setAIUsageEvents, (e) => setAIUsageError(e.message));
    }
    if (path.startsWith("/admin/analytics")) {
      return subscribeAnalyticsEvents(setAnalyticsEvents, (e) => setAnalyticsError(e.message));
    }
    return subscribeSubmissions(setRows, (e) => setDataError(e.message));
  }, [auth.user]);

  const copyMessage = (row) => {
    const text = standardContactMessage(row);
    navigator.clipboard?.writeText?.(text).catch(() => {});
    showToast(`تم نسخ رسالة ${formatHonorificName(displayName(row))}`);
  };

  const changeStatus = async (id, status) => {
    try {
      await updateSubmission(id, { status });
      showToast(`تم التحديث إلى «${stateLabels[status] || status}»`);
    } catch {
      setDataError("تعذر تحديث الحالة");
    }
  };

  if (auth.loading) return <AdminLoading />;
  if (!auth.user) {
    return (
      <AdminLogin
        error={auth.error}
        onLogin={async () => {
          try {
            await signInAdmin();
          } catch (e) {
            setAuth((a) => ({ ...a, error: e.message }));
          }
        }}
      />
    );
  }
  if (auth.user.email !== OWNER_EMAIL) {
    return (
      <main className="admin-login">
        <section>
          <div className="denied">
            <LogOut />
          </div>
          <h1>هذا الحساب غير مصرح له</h1>
          <p>لوحة الإدارة خاصة بحساب خالد فقط.</p>
          <button className="primary" onClick={signOutAdmin}>
            تسجيل الخروج
          </button>
        </section>
      </main>
    );
  }

  const path = window.location.pathname;
  if (path === CONTENT_STUDIO_PATH || path === CONTENT_STUDIO_PATH + "/") {
    return (
      <Suspense fallback={<AdminLoading />}>
        <ContentStudio header={<AdminHeader user={auth.user} />} />
      </Suspense>
    );
  }
  if (path.startsWith("/admin/live-reports")) {
    return (
      <Suspense fallback={<AdminLoading />}>
        <LiveReports user={auth.user} />
      </Suspense>
    );
  }
  if (path.startsWith("/admin/ai-usage")) {
    return (
      <Suspense fallback={<AdminLoading />}>
        <AIUsageDashboard user={auth.user} events={aiUsageEvents} error={aiUsageError} />
      </Suspense>
    );
  }
  if (path.startsWith("/admin/analytics")) {
    return (
      <Suspense fallback={<AdminLoading />}>
        <AnalyticsDashboard user={auth.user} events={analyticsEvents} error={analyticsError} />
      </Suspense>
    );
  }
  if (path.startsWith("/admin/settings")) {
    return (
      <Suspense fallback={<AdminLoading />}>
        <SettingsView
          user={auth.user}
          prefs={prefs}
          onUpdatePrefs={(patch, message) => {
            updatePrefs(patch);
            if (patch.defaultView) setViewMode(patch.defaultView);
            if (patch.mobileCardMode) setMobileCardMode(patch.mobileCardMode);
            if (message) showToast(message);
          }}
          toast={toast}
        />
      </Suspense>
    );
  }

  const needsAttention = (row) => {
    const st = requestState(row);
    return st !== "consultation_delivered" && (row.request_priority === "urgent" || st === "two_days_old");
  };

  const filtered = rows
    .filter((r) =>
      [displayName(r), requestDescription(r), r.email, r.phone, r.organization_name, r.request_area, r.service_kind, serviceRequestLabel(r)]
        .join(" ")
        .toLowerCase()
        .includes(queryText.trim().toLowerCase()),
    )
    .filter((r) => statusFilterMatches(r, statusFilter))
    .filter((r) => priorityFilter === "all" || (priorityFilter === "urgent" ? r.request_priority === "urgent" : r.request_priority !== "urgent"))
    .filter((r) => kindFilter === "all" || (r.service_kind || r.service_type) === kindFilter)
    .filter((r) => typeFilter === "all" || r.customer_type === typeFilter)
    .filter((r) => sourceFilter === "all" || optionalSourceLabel(r) === sourceFilter)
    .sort((a, b) => {
      if (sort === "priority") {
        const aAtt = needsAttention(a) ? 0 : 1;
        const bAtt = needsAttention(b) ? 0 : 1;
        if (aAtt !== bAtt) return aAtt - bAtt;
        const aUrg = a.request_priority === "urgent" ? 0 : 1;
        const bUrg = b.request_priority === "urgent" ? 0 : 1;
        if (aUrg !== bUrg) return aUrg - bUrg;
      }
      const aTime = a.submitted_at?.seconds || 0;
      const bTime = b.submitted_at?.seconds || 0;
      return sort === "oldest" ? aTime - bTime : bTime - aTime;
    });

  const typeSuggestionRows = filtered
    .map((row) => ({ row, suggestion: aiTypeSuggestion(row) }))
    .filter((item) => item.suggestion)
    .slice(0, 4);
  const selected = rows.find((row) => row.id === selectedId);
  const activeFocusRow = filtered.find((row) => row.id === focusId) || filtered[0] || null;
  const attentionRows = filtered.filter(needsAttention);
  const regularRows = filtered.filter((r) => !needsAttention(r));
  const summary = summarizeRequestStates(rows.map(requestState));
  const urgentActiveCount = rows.filter(needsAttention).length;
  const hasActiveFilters = Boolean(
    queryText.trim() ||
    statusFilter !== "active" ||
    priorityFilter !== "all" ||
    kindFilter !== "all" ||
    typeFilter !== "all" ||
    sourceFilter !== "all" ||
    sort !== "priority",
  );

  const resetFilters = () => {
    setQueryText("");
    setStatusFilter("active");
    setPriorityFilter("all");
    setKindFilter("all");
    setTypeFilter("all");
    setSourceFilter("all");
    setSort("priority");
    showToast("تمت إعادة ضبط الفلاتر");
  };

  const toggleTableColumn = (key) => {
    updatePrefs({
      tableColumns: {
        ...prefs.tableColumns,
        [key]: !prefs.tableColumns[key],
      },
    });
  };

  return (
    <main className="admin-shell">
      <AdminHeader user={auth.user} />
      <section className="ws-kpis ws-stagger" aria-label="ملخص الطلبات">
        <button type="button" className={`ws-kpi ws-animate-in ${statusFilter === "all" ? "is-active" : ""}`} onClick={() => setStatusFilter("all")}>
          <div><small>كل الطلبات</small><strong>{summary.total}</strong></div>
          <span className="ws-kpi-badge"><UsersRound size={18} /></span>
        </button>
        <button type="button" className={`ws-kpi ws-animate-in ${statusFilter === "active" && priorityFilter === "all" ? "is-active" : ""}`} onClick={() => { setStatusFilter("active"); setPriorityFilter("all"); }}>
          <div><small>النشطة</small><strong>{summary.total - summary.completed}</strong></div>
          <span className="ws-kpi-badge"><CircleDashed size={18} /></span>
        </button>
        <button type="button" className={`ws-kpi ws-animate-in ${priorityFilter === "urgent" ? "is-active" : ""}`} onClick={() => { setStatusFilter("active"); setPriorityFilter("urgent"); }}>
          <div><small>عاجل / متأخر</small><strong>{urgentActiveCount}</strong></div>
          <span className="ws-kpi-badge warn"><Zap size={18} /></span>
        </button>
        <button type="button" className={`ws-kpi ws-animate-in ${statusFilter === "consultation_delivered" ? "is-active" : ""}`} onClick={() => setStatusFilter("consultation_delivered")}>
          <div><small>مكتملة ({summary.donePercent}%)</small><strong>{summary.completed}</strong></div>
          <span className="ws-kpi-badge"><CircleCheckBig size={18} /></span>
        </button>
      </section>

      <section className="ws-toolbar ws-animate-in" aria-label="إدارة وفلاتر الطلبات">
        <div className="ws-toolbar-top">
          <div className="ws-heading-group">
            <h1>طلبات الجلسات والخدمات</h1>
            <span className="ws-count-pill">{filtered.length} من {rows.length}</span>
          </div>
          <div className="ws-view-switch" role="group" aria-label="طريقة العرض">
            <button type="button" aria-pressed={viewMode === "focus"} onClick={() => setViewMode("focus")}>
              <Columns3 size={15} /> تركيز
            </button>
            <button type="button" aria-pressed={viewMode === "board"} onClick={() => setViewMode("board")}>
              <LayoutGridIcon /> مراحل
            </button>
            <button type="button" aria-pressed={viewMode === "table"} onClick={() => setViewMode("table")}>
              <Table2 size={15} /> جدول مرن
            </button>
          </div>
        </div>

        <div className="ws-status-strip" role="list" aria-label="حالة الطلب">
          {statusFilterOptions.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              className={`ws-tab ${statusFilter === value ? "active" : ""}`}
              onClick={() => setStatusFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="ws-filter-grid" aria-label="فلترة الطلبات">
          <label className="ws-search">
            <Search size={16} />
            <input
              className="ws-input"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث بالاسم، المشكلة، المجال، أو الجوال"
            />
          </label>
          <select className="ws-select" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} aria-label="الأولوية">
            <option value="all">كل الأولويات</option>
            <option value="urgent">عاجل</option>
            <option value="normal">عادي</option>
          </select>
          <select className="ws-select" value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} aria-label="نوع الخدمة">
            <option value="all">كل الخدمات</option>
            <option value="consultation">استشارة</option>
            <option value="skill">تخصيص مهارة</option>
            <option value="website">بناء موقع</option>
            <option value="tool">أداة وأتمتة</option>
            <option value="other">أخرى</option>
          </select>
          <select className="ws-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="نوع العميل">
            <option value="all">كل العملاء</option>
            <option value="individual">أفراد</option>
            <option value="organization_or_project_owner">جهات وأصحاب مشاريع</option>
            <option value="organization">جهات قديمة</option>
          </select>
          <select className="ws-select" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} aria-label="المصدر">
            <option value="all">كل المصادر</option>
            <option value="tiktok">TikTok</option>
            <option value="linkedin">LinkedIn</option>
            <option value="live">Live</option>
            <option value="direct">Direct</option>
            <option value="referral">إحالة</option>
            <option value="other">Other</option>
            <option value="instagram">Instagram (قديم)</option>
          </select>
          <select className="ws-select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="الترتيب">
            <option value="priority">الأولوية أولًا</option>
            <option value="newest">الأحدث أولًا</option>
            <option value="oldest">الأقدم أولًا</option>
          </select>
          {hasActiveFilters ? (
            <button type="button" className="ws-reset-btn" onClick={resetFilters}>مسح الفلاتر</button>
          ) : viewMode === "table" ? (
            <button type="button" className="ws-reset-btn" onClick={() => setShowColPicker((v) => !v)}>الأعمدة</button>
          ) : null}
        </div>

        {viewMode === "table" && (showColPicker || hasActiveFilters) && (
          <div className="ws-columns-bar" aria-label="إظهار أو إخفاء أعمدة الجدول">
            <span>أعمدة الجدول:</span>
            {TABLE_COLUMN_OPTIONS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                className="ws-col-chip"
                aria-pressed={Boolean(prefs.tableColumns[key])}
                onClick={() => toggleTableColumn(key)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </section>

      {dataError && <div className="submit-error">تعذر تحميل الطلبات: {dataError}</div>}

      <TypeSuggestionsPanel
        items={typeSuggestionRows}
        onOpen={(row) => setSelectedId(row.id)}
        onAction={async (row, action, suggestion) => {
          try {
            await saveTypeSuggestionDecision(row.id, row, action, suggestion);
          } catch {
            setDataError("تعذر تحديث مقترح نوع الطلب");
          }
        }}
      />

      <div className="ws-desktop-views ws-panel-swap" key={viewMode}>
        {!filtered.length && !dataError ? (
          <div className="empty">ما فيه طلبات تطابق الفلاتر الحالية.</div>
        ) : viewMode === "focus" ? (
          <div className="ws-focus-layout">
            <section className="ws-queue ws-stagger" aria-label="قائمة الطلبات">
              {attentionRows.length > 0 && (
                <>
                  <div className="ws-queue-group-title warn">
                    <span>تحتاج رد الآن</span>
                    <span>{attentionRows.length}</span>
                  </div>
                  {attentionRows.map((row) => (
                    <FocusQueueCard
                      key={row.id}
                      row={row}
                      urgent
                      selected={activeFocusRow?.id === row.id}
                      onSelect={() => setFocusId(row.id)}
                    />
                  ))}
                </>
              )}
              {regularRows.length > 0 && (
                <>
                  <div className="ws-queue-group-title">
                    <span>باقي الطلبات</span>
                    <span>{regularRows.length}</span>
                  </div>
                  {regularRows.map((row) => (
                    <FocusQueueCard
                      key={row.id}
                      row={row}
                      selected={activeFocusRow?.id === row.id}
                      onSelect={() => setFocusId(row.id)}
                    />
                  ))}
                </>
              )}
            </section>
            {activeFocusRow && (
              <FocusDetailCanvas
                key={activeFocusRow.id}
                row={activeFocusRow}
                onStatusChange={changeStatus}
                onCopy={copyMessage}
                onToast={showToast}
                onDeleted={() => {
                  setFocusId(null);
                  showToast("تم حذف الطلب");
                }}
              />
            )}
          </div>
        ) : viewMode === "board" ? (
          <KanbanBoardView
            rows={filtered}
            onOpen={(row) => setSelectedId(row.id)}
            onStatusChange={changeStatus}
            onCopy={copyMessage}
          />
        ) : (
          <div className="ws-table-wrap">
            <table className="requests-table">
              <thead>
                <tr>
                  <th>العميل</th>
                  {prefs.tableColumns.description && <th>الطلب</th>}
                  {prefs.tableColumns.area && <th>المجال / النوع</th>}
                  {prefs.tableColumns.status && <th>الحالة</th>}
                  {prefs.tableColumns.priority && <th>الأولوية</th>}
                  {prefs.tableColumns.contact && <th>التواصل</th>}
                  {prefs.tableColumns.date && <th>التاريخ</th>}
                  <th aria-label="فتح" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <RequestRow
                    key={row.id}
                    row={row}
                    columns={prefs.tableColumns}
                    onOpen={() => setSelectedId(row.id)}
                    onStatusChange={changeStatus}
                    onCopy={() => copyMessage(row)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="ws-mobile-card-toggle" aria-label="تبديل حجم بطاقات الجوال">
        <span>عرض الجوال: {mobileCardMode === "large" ? "بطاقات كبيرة" : "اتصال سريع"}</span>
        <button
          type="button"
          onClick={() => {
            const next = mobileCardMode === "large" ? "compact" : "large";
            setMobileCardMode(next);
            updatePrefs({ mobileCardMode: next });
          }}
        >
          {mobileCardMode === "large" ? (
            <><Minimize2 size={14} /> بطاقات صغيرة للواتساب</>
          ) : (
            <><Maximize2 size={14} /> عرض المزيد كبطاقات كبيرة</>
          )}
        </button>
      </div>
      <div className="ws-mobile-cards ws-stagger">
        {!filtered.length && !dataError ? (
          <div className="empty">ما فيه طلبات تطابق الفلاتر الحالية.</div>
        ) : filtered.map((row) => (
          mobileCardMode === "compact" ? (
            <RequestCompactMobileCard
              key={row.id}
              row={row}
              onOpen={() => setSelectedId(row.id)}
            />
          ) : (
            <RequestMobileCard
              key={row.id}
              row={row}
              onOpen={() => setSelectedId(row.id)}
              onStatusChange={changeStatus}
              onCopy={() => copyMessage(row)}
            />
          )
        ))}
      </div>

      {selected && (
        <RequestDrawer
          key={selected.id}
          row={selected}
          onClose={() => setSelectedId(null)}
          onStatusChange={changeStatus}
          onCopy={() => copyMessage(selected)}
          onToast={showToast}
        />
      )}
      {toast && <div className="ws-toast" role="status">{toast}</div>}
    </main>
  );
}

createRoot(document.getElementById("root")).render(<AdminApp />);
