import React, { useState } from "react";
import { ChevronDown, Clapperboard, Quote } from "lucide-react";
import { hookReferences } from "./saudiHookReferences";

const numberFormat = new Intl.NumberFormat("ar-SA");
const referenceTopics = [
  /أخطاء|علامات|نصائح|أسباب|خطوات/u,
  /أمثلة|نسخ|قوالب|هوكات|تعليق/u,
  /أداة|أتمت|نظّم|رتّب|ملفات|طريقة|نتيجة|تطبيق/u,
  /مقارنة|فرق|اختبار|خرافة|أفضل/u,
  /تجربة|تلخيص|ملخّص|قبل وبعد|اختصر/u,
];
const scriptSections = [
  { title: "الدليل في أول لقطة", speech: "proofSpeech", visual: "proofVisual",
    hint: "ورّ المشاهد النتيجة أو الاختبار قبل شرح الخطوات." },
  { title: "الوفاء بوعد الهوك", speech: "payoffSpeech", visual: "payoffVisual",
    hint: "وضّح كيف طلعت النتيجة واختم بالشيء اللي وعدت فيه." },
];
const scriptFields = scriptSections.flatMap(({ speech, visual }) => [speech, visual]);

export default function StudioProduction({ review, idea, onSave, children }) {
  const work = review.work ?? {};
  const pinned = work.pinnedHook ?? "";
  const script = work.script;
  const [hookEdit, setHookEdit] = useState(null);
  const [scriptEdit, setScriptEdit] = useState(null);
  const [showScript, setShowScript] = useState(Boolean(script));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const hook = hookEdit?.text ?? pinned;
  const draft = scriptEdit?.draft ?? script ?? {
    proofSpeech: "", proofVisual: idea?.firstShot ?? "", payoffSpeech: "", payoffVisual: "",
  };
  const stale = Boolean(script && script.basedOn !== pinned);
  const status = !pinned ? "يحتاج هوك" : script?.ready && !stale ? "جاهز للتصوير" : "مسودة سكربت";
  const examples = [...new Set([review.hook, ...(idea?.hooks ?? [])].filter(Boolean))].slice(0, 2);
  const subject = [review.title, review.reason].join(" ");
  const references = hookReferences.map((source, index) => ({
    source,
    score: (source.id === idea?.hookSourceId ? 2 : 0) + Number(referenceTopics[index].test(subject)),
  })).sort((a, b) => b.score - a.score || b.source.views - a.source.views).slice(0, 2);

  async function save(change, expected, onSuccess) {
    setBusy(true);
    setMessage("");
    try {
      await onSave(change, expected);
      onSuccess();
      setMessage("انحفظ.");
    } catch (error) {
      setMessage(error.message === "studio-work-conflict"
        ? "تغيّرت النسخة المحفوظة من مكان ثاني. تعديلاتك ما انمسحت؛ انسخها قبل إعادة فتح الفكرة."
        : "ما انحفظ التعديل. جرّب مرة ثانية.");
    } finally {
      setBusy(false);
    }
  }

  function editHook(text) {
    setHookEdit({ text, expected: hookEdit?.expected ?? pinned });
  }

  function editScript(key, value) {
    setScriptEdit({ draft: { ...draft, [key]: value }, expected: scriptEdit ? scriptEdit.expected : script });
  }

  function saveScript(ready) {
    const fields = Object.fromEntries(scriptFields.map((key) => [key, draft[key].trim()]));
    return save({ script: { ...fields, basedOn: pinned, ready } },
      { script: scriptEdit ? scriptEdit.expected : script }, () => setScriptEdit(null));
  }

  return <details className="studio-production">
    <summary>
      <div><h3>{review.title}</h3><p>{pinned || review.reason}</p></div>
      <span className="studio-work-status" data-ready={status === "جاهز للتصوير"}>{status}</span>
      <ChevronDown size={16} aria-hidden="true" />
    </summary>
    <div className="studio-production-body">
      <section className="studio-work-step" aria-label="اختيار الهوك">
        <h4><Quote size={16} aria-hidden="true" /> اختر افتتاحية المقطع</h4>
        <div className="studio-reference-grid">
          {references.map(({ source }) => <article key={source.id} className="studio-work-reference">
            <strong>{source.pattern}</strong>
            <small>من صوت المقطع · {source.time}</small>
            <blockquote>«{source.text}»</blockquote>
            <a href={source.url} target="_blank" rel="noreferrer">شوف المقطع الأصلي ↗</a>
            <p><b>قالب الاستخدام:</b> {source.technique}</p>
          </article>)}
        </div>
        {examples.length > 0 && <div className="studio-hook-choices">
          <strong>صياغة مقترحة لفكرتك</strong>
          {examples.map((example) => <button key={example} type="button" className="studio-text-button"
            disabled={busy} onClick={() => editHook(example)}>{example}</button>)}
        </div>}
        <label className="studio-edit-field">
          <span>عدّل المثال أو اكتب هوكك</span>
          <textarea rows={2} maxLength={220} value={hook} disabled={busy}
            onChange={({ target }) => editHook(target.value)} />
        </label>
        <div className="studio-work-actions">
          <button type="button" className="studio-generate" disabled={busy || !hook.trim() || hook.trim() === pinned}
            onClick={() => save({ pinnedHook: hook.trim() }, { pinnedHook: hookEdit.expected || null },
              () => setHookEdit(null))}>ثبّت الهوك</button>
          {pinned && <small>المثبّت: {pinned}</small>}
        </div>
      </section>
      {pinned && <section className="studio-work-step" aria-label="السكربت">
        <h4><Clapperboard size={16} aria-hidden="true" /> سكربت التصوير</h4>
        {!showScript ? <button type="button" className="studio-text-button" onClick={() => setShowScript(true)}>ابدأ مسودة</button> :
          <>
            {stale && <p className="studio-warning">تغيّر الهوك. السكربت محفوظ كما هو؛ راجع الدليل والخاتمة قبل الحفظ على الهوك الجديد.</p>}
            <p className="studio-script-opening"><b>الافتتاحية · وش ينقال:</b> {pinned}</p>
            {scriptSections.map(({ title, speech, visual, hint }) => <div className="studio-script-beat" key={speech}>
              <strong>{title}</strong><small>{hint}</small>
              <div className="studio-reference-grid">
                {[[speech, "وش ينقال"], [visual, "وش يظهر"]].map(([key, label]) =>
                  <label className="studio-edit-field" key={key}>
                    <span>{label}</span>
                    <textarea rows={2} aria-label={title + " — " + label} maxLength={700}
                      disabled={busy} value={draft[key]} onChange={({ target }) => editScript(key, target.value)} />
                  </label>)}
              </div>
            </div>)}
            <div className="studio-work-actions">
              <button type="button" className="studio-text-button" disabled={busy} onClick={() => saveScript(false)}>احفظ المسودة</button>
              <button type="button" className="studio-generate" disabled={busy || !scriptFields.every((key) => draft[key].trim())}
                onClick={() => saveScript(true)}>جاهز للتصوير</button>
            </div>
          </>}
      </section>}
      {children}
      {message && <p className="studio-status" role="status">{message}</p>}
    </div>
  </details>;
}
