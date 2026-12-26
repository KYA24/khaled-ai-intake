import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  ChevronLeft,
  Check,
  CircleCheckBig,
  CircleDashed,
  FileText,
  Lightbulb,
  LogIn,
  LogOut,
  ListChecks,
  Mail,
  MessageCircle,
  Phone,
  Save,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  UserRound,
  UsersRound,
  WandSparkles,
  X,
} from "lucide-react";
import {
  deleteSubmission,
  onAdminAuth,
  recordAIUsageEvent,
  signInAdmin,
  signOutAdmin,
  submitIntake,
  subscribeAnalyticsEvents,
  subscribeAIUsageEvents,
  subscribeWeeklyHelpSettings,
  subscribeSubmissions,
  updateSubmission,
  saveLiveSession,
  subscribeLiveSessions,
} from "./firebase";
import { LIVE_REPORT_JSON_SCHEMA, LIVE_REPORT_JSON_TEMPLATE, prepareLiveSessionImport, summarizeSessions, derivedMetrics, normalizeAudienceDistribution } from "./liveReports";
import { nextIntakeStep, previousIntakeStep, visibleIntakeProgress } from "./intakeFlow";
import { getVisitContext, trackFunnelEvent } from "./analytics";
import "./styles.css";
import "./enhancements.css";
import "./motion.css";
import "./intro-hold.css";
import "./admin-review.css";
import "./admin-analytics.css";
import { focusTimeline } from "./analyticsTimeline";
import { analyzeRequest, draftAIConfigured } from "./draftAI";
import "./premium-intake.css";
import "./intake-refinement.css";
import "./liveReports.css";
import { CONTENT_STUDIO_PATH } from "./contentStudio";
// import WeeklySupportSection from "./WeeklySupportSection"; // مخفي بناءً على طلب المستخدم
import "./weekly-support.css";
import { REQUEST_TYPE_OPTIONS, serviceDurationFor } from "./requestClassification";
import { AI_REVIEW_VERSION, aiTypeSuggestion, needsRequestAnalysis, requestAIHash, requestAIInput } from "./requestAI";
import { summarizeRequestStates } from "./requestMetrics";

const ContentStudio = lazy(() => import("./ContentStudio"));
const OWNER_EMAIL = "k.alateeq.cis@gmail.com";
const PORTFOLIO_URL = import.meta.env.VITE_PORTFOLIO_URL || "https://khaled-alateeq.netlify.app";
const BOOKING_URL = import.meta.env.VITE_BOOKING_URL || "";
const LIVE_REPORT_JSON_SCHEMA_TEXT = JSON.stringify(LIVE_REPORT_JSON_SCHEMA, null, 2);
const initial = {
  full_name: "",
  first_name: "",
  last_name: "",
  customer_type: "",
  service_type: "",
  service_duration: null,
  organization_name: "",
  phone: "+966 ",
  email: "",
  preferred_contact_method: "",
  request_description: "",
  description_mode: "",
  request_priority: "",
};
const contactOptions = [
  { v: "whatsapp", l: "واتساب", I: MessageCircle },
  { v: "call", l: "مكالمة", I: Phone },
  { v: "email", l: "بريد إلكتروني", I: Mail },
];

