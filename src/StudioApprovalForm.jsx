import React, { useRef, useState } from "react";
import { approvalFields, buildApprovedIdea } from "./studioApproval";

export default function StudioApprovalForm({ onSave, onSaved, onCancel }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const attempt = useRef(null);
  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;
    setError("");
    const input = Object.fromEntries(new FormData(event.currentTarget));
    const signature = JSON.stringify(input);
    if (attempt.current?.signature !== signature) attempt.current = { signature, id: crypto.randomUUID() };
    let entry;
    try { entry = buildApprovedIdea(input, attempt.current.id); }
    catch (error) { setError(error.message); return; }
    pending.current = true;
    setBusy(true);
    try {
      await onSave(entry);
      onSaved();
    } catch (error) {
      setError(error.code === "permission-denied"
        ? "ما عندك صلاحية الحفظ في الاستوديو. النص باقي، تأكد من الحساب ثم أعد المحاولة."
        : error.code === "resource-exhausted"
          ? "وصل Firebase لحد الاستخدام. النص باقي؛ أعد المحاولة بعد ما يتاح الحفظ."
          : "ما تأكد الحفظ. النص باقي؛ جرّب مرة ثانية.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return <form className="studio-approval" onSubmit={submit} aria-label="إضافة فكرة معتمدة" aria-busy={busy}>
    <h2>إضافة فكرة معتمدة</h2>
    <p>الصق النسخة المعتمدة من النقاش. ما يتم تشغيل أي توليد عند الحفظ.</p>
    {approvalFields.map(({ name, label, max, rows, optional }) => <label className="studio-edit-field" key={name}>
      <span>{label}</span>
      {rows === 1 ? <input name={name} maxLength={max} required={!optional} disabled={busy} /> :
        <textarea name={name} rows={rows} maxLength={max} required={!optional} disabled={busy} />}
    </label>)}
    {error && <p role="alert" className="studio-warning">{error}</p>}
    <div className="studio-work-actions">
      <button className="studio-generate" type="submit" disabled={busy}>{busy ? "جارٍ الحفظ…" : "حفظ في المحتوى الجاي"}</button>
      <button className="studio-text-button" type="button" onClick={onCancel} disabled={busy}>إلغاء</button>
    </div>
  </form>;
}
