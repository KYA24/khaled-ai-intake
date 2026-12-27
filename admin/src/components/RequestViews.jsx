import React, { useEffect, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ChevronLeft,
  Copy,
  Lightbulb,
  Mail,
  MessageCircle,
  Phone,
  Save,
  WandSparkles,
  X,
} from "lucide-react";
import { recordAIUsageEvent, updateSubmission } from "../firebase";
import { analyzeRequest, draftAIConfigured } from "../draftAI";
import { AI_REVIEW_VERSION, aiTypeSuggestion, requestAIHash, requestAIInput } from "../requestAI";
import { REQUEST_TYPE_OPTIONS, serviceDurationFor } from "../requestClassification";
import { formatHonorificName, optionalSourceLabel } from "../adminPreferences";
import {
  ARCHIVE_REASON_PRESETS,
  buildArchivePayload,
  buildRestorePayload,
  buildWhatsAppUrl,
  customerTypeLabel,
  displayName,
  formatDate,
  requestDescription,
  requestPriorityLabel,
  requestState,
  requestStates,
  saveTypeSuggestionDecision,
  serviceRequestLabel,
  serviceTypeLabel,
  serviceTypeLabelValue,
  standardContactMessage,
  stateLabels,
} from "../requestHelpers";

function ArchiveControl({ row, onToast, onDone }) {
  const isArchived = requestState(row) === "archived";
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(row.archive_reason || "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setOpen(false);
    setReason(row.archive_reason || "");
  }, [row.id, row.archive_reason]);

  const confirmArchive = async () => {
    setBusy(true);
    try {
      await updateSubmission(row.id, buildArchivePayload(reason));
      setOpen(false);
      onToast?.("تمت أرشفة الطلب");
      onDone?.("archived");
    } catch {
      onToast?.("تعذر أرشفة الطلب");
    } finally {
      setBusy(false);
    }
  };

  const restore = async () => {
    setBusy(true);
    try {
      await updateSubmission(row.id, buildRestorePayload());
      onToast?.("تمت استعادة الطلب للنشطة ✓");
      onDone?.("restored");
    } catch {
      onToast?.("تعذر استعادة الطلب");
    } finally {
      setBusy(false);
    }
  };

  if (isArchived) {
    return (
      <section className="ws-archive-banner ws-panel-swap" aria-label="حالة الأرشفة">
        <div>
          <b>هذا الطلب مؤرشف</b>
          <small>{row.archive_reason ? `سبب الأرشفة: ${row.archive_reason}` : "مؤرشف بدون سبب محدد"}</small>
        </div>
        <button type="button" className="ws-btn-soft" onClick={restore} disabled={busy}>
          <ArchiveRestore size={15} /> {busy ? "جاري الاستعادة…" : "استعادة للنشطة"}
        </button>
      </section>
    );
  }

  return (
    <section className="ws-archive-wrap" aria-label="أرشفة الطلب">
      {!open ? (
        <button type="button" className="ws-btn-archive" onClick={() => setOpen(true)}>
          <Archive size={15} /> أرشفة الطلب
        </button>
      ) : (
        <div className="ws-archive-box ws-panel-swap">
          <div className="ws-archive-box-head">
            <b>أرشفة طلب {formatHonorificName(displayName(row))}</b>
            <small>لن يُحذف الطلب، ويمكنك استعادته لاحقًا من تبويب «مؤرشف».</small>
          </div>
          <div className="ws-archive-presets" role="group" aria-label="أسباب أرشفة سريعة">
            {ARCHIVE_REASON_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                className="ws-col-chip"
                aria-pressed={reason.trim() === preset}
                onClick={() => setReason((prev) => (prev.trim() === preset ? "" : preset))}
              >
                {preset}
              </button>
            ))}
          </div>
          <label className="ws-archive-field">
            <span>سبب الأرشفة (اختياري)</span>
            <input
              type="text"
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="اكتب السبب إذا حاب، أو اتركه فارغًا…"
              disabled={busy}
            />
          </label>
          <div className="ws-actions-row">
            <button type="button" className="ws-btn-primary" onClick={confirmArchive} disabled={busy}>
              <Archive size={14} /> {busy ? "جاري الأرشفة…" : "تأكيد الأرشفة"}
            </button>
            <button type="button" className="ws-btn-soft" onClick={() => setOpen(false)} disabled={busy}>
              إلغاء
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export function LayoutGridIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  );
}