function Field({ label, error, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input
        {...props}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${props.name}-error` : undefined}
      />
      {error && (
        <small id={`${props.name}-error`} role="alert">
          {error}
        </small>
      )}
    </label>
  );
}
function Choice({ selected, icon: Icon, children, ...props }) {
  return (
    <button
      type="button"
      className={`choice ${selected ? "selected" : ""}`}
      aria-pressed={selected}
      {...props}
    >
      <span className="choice-icon">
        <Icon size={22} />
      </span>
      <strong>{children}</strong>
      {selected && (
        <span className="check">
          <Check size={14} />
        </span>
      )}
    </button>
  );
}
function ServiceChoice({ selected, title, duration, children, icon: Icon, ...props }) {
  return (
    <button type="button" className={`service-choice ${selected ? "selected" : ""}`} aria-pressed={selected} {...props}>
      <span className="service-choice-icon"><Icon size={22} /></span>
      <span className="service-choice-copy">
        <span className="service-choice-head"><strong>{title}</strong>{duration && <small>{duration}</small>}</span>
        <span>{children}</span>
      </span>
      {selected && <span className="check"><Check size={14} /></span>}
    </button>
  );
}
function App() {
  return window.location.pathname.startsWith("/admin") ? (
    <AdminApp />
  ) : (
    <IntakeApp />
  );
}

function LegacyIntakeApp() {
  const [intro, setIntro] = useState(true),
    [step, setStep] = useState(1),
    [data, setData] = useState(initial),
    [errors, setErrors] = useState({}),
    [sending, setSending] = useState(false),
    [done, setDone] = useState(false),
    [failed, setFailed] = useState("");
  const panel = useRef(null),
    total = 4;
  useEffect(() => {
    const t = setTimeout(() => setIntro(false), 7650);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!intro)
      setTimeout(
        () =>
          panel.current?.querySelector("input,textarea,button.choice")?.focus(),
        350,
      );
  }, [step, intro]);
  const set = (k, v) => {
    setData((d) => ({ ...d, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
    setFailed("");
  };
  const validate = () => {
    const e = {};
    if (step === 1 && !data.customer_type)
      e.customer_type = "اختر واحد من الخيارين";
    if (step === 2 && data.ai_need.trim().length < 15)
      e.ai_need = "اكتب المشكلة بشكل أوضح، حتى لو بس بجملة";
    if (step === 3 && data.full_name.trim().length < 3)
      e.full_name = "اكتب اسمك الكامل";
    if (step === 4) {
      const digits = data.phone.replace(/\D/g, "");
      if (digits.length < 9 || digits.length > 15)
        e.phone = "تأكد من رقم الجوال ورمز الدولة";
      if (
        (data.preferred_contact_method === "email" || data.wants_quick_reply) &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)
      )
        e.email = "اكتب بريد إلكتروني صحيح";
    }
    setErrors(e);
    return !Object.keys(e).length;
  };
  const next = () => {
    setFailed("");
    if (validate()) setStep((s) => Math.min(total, s + 1));
  };
  const back = () => {
    setErrors({});
    setFailed("");
    setStep((s) => Math.max(1, s - 1));
  };
  const addSuggestion = (item) =>
    set(
      "ai_need",
      data.ai_need.trim() ? `${data.ai_need.trim()}، ${item}` : item,
    );
  const submit = async () => {
    if (step !== total) return;
    if (!validate()) return;
    setSending(true);
    setFailed("");
    try {
      await submitIntake({
        ...data,
        phone: data.phone.trim(),
        email: data.email.trim().toLowerCase(),
        ai_need: data.ai_need.trim(),
        full_name: data.full_name.trim(),
      });
      setDone(true);
    } catch (err) {
      console.error(err);
      setFailed("ما وصل الطلب. تأكد من اتصالك وجرّب مرة ثانية.");
    } finally {
      setSending(false);
    }
  };
  if (intro) return <Intro />;
  if (done) return <Success data={data} />;
  return (
    <main className="shell">
      <div className="ambient-glow" aria-hidden="true" />
      <header>
        <div className="brand">
          <span className="brand-mark">
            <Sparkles size={16} />
          </span>
          <span>AI · WORKFLOW</span>
        </div>
        <span className="count">
          {step} من {total}
        </span>
      </header>
      <div className="progress">
        <span style={{ width: `${(step * 100) / total}%` }} />
      </div>
      <form
        onSubmit={(event) => event.preventDefault()}
        onInput={triggerTypingFx}
        noValidate
      >
        <section key={step} className="step" ref={panel}>
          {step === 1 && (
            <>
              <p className="eyebrow">خلّنا نبدأ من وضعك</p>
              <h1>بتوظّف الذكاء الاصطناعي لك، أو ضمن جهة؟</h1>
              <p className="helper top-helper">
                عشان تكون المقترحات أقرب لطبيعة شغلك.
              </p>
              <div className="choices two">
                <Choice
                  icon={UserRound}
                  selected={data.customer_type === "individual"}
                  onClick={() => set("customer_type", "individual")}
                >
                  فرد
                </Choice>
                <Choice
                  icon={Building2}
                  selected={data.customer_type === "organization"}
                  onClick={() => set("customer_type", "organization")}
                >
                  جهة / فريق
                </Choice>
              </div>
              {errors.customer_type && (
                <small className="group-error">{errors.customer_type}</small>
              )}
              {data.customer_type === "organization" && (
                <div className="reveal">
                  <Field
                    label="اسم الجهة (اختياري)"
                    name="organization_name"
                    autoComplete="organization"
                    value={data.organization_name}
                    onChange={(e) => set("organization_name", e.target.value)}
                  />
                </div>
              )}
            </>
          )}
          {step === 2 && (
            <>
              <p className="eyebrow">نبدأ من المشكلة</p>
              <h1>وش أكثر شيء يستهلك وقتك أو يعطّلك في الشغل؟</h1>
              <p className="helper">
                اكتبها بطريقتك، حتى لو كانت بسيطة. المهم نعرف وين يروح وقتك.
              </p>
              <div className="suggestion-block">
                <span className="suggestion-title">مقترحات تساعدك تبدأ</span>
                <div className="chips">
                  {suggestions.map((item) => (
                    <button
                      type="button"
                      key={item}
                      onClick={() => addSuggestion(item)}
                    >
                      + {item}
                    </button>
                  ))}
                </div>
              </div>
              <label className="field textarea">
                <span>المشكلة أو المهمة</span>
                <textarea
                  name="ai_need"
                  rows="6"
                  placeholder="مثال: كل أسبوع أجمع بيانات من أكثر من ملف وأرتبها يدويًا في تقرير."
                  value={data.ai_need}
                  onChange={(e) => set("ai_need", e.target.value)}
                  aria-invalid={Boolean(errors.ai_need)}
                />
                {errors.ai_need && <small>{errors.ai_need}</small>}
                <em>كل ما كنت محدد، كانت مراجعتنا أدق.</em>
              </label>
            </>
          )}
          {step === 3 && (
            <>
              <p className="eyebrow">عرفنا المشكلة</p>
              <h1>طيب، وش اسمك؟</h1>
              <p className="helper top-helper">
                عشان أكلمك باسمك لما أراجع احتياجك.
              </p>
              <Field
                label="الاسم الكامل"
                name="full_name"
                autoComplete="name"
                value={data.full_name}
                onChange={(e) => set("full_name", e.target.value)}
                error={errors.full_name}
              />
            </>
          )}
          {step === 4 && (
            <>
              <p className="eyebrow">آخر خطوة</p>
              <h1>وين تحب نتواصل معك؟</h1>
              <div className="stack">
                <Field
                  label="رقم الجوال"
                  name="phone"
                  type="tel"
                  dir="ltr"
                  inputMode="tel"
                  autoComplete="tel"
                  value={data.phone}
                  onChange={(e) => set("phone", e.target.value)}
                  error={errors.phone}
                />
                <div>
                  <span className="field-label">الطريقة الأنسب</span>
                  <div className="choices contact">
                    {contactOptions.map(({ v, l, I }) => (
                      <Choice
                        key={v}
                        icon={I}
                        selected={data.preferred_contact_method === v}
                        onClick={() => set("preferred_contact_method", v)}
                      >
                        {l}
                      </Choice>
                    ))}
                  </div>
                </div>
                <label
                  className={`quick-card ${data.wants_quick_reply ? "selected" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={data.wants_quick_reply}
                    onChange={(e) => set("wants_quick_reply", e.target.checked)}
                  />
                  <span className="quick-check">
                    {data.wants_quick_reply && <Check size={15} />}
                  </span>
                  <span>
                    <strong>أبي أنضم لقائمة العملاء الأوائل</strong>
                    <small>
                      خالد يراجع الطلبات ويختار الحالات الأنسب للتجربة المجانية.
                    </small>
                  </span>
                </label>
                {(data.wants_quick_reply ||
                  data.preferred_contact_method === "email") && (
                  <div className="reveal">
                    <Field
                      label="البريد الإلكتروني"
                      name="email"
                      type="email"
                      dir="ltr"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="name@example.com"
                      value={data.email}
                      onChange={(e) => set("email", e.target.value)}
                      error={errors.email}
                    />
                    {data.wants_quick_reply && (
                      <p className="early-note">
                        <Sparkles size={15} /> التسجيل لا يعني الاختيار
                        تلقائيًا.
                      </p>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </section>
        {failed && (
          <div className="submit-error" role="alert">
            {failed}
          </div>
        )}
        <footer>
          {step > 1 ? (
            <button type="button" className="back" onClick={back}>
              <ArrowRight size={18} /> رجوع
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="primary"
            onClick={step === total ? submit : next}
            disabled={sending}
          >
            {sending ? (
              <>
                <span className="spinner" />
                جاري الإرسال
              </>
            ) : step === total ? (
              <>
                إرسال الطلب <ArrowLeft size={18} />
              </>
            ) : (
              <>
                التالي <ArrowLeft size={18} />
              </>
            )}
          </button>
        </footer>
      </form>
      <p className="privacy">بياناتك لفهم احتياجك والتواصل معك فقط.</p>
    </main>
  );
}
function IntakeApp() {
  const [intro, setIntro] = useState(true), [step, setStep] = useState(1), [data, setData] = useState(initial), [showConsultation, setShowConsultation] = useState(false), [errors, setErrors] = useState({}), [sending, setSending] = useState(false), [done, setDone] = useState(false), [failed, setFailed] = useState("");
  const panel = useRef(null), total = 5;
  const visibleProgress = visibleIntakeProgress(step, data.description_mode);
  useEffect(() => {
    // Remove root-scoped workers/caches left by older deployments. The admin
    // PWA is scoped to /admin/ and its cache remains intact.
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) =>
        Promise.all(
          registrations
            .filter((registration) => registration.scope === `${location.origin}/`)
            .map((registration) => registration.unregister()),
        ),
      ).catch(() => {});
    }
    if ("caches" in window) {
      caches.keys().then((keys) =>
        Promise.all(
          keys
            .filter((key) => !key.startsWith("khaled-admin-"))
            .map((key) => caches.delete(key)),
        ),
      ).catch(() => {});
    }
    trackFunnelEvent("form_view", data, 1);
  }, []);
  useEffect(() => { const timer = setTimeout(() => setIntro(false), 3850); return () => clearTimeout(timer); }, []);
  useEffect(() => { if (!intro) setTimeout(() => panel.current?.querySelector("input,textarea,button")?.focus(), 340); }, [step, intro]);
  useEffect(() => { if (step === 5) trackFunnelEvent("contact_step_reached", data, 5); }, [step]);
  const set = (key, value) => { setData((current) => ({ ...current, [key]: value })); setErrors((current) => ({ ...current, [key]: "" })); setFailed(""); };
  const validate = () => {
    const nextErrors = {};
    if (step === 1 && !data.customer_type) nextErrors.customer_type = "اختر واحد من الخيارين";
    if (step === 2 && !data.service_type) nextErrors.service_type = "اختر النوع الأقرب لاحتياجك";
    if (step === 3 && !data.description_mode) nextErrors.description_mode = "اختر طريقة رفع الطلب";
    if (step === 4 && data.description_mode === "with_description" && data.request_description.trim().length < 15) nextErrors.request_description = "اكتب تفاصيل أكثر، حتى لو بس بجملة";
    if (step === 5) {
      if (data.full_name.trim().length < 3) nextErrors.full_name = "اكتب اسمك";
      if (!data.preferred_contact_method) nextErrors.preferred_contact_method = "اختر طريقة التواصل";
      if (["whatsapp", "call"].includes(data.preferred_contact_method)) {
        const digits = data.phone.replace(/\D/g, "");
        if (!/^(9665\d{8}|05\d{8}|\d{9,15})$/.test(digits)) nextErrors.phone = "تأكد من رقم الجوال ورمز الدولة";
      }
      if (data.preferred_contact_method === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) nextErrors.email = "اكتب بريد إلكتروني صحيح";
    }
    setErrors(nextErrors); return Object.keys(nextErrors).length === 0;
  };
  const next = () => { if (validate()) setStep((current) => nextIntakeStep(current, data.description_mode)); };
  const back = () => { setErrors({}); setFailed(""); setStep((current) => previousIntakeStep(current, data.description_mode)); };
  const chooseCustomer = (value) => { set("customer_type", value); trackFunnelEvent("customer_type_selected", { ...data, customer_type: value }, 1); setTimeout(() => setStep(2), 260); };
  const chooseService = (value, duration) => { setData((current) => ({ ...current, service_type: value, service_duration: duration })); setErrors((current) => ({ ...current, service_type: "" })); trackFunnelEvent("service_type_selected", { ...data, service_type: value }, 2); setTimeout(() => setStep(3), 260); };
  const chooseDescriptionMode = (value) => { setData((current) => ({ ...current, description_mode: value, request_priority: value === "with_description" ? "medium" : "low", request_description: value === "without_description" ? "" : current.request_description })); trackFunnelEvent("description_mode_selected", { ...data, description_mode: value }, 3); setTimeout(() => setStep(nextIntakeStep(3, value)), 260); };
  const submit = async () => {
    if (step !== total || !validate()) return;
    setSending(true); setFailed("");
    try { const parts = data.full_name.trim().split(/\s+/); await submitIntake({ ...data, first_name: parts[0], last_name: parts.slice(1).join(" "), request_description: data.request_description.trim(), phone: ["whatsapp", "call"].includes(data.preferred_contact_method) ? data.phone.trim() : "", email: data.preferred_contact_method === "email" ? data.email.trim().toLowerCase() : "" }, getVisitContext()); await trackFunnelEvent("generate_lead", data, 5); setDone(true); }
    catch (error) { console.error(error); setFailed("ما وصل الطلب. تأكد من اتصالك وجرّب مرة ثانية."); }
    finally { setSending(false); }
  };
  if (intro) return <Intro />;
  if (done) return <Success data={data} />;
  return <main className="shell"><div className="ambient-glow" aria-hidden="true" /><header><div className="brand"><span className="brand-mark"><Sparkles size={16} /></span><span>AI · WORKFLOW</span></div><span className="count">{visibleProgress.step} من {visibleProgress.total}</span></header><a className="portfolio-cta" href={PORTFOLIO_URL} target="_blank" rel="noreferrer">حاب تتعرف علي أكثر؟ استعرض البورتفوليو ↗</a><div className="progress"><span style={{ width: `${(visibleProgress.step * 100) / visibleProgress.total}%` }} /></div>
    <form onSubmit={(event) => event.preventDefault()} onInput={triggerTypingFx} noValidate><section key={step} className="step" ref={panel}>
      {step === 1 && <><div className="availability"><i />فتح المواعيد والخدمات قريبًا</div><p className="eyebrow">خطوة ١</p><h1>من أنت؟</h1><div className="choices two identity-choices">
        <Choice icon={UserRound} selected={data.customer_type === "individual"} onClick={() => chooseCustomer("individual")} className={`choice identity-choice ${data.customer_type === "individual" ? "selected" : ""}`}>فرد</Choice>
        <Choice icon={Building2} selected={data.customer_type === "organization_or_project_owner"} onClick={() => chooseCustomer("organization_or_project_owner")} className={`choice identity-choice ${data.customer_type === "organization_or_project_owner" ? "selected" : ""}`}>جهة أو صاحب مشروع</Choice>
      </div>{errors.customer_type && <small className="group-error">{errors.customer_type}</small>}</>}
      {step === 2 && <><p className="eyebrow">اختر الأقرب لك</p><h1>وش تحتاج؟</h1><p className="helper top-helper">سجّل اهتمامك الآن، وبنتواصل معك عند فتح المواعيد والخدمات.</p><div className="service-list main-service-list">
        <ServiceChoice icon={CalendarClock} title="استشارة" selected={showConsultation || ["short_session", "deep_session"].includes(data.service_type)} onClick={() => { setShowConsultation(true); setData((current) => ({ ...current, service_type: "", service_duration: null })); }}>مناقشة مركزة لسؤال، قرار، مشكلة، أو مشروع.</ServiceChoice>
        {showConsultation && <div className="consultation-options reveal"><button type="button" className={data.service_type === "short_session" ? "selected" : ""} onClick={() => chooseService("short_session", "20-30_min")}><strong>قصيرة</strong><span>20–30 دقيقة</span></button><button type="button" className={data.service_type === "deep_session" ? "selected" : ""} onClick={() => chooseService("deep_session", "up_to_60_min")}><strong>معمقة</strong><span>حتى 60 دقيقة</span></button></div>}
        <ServiceChoice icon={BriefcaseBusiness} title="خدمة" selected={data.service_type === "service"} onClick={() => chooseService("service", null)}>تنفيذ موقع، Dashboard، أداة AI، Portfolio، Workflow، نظام داخلي، أو حل رقمي مشابه.</ServiceChoice>
      </div>{errors.service_type && <small className="group-error">{errors.service_type}</small>}</>}
      {step === 3 && <><p className="eyebrow">خطوة ٣</p><h1>كيف تبي ترفع طلبك؟</h1><p className="helper">إضافة وصف مختصر تساعدنا نفهم احتياجك بسرعة، لذلك تكون أولوية الطلب معها متوسطة. الطلب بدون وصف تكون أولويته أقل.</p><div className="choices two description-choices"><Choice icon={FileText} selected={data.description_mode === "with_description"} onClick={() => chooseDescriptionMode("with_description")}>مع وصف — أولوية متوسطة</Choice><Choice icon={ArrowLeft} selected={data.description_mode === "without_description"} onClick={() => chooseDescriptionMode("without_description")}>بدون وصف — أولوية أقل</Choice></div>{errors.description_mode && <small className="group-error">{errors.description_mode}</small>}</>}
      {step === 4 && data.description_mode === "with_description" && <><p className="eyebrow">التفاصيل</p><h1>{data.service_type === "service" ? "وش الشيء اللي ودك أسويه لك؟" : "وش الموضوع اللي ودك نناقشه؟"}</h1><p className="helper">كل ما كان الوصف أوضح، قدرنا نفهم طلبك أسرع.</p><label className="field textarea"><span>وصف الطلب</span><textarea name="request_description" rows="6" placeholder="اكتب التفاصيل هنا" value={data.request_description} onChange={(event) => { if (!data.request_description) trackFunnelEvent("request_started", data, 4); set("request_description", event.target.value); }} aria-invalid={Boolean(errors.request_description)} />{errors.request_description && <small>{errors.request_description}</small>}</label></>}
      {step === 5 && <><p className="eyebrow">آخر خطوة</p><h1>كيف نتواصل معك؟</h1><div className="stack"><Field label="الاسم الكامل" name="full_name" autoComplete="name" value={data.full_name} onChange={(event) => set("full_name", event.target.value)} error={errors.full_name} />{data.customer_type === "organization_or_project_owner" && <div className="reveal"><Field label="اسم الجهة أو المشروع (اختياري)" name="organization_name" autoComplete="organization" value={data.organization_name} onChange={(event) => set("organization_name", event.target.value)} /></div>}<div><span className="field-label">طريقة التواصل المفضلة</span><div className="choices contact">{contactOptions.map(({ v, l, I }) => <Choice key={v} icon={I} selected={data.preferred_contact_method === v} onClick={() => set("preferred_contact_method", v)}>{l}</Choice>)}</div>{errors.preferred_contact_method && <small className="group-error">{errors.preferred_contact_method}</small>}</div>{["whatsapp", "call"].includes(data.preferred_contact_method) && <div className="reveal"><Field label={data.preferred_contact_method === "whatsapp" ? "رقم WhatsApp" : "رقم الجوال"} name="phone" type="tel" dir="ltr" inputMode="tel" autoComplete="tel" value={data.phone} onChange={(event) => set("phone", event.target.value)} error={errors.phone} /></div>}{data.preferred_contact_method === "email" && <div className="reveal"><Field label="البريد الإلكتروني" name="email" type="email" dir="ltr" inputMode="email" autoComplete="email" placeholder="name@example.com" value={data.email} onChange={(event) => set("email", event.target.value)} error={errors.email} /></div>}</div></>}
    </section>{failed && <div className="submit-error" role="alert">{failed}</div>}<footer>{step > 1 ? <button type="button" className="back" onClick={back}><ArrowRight size={18} /> رجوع</button> : <span />}<button type="button" className="primary" onClick={step === total ? submit : next} disabled={sending}>{sending ? <><span className="spinner" />جاري الإرسال</> : step === total ? <>إرسال الطلب <ArrowLeft size={18} /></> : <>التالي <ArrowLeft size={18} /></>}</button></footer></form><p className="privacy">بياناتك لفهم طلبك والتواصل معك فقط.</p></main>;
}
function Intro() {
  return (
    <main className="intro intro-v2">
      <div className="intro-aura" />
      <div className="orbit">
        <i />
        <i />
        <i />
        <span>
          <Sparkles size={21} />
        </span>
      </div>
      <h1>
        <span className="intro-question">عندك سؤال أو فكرة؟</span>
        <strong>خلّنا نحدد الخطوة المناسبة.</strong>
      </h1>
      <p>جلسة مركزة أو خدمة فعلية، حسب احتياجك.</p>
      <div className="intro-line">
        <span />
      </div>
      <span className="intro-skip">واضح، مباشر، وبدون تعقيد</span>
    </main>
  );
}
let typingTimer;
function triggerTypingFx(event) {
  if (!event.target.matches("input,textarea")) return;
  const shell = event.currentTarget.closest(".shell");
  shell?.classList.remove("typing");
  void shell?.offsetWidth;
  shell?.classList.add("typing");
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => shell?.classList.remove("typing"), 380);
}
function Success() {
  return (
    <main className="shell success-wrap">
      <section className="success">
        <div className="success-mark">
          <Check />
        </div>
        <p className="eyebrow">تم الاستلام</p>
        <h1>وصلني طلبك</h1>
        <p>براجع التفاصيل، وإذا كان الطلب مناسبًا بتواصل معك قريب لتحديد الخطوة التالية.</p>
        <strong>شكرًا لثقتك.</strong>
      </section>
    </main>
  );
}
function AdminApp() {
  const [auth, setAuth] = useState({ loading: true, user: null, error: "" }),
    [rows, setRows] = useState([]),
    [queryText, setQueryText] = useState(""),
    [statusFilter, setStatusFilter] = useState("active"),
    [typeFilter, setTypeFilter] = useState("all"),
    [sourceFilter, setSourceFilter] = useState("all"),
    [sort, setSort] = useState("newest"),
    [selectedId, setSelectedId] = useState(null),
    [dataError, setDataError] = useState(""),
    [analyticsEvents, setAnalyticsEvents] = useState([]),
    [analyticsError, setAnalyticsError] = useState(""),
    [aiUsageEvents, setAIUsageEvents] = useState([]),
    [aiUsageError, setAIUsageError] = useState(""),
    [weeklySettings, setWeeklySettings] = useState(undefined);
  const analysisInFlight = useRef(new Set());
  const analysisAttempted = useRef(new Set());
  const analysisCircuitOpen = useRef(false);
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
              .filter(
                (registration) => registration.scope === `${location.origin}/`,
              )
              .map((registration) => registration.unregister()),
          ),
        )
        .then(() =>
          navigator.serviceWorker.register("/admin-sw-v4.js", {
            scope: "/admin/",
          }),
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
    if (window.location.pathname.startsWith("/admin/live-reports") || window.location.pathname === CONTENT_STUDIO_PATH || window.location.pathname === CONTENT_STUDIO_PATH + "/") return;
    if (window.location.pathname.startsWith("/admin/ai-usage"))
      return subscribeAIUsageEvents(setAIUsageEvents, (e) => setAIUsageError(e.message));
    if (window.location.pathname.startsWith("/admin/analytics"))
      return subscribeAnalyticsEvents(setAnalyticsEvents, (e) => setAnalyticsError(e.message));
    return subscribeSubmissions(setRows, (e) => setDataError(e.message));
  }, [auth.user]);
  useEffect(() => {
    if (auth.user?.email !== OWNER_EMAIL || window.location.pathname !== "/admin") return;
    return subscribeWeeklyHelpSettings(setWeeklySettings, () => setWeeklySettings(null));
  }, [auth.user]);
  useEffect(() => {
    if (auth.user?.email !== OWNER_EMAIL || !draftAIConfigured || weeklySettings === undefined || !rows.length || analysisInFlight.current.size > 0 || analysisCircuitOpen.current) return;
    const settings = { ...(weeklySettings || { free_mode: true, free_trial_ends_on: "" }), bookingUrl: BOOKING_URL };
    const candidate = rows.find((row) => {
      const input = requestAIInput(row, settings);
      const hash = requestAIHash(input);
      return needsRequestAnalysis(row, hash) && !analysisInFlight.current.has(row.id) && !analysisAttempted.current.has(`${row.id}:${hash}`);
    });
    if (!candidate) return;
    const input = requestAIInput(candidate, settings);
    const inputHash = requestAIHash(input);
    input.inputHash = inputHash;
    analysisInFlight.current.add(candidate.id);
    analysisAttempted.current.add(`${candidate.id}:${inputHash}`);
    const run = async () => {
      try {
        await updateSubmission(candidate.id, { ai_review: { ...(candidate.ai_review || {}), schema_version: AI_REVIEW_VERSION, input_hash: inputHash, status: "processing", started_at: new Date().toISOString() } });
        const result = await analyzeRequest(input);
        if (result.inputHash !== inputHash) throw new Error("stale-analysis-response");
        const preserveDraft = candidate.draft_source === "manual" || candidate.draft_status === "approved";
        const changes = {
          ai_review: { schema_version: result.schemaVersion || AI_REVIEW_VERSION, input_hash: inputHash, status: "ready", ...result.analysis, provider: result.meta?.provider || "cloudflare", model: result.meta?.model || "", prompt_version: result.meta?.promptVersion || "review-v3", generated_at: result.meta?.generatedAt || new Date().toISOString() },
        };
        if (!preserveDraft) Object.assign(changes, { draft_message: result.draft.text, draft_source: result.meta?.provider === "safe-template" ? "safe-template-fallback" : "glm-auto", draft_status: "generated", draft_input_hash: inputHash });
        await updateSubmission(candidate.id, changes);
        void recordAIUsageEvent({ provider: result.meta?.provider, model: result.meta?.model, feature: "request-analysis", request_id: candidate.id, status: "success" });
      } catch (error) {
        analysisCircuitOpen.current = true;
        await updateSubmission(candidate.id, { ai_review: { ...(candidate.ai_review || {}), schema_version: AI_REVIEW_VERSION, input_hash: inputHash, status: "error", last_error_code: String(error?.message || "analysis-failed").slice(0, 120) } }).catch(() => {});
        void recordAIUsageEvent({ provider: "cloudflare", model: "", feature: "request-analysis", request_id: candidate.id, status: "error" });
      } finally {
        analysisInFlight.current.delete(candidate.id);
      }
    };
    void run();
  }, [auth.user, rows, weeklySettings]);
  if (auth.loading) return <AdminLoading />;
  if (!auth.user)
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
  if (auth.user.email !== OWNER_EMAIL)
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
  if (window.location.pathname === CONTENT_STUDIO_PATH || window.location.pathname === CONTENT_STUDIO_PATH + "/")
    return <Suspense fallback={<AdminLoading />}><ContentStudio header={<AdminHeader user={auth.user} />} /></Suspense>;
  if (window.location.pathname.startsWith("/admin/live-reports"))
    return <LiveReports user={auth.user} />;
  if (window.location.pathname.startsWith("/admin/ai-usage"))
    return <AIUsageDashboard user={auth.user} events={aiUsageEvents} error={aiUsageError} />;
  if (window.location.pathname.startsWith("/admin/analytics"))
    return <AnalyticsDashboard user={auth.user} events={analyticsEvents} error={analyticsError} />;
  const filtered = rows
    .filter((r) =>
      [displayName(r), requestDescription(r), r.email, r.phone, r.organization_name, r.request_area, r.service_kind, serviceRequestLabel(r)]
        .join(" ")
        .toLowerCase()
        .includes(queryText.toLowerCase()),
    )
    .filter((r) => statusFilterMatches(r, statusFilter))
    .filter((r) => typeFilter === "all" || r.customer_type === typeFilter)
    .filter(
      (r) => sourceFilter === "all" || (r.source || "direct") === sourceFilter,
    )
    .sort((a, b) => {
      const aTime = a.submitted_at?.seconds || 0;
      const bTime = b.submitted_at?.seconds || 0;
      return sort === "oldest" ? aTime - bTime : bTime - aTime;
	    });
	  const typeSuggestionRows = filtered
	    .map((row) => ({ row, suggestion: aiTypeSuggestion(row) }))
	    .filter((item) => item.suggestion)
	    .slice(0, 4);
	  const selected = rows.find((row) => row.id === selectedId);
  return (
    <main className="admin-shell">
      <AdminHeader user={auth.user} />
      <Stats rows={rows} />
      {/* <WeeklySupportSection rows={rows} onOpen={(row) => setSelectedId(row.id)} /> */}
      <section className="requests">
        <div className="requests-head">
          <div>
            <p className="admin-kicker">إدارة الطلبات</p>
            <h2>طلبات الجلسات والخدمات</h2>
          </div>
          <span className="results-count">
            {filtered.length} من {rows.length}
          </span>
        </div>
        <div className="filters" aria-label="فلترة الطلبات">
          <label className="search">
            <Search size={17} />
            <input
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث بالاسم أو المشكلة"
            />
          </label>
          <div className="status-filter-tabs" role="list" aria-label="حالة الطلب">
            <SlidersHorizontal size={16} />
            {statusFilterOptions.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className={statusFilter === value ? "active" : ""}
                onClick={() => setStatusFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="filter-control">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              aria-label="نوع العميل"
            >
              <option value="all">كل العملاء</option>
              <option value="individual">أفراد</option>
              <option value="organization_or_project_owner">جهات وأصحاب مشاريع</option>
              <option value="organization">جهات قديمة</option>
            </select>
          </label>
          <label className="filter-control">
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="المصدر"
            >
              <option value="all">كل المصادر</option>
              <option value="tiktok">TikTok</option>
              <option value="linkedin">LinkedIn</option>
              <option value="live">Live</option>
              <option value="direct">Direct</option>
              <option value="referral">إحالة</option>
              <option value="other">Other</option>
              <option value="instagram">Instagram (قديم)</option>
            </select>
          </label>
          <label className="filter-control sort-control">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="الترتيب"
            >
              <option value="newest">الأحدث أولًا</option>
              <option value="oldest">الأقدم أولًا</option>
            </select>
          </label>
        </div>
	        {dataError && (
	          <div className="submit-error">تعذر تحميل الطلبات: {dataError}</div>
	        )}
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
	        <div className="requests-table-wrap">
          <table className="requests-table">
            <thead>
              <tr>
                <th>العميل</th>
                <th>الطلب</th>
                <th>النوع</th>
                <th>الحالة</th>
                <th>الوصف / الأولوية</th>
                <th>التواصل</th>
                <th>التاريخ</th>
                <th aria-label="فتح" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
	                <RequestRow
	                  key={row.id}
	                  row={row}
	                  onOpen={() => setSelectedId(row.id)}
	                  onStatusChange={async (id, status) => { try { await updateSubmission(id, { status }); } catch { setDataError("تعذر تحديث الحالة"); } }}
	                />
              ))}
            </tbody>
          </table>
        </div>
        <div className="request-cards-mobile">
          {filtered.map((row) => (
	            <RequestMobileCard
	              key={row.id}
	              row={row}
	              onOpen={() => setSelectedId(row.id)}
	              onStatusChange={async (id, status) => { try { await updateSubmission(id, { status }); } catch { setDataError("تعذر تحديث الحالة"); } }}
	            />
          ))}
        </div>
        <div>
          {!filtered.length && !dataError && (
            <div className="empty">ما فيه طلبات تطابق الفلاتر.</div>
          )}
        </div>
      </section>
      {selected && (
        <RequestDrawer key={selected.id} row={selected} weeklySettings={weeklySettings} onClose={() => setSelectedId(null)} />
      )}
    </main>
  );
}
function LiveReports({ user }) {
  const [sessions, setSessions] = useState([]), [tab, setTab] = useState("overview"), [selectedId, setSelectedId] = useState(null), [json, setJson] = useState(""), [message, setMessage] = useState(""), [preview, setPreview] = useState([]), [search, setSearch] = useState("");
  useEffect(() => subscribeLiveSessions(setSessions, (e) => setMessage(e.message)), []);
  const selected = sessions.find((s) => s.id === selectedId) || sessions[0], summary = summarizeSessions(sessions);
  const filteredSessions = sessions.filter((s) => `${s.title} ${s.date} ${s.id}`.toLowerCase().includes(search.toLowerCase()));
  const qualitative = sessions.filter((session) => session.observations?.length || session.insights?.length || session.report_sections?.decision_summary?.length);
  const validateImport = () => { setMessage(""); setPreview([]); const result = prepareLiveSessionImport(json, sessions.map((session) => session.id)); if (result.errors.length) return setMessage(result.errors.join(" · ")); setPreview(result.items); };
  const importJson = async () => { if (!preview.length) return validateImport(); setMessage(""); try { for (const item of preview) await saveLiveSession(item); setJson(""); setPreview([]); setMessage("تم حفظ التقرير وتحديث لوحة البيانات"); setTab("sessions"); } catch (error) { setMessage(error.message === "live-session-duplicate" ? "هذا المعرّف موجود مسبقًا. حدّث القائمة وغيّر المعرّف." : "تعذر حفظ التقرير. تحقق من الاتصال والصلاحيات."); } };
  const loadFile = async (event) => { const file=event.target.files?.[0]; if (!file) return; if (!file.name.endsWith(".json")) return setMessage("اختر ملف JSON فقط"); setJson(await file.text()); setPreview([]); setMessage(""); };
  const copyText = async (text, successMessage) => { try { await navigator.clipboard.writeText(text); setMessage(successMessage); } catch { setMessage("تعذر النسخ تلقائيًا. حدّد النص وانسخه يدويًا."); } };
  const copyAiTemplate = () => copyText(LIVE_REPORT_JSON_TEMPLATE, "تم نسخ قالب JSON صالح");
  const downloadText = (filename, text) => { const url = URL.createObjectURL(new Blob([text], { type: "application/json;charset=utf-8" })); const link = document.createElement("a"); link.href = url; link.download = filename; document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 0); setMessage(`تم تنزيل ${filename}`); };
  const metric = (label, value, suffix="") => <article className="live-card"><small>{label}</small><strong>{value == null ? "—" : `${value.toLocaleString("ar-SA")}${suffix}`}</strong></article>;
  return <main className="admin-shell"><AdminHeader user={user} /><section className="live-reports"><div className="live-head"><div><p className="admin-kicker">تحليل البثوث</p><h1>تقارير البثوث</h1><p className="live-muted">قراءات تشغيلية مبنية على التقارير المستوردة فقط.</p></div><button className="live-action" onClick={() => setTab("import")}>+ إضافة تقرير</button></div><nav className="live-tabs">{[["overview","نظرة عامة"],["sessions","البثوث"],["report","التقرير"],["insights","القراءات والقرارات"],["import","استيراد"]].map(([key,label]) => <button key={key} className={tab===key?"active":""} onClick={() => setTab(key)}>{label}</button>)}</nav>{message && <p className="live-status" role="status">{message}</p>}
    {tab === "overview" && <><div className="live-grid">{metric("إجمالي البثوث",summary.count)}{metric("المشاهدات",summary.views)}{metric("المشاهدون الفريدون",summary.unique_viewers)}{metric("متوسط المشاهدة",summary.average_watch_seconds," ثانية")}{metric("Peak concurrent",summary.peak_concurrent)}{metric("متابعون جدد",summary.new_followers)}{metric("التعليقات",summary.comments)}{metric("الإعجابات",summary.likes)}</div>{sessions.length ? <><MetricLineChart sessions={sessions} /><div className="live-chart-grid">{[["المتابعون الجدد","new_followers"],["ذروة المشاهدين","peak_concurrent"],["متوسط مدة المشاهدة","average_watch_seconds"],["التعليقات","comments"],["الإعجابات","likes"]].map(([label,key]) => <SessionMetricChart key={key} sessions={sessions} label={label} metricKey={key} />)}</div></> : <section className="live-card live-panel"><h2>لا توجد تقارير بعد</h2><p className="live-muted">أضف أول تقرير JSON لبدء لوحة البثوث.</p></section>}</>}
    {tab === "sessions" && <section><input className="live-search" type="search" placeholder="ابحث بالعنوان أو التاريخ أو المعرّف" value={search} onChange={(e)=>setSearch(e.target.value)} /><div className="live-session-list">{filteredSessions.length ? filteredSessions.map(s=><button className={`live-session ${selected?.id===s.id?"selected":""}`} key={s.id} onClick={()=>{setSelectedId(s.id);setTab("report")}}><span><b>{s.title}</b><small>{s.date} · {s.duration_minutes || "—"} دقيقة</small></span><span>{Number(s.metrics?.views||0).toLocaleString("ar-SA")} مشاهدة</span></button>) : <p className="live-muted">لا توجد بثوث مطابقة.</p>}</div></section>}
    {tab === "report" && <section className="live-panel">{selected ? <><div className="live-card"><p className="admin-kicker">{selected.date}</p><h2>{selected.title}</h2><div className="live-grid">{metric("المشاهدات",selected.metrics?.views)}{metric("المشاهدون الفريدون",selected.metrics?.unique_viewers)}{metric("Peak concurrent",selected.metrics?.peak_concurrent)}{metric("متابعون جدد",selected.metrics?.new_followers)}</div></div><AudienceCharts audience={selected.audience}/><div className="live-report-columns"><LiveReportBlock title="الملاحظات" items={selected.observations}/><LiveReportBlock title="القراءات" items={selected.insights}/><LiveReportBlock title="اقتراحات البث القادم" items={selected.report_sections?.next_live_suggestions}/><LiveReportBlock title="أفكار المحتوى" items={selected.report_sections?.tofu_content_ideas}/><LiveReportBlock title="ملخص القرارات" items={selected.report_sections?.decision_summary}/><LiveReportBlock title="ملاحظات تنظيمية" items={selected.report_sections?.regulatory_notes}/></div><DerivedMetricsCard session={selected}/></> : <p className="live-muted">اختر بثًا من قسم البثوث.</p>}</section>}
    {tab === "insights" && <section className="live-card"><h2>البيانات ← الملاحظة ← القراءة ← القرار</h2>{qualitative.length ? qualitative.map((session)=><div className="decision-flow" key={session.id}><span><b>البيانات</b>{session.metrics?.views != null ? `${session.metrics.views.toLocaleString("ar-SA")} مشاهدة` : "لا يوجد قياس رقمي مرتبط"}</span><span><b>الملاحظة</b>{formatLiveList(session.observations) || "لا توجد ملاحظات"}</span><span><b>القراءة</b>{formatLiveList(session.insights) || "لا توجد قراءة"}</span><span><b>القرار</b>{formatLiveList(session.report_sections?.decision_summary) || "يحتاج قرارًا"}</span></div>) : <p className="live-muted">لا توجد قراءات نوعية بعد.</p>}<p className="live-muted">تُعرض الإشارات المتكررة كفرص نوعية، ولا تتحول إلى نسب دون قياس صريح.</p></section>}
    {tab === "import" && <section className="live-card live-import"><h2>إضافة تقرير JSON</h2><p className="live-muted">استخدم القالب، عبّئ القيم، ثم ارفع الملف أو الصق JSON. التحقق والمعاينة منفصلان عن الحفظ.</p><section className="live-template"><div className="live-template-head"><div><h3>القالب canonical</h3><p className="live-muted">JSON صالح ومتوافق مع مخطط تقارير TikTok Live الحالي.</p></div><div className="live-template-actions"><button type="button" className="live-copy" onClick={copyAiTemplate}>نسخ القالب</button><button type="button" className="live-copy" onClick={() => downloadText("tiktok-live-report-template.json", LIVE_REPORT_JSON_TEMPLATE)}>تنزيل القالب</button></div></div><textarea className="live-template-text" readOnly value={LIVE_REPORT_JSON_TEMPLATE} aria-label="قالب JSON canonical لتقرير TikTok Live" /><details className="live-schema"><summary>عرض مخطط التحقق</summary><p className="live-muted">الحقول الأساسية: <code>id</code> و<code>date</code> و<code>title</code> و<code>metrics</code> و<code>observations</code> و<code>insights</code>. القيم الرقمية غير السالبة، والتاريخ بصيغة YYYY-MM-DD.</p><div className="live-template-actions"><button type="button" className="live-copy" onClick={() => copyText(LIVE_REPORT_JSON_SCHEMA_TEXT, "تم نسخ مخطط التحقق")}>نسخ المخطط</button><button type="button" className="live-copy" onClick={() => downloadText("tiktok-live-report.schema.json", LIVE_REPORT_JSON_SCHEMA_TEXT)}>تنزيل المخطط</button></div><pre>{LIVE_REPORT_JSON_SCHEMA_TEXT}</pre></details></section><div className="live-import-divider"><span>إدخال التقرير</span></div><label className="live-file-label">رفع ملف JSON<input type="file" accept="application/json,.json" onChange={loadFile} /></label><label className="live-input-label" htmlFor="live-json-input">JSON التقرير</label><textarea id="live-json-input" value={json} onChange={e=>{setJson(e.target.value);setPreview([]);setMessage("")}} placeholder={'{"id":"live-001","date":"2026-09-17","title":"مثال","metrics":{"views":1200},"observations":[],"insights":[]'} aria-label="JSON التقرير المراد التحقق منه" />{preview.length > 0 && <LiveImportPreview items={preview} />}{preview.length === 0 && json && <p className="live-hint">اضغط «تحقق ومعاينة» لإظهار المخرج المنظم أسفل الإدخال.</p>}<div className="live-import-actions"><button className="live-action" onClick={importJson}>{preview.length ? "تأكيد وحفظ" : "تحقق ومعاينة"}</button>{(json || preview.length > 0) && <button className="live-copy" onClick={() => { setJson(""); setPreview([]); setMessage(""); }}>إلغاء</button>}</div></section>}
  </section></main>;
}
function chartPoints(values, width=720, height=260) { const pad={left:52,right:20,top:18,bottom:38}, max=Math.max(...values,1), step=values.length>1?(width-pad.left-pad.right)/(values.length-1):0; return values.map((v,i)=>`${pad.left+i*step},${height-pad.bottom-(Number(v)||0)/max*(height-pad.top-pad.bottom)}`).join(" "); }
function ChartGrid({ values, width=720, height=260 }) { const max=Math.max(...values,1), pad={left:52,right:20,top:18,bottom:38}; return [0,.25,.5,.75,1].map((r)=><g key={r}><line x1={pad.left} x2={width-pad.right} y1={height-pad.bottom-r*(height-pad.top-pad.bottom)} y2={height-pad.bottom-r*(height-pad.top-pad.bottom)} className="chart-grid"/><text x={pad.left-9} y={height-pad.bottom-r*(height-pad.top-pad.bottom)+4} textAnchor="end">{Math.round(max*r).toLocaleString("ar-SA")}</text></g>); }
function MetricLineChart({ sessions }) { const ordered=[...sessions].sort((a,b)=>String(a.date).localeCompare(String(b.date))); const views=ordered.map(s=>Number(s.metrics?.views)||0), unique=ordered.map(s=>Number(s.metrics?.unique_viewers)||0), all=[...views,...unique]; return <section className="live-card live-chart-card"><div className="chart-heading"><div><h2>المشاهدات عبر الأيام</h2><p>مقارنة إجمالي المشاهدات بالمشاهدين الفريدين لكل بث</p></div><span className="chart-count">{ordered.length} بثوث</span></div><div className="live-line-chart"><svg viewBox="0 0 720 260" role="img" aria-label="مخطط المشاهدات والمشاهدين الفريدين"><ChartGrid values={all}/><polyline points={chartPoints(views)} className="broadcast-line views-line"/><polyline points={chartPoints(unique)} className="broadcast-line unique-line"/>{ordered.map((s,i)=>{const x=52+(ordered.length>1?i*648/(ordered.length-1):0); return <g key={s.id}><circle cx={x} cy={208-(views[i]/Math.max(...all,1))*190} r="5" className="chart-point views-point"><title>{`${s.title}: ${views[i].toLocaleString("ar-SA")} مشاهدة`}</title></circle><circle cx={x} cy={208-(unique[i]/Math.max(...all,1))*190} r="5" className="chart-point unique-point"><title>{`${s.title}: ${unique[i].toLocaleString("ar-SA")} مشاهد فريد`}</title></circle><text x={x} y="238" textAnchor="middle">{s.date}</text></g>})}</svg></div><div className="chart-legend"><span><i />المشاهدات</span><span><i className="unique-dot" />المشاهدون الفريدون</span></div></section>; }
function SessionMetricChart({ sessions, label, metricKey }) { const ordered=[...sessions].sort((a,b)=>String(a.date).localeCompare(String(b.date))); const values=ordered.map(s=>Number(s.metrics?.[metricKey])||0); return <section className="live-card live-mini-chart"><div className="mini-chart-heading"><h3>{label}</h3><span>{Math.max(...values,0).toLocaleString("ar-SA")}</span></div><div className="live-line-chart"><svg viewBox="0 0 720 210" role="img" aria-label={`${label} لكل بث`}><ChartGrid values={values} height={210}/><polyline points={chartPoints(values,720,210)} className="broadcast-line metric-line"/>{ordered.map((s,i)=>{const x=52+(ordered.length>1?i*648/(ordered.length-1):0); return <circle key={s.id} cx={x} cy={172-(values[i]/Math.max(...values,1))*154} r="5" className="chart-point metric-point"><title>{`${s.title}: ${values[i].toLocaleString("ar-SA")}`}</title></circle>})}</svg></div></section>; }
const audienceColors = ["#146c51", "#d87845", "#5963a9", "#b99a39", "#8a5c93", "#4d8797"];
const audienceLabels = {
  gender: { male: "ذكور", female: "إناث" },
  age: { "18-24": "18–24", "25-34": "25–34", "35+": "+35" },
  countries_or_regions: { "Saudi Arabia": "السعودية" },
};
function audienceLabel(group, key) { return audienceLabels[group]?.[key] || key.replaceAll("_", " "); }
function AudienceEmpty() { return <div className="audience-empty"><span>—</span><p>لا توجد بيانات رقمية</p></div>; }
function AudienceDonut({ entries, hasData }) {
  if (!hasData) return <AudienceEmpty />;
  let cursor = 0;
  const gradient = entries.map((entry, index) => { const start = cursor; cursor += entry.share; return `${audienceColors[index % audienceColors.length]} ${start}% ${cursor}%`; }).join(", ");
  return <div className="audience-donut-wrap"><div className="audience-donut" style={{ background: `conic-gradient(${gradient})` }} role="img" aria-label={entries.map((entry) => `${audienceLabel("gender", entry.key)} ${entry.percentage}%`).join("، ")}><span><b>{entries.length}</b><small>فئات</small></span></div><div className="audience-legend">{entries.map((entry,index)=><div key={entry.key}><i style={{background:audienceColors[index%audienceColors.length]}}/><span>{audienceLabel("gender",entry.key)}</span><b>{entry.percentage}%</b></div>)}</div></div>;
}
function AudienceBars({ group, entries, hasData }) {
  if (!hasData) return <AudienceEmpty />;
  return <div className="audience-bars">{entries.map((entry,index)=><div className="audience-bar" key={entry.key}><div><span>{audienceLabel(group,entry.key)}</span><b>{entry.percentage}%</b></div><i><em style={{width:`${entry.share}%`,background:audienceColors[index%audienceColors.length]}}/></i></div>)}</div>;
}
function AudienceCharts({ audience }) {
  const gender=normalizeAudienceDistribution(audience?.gender), age=normalizeAudienceDistribution(audience?.age), countries=normalizeAudienceDistribution(audience?.countries_or_regions);
  return <section className="live-card audience-card"><div className="audience-heading"><div><p className="admin-kicker">الجمهور</p><h2>توزيع الجمهور</h2></div><span>تظهر النسب عند توفر قياسات رقمية</span></div><div className="audience-grid"><article><h3>الجنس</h3><AudienceDonut {...gender}/></article><article><h3>الفئات العمرية</h3><AudienceBars group="age" {...age}/></article><article><h3>الدول والمناطق</h3><AudienceBars group="countries_or_regions" {...countries}/></article></div></section>;
}
const derivedMetricLabels = {
  followConversion: "تحويل المتابعة",
  commentIntensity: "كثافة التعليقات",
  likeAffinity: "نسبة الإعجابات",
  shareIntent: "نية المشاركة",
  peakRetention: "احتفاظ الذروة",
};
function DerivedMetricsCard({ session }) {
  const metrics=derivedMetrics(session);
  return <section className="live-card live-panel derived-card"><h3>المؤشرات المشتقة</h3><div className="metric-pairs">{Object.entries(derivedMetricLabels).map(([key,label])=><span key={key}><b>{label}</b>{metrics[key] == null ? "—" : `${metrics[key].toLocaleString("ar-SA")}%`}</span>)}</div><details><summary>عرض JSON الخام</summary><button className="live-copy" onClick={()=>navigator.clipboard.writeText(JSON.stringify(session,null,2))}>نسخ JSON</button><pre>{JSON.stringify(session,null,2)}</pre></details></section>;
}
function LiveImportPreview({ items }) {
  return <section className="live-preview" aria-live="polite"><div className="live-preview-head"><div><h3>مخرج التحقق والمعاينة</h3><p className="live-muted">لم يُحفظ بعد. راجع هذه البيانات ثم اضغط «تأكيد وحفظ».</p></div><strong>{items.length} تقرير</strong></div>{items.map((item) => <article className="live-preview-item" key={item.id}><div className="live-preview-title"><strong>{item.title}</strong><span dir="ltr">{item.date} · {item.id}</span></div><div className="live-preview-metrics">{[["المشاهدات","views"],["المشاهدون الفريدون","unique_viewers"],["متابعون جدد","new_followers"],["التعليقات","comments"]].map(([label,key]) => <span key={key}><small>{label}</small><b>{item.metrics?.[key] == null ? "—" : Number(item.metrics[key]).toLocaleString("ar-SA")}</b></span>)}</div>{(item.observations.length || item.insights.length) ? <p className="live-muted">{item.observations.length ? `ملاحظات: ${formatLiveList(item.observations)}` : ""}{item.insights.length ? `${item.observations.length ? " · " : ""}قراءات: ${formatLiveList(item.insights)}` : ""}</p> : null}</article>)}</section>;
}
function formatLiveItem(item) { if (item == null) return ""; if (typeof item === "string") return item; return item.text || item.title || item.label || JSON.stringify(item); }
function formatLiveList(items) { return Array.isArray(items) ? items.map(formatLiveItem).filter(Boolean).join(" · ") : formatLiveItem(items); }
function LiveReportBlock({ title, items }) { const list=Array.isArray(items)?items:items&&typeof items==="object"?Object.entries(items).map(([key,value])=>`${key}: ${formatLiveItem(value)}`):items?[items]:[]; if (!list.length) return null; return <section className="live-card"><h3>{title}</h3>{list.map((item,i)=><p className="live-insight" key={i}>{formatLiveItem(item)}</p>)}</section>; }
function AdminLoading() {
  return (
    <main className="admin-login">
      <span className="spinner dark" />
    </main>
  );
}
function AdminLogin({ onLogin, error }) {
  return (
    <main className="admin-login">
      <section className="admin-login-card">
        <img
          className="admin-app-icon"
          src="/admin-app-icon-v2-512.png"
          alt="أيقونة تطبيق طلبات خالد"
        />
        <p className="admin-kicker">AI · WORKFLOW</p>
        <h1>طلبات خالد</h1>
        <p>راجع طلبات الجلسات والخدمات من مكان واحد.</p>
        <button className="google-button" onClick={onLogin}>
          <LogIn size={19} /> الدخول بحساب Google
        </button>
        <small className="install-hint">
          على الآيفون: افتحها من Safari ثم اختر «إضافة إلى الشاشة الرئيسية».
        </small>
        {error && <div className="submit-error">{error}</div>}
      </section>
    </main>
  );
}
function AdminHeader({ user }) {
  return (
    <header className="admin-header">
      <div className="admin-brand">
        <img src="/khaled-ai-workflow-logo-v1.png" alt="" />
        <span>
          <b>طلبات خالد</b>
          <small>AI Workflow</small>
        </span>
      </div>
      <nav className="admin-nav" aria-label="التنقل في لوحة الإدارة">
        <a href="/admin" className={window.location.pathname === "/admin" || window.location.pathname === "/admin/" ? "active" : ""}><ListChecks size={16} /> الطلبات</a>
        <a href="/admin/analytics" className={window.location.pathname.startsWith("/admin/analytics") ? "active" : ""}><BarChart3 size={16} /> التحليلات</a>
        <a href="/admin/ai-usage" className={window.location.pathname.startsWith("/admin/ai-usage") ? "active" : ""}><BarChart3 size={16} /> استخدام الذكاء</a>
        <a href={CONTENT_STUDIO_PATH} className={window.location.pathname.replace(/\/$/, "") === CONTENT_STUDIO_PATH ? "active" : ""} aria-current={window.location.pathname.replace(/\/$/, "") === CONTENT_STUDIO_PATH ? "page" : undefined}><Sparkles size={16} /> استوديو المحتوى</a>
        <a href="/admin/live-reports" className={window.location.pathname.startsWith("/admin/live-reports") ? "active" : ""}><BarChart3 size={16} /> تحليل البثوث</a>
      </nav>
      <div className="admin-user">
        <span>
          <b>{user.displayName || "خالد"}</b>
          <small>{user.email}</small>
        </span>
        {user.photoURL && <img src={user.photoURL} alt="" />}
        <button onClick={signOutAdmin}>
          <LogOut size={18} />
        </button>
      </div>
    </header>
  );
}

