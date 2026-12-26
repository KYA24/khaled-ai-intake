import React, { useEffect, useState } from "react";
import { Box, Button, ChakraProvider, createSystem, defaultConfig, defineConfig } from "@chakra-ui/react";
import { ArrowDownLeft, BarChart3, CalendarDays, ChevronDown, Copy, Film, Lightbulb, Quote, RefreshCw, Sparkles } from "lucide-react";
import { requestContentStudioBatch, saveStudioReview, saveStudioWork, subscribeContentStudio, subscribeStudioReviews, updateStudioReview } from "./firebase";
import {
  feedbackLabels, filmingPlan, sourceLabels, studioDate, studioRunnerAvailable, validTikTokLink, validateContentBatch,
} from "./contentStudio";
import { audienceSignals } from "./studioAudience";
import { hookReferences } from "./saudiHookReferences";
import hookCovers from "./saudiHookCovers.json";
import StudioProduction from "./StudioProduction";
import "./content-studio.css";

const theme = createSystem(defaultConfig, defineConfig({
  preflight: false,
  globalCss: {},
  cssVarsRoot: ".content-studio",
  cssVarsPrefix: "studio",
  theme: {
    tokens: {
      colors: {
        navy: { value: "#0d1524" },
        paper: { value: "#f4f1e9" },
        gold: { value: "#f0cf8e" },
      },
    },
  },
}));

const dateFormat = new Intl.DateTimeFormat("ar-SA", {
  calendar: "gregory", timeZone: "Asia/Riyadh", dateStyle: "medium",
});
const numberFormat = new Intl.NumberFormat("ar-SA");
const errorMessages = {
  quota: "وقفت الدفعة بسبب حصة Codex. جرّب بعد تجددها.",
  "data-unavailable": "ما قدرنا نجيب بيانات كافية من TikTok. تقدر تعيد المحاولة.",
  "provider-credit": "رصيد Treg ما يكفي لدفعة جديدة.",
  "account-unavailable": "تعذّر تشغيل Codex على حسابك الشخصي. ما استخدمنا حسابًا بديلًا.",
  "worker-lost": "ما اكتملت الدفعة بعد انقطاع الاتصال. تقدر تعيد المحاولة.",
};

const firestoreStudio = { requestContentStudioBatch, saveStudioReview, saveStudioWork, subscribeContentStudio, subscribeStudioReviews, updateStudioReview };
export default function ContentStudio({ header, studio = firestoreStudio }) {
  return <ChakraProvider value={theme}><StudioWorkspace header={header} studio={studio} /></ChakraProvider>;
}