export function TypeSuggestionsPanel({ items, onOpen, onAction }) {
  if (!items.length) return null;
  return (
    <section className="type-suggestions-panel" aria-label="اقتراحات تعديل نوع الطلب">
      <div className="type-suggestions-head">
        <div>
          <Lightbulb size={17} />
          <b>اقتراحات تعديل نوع الطلب</b>
        </div>
        <small>{items.length} اقتراح</small>
      </div>
      <div className="type-suggestions-list">
        {items.map(({ row, suggestion }) => (
          <article key={`${row.id}-${suggestion.key}`} className="type-suggestion-card">
            <button type="button" className="type-suggestion-main" onClick={() => onOpen(row)}>
              <b>{formatHonorificName(displayName(row))}</b>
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

export function FocusQueueCard({ row, selected, urgent, onSelect }) {
  const st = requestState(row);
  const isUrgent = row.request_priority === "urgent" || st === "two_days_old";
  return (
    <button
      type="button"
      className={`ws-queue-item ws-animate-in ${selected ? "selected" : ""}`}
      onClick={onSelect}
    >
      <div className="ws-queue-head">
        <div className="ws-queue-name">
          {(urgent || isUrgent) && <span className="ws-urgent-dot" aria-hidden="true" />}
          <span>{formatHonorificName(displayName(row))}</span>
        </div>
        <span className="ws-queue-time">{formatDate(row)}</span>
      </div>
      <p className="ws-queue-preview">{requestDescription(row)}</p>
      <div className="ws-queue-foot">
        <span className="ws-pill accent">{serviceRequestLabel(row)}</span>
        <span className={`ws-pill ${isUrgent ? "warn" : ""}`}>{stateLabels[st]}</span>
      </div>
    </button>
  );
}

export function FocusDetailCanvas({ row, onStatusChange, onCopy, onToast, onArchived }) {
  const [notes, setNotes] = useState(row.khaled_notes || "");
  const [saving, setSaving] = useState(false);
  const [generating, setGenerating] = useState(false);
  const contactMessage = standardContactMessage(row);
  const contactUrl = buildWhatsAppUrl(row, contactMessage);
  const st = requestState(row);
  const cType = customerTypeLabel(row);
  const src = optionalSourceLabel(row);
  const isUrgent = row.request_priority === "urgent";

  const saveNotes = async () => {
    setSaving(true);
    try {
      await updateSubmission(row.id, { khaled_notes: notes });
      onToast?.("تم حفظ الملاحظات ✓");
    } catch {
      onToast?.("تعذر حفظ الملاحظات");
    } finally {
      setSaving(false);
    }
  };

  const generate = async () => {
    setGenerating(true);
    try {
      if (!draftAIConfigured) throw new Error("draft-api-not-configured");
      const input = requestAIInput(row);
      input.inputHash = requestAIHash(input);
      const generated = await analyzeRequest(input);
      if (generated.inputHash !== input.inputHash) throw new Error("stale-analysis-response");
      await updateSubmission(row.id, {
        ai_review: {
          schema_version: generated.schemaVersion || AI_REVIEW_VERSION,
          input_hash: input.inputHash,
          status: "ready",
          ...generated.analysis,
          provider: generated.meta?.provider || "",
          model: generated.meta?.model || "",
          prompt_version: generated.meta?.promptVersion || "review-v3",
          generated_at: generated.meta?.generatedAt || new Date().toISOString(),
        },
      });
      void recordAIUsageEvent({
        provider: generated.meta?.provider,
        model: generated.meta?.model,
        feature: "request-analysis",
        request_id: row.id,
        status: "success",
      });
      onToast?.("تم تحديث التحليل الداخلي");
    } catch (error) {
      onToast?.(error.message === "draft-api-not-configured" ? "خدمة التحليل غير مربوطة" : "تعذر تحديث التحليل");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <article className="ws-focus-canvas ws-panel-swap">
      <div className="ws-canvas-head">
        <div>
          <h2>{formatHonorificName(displayName(row))}</h2>
          <div className="ws-canvas-meta">
            <span className="ws-pill accent">{serviceRequestLabel(row)}</span>
            {isUrgent && <span className="ws-pill warn">عاجل</span>}
            {cType && <span className="ws-pill">{cType}</span>}
            {src && <span className="ws-pill">{src}</span>}
            <span>{formatDate(row, true)}</span>
            {row.phone && <span dir="ltr">{row.phone}</span>}
          </div>
        </div>
      </div>

      <div className="ws-stage-bar" role="group" aria-label="تحديث مرحلة الطلب">
        {requestStates.filter((s) => s !== "archived").map((state) => (
          <button
            key={state}
            type="button"
            className={`ws-stage-btn ${st === state ? "active" : ""}`}
            onClick={() => onStatusChange(row.id, state)}
          >
            {stateLabels[state]}
          </button>
        ))}
      </div>

      <div className="ws-actions-row">
        {row.phone && (
          <a className="ws-btn-wa" href={contactUrl} target="_blank" rel="noreferrer">
            <MessageCircle size={15} /> واتساب مباشر
          </a>
        )}
        <button type="button" className="ws-btn-soft" onClick={() => onCopy(row)}>
          <Copy size={15} /> نسخ الرسالة (أ.)
        </button>
        {row.phone && (
          <a className="ws-btn-soft" href={`tel:${row.phone}`} dir="ltr">
            <Phone size={15} /> اتصال
          </a>
        )}
        {row.email && (
          <a className="ws-btn-soft" href={`mailto:${row.email}`}>
            <Mail size={15} /> بريد
          </a>
        )}
        <button type="button" className="ws-btn-soft" onClick={generate} disabled={generating}>
          <WandSparkles size={15} /> {generating ? "جاري التحليل…" : "تحليل داخلي"}
        </button>
      </div>

      <section className="ws-need-card">
        <small>وصف الطلب</small>
        <p>{requestDescription(row)}</p>
      </section>

      {row.ai_review?.status === "ready" && (
        <section className="type-suggestion">
          <div>
            <Lightbulb size={16} />
            <span>تحليل داخلي{row.ai_review.provider ? ` · ${row.ai_review.provider}` : ""}</span>
          </div>
          {row.ai_review.need_summary && <p><b>الاحتياج:</b> {row.ai_review.need_summary}</p>}
          <p>الأقرب إلى <b>{serviceTypeLabelValue(row.ai_review.suggested_type)}</b>. {row.ai_review.reason}</p>
        </section>
      )}

      <details className="ws-msg-collapse">
        <summary>
          <span>معاينة رسالة التواصل المعتمدة (تبدأ بـ {formatHonorificName(displayName(row))})</span>
          <span>عرض ▾</span>
        </summary>
        <pre>{contactMessage}</pre>
      </details>

      <div>
        <label style={{ display: "grid", gap: "8px" }}>
          <span style={{ fontSize: "12px", fontWeight: 700, color: "var(--admin-muted)" }}>ملاحظات خالد</span>
          <textarea
            className="ws-notes-textarea"
            rows="3"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="وش فهمت من الطلب؟ وش النقاط الناقصة؟"
          />
        </label>
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "8px" }}>
          <button type="button" className="ws-btn-primary" onClick={saveNotes} disabled={saving}>
            <Save size={14} /> {saving ? "جاري الحفظ…" : "حفظ الملاحظات"}
          </button>
        </div>
      </div>

      <ArchiveControl
        row={row}
        onToast={onToast}
        onDone={(action) => {
          if (action === "archived") onArchived?.();
        }}
      />
    </article>
  );
}

export function KanbanBoardView({ rows, onOpen, onStatusChange, onCopy }) {
  const columns = [
    { id: "inbox", title: "جديد ومتأخر", match: (r) => ["new", "two_days_old"].includes(requestState(r)), next: "contacted", nextLabel: "تم التواصل ←" },
    { id: "contacted", title: "تم التواصل", match: (r) => requestState(r) === "contacted", next: "appointment_booked", nextLabel: "تم الحجز ←" },
    { id: "booked", title: "تم حجز موعد", match: (r) => requestState(r) === "appointment_booked", next: "consultation_delivered", nextLabel: "تم الإنجاز ✓" },
    { id: "done", title: "مكتملة", match: (r) => requestState(r) === "consultation_delivered", next: null },
  ];

  return (
    <div className="ws-board ws-stagger">
      {columns.map((col) => {
        const items = rows.filter(col.match);
        return (
          <section key={col.id} className="ws-board-col ws-animate-in">
            <header className="ws-board-col-head">
              <span>{col.title}</span>
              <span className="ws-count-pill">{items.length}</span>
            </header>
            {items.length ? items.map((row) => (
              <article key={row.id} className="ws-board-card">
                <div className="ws-queue-head">
                  <h3>{formatHonorificName(displayName(row))}</h3>
                  {row.request_priority === "urgent" && <span className="ws-pill warn">عاجل</span>}
                </div>
                <span className="ws-pill accent" style={{ width: "fit-content" }}>{serviceRequestLabel(row)}</span>
                <p>{requestDescription(row)}</p>
                <div className="ws-board-card-foot">
                  <div className="ws-quick-wa-group">
                    <button type="button" className="ws-icon-action" onClick={() => onOpen(row)} title="تفاصيل الطلب">
                      <ChevronLeft size={15} />
                    </button>
                    {row.phone && (
                      <a className="ws-icon-action wa" href={buildWhatsAppUrl(row, standardContactMessage(row))} target="_blank" rel="noreferrer" title="واتساب">
                        <MessageCircle size={15} />
                      </a>
                    )}
                    <button type="button" className="ws-icon-action" onClick={() => onCopy(row)} title="نسخ الرسالة">
                      <Copy size={14} />
                    </button>
                  </div>
                  {col.next ? (
                    <button type="button" className="ws-col-chip" aria-pressed="true" onClick={() => onStatusChange(row.id, col.next)}>
                      {col.nextLabel}
                    </button>
                  ) : (
                    <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--admin-purple)" }}>منجز ✓</span>
                  )}
                </div>
              </article>
            )) : (
              <p style={{ margin: "10px 0", textAlign: "center", fontSize: "12px", color: "var(--admin-muted)" }}>لا توجد طلبات</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function RequestRow({ row, columns, onOpen, onStatusChange, onCopy }) {
  const cType = customerTypeLabel(row);
  const cols = columns || { description: true, area: true, priority: true, status: true, contact: true, date: true };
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
            <b>{formatHonorificName(displayName(row))}</b>
            <small dir="ltr">{row.phone}</small>
          </div>
        </div>
      </td>
      {cols.description && (
        <td>
          <p className="need-cell" title={requestDescription(row)}>{requestDescription(row)}</p>
        </td>
      )}
      {cols.area && (
        <td>
          <span className="plain-tag">
            {serviceRequestLabel(row)}{cType ? ` · ${cType}` : ""}
          </span>
        </td>
      )}
      {cols.status && (
        <td>
          <select className="inline-status" value={requestState(row)} onClick={(e) => e.stopPropagation()} onChange={(e) => onStatusChange(row.id, e.target.value)} aria-label={`تغيير حالة ${displayName(row)}`}>
            {requestStates.map((state) => <option key={state} value={state}>{stateLabels[state]}</option>)}
          </select>
        </td>
      )}
      {cols.priority && (
        <td><span className={`priority-tag ${row.request_priority || "low"}`}>{requestPriorityLabel(row)}</span></td>
      )}
      {cols.contact && (
        <td onClick={(e) => e.stopPropagation()}>
          <div className="ws-quick-wa-group">
            {row.phone && (
              <a className="ws-icon-action wa" href={buildWhatsAppUrl(row, standardContactMessage(row))} target="_blank" rel="noreferrer" title="فتح واتساب">
                <MessageCircle size={15} />
              </a>
            )}
            <button type="button" className="ws-icon-action" onClick={onCopy} title="نسخ رسالة التواصل">
              <Copy size={14} />
            </button>
            {row.phone && (
              <a className="ws-icon-action" href={`tel:${row.phone}`} dir="ltr" title="اتصال">
                <Phone size={14} />
              </a>
            )}
            {row.email && (
              <a className="ws-icon-action" href={`mailto:${row.email}`} title="بريد إلكتروني">
                <Mail size={14} />
              </a>
            )}
          </div>
        </td>
      )}
      {cols.date && (
        <td>
          <span className="date-cell" title={formatDate(row)}>{formatDate(row)}</span>
        </td>
      )}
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

export function RequestCompactMobileCard({ row, onOpen }) {
  const isUrgent = row.request_priority === "urgent" || requestState(row) === "two_days_old";
  return (
    <article className="ws-m-card-compact ws-animate-in">
      <button type="button" className="ws-m-card-compact-main" onClick={onOpen}>
        <b>
          {isUrgent && <span className="ws-urgent-dot" aria-hidden="true" />}
          {formatHonorificName(displayName(row))}
        </b>
        <small>{serviceRequestLabel(row)} · {stateLabels[requestState(row)]}</small>
      </button>
      <div className="ws-m-compact-actions">
        {row.phone && (
          <a
            className="ws-icon-action wa"
            href={buildWhatsAppUrl(row, standardContactMessage(row))}
            target="_blank"
            rel="noreferrer"
            aria-label={`واتساب ${displayName(row)}`}
          >
            <MessageCircle size={16} />
          </a>
        )}
        {row.phone && (
          <a
            className="ws-icon-action"
            href={`tel:${row.phone}`}
            dir="ltr"
            aria-label={`اتصال ${displayName(row)}`}
          >
            <Phone size={15} />
          </a>
        )}
      </div>
    </article>
  );
}

export function RequestMobileCard({ row, onOpen, onStatusChange, onCopy }) {
  const cType = customerTypeLabel(row);
  return (
    <article className="ws-m-card-large ws-animate-in" onClick={onOpen}>
      <div className="ws-queue-head">
        <div>
          <strong style={{ fontSize: "15px" }}>{formatHonorificName(displayName(row))}</strong>
          <div style={{ fontSize: "11px", color: "var(--admin-muted)" }}>
            {formatDate(row)} · {serviceRequestLabel(row)}{cType ? ` · ${cType}` : ""}
          </div>
        </div>
        {row.request_priority === "urgent" && <span className="ws-pill warn">عاجل</span>}
      </div>
      <p>{requestDescription(row)}</p>
      <div className="ws-board-card-foot" onClick={(e) => e.stopPropagation()}>
        <select className="inline-status" value={requestState(row)} onChange={(e) => onStatusChange(row.id, e.target.value)} aria-label={`تغيير حالة ${displayName(row)}`}>
          {requestStates.map((state) => <option key={state} value={state}>{stateLabels[state]}</option>)}
        </select>
        <div className="ws-quick-wa-group">
          {row.phone && (
            <a className="ws-btn-wa" style={{ minHeight: "34px", padding: "0 11px" }} href={buildWhatsAppUrl(row, standardContactMessage(row))} target="_blank" rel="noreferrer">
              <MessageCircle size={14} /> واتساب
            </a>
          )}
          <button type="button" className="ws-icon-action" onClick={onCopy} title="نسخ الرسالة">
            <Copy size={14} />
          </button>
        </div>
      </div>
    </article>
  );
}

export function RequestDrawer({ row, onClose, onStatusChange, onCopy, onToast }) {
  const suggestion = aiTypeSuggestion(row);
  const [notes, setNotes] = useState(row.khaled_notes || "");
  const [requestType, setRequestType] = useState(row.service_type || "");
  const [saving, setSaving] = useState(false);
  const [savingType, setSavingType] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saved, setSaved] = useState("");

  useEffect(() => setRequestType(row.service_type || ""), [row.id, row.service_type]);

  const contactMessage = standardContactMessage(row);
  const contactUrl = buildWhatsAppUrl(row, contactMessage);
  const src = optionalSourceLabel(row);
  const cType = customerTypeLabel(row);

  const saveNotes = async () => {
    setSaving(true);
    try {
      await updateSubmission(row.id, { khaled_notes: notes });
      setSaved("تم حفظ الملاحظات");
      onToast?.("تم حفظ الملاحظات ✓");
    } catch {
      setSaved("تعذر حفظ الملاحظات");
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
      const input = requestAIInput(row);
      input.inputHash = requestAIHash(input);
      const generated = await analyzeRequest(input);
      if (generated.inputHash !== input.inputHash) throw new Error("stale-analysis-response");
      await updateSubmission(row.id, {
        ai_review: {
          schema_version: generated.schemaVersion || AI_REVIEW_VERSION,
          input_hash: input.inputHash,
          status: "ready",
          ...generated.analysis,
          provider: generated.meta?.provider || "",
          model: generated.meta?.model || "",
          prompt_version: generated.meta?.promptVersion || "review-v3",
          generated_at: generated.meta?.generatedAt || new Date().toISOString(),
        },
      });
      void recordAIUsageEvent({
        provider: generated.meta?.provider,
        model: generated.meta?.model,
        feature: "request-analysis",
        request_id: row.id,
        status: "success",
      });
      setSaved("تم تحديث التحليل الداخلي. رسالة واتساب ما تغيّرت.");
    } catch (error) {
      setSaved(error.message === "draft-api-not-configured" ? "خدمة التحليل غير مربوطة" : "تعذر تحديث التحليل. رسالة واتساب ما تغيّرت.");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div
      className="drawer-layer"
      role="dialog"
      aria-modal="true"
      aria-label={`طلب ${formatHonorificName(displayName(row))}`}
    >
      <button className="drawer-backdrop" onClick={onClose} aria-label="إغلاق" />
      <aside className="request-drawer">
        <header className="drawer-header">
          <div>
            <p>تفاصيل الطلب</p>
            <h2>{formatHonorificName(displayName(row))}</h2>
          </div>
          <button onClick={onClose} aria-label="إغلاق">
            <X />
          </button>
        </header>
        <div className="drawer-scroll">
          <div className="drawer-meta">
            <select
              className="inline-status"
              value={requestState(row)}
              onChange={(e) => onStatusChange?.(row.id, e.target.value)}
              aria-label={`تغيير حالة ${displayName(row)}`}
            >
              {requestStates.map((state) => (
                <option key={state} value={state}>{stateLabels[state]}</option>
              ))}
            </select>
            <span>{formatDate(row, true)}</span>
            <span>{serviceRequestLabel(row)}</span>
            {cType && <span>{cType}</span>}
            <span>الأولوية: {requestPriorityLabel(row)}</span>
            {src && <span>{src}</span>}
          </div>
          <div className="ws-actions-row">
            {row.phone && <a className="ws-btn-wa" href={contactUrl} target="_blank" rel="noreferrer"><MessageCircle size={15} /> واتساب</a>}
            <button type="button" className="ws-btn-soft" onClick={onCopy}><Copy size={15} /> نسخ الرسالة (أ.)</button>
            {row.phone && <a className="ws-btn-soft" href={`tel:${row.phone}`} dir="ltr"><Phone size={15} /> اتصال</a>}
            {row.email && <a className="ws-btn-soft" href={`mailto:${row.email}`} dir="ltr"><Mail size={15} /> بريد</a>}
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
          {row.organization_name && <p className="drawer-org">{row.organization_name}</p>}
          <section className="need-box">
            <small>وصف الطلب</small>
            <p>{requestDescription(row)}</p>
          </section>
          {row.ai_review?.status === "ready" && (
            <section className="type-suggestion">
              <div>
                <Lightbulb size={17} />
                <span>تحليل داخلي{row.ai_review.provider === "codex-cli" ? " · Codex CLI" : ""}</span>
              </div>
              {row.ai_review.need_summary && <p><b>الاحتياج:</b> {row.ai_review.need_summary}</p>}
              <p>
                يرى أن الطلب أقرب إلى <b>{serviceTypeLabelValue(row.ai_review.suggested_type)}</b>. {row.ai_review.reason}
              </p>
              {suggestion && (
                <button type="button" onClick={applyTypeSuggestion} disabled={savingType}>
                  {savingType ? "جاري الاعتماد..." : "اعتماد مقترح التعديل"}
                </button>
              )}
            </section>
          )}
          <details className="ws-msg-collapse">
            <summary>
              <span>معاينة رسالة التواصل المعتمدة (تبدأ بـ {formatHonorificName(displayName(row))})</span>
              <span>عرض ▾</span>
            </summary>
            <pre>{contactMessage}</pre>
          </details>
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
            <div className="review-actions">
              <button className="draft-button" onClick={generate} disabled={generating}>
                <WandSparkles size={17} /> {generating ? "جاري تحليل الطلب…" : "تحليل الطلب داخليًا"}
              </button>
              <button onClick={saveNotes} disabled={saving}><Save size={16} /> حفظ الملاحظات</button>
            </div>
            {saved && <small className="save-state" role="status">{saved}</small>}
          </section>
          <ArchiveControl
            row={row}
            onToast={onToast}
            onDone={(action) => {
              if (action === "archived") onClose();
            }}
          />
        </div>
      </aside>
    </div>
  );
}