const funnelStages = [
  ["form_view", "مشاهدة النموذج"],
  ["customer_type_selected", "اختيار نوع العميل"],
  ["service_type_selected", "اختيار الخدمة"],
  ["request_started", "بدء وصف الطلب"],
  ["contact_step_reached", "الوصول للتواصل"],
  ["generate_lead", "إرسال الطلب"],
];
const sourceLabels = { tiktok: "TikTok", linkedin: "LinkedIn", live: "Live", direct: "Direct", referral: "Referral", other: "Other" };
const serviceLabels = { short_session: "استشارة قصيرة", deep_session: "استشارة معمقة", service: "خدمة" };
const customerLabels = { individual: "فرد", organization_or_project_owner: "جهة / صاحب مشروع" };

function AIUsageDashboard({ user, events, error }) {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const timeOf = (event) => event.created_at?.toMillis?.() || 0;
  const success = events.filter((event) => (event.status || "success") === "success");
  const today = success.filter((event) => timeOf(event) >= startOfToday);
  const month = success.filter((event) => timeOf(event) >= startOfMonth);
  const last = success.slice(0, 20);
  const model = success.find((event) => event.model)?.model || "@cf/zai-org/glm-4.7-flash";
  const nextReset = new Intl.DateTimeFormat("ar-SA", { dateStyle: "full" }).format(nextMonth);
  return <main className="admin-shell analytics-shell">
    <AdminHeader user={user} />
    <section className="analytics-heading">
      <div>
        <p className="admin-kicker">Workers AI Usage</p>
        <h1>استخدام الذكاء</h1>
        <p>تتبع داخلي لمرات توليد المسودات داخل هذا التطبيق. الحد الرسمي والرصيد الفعلي يبقى في لوحة Cloudflare.</p>
      </div>
    </section>
    {error && <div className="submit-error">تعذر تحميل استخدام الذكاء: {error}</div>}
    <section className="analytics-kpis">
      <AnalyticsKpi label="اليوم" value={today.length} />
      <AnalyticsKpi label="هذا الشهر" value={month.length} />
      <AnalyticsKpi label="كل المسجل" value={success.length} />
      <AnalyticsKpi label="النموذج" value={model.split("/").pop()} />
      <AnalyticsKpi label="المزود" value="Cloudflare" />
      <AnalyticsKpi label="تجدد العداد الشهري" value={nextReset} />
    </section>
    <section className="analytics-grid">
      <article className="analytics-card">
        <h2>ملاحظة الحدود</h2>
        <p className="live-muted">Cloudflare Workers AI يحاسب حسب سياسة حساب Cloudflare والـquota المتاحة له. هذه الصفحة تقيس استخدامنا من داخل التطبيق: كل ضغطة توليد ناجحة = عملية واحدة.</p>
        <p className="live-muted">إذا احتجنا رقم quota رسمي أو تكلفة دقيقة، نراجعه من Cloudflare Dashboard لأن استجابة النموذج الحالية لا ترجع عداد الرصيد.</p>
      </article>
      <article className="analytics-card">
        <h2>آخر عمليات التوليد</h2>
        <div className="ai-usage-list">
          {last.length ? last.map((event) => <div key={event.id}>
            <span><b>{event.model?.split("/").pop() || "model"}</b><small>{event.request_id || "draft"}</small></span>
            <strong>{formatEventTime(event.created_at)}</strong>
          </div>) : <p className="mini-empty">ما فيه استخدام مسجل بعد.</p>}
        </div>
      </article>
    </section>
  </main>;
}
function formatEventTime(timestamp) {
  const date = timestamp?.toDate?.();
  if (!date) return "الآن";
  return new Intl.DateTimeFormat("ar-SA", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function AnalyticsDashboard({ user, events, error }) {
  const [range, setRange] = useState("30"), [source, setSource] = useState("all"), [customer, setCustomer] = useState("all"), [service, setService] = useState("all"), [showFullTimeline, setShowFullTimeline] = useState(false);
  const cutoff = range === "all" ? 0 : Date.now() - Number(range) * 86400000;
  const filtered = events.filter((event) => {
    const time = event.created_at?.toMillis?.() || 0;
    return (!cutoff || time >= cutoff) && (source === "all" || event.source === source) && (customer === "all" || event.customer_type === customer) && (service === "all" || event.service_type === service);
  });
  const count = (name) => filtered.filter((event) => event.event_name === name).length;
  const views = count("form_view"), starts = count("request_started"), contact = count("contact_step_reached"), leads = count("generate_lead");
  const sessions = new Set(filtered.map((event) => event.session_id)).size;
  const conversion = views ? `${Math.round((leads / views) * 100)}%` : "N/A";
  const byDay = aggregateByDay(filtered, range === "1" ? 1 : range === "7" ? 7 : 30);
  return <main className="admin-shell analytics-shell">
    <AdminHeader user={user} />
    <section className="analytics-heading"><div><p className="admin-kicker">Analytics</p><h1>رحلة الزوار والطلبات</h1><p>بيانات تشغيلية مختصرة بدون معلومات شخصية.</p></div></section>
    <section className="analytics-filters" aria-label="فلاتر التحليلات">
      <select value={range} onChange={(e) => setRange(e.target.value)}><option value="1">اليوم</option><option value="7">7 أيام</option><option value="30">30 يومًا</option><option value="all">كل الوقت</option></select>
      <select value={source} onChange={(e) => setSource(e.target.value)}><option value="all">كل المصادر</option>{Object.entries(sourceLabels).map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select>
      <select value={customer} onChange={(e) => setCustomer(e.target.value)}><option value="all">كل العملاء</option>{Object.entries(customerLabels).map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select>
      <select value={service} onChange={(e) => setService(e.target.value)}><option value="all">كل الخدمات</option>{Object.entries(serviceLabels).map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select>
    </section>
    {error && <div className="submit-error">تعذر تحميل التحليلات: {error}</div>}
    <section className="analytics-kpis">
      <AnalyticsKpi label="الزوار / الجلسات" value={sessions} />
      <AnalyticsKpi label="مشاهدات النموذج" value={views} />
      <AnalyticsKpi label="بدأوا الوصف" value={starts} />
      <AnalyticsKpi label="وصلوا للتواصل" value={contact} />
      <AnalyticsKpi label="طلبات مكتملة" value={leads} />
      <AnalyticsKpi label="نسبة التحويل" value={conversion} />
    </section>
    {!filtered.length && !error ? <section className="analytics-empty"><BarChart3 /><h2>ما فيه بيانات ضمن الفلاتر الحالية</h2><p>تبدأ الأرقام بالظهور مع زيارات النموذج الجديدة.</p></section> : <>
      <section className="analytics-grid">
        <article className="analytics-card funnel-card"><h2>مسار النموذج</h2><div className="funnel-list">{funnelStages.map(([name,label], index) => { const value = count(name), previous = index ? count(funnelStages[index - 1][0]) : value, rate = previous ? Math.round(value / previous * 100) : null, drop = previous ? Math.max(previous - value, 0) : 0; return <div key={name}><span><b>{label}</b><small>{index ? `${rate ?? "N/A"}% من المرحلة السابقة · فقد ${drop}` : "نقطة البداية"}</small></span><strong>{value}</strong><i style={{ width: `${views ? Math.min(value / views * 100, 100) : 0}%` }} /></div>; })}</div></article>
        <TimelineChart days={showFullTimeline ? byDay : focusTimeline(byDay)} canExpand={focusTimeline(byDay).length < byDay.length} showFull={showFullTimeline} onToggleFull={() => setShowFullTimeline((value) => !value)} />
      </section>
      <section className="analytics-grid three"><Breakdown title="مصادر الزيارة" rows={breakdown(filtered.filter(e => e.event_name === "form_view"), "source", sourceLabels)} /><Breakdown title="الطلب على الخدمات" rows={breakdown(filtered.filter(e => e.event_name === "service_type_selected"), "service_type", serviceLabels)} /><Breakdown title="نوع العميل" rows={breakdown(filtered.filter(e => e.event_name === "customer_type_selected"), "customer_type", customerLabels)} /></section>
    </>}
  </main>;
}
function AnalyticsKpi({ label, value }) { return <article><small>{label}</small><strong>{value}</strong></article>; }
function TimelineChart({ days, canExpand, showFull, onToggleFull }) {
  const width = 720, height = 220, top = 18, bottom = 38, side = 52, end = 18;
  const plotHeight = height - top - bottom;
  const plotWidth = width - side - end;
  const x = (index) => side + (days.length > 1 ? index / (days.length - 1) * plotWidth : plotWidth / 2);
  const y = (value) => top + plotHeight - (value / days.max) * plotHeight;
  const points = (key) => days.map((day, index) => `${x(index)},${y(day[key])}`).join(" ");
  const area = `${side},${top + plotHeight} ${points("views")} ${side + plotWidth},${top + plotHeight}`;
  const labelIndexes = [...new Set([0, Math.round((days.length - 1) * .25), Math.round((days.length - 1) * .5), Math.round((days.length - 1) * .75), days.length - 1])];
  const yTicks = [1, .5, 0];
  const totalViews = days.reduce((sum, day) => sum + day.views, 0);
  const totalLeads = days.reduce((sum, day) => sum + day.leads, 0);
  const rangeLabel = days.length ? `من ${days[0].label} إلى ${days[days.length - 1].label}` : "";
  return <article className="analytics-card timeline-card">
    <header className="chart-heading">
      <div><h2>الزيارات والطلبات</h2><p>اتجاه النشاط · {rangeLabel}</p></div>
      <div className="chart-totals"><span><b>{totalViews}</b> زيارة</span><span><b>{totalLeads}</b> طلب</span></div>
    </header>
    <div className="timeline-chart" role="img" aria-label={`مخطط الزيارات والطلبات: ${totalViews} زيارة و${totalLeads} طلب`}>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        {yTicks.map((ratio) => {
          const tickY = top + plotHeight * (1 - ratio);
          return <g key={ratio}>
            <line className="chart-gridline" x1={side} x2={width - end} y1={tickY} y2={tickY} />
            <text className="chart-y-label" x={side - 10} y={tickY + 4} textAnchor="end">{Math.round(days.max * ratio).toLocaleString("ar-SA")}</text>
          </g>;
        })}
        <polygon className="visits-area" points={area} />
        <polyline className="visits-line" points={points("views")} />
        <polyline className="leads-line" points={points("leads")} />
        {days.map((day, index) => day.views || day.leads ? <g key={day.key}>
          {day.views > 0 && <circle className="visits-point" cx={x(index)} cy={y(day.views)} r="3.5"><title>{`${day.label}: ${day.views} زيارة`}</title></circle>}
          {day.leads > 0 && <circle className="leads-point" cx={x(index)} cy={y(day.leads)} r="3.5"><title>{`${day.label}: ${day.leads} طلب`}</title></circle>}
        </g> : null)}
        {labelIndexes.map((index) => <text key={days[index].key} x={x(index)} y={height - 10} textAnchor={index === 0 ? "start" : index === days.length - 1 ? "end" : "middle"}>{days[index].label}</text>)}
      </svg>
    </div>
    <footer className="chart-footer"><div className="chart-legend"><span><i />زيارات</span><span><i className="lead" />طلبات</span></div>{canExpand || showFull ? <button type="button" className="timeline-range-toggle" onClick={onToggleFull}>{showFull ? "التركيز على النشاط" : "عرض الفترة كاملة"}</button> : null}</footer>
  </article>;
}
function breakdown(events, key, labels) { const counts = {}; events.forEach((event) => { const value = event[key] || "other"; counts[value] = (counts[value] || 0) + 1; }); return Object.entries(labels).map(([value,label]) => ({ label, value: counts[value] || 0 })).filter((row) => row.value); }
function Breakdown({ title, rows }) { const max = Math.max(...rows.map((row) => row.value), 1); return <article className="analytics-card breakdown"><h2>{title}</h2>{rows.length ? rows.map((row) => <div key={row.label}><span><b>{row.label}</b><strong>{row.value}</strong></span><i><em style={{ width: `${row.value / max * 100}%` }} /></i></div>) : <p className="mini-empty">لا توجد بيانات بعد.</p>}</article>; }
function aggregateByDay(events, days) { const result = []; const actualDays = Math.min(days, 30); for (let offset = actualDays - 1; offset >= 0; offset--) { const date = new Date(); date.setHours(0,0,0,0); date.setDate(date.getDate() - offset); const key = date.toISOString().slice(0,10); result.push({ key, label: new Intl.DateTimeFormat("ar-SA", { day: "numeric", month: "short" }).format(date), views: 0, leads: 0 }); } events.forEach((event) => { const date = event.created_at?.toDate?.(); if (!date) return; const key = new Date(date.getFullYear(), date.getMonth(), date.getDate()).toISOString().slice(0,10); const day = result.find((item) => item.key === key); if (day && event.event_name === "form_view") day.views++; if (day && event.event_name === "generate_lead") day.leads++; }); result.max = Math.max(...result.flatMap((day) => [day.views, day.leads]), 1); return result; }
function Stats({ rows }) {
  const { total, fresh, reviewing, completed: reviewed, donePercent } = summarizeRequestStates(
    rows.map(requestState),
  );
  return (
    <section className="stats-board">
      <article className="overview-card">
        <div>
          <p className="admin-kicker">نظرة سريعة</p>
          <h1>{total} طلب</h1>
          <small>كل الطلبات المستلمة</small>
        </div>
        <div
          className="donut"
          style={{ "--progress": `${donePercent * 3.6}deg` }}
        >
          <span>
            <b>{donePercent}%</b>
            <small>مكتمل</small>
          </span>
        </div>
      </article>
      <div className="stat-grid">
        <Stat
          icon={UsersRound}
          label="كل الطلبات"
          value={total}
          tone="purple"
        />
        <Stat
          icon={CircleDashed}
          label="طلبات جديدة"
          value={fresh}
          tone="amber"
        />
        <Stat
          icon={FileText}
          label="قيد المراجعة"
          value={reviewing}
          tone="blue"
        />
        <Stat
          icon={CircleCheckBig}
          label="مكتملة"
          value={reviewed}
          tone="green"
        />
      </div>
    </section>
  );
}
function Stat({ icon: Icon, label, value, tone }) {
  return (
    <article className="stat-card">
      <span className={`stat-icon ${tone}`}>
        <Icon />
      </span>
      <div>
        <strong>{value}</strong>
        <small>{label}</small>
      </div>
    </article>
  );
}
const stateLabels = {
  new: "جديد",
  two_days_old: "مر أكثر من يومين",
  contacted: "تم التواصل معه",
  appointment_booked: "تم حجز موعد",
  consultation_delivered: "تم تقديم الاستشارة",
};
const requestStates = Object.keys(stateLabels);
const statusFilterOptions = [
  { value: "active", label: "النشطة" },
  { value: "new", label: stateLabels.new },
  { value: "two_days_old", label: stateLabels.two_days_old },
  { value: "contacted", label: stateLabels.contacted },
  { value: "appointment_booked", label: stateLabels.appointment_booked },
  { value: "consultation_delivered", label: stateLabels.consultation_delivered },
  { value: "all", label: "كل الطلبات" },
];
function requestState(row) {
  if (["reviewed", "approved"].includes(row.status)) return "consultation_delivered";
  if (row.status === "new" && isOlderThanTwoDays(row.submitted_at)) return "two_days_old";
  if (requestStates.includes(row.status)) return row.status;
  if (row.status === "reviewing") return "contacted";
  return isOlderThanTwoDays(row.submitted_at) ? "two_days_old" : "new";
}
function statusFilterMatches(row, filter) {
  const state = requestState(row);
  if (filter === "all") return true;
  if (filter === "active") return state !== "consultation_delivered";
  return state === filter;
}
function isOlderThanTwoDays(timestamp) {
  const submitted = timestamp?.toDate?.();
  if (!submitted) return false;
  return Date.now() - submitted.getTime() >= 2 * 24 * 60 * 60 * 1000;
}
function formatDate(row, withTime = false) {
  const date = row.submitted_at?.toDate?.();
  if (!date) return "الآن";
  return new Intl.DateTimeFormat(
    "ar-SA",
    withTime
      ? { dateStyle: "medium", timeStyle: "short" }
      : { day: "numeric", month: "short", year: "numeric" },
  ).format(date);
}
function displayName(row) {
  return (
    row.full_name ||
    `${row.first_name || ""} ${row.last_name || ""}`.trim() ||
    "بدون اسم"
  );
}
function requestDescription(row) {
  return row.request_description || row.ai_need || "بدون وصف";
}
function customerTypeLabel(row) {
  return ["organization", "organization_or_project_owner"].includes(row.customer_type) ? "جهة / مشروع" : "فرد";
}
function serviceTypeLabel(row) {
  return { short_session: "جلسة قصيرة", deep_session: "جلسة معمقة", service: "خدمة", appointment: "طلب حجز موعد" }[row.service_type] || "طلب سابق";
}
function serviceRequestLabel(row) {
  const area = typeof row.request_area === "string" ? row.request_area.trim() : "";
  return area || serviceTypeLabel(row);
}
function requestPriorityLabel(row) {
  if (row.request_priority === "urgent") return "عاجل";
  if (row.request_priority === "normal") return "عادي";
  return row.description_mode === "with_description" ? "بوصف · متوسطة" : "بدون وصف · أقل";
}
function serviceTypeLabelValue(value) {
  return { short_session: "جلسة قصيرة", deep_session: "جلسة معمقة", service: "خدمة", unclear: "طلب يحتاج توضيح", appointment: "طلب حجز موعد" }[value] || "طلب سابق";
}
function typeSuggestionPayload(row, suggestion, decision) {
  return {
    from: row.service_type || "",
    to: suggestion.serviceType,
    confidence: suggestion.confidence,
    reason: suggestion.reason,
    key: suggestion.key,
    decision,
  };
}
async function saveTypeSuggestionDecision(id, row, action, suggestion) {
  if (!suggestion) return;
  if (action === "apply") {
    await updateSubmission(id, {
      service_type: suggestion.serviceType,
      service_duration: serviceDurationFor(suggestion.serviceType),
      service_type_source: "ai-approved",
      service_type_reviewed_at: new Date().toISOString(),
      type_suggestion: typeSuggestionPayload(row, suggestion, "applied"),
    });
    return;
  }
  await updateSubmission(id, {
    type_suggestion: {
      ...typeSuggestionPayload(row, suggestion, "ignored"),
      ignored_key: suggestion.key,
    },
  });
}
function whatsappNumber(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (/^05\d{8}$/.test(digits)) return `966${digits.slice(1)}`;
  if (/^5\d{8}$/.test(digits)) return `966${digits}`;
  return digits;
}
function buildWhatsAppUrl(row, message) {
  if (!row?.phone) return "";
  return `https://wa.me/${whatsappNumber(row.phone)}?text=${encodeURIComponent(message || "")}`;
}
function standardContactMessage(row) {
  return `السلام عليكم ${displayName(row)}، يعطيك العافية.

وصل طلبك وأبشر ولا يهمك، نقدر ندخل اجتماع مبدئي مجاني نطّلع فيه على احتياجك وكيف ممكن نخدمك.

اختر الوقت المناسب لك من هنا:
https://calendar.app.google/Cvv6iFnYt3VZZXVJ8`;
}
function StatusBadge({ row }) {
  const state = requestState(row);
  return (
    <span className={`status-badge ${state}`}>
      <i />
      {stateLabels[state]}
    </span>
  );
}
function TypeSuggestionsPanel({ items, onOpen, onAction }) {
  if (!items.length) return null;
  return (
    <section className="type-suggestions-panel" aria-label="اقتراحات تعديل نوع الطلب">
      <div className="type-suggestions-title">
        <Lightbulb size={16} />
        <span>اقتراحات نوع الطلب</span>
        <small>{items.length}</small>
      </div>
      <div className="type-suggestions-list">
        {items.map(({ row, suggestion }) => (
          <article key={`${row.id}-${suggestion.key}`} className="type-suggestion-card">
	            <button type="button" className="type-suggestion-main" onClick={() => onOpen(row)}>
	              <b>{displayName(row)}</b>
	              <span>من {serviceTypeLabel(row)} إلى {serviceTypeLabelValue(suggestion.serviceType)}</span>
	              <small>{suggestion.reason}</small>
	            </button>
            <div className="type-suggestion-actions">
              <button type="button" onClick={() => onAction(row, "apply", suggestion)}>نفذ</button>
              <button type="button" onClick={() => onAction(row, "ignore", suggestion)}>تجاهل</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
function RequestRow({ row, onOpen, onStatusChange }) {
  return (
    <tr
      onClick={onOpen}
      tabIndex="0"
      onKeyDown={(e) => e.key === "Enter" && onOpen()}
    >
      <td>
        <div className="client-cell">
          <span>{displayName(row).slice(0, 1)}</span>
          <div>
            <b>{displayName(row)}</b>
            <small dir="ltr">{row.phone}</small>
          </div>
        </div>
      </td>
      <td>
        <p className="need-cell" title={requestDescription(row)}>{requestDescription(row)}</p>
      </td>
      <td>
        <span className="plain-tag">
          {serviceRequestLabel(row)} · {customerTypeLabel(row)}
        </span>
      </td>
      <td>
        <select className="inline-status" value={requestState(row)} onClick={(e) => e.stopPropagation()} onChange={(e) => onStatusChange(row.id, e.target.value)} aria-label={`تغيير حالة ${displayName(row)}`}>
          {requestStates.map((state) => <option key={state} value={state}>{stateLabels[state]}</option>)}
        </select>
      </td>
      <td><span className={`priority-tag ${row.request_priority || "low"}`}>{requestPriorityLabel(row)}</span></td>
      <td onClick={(e) => e.stopPropagation()}>
        <div className="quick-contact">
          {row.preferred_contact_method === "whatsapp" && row.phone && <a href={`https://wa.me/${whatsappNumber(row.phone)}`} target="_blank" rel="noreferrer" title="فتح واتساب"><MessageCircle size={17} /></a>}
          {row.preferred_contact_method === "email" && row.email && <a href={`mailto:${row.email}`} title="فتح البريد"><Mail size={17} /></a>}
          {row.preferred_contact_method === "call" && row.phone && <a href={`tel:${row.phone}`} dir="ltr" title="الاتصال"><Phone size={17} /></a>}
          <small>{contactOptions.find((x) => x.v === row.preferred_contact_method)?.l || "غير محدد"}</small>
        </div>
      </td>
      <td>
        <span className="date-cell" title={formatDate(row)}>{formatDate(row)}</span>
      </td>
      <td>
        <button
          className="row-open"
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
          aria-label={`فتح طلب ${displayName(row)}`}
        >
          <ChevronLeft />
        </button>
      </td>
    </tr>
  );
}
function RequestMobileCard({ row, onOpen, onStatusChange }) {
  return (
    <button className="request-mobile-card" onClick={onOpen}>
      <div>
        <span className="mobile-avatar">{displayName(row).slice(0, 1)}</span>
        <span>
          <b>{displayName(row)}</b>
          <small>{formatDate(row)}</small>
        </span>
        <select className="inline-status" value={requestState(row)} onClick={(e) => e.stopPropagation()} onChange={(e) => onStatusChange(row.id, e.target.value)} aria-label={`تغيير حالة ${displayName(row)}`}>
          {requestStates.map((state) => <option key={state} value={state}>{stateLabels[state]}</option>)}
        </select>
      </div>
      <p>{requestDescription(row)}</p>
      <span className="mobile-card-foot">
        <span>
          {serviceRequestLabel(row)} · {customerTypeLabel(row)}
        </span>
        <ChevronLeft size={17} />
      </span>
    </button>
  );
}
function RequestDrawer({ row, weeklySettings, onClose }) {
  const suggestion = aiTypeSuggestion(row);
  const [notes, setNotes] = useState(row.khaled_notes || ""),
    [draft, setDraft] = useState(row.draft_message || ""),
    [draftSource, setDraftSource] = useState(row.draft_source || ""),
    [requestType, setRequestType] = useState(row.service_type || ""),
    [saving, setSaving] = useState(false),
    [savingType, setSavingType] = useState(false),
    [generating, setGenerating] = useState(false),
    [saved, setSaved] = useState(""),
    [deleting, setDeleting] = useState(false);
  useEffect(() => setRequestType(row.service_type || ""), [row.id, row.service_type]);
  useEffect(() => {
    if (!draft.trim() && row.draft_message) { setDraft(row.draft_message); setDraftSource(row.draft_source || "glm-auto"); }
  }, [row.draft_message]);
  const save = async (status) => {
    setSaving(true);
    setSaved("");
    try {
      await updateSubmission(row.id, {
        khaled_notes: notes,
        draft_message: draft,
        draft_status: status,
        draft_source: draftSource || "manual",
        whatsapp_message: status === "approved" ? draft : row.whatsapp_message || "",
        whatsapp_url: status === "approved" ? buildWhatsAppUrl(row, draft) : row.whatsapp_url || "",
      });
      setSaved(
        status === "approved" ? "تم التأكيد وتحديث رابط واتساب — لم تُرسل الرسالة" : "تم الحفظ كمسودة",
      );
    } catch (e) {
      setSaved("تعذر الحفظ");
    } finally {
      setSaving(false);
    }
  };
  const applyTypeSuggestion = async () => {
    if (!suggestion) return;
    setSavingType(true);
    setSaved("");
    try {
      await saveTypeSuggestionDecision(row.id, row, "apply", suggestion);
      setSaved(`تم تعديل نوع الطلب إلى ${serviceTypeLabelValue(suggestion.serviceType)}`);
    } catch {
      setSaved("تعذر اعتماد مقترح نوع الطلب");
    } finally {
      setSavingType(false);
    }
  };
  const changeRequestType = async (nextType) => {
    if (nextType === requestType || savingType) return;
    const previousType = requestType;
    setRequestType(nextType);
    setSavingType(true);
    setSaved("");
    try {
      await updateSubmission(row.id, {
        service_type: nextType,
        service_duration: serviceDurationFor(nextType),
        service_type_source: "manual",
        service_type_reviewed_at: new Date().toISOString(),
      });
      setSaved(`تم تعديل تصنيف الطلب إلى ${serviceTypeLabelValue(nextType)}`);
    } catch {
      setRequestType(previousType);
      setSaved("تعذر تعديل تصنيف الطلب");
    } finally {
      setSavingType(false);
    }
  };
  const generate = async () => {
    setGenerating(true);
    setSaved("");
    try {
      if (!draftAIConfigured) throw new Error("draft-api-not-configured");
      const input = requestAIInput({ ...row, service_type: requestType, service_type_source: "manual" }, { ...(weeklySettings || { free_mode: true, free_trial_ends_on: "" }), bookingUrl: BOOKING_URL });
      input.inputHash = requestAIHash(input);
      const generated = await analyzeRequest(input);
      setDraft(generated.draft.text);
      setDraftSource(generated.meta?.provider === "safe-template" ? "safe-template-fallback" : "glm-auto");
      await updateSubmission(row.id, { ai_review: { schema_version: generated.schemaVersion || AI_REVIEW_VERSION, input_hash: input.inputHash, status: "ready", ...generated.analysis, provider: generated.meta?.provider || "cloudflare", model: generated.meta?.model || "", prompt_version: generated.meta?.promptVersion || "review-v3", generated_at: generated.meta?.generatedAt || new Date().toISOString() }, draft_message: generated.draft.text, draft_source: generated.meta?.provider === "safe-template" ? "safe-template-fallback" : "glm-auto", draft_status: "generated", draft_input_hash: input.inputHash });
      void recordAIUsageEvent({
        provider: generated.meta?.provider,
        model: generated.meta?.model,
        feature: "request-analysis",
        request_id: row.id,
        status: "success",
      });
      setSaved("مسودة ذكية جاهزة للمراجعة والتعديل");
    } catch (error) {
      setSaved(error.message === "draft-api-not-configured" ? "خدمة GLM غير مربوطة" : "تعذر تحديث تحليل GLM — احتفظت بالمسودة الحالية");
    } finally {
      setGenerating(false);
    }
  };
  const remove = async () => {
    if (!window.confirm(`حذف طلب ${displayName(row)} نهائيًا؟`)) return;
    setDeleting(true);
    try {
      await deleteSubmission(row.id);
      onClose();
    } catch {
      setSaved("تعذر حذف الطلب");
      setDeleting(false);
    }
  };
  return (
    <div
      className="drawer-layer"
      role="dialog"
      aria-modal="true"
      aria-label={`طلب ${displayName(row)}`}
    >
      <button
        className="drawer-backdrop"
        onClick={onClose}
        aria-label="إغلاق"
      />
      <aside className="request-drawer">
        <header className="drawer-header">
          <div>
            <p>تفاصيل الطلب</p>
            <h2>{displayName(row)}</h2>
          </div>
          <button onClick={onClose} aria-label="إغلاق">
            <X />
          </button>
        </header>
        <div className="drawer-scroll">
          <div className="drawer-meta">
            <StatusBadge row={row} />
            <span>{formatDate(row, true)}</span>
            <span>
              {customerTypeLabel(row)} · {serviceRequestLabel(row)}
            </span>
            <span>{row.source || "direct"}</span>
          </div>
          <section className="request-type-editor" aria-labelledby="request-type-title">
            <div>
              <small id="request-type-title">تصنيف الطلب</small>
              <p>عدّله يدويًا حسب فهمك للطلب، حتى لو كان وصف العميل غير واضح.</p>
            </div>
            <div className="request-type-options">
              {REQUEST_TYPE_OPTIONS.map((option) => (
                <button
                  type="button"
                  key={option.value}
                  className={requestType === option.value ? "active" : ""}
                  aria-pressed={requestType === option.value}
                  disabled={savingType}
                  onClick={() => changeRequestType(option.value)}
                >
                  <b>{option.label}</b>
                  <span>{option.hint}</span>
                </button>
              ))}
            </div>
            {savingType && <span className="request-type-saving">جاري حفظ التصنيف…</span>}
          </section>
          {row.organization_name && (
            <p className="drawer-org">{row.organization_name}</p>
          )}
          <section className="need-box">
            <small>وصف الطلب</small>
            <p>{requestDescription(row)}</p>
          </section>
          {row.ai_review?.status === "ready" && (
            <section className="type-suggestion">
              <div>
                <Lightbulb size={17} />
                <span>قراءة GLM</span>
              </div>
              <p>
                يرى أن الطلب أقرب إلى <b>{serviceTypeLabelValue(row.ai_review.suggested_type)}</b>. {row.ai_review.reason}
              </p>
              {suggestion && <button type="button" onClick={applyTypeSuggestion} disabled={savingType}>
                {savingType ? "جاري الاعتماد..." : "اعتماد مقترح التعديل"}
              </button>}
            </section>
          )}
          <div className="drawer-contact">
            {row.phone && <a href={buildWhatsAppUrl(row, standardContactMessage(row))} target="_blank" rel="noreferrer"><MessageCircle size={16} /> تواصل عبر WhatsApp</a>}
            <a href={`tel:${row.phone}`} dir="ltr">
              <Phone size={16} />
              {row.phone}
            </a>
            {row.email && (
              <a href={`mailto:${row.email}`} dir="ltr">
                <Mail size={16} />
                {row.email}
              </a>
            )}
            <span>
              {
                contactOptions.find((x) => x.v === row.preferred_contact_method)
                  ?.l
              }
            </span>
          </div>
          <section className="review-panel legacy-review-fields">
            <label>
              <span>ملاحظات خالد</span>
              <textarea
                rows="3"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="وش فهمت من الطلب؟ وش النقاط الناقصة؟"
              />
            </label>
            <button className="draft-button" onClick={generate} disabled={generating}>
              <WandSparkles size={17} /> {generating ? "جاري تحليل الطلب…" : "إعادة تحليل وإنشاء النص"}
            </button>
            <label>
              <span>المسودة — عدّلها قبل الاعتماد</span>
              <textarea
                rows="9"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="أنشئ المسودة ثم عدلها هنا..."
              />
            </label>
            <div className="review-actions">
              <button onClick={() => save("draft")} disabled={saving}>
                <Save size={16} /> حفظ كمسودة
              </button>
              <button
                className="approve"
                onClick={() => save("approved")}
                disabled={saving || !draft.trim()}
              >
                <Check size={16} /> تأكيد وتحديث رابط واتساب
              </button>
            </div>
            {saved && <small className="save-state">{saved}</small>}
          </section>
          <button
            className="delete-request"
            onClick={remove}
            disabled={deleting}
          >
            <Trash2 size={16} />
            {deleting ? "جاري الحذف" : "حذف الطلب"}
          </button>
        </div>
      </aside>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