function StudioWorkspace({ header, studio }) {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [readError, setReadError] = useState(false);
  const [actionError, setActionError] = useState("");
  const [now, setNow] = useState(Date.now);
  const [reviews, setReviews] = useState([]);
  const [vault, setVault] = useState([]);
  const [view, setView] = useState("ideas");
  const [reviewError, setReviewError] = useState(false);
  const batchId = state?.batch?.id;

  useEffect(() => studio.subscribeStudioReviews("decision", "approved", setVault, () => setReviewError(true)), [studio]);
  useEffect(() => {
    setReviews([]);
    if (batchId) return studio.subscribeStudioReviews("batchId", batchId, setReviews, () => setReviewError(true));
  }, [batchId, studio]);

  useEffect(() => studio.subscribeContentStudio(
    (value) => { setState(value); setLoading(false); setReadError(false); setNow(Date.now()); },
    () => { setReadError(true); setLoading(false); },
  ), [studio]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  async function generate(mode) {
    setSending(mode);
    setActionError("");
    try {
      await studio.requestContentStudioBatch(mode);
    } catch (error) {
      setActionError(error.message === "content-studio-not-ready"
        ? "التوليد غير متاح الآن. ما انرسل طلب جديد."
        : "تعذّر إرسال الطلب. جرّب مرة ثانية.");
    } finally {
      setSending(false);
    }
  }

  const job = state?.job;
  const active = sending || ["queued", "running"].includes(job?.status);
  const ready = studioRunnerAvailable(state?.runner, now);
  const createdAt = studioDate(state?.batch?.createdAt);
  const batch = readBatch(state?.batch);
  const sources = batch?.sources ?? [];
  const audience = audienceSignals(sources);
  const evidence = new Map(sources.map((source) => [source.id, source]));
  const covers = new Map([
    ...hookReferences.map((source) => [source.url, hookCovers[source.id]]),
    ...sources.filter((source) => source.coverUrl).map((source) => [source.url, source.coverUrl]),
  ]);
  const hookBusy = active && (sending === "hooks" || job?.mode === "hooks");
  const canGenerate = !loading && !active && ready && !readError;

  function describeStatus() {
    if (actionError) return actionError;
    if (readError) return "تعذّر تحميل الاستوديو. حدّث الصفحة وحاول مرة ثانية.";
    if (loading) return "جارٍ تحميل آخر دفعة…";
    if (job?.status === "queued") return "الطلب في الانتظار. تقدر تترك الصفحة وترجع لها.";
    if (job?.status === "running") return hookBusy ? "جارٍ إعادة توليد الهوكات… الأفكار الحالية محفوظة." : "جارٍ تجهيز الأفكار الخمس…";
    if (job?.status === "failed" && job.error === "quota" && ready) return "رجعت حصة Codex. تقدر تطلب دفعة جديدة.";
    if (job?.status === "failed") return errorMessages[job.error] || "ما اكتملت الدفعة. تقدر تعيد المحاولة.";
    if (state?.runner?.status === "quota") return "التوليد متوقف لين تتجدد حصة Codex.";
    if (!ready) return "التوليد غير متاح الآن.";
    return "";
  }

  const status = describeStatus();
  return (
    <Box className="content-studio" dir="rtl" lang="ar">
      {header}
      <main className="studio-workspace">
        <header className="studio-heading">
          <div>
            <h1>استوديو المحتوى</h1>
            <p>وش يتكرر عند جمهورك، وش يستاهل تصوّر، وكيف تفتتح المقطع.</p>
          </div>
          <Button className="studio-generate" unstyled type="button" disabled={!canGenerate} onClick={() => generate("batch")}>
            <Sparkles size={15} aria-hidden="true" />
            {active && !hookBusy ? "جارٍ تجهيز الأفكار" : "طلّع لي ٥ أفكار"}
          </Button>
        </header>

        {status && <p className="studio-status" role={readError || actionError ? "alert" : "status"}>
          {status}{batch && job?.status === "failed" ? " آخر دفعة محفوظة تحت." : ""}
        </p>}

        <nav className="studio-editor-tabs" aria-label="عرض الاستوديو">
          <button type="button" aria-pressed={view === "ideas"} onClick={() => setView("ideas")}><Lightbulb size={16} aria-hidden="true" /> الاقتراحات</button>
          <button type="button" aria-pressed={view === "vault"} onClick={() => setView("vault")}><CalendarDays size={16} aria-hidden="true" /> المحتوى الجاي{vault.length ? ` · ${numberFormat.format(vault.length)}` : ""}</button>
        </nav>
        {reviewError && <p className="studio-status" role="alert">تعذّر تحميل التقييمات. حدّث الصفحة وحاول مرة ثانية.</p>}
        {view === "vault" ? <section className="studio-vault" aria-label="المحتوى الجاي">
          {vault.length ? <div className="studio-idea-list">{vault.map((review) => <StudioProduction key={review.id} review={review}
            idea={review.batchId === batchId ? batch?.ideas[review.index] : undefined}
            onSave={(change, expected) => studio.saveStudioWork(review.id, change, expected)}>
            <details className="studio-original-plan">
              <summary>الخطة الأصلية وقرار الفكرة</summary>
              <p className="studio-saved-plan">{review.plan}</p>
              <EditorialReview review={review} onSave={(decision, note) =>
                studio.updateStudioReview(review.id, decision, review.hookRating ?? "", note)} />
            </details>
          </StudioProduction>)}</div>
            : <p className="studio-empty studio-empty-main">أي فكرة تختار «نعتمد» بتطلع هنا مع خطة تصويرها.</p>}
        </section> : <div className="studio-grid">
          <section className="studio-ideas" aria-labelledby="studio-ideas-title">
            <div className="studio-section-heading">
              <h2 id="studio-ideas-title"><Lightbulb size={18} aria-hidden="true" /> أفكار التصوير</h2>
              {batch && createdAt && <time dateTime={createdAt.toISOString()}>دفعة {dateFormat.format(createdAt)}</time>}
            </div>
            {batch ? <div className="studio-idea-list" key={state.batch.id ?? createdAt?.toISOString()}>
              {batch.ideas.map((idea, index) => <Idea key={idea.title} idea={idea} evidence={evidence} covers={covers}
                review={reviews.find((item) => item.batchId === batchId && item.index === index)}
                batchId={batchId} index={index} onReview={studio.saveStudioReview} />)}
            </div> : <div className="studio-empty studio-empty-main">
              <Lightbulb size={22} aria-hidden="true" />
              <h3>{loading ? "جارٍ التحميل" : "ما فيه أفكار محفوظة للحين"}</h3>
              {!loading && !readError && <p>{ready && !active
                ? "اضغط زر التوليد عشان تطلع لك خمس أفكار وهوكات جاهزة للمقارنة."
                : "أول دفعة مكتملة تظهر هنا."}</p>}
            </div>}
          </section>

          <aside className="studio-aside" aria-label="إشارات الجمهور ومختبر الهوكات">
            {batch && <StudioCharts audience={audience} reviews={reviews} total={batch.ideas.length} />}
            <AudienceNotes audience={audience} covers={covers} />
            <HookExamples canGenerate={canGenerate && Boolean(batch)}
              busy={hookBusy} onRegenerate={() => generate("hooks")} />
          </aside>
        </div>}
      </main>
    </Box>
  );
}

function readBatch(input) {
  try { return validateContentBatch(input); } catch { return null; }
}

function StudioCharts({ audience, reviews, total }) {
  const approved = reviews.filter(({ decision }) => decision === "approved").length;
  const rejected = reviews.filter(({ decision }) => decision === "reject").length;
  const trend = audience.recurring.slice(0, 3);
  return <div className="studio-insights">
    <section className="studio-chart" aria-labelledby="studio-pattern-chart">
      <div className="studio-section-heading"><h2 id="studio-pattern-chart"><BarChart3 size={17} /> أكثر الطلبات تكرارًا</h2>
        <span>عينة: {numberFormat.format(audience.sampleSize)} تعليق</span></div>
      {trend.length ? <ul>{trend.map(({ label, count }) => <li key={label}>
        <span>{label}</span><meter dir="rtl" min={0} max={audience.sampleSize} value={count} aria-hidden="true" />
        <strong>{numberFormat.format(count)}</strong>
      </li>)}</ul> : <p className="studio-empty">ما ظهر نمط متكرر في العينة الحالية.</p>}
    </section>
    <section className="studio-chart" aria-labelledby="studio-decision-chart">
      <div className="studio-section-heading"><h2 id="studio-decision-chart">قرارات الدفعة</h2><span>{numberFormat.format(total)} أفكار</span></div>
      <div className="studio-decision-bar" aria-hidden="true">
        <span data-tone="approved" style={{ flexGrow: approved }} />
        <span data-tone="rejected" style={{ flexGrow: rejected }} />
        <span style={{ flexGrow: total - approved - rejected }} />
      </div>
      <div className="studio-chart-legend">
        {[["نعتمد", approved, "approved"], ["ما نعتمد", rejected, "rejected"], ["بلا قرار", total - approved - rejected, "pending"]].map(([label, count, tone]) =>
          <span key={tone} data-tone={tone}>{label} <strong>{numberFormat.format(count)}</strong></span>)}
      </div>
    </section>
  </div>;
}

function AudienceNotes({ audience, covers }) {
  return <section aria-labelledby="studio-audience-label">
    <div className="studio-section-heading"><h2 id="studio-audience-label">وش يطلب جمهورك؟</h2></div>
    <ul className="studio-signal-list">
      {audience.recurring.map(({ label, count, sources, videos }) =>
        <li key={label}><strong>{label}</strong>
          <small>{numberFormat.format(count)} تعليقات{videos > 1 && ` عبر ${numberFormat.format(videos)} مقاطع`}</small>
          <details><summary>شوف الأمثلة</summary>
            {sources.slice(0, 3).map((source) => <SourceReference key={source.id} source={source} covers={covers} />)}
          </details>
        </li>)}
      {audience.strong.map((source) =>
        <li key={source.id}><small>تعليق لاقى تفاعلًا · {numberFormat.format(source.likes)} إعجابات</small>
          <SourceReference source={source} covers={covers} />
        </li>)}
    </ul>
    {!audience.recurring.length && !audience.strong.length && <p className="studio-empty">العينة الحالية ما فيها طلب متكرر أو تعليق مفيد بتفاعل واضح.</p>}
  </section>;
}

function HookExamples({ canGenerate, busy, onRegenerate }) {

  return <section className="studio-hook-lab" aria-labelledby="studio-hooks-label">
    <div className="studio-section-heading">
      <h2 id="studio-hooks-label"><Quote size={17} /> مختبر الهوكات</h2>
      <button type="button" className="studio-text-button" disabled={!canGenerate} onClick={onRegenerate}>
        <RefreshCw size={14} aria-hidden="true" />{busy ? "جارٍ التوليد…" : "أعد توليد الهوكات"}
      </button>
    </div>

  </section>;
}

function Idea({ idea, evidence, covers, review, batchId, index, onReview }) {
  const [copyStatus, setCopyStatus] = useState("");
  const reference = evidence.get(idea.hookSourceId);
  const example = reference?.kind === "verified-hook" ? reference : undefined;
  const cited = idea.sourceIds.map((id) => evidence.get(id)).filter((source) => source && ["comment", "keyword", "trend"].includes(source.kind));

  async function copyPlan() {
    try {
      await navigator.clipboard.writeText(filmingPlan(idea, example));
      setCopyStatus("اننسخت خطة التصوير.");
    } catch {
      setCopyStatus("تعذّر النسخ. تقدر تحدد النص وتنسخه.");
    }
  }

  return (
    <article className="studio-card">
    <details className="studio-idea">
      <summary>
        <div className="studio-idea-content">
          <div className="studio-idea-heading">
            <h3>{idea.title}</h3>
            {["approved", "reject"].includes(review?.decision) && <span className="studio-confidence">{review.decision === "approved" ? "معتمدة" : "غير معتمدة"}</span>}
            <span className="studio-confidence" data-strong={idea.confidence === "evidence"}>
              {idea.confidence === "evidence" ? "بأدلة" : "تجربة"}
            </span>
          </div>
          <p className="studio-reason">{idea.reason}</p>
          <p className="studio-hook"><Quote size={15} aria-hidden="true" /><span>{idea.hooks[0]}</span></p>
        </div>
        <ChevronDown className="studio-chevron" size={17} aria-hidden="true" />
      </summary>
      <div className="studio-details">
        <dl>
          <div><dt>هوك بديل</dt><dd>{idea.hooks[1]}</dd></div>
          <div><dt>أول لقطة</dt><dd>{idea.firstShot}</dd></div>
          {example && <div><dt>{sourceLabels[example.kind]}</dt><dd><SourceReference source={example} covers={covers} />{Number.isSafeInteger(example.views) && <small>{numberFormat.format(example.views)} مشاهدة للمقطع</small>}<p>{idea.hookObservation}</p></dd></div>}
        </dl>
        {cited.length > 0 && <ul className="studio-citations" aria-label="أدلة الفكرة">
          {cited.map((source) => <li key={source.id}><small>{sourceLabels[source.kind]}</small><SourceReference source={source} covers={covers} /></li>)}
        </ul>}
        <div className="studio-copy">
          <Button unstyled type="button" className="studio-text-button" onClick={copyPlan}><Copy size={15} aria-hidden="true" /> انسخ خطة التصوير</Button>
          {copyStatus && <span role="status">{copyStatus}</span>}
        </div>
      </div>
    </details>
    {batchId && <EditorialReview review={review} onSave={(decision, note) =>
      onReview({ batchId, index, idea, example, evidence: [...new Set(cited.map((source) => source.kind))] },
        decision, review?.hookRating ?? "", note)} />}
    </article>
  );
}

function EditorialReview({ review, onSave }) {
  const savedNote = review?.note ?? "";
  const [note, setNote] = useState(savedNote);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const decision = review?.decision ?? "";
  useEffect(() => setNote(savedNote), [savedNote]);

  async function save(nextDecision) {
    setPending(true);
    setMessage("");
    try {
      await onSave(nextDecision, note);
      setMessage(nextDecision === "approved" ? "انحفظت في المحتوى الجاي." : "انحفظ قرارك.");
    } catch {
      setMessage("ما انحفظ القرار. جرّب مرة ثانية.");
    } finally {
      setPending(false);
    }
  }

  return <div className="studio-review">
    <div className="studio-review-actions" role="group" aria-label="قرار الفكرة">
      {["approved", "reject"].map((value) =>
        <button key={value} type="button" aria-pressed={decision === value} disabled={pending}
          onClick={() => save(value)}>{feedbackLabels[value]}</button>)}
    </div>
    <input aria-label="سبب القرار (اختياري)" placeholder="السبب (اختياري)" maxLength={350} value={note}
      onChange={(event) => { setNote(event.target.value); setMessage(""); }} />
    {message && <small role="status">{message}</small>}
  </div>;
}

function SourceReference({ source, covers }) {
  const url = source.coverUrl || covers.get(source.url);
  if (!url && !["caption", "verified-hook", "comment", "video"].includes(source.kind)) return <SourceText source={source} />;
  return <div className="studio-reference">
    <VideoCover key={url} url={url} />
    <div><SourceText source={source} /></div>
  </div>;
}

function VideoCover({ url }) {
  const [failed, setFailed] = useState(false);
  return <span className="studio-cover" aria-hidden="true">
    {url && !failed
      ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      : <Film size={16} />}
  </span>;
}

function SourceText({ source }) {
  const url = validTikTokLink(source.url);
  return url ? <a href={url} target="_blank" rel="noreferrer">{source.text} <ArrowDownLeft size={13} aria-hidden="true" /></a> :
    <span>{source.text}</span>;
}
