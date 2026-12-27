import { updateSubmission } from "./firebase";
import { serviceDurationFor } from "./requestClassification";
import {
  buildApprovedMessage,
  DEFAULT_BOOKING_URL,
  optionalCustomerTypeLabel,
} from "./adminPreferences";

export const BOOKING_URL = import.meta.env.VITE_BOOKING_URL || DEFAULT_BOOKING_URL;

export const stateLabels = {
  new: "جديد",
  two_days_old: "مر أكثر من يومين",
  contacted: "تم التواصل معه",
  appointment_booked: "تم حجز موعد",
  consultation_delivered: "تم تقديم الاستشارة",
  archived: "مؤرشف",
};

export const requestStates = Object.keys(stateLabels);

export const ARCHIVE_REASON_PRESETS = [
  "غير مناسب حاليًا",
  "توقف التواصل",
  "مكرر",
  "تم الحل خارجيًا",
];

export const statusFilterOptions = [
  { value: "active", label: "النشطة" },
  { value: "new", label: stateLabels.new },
  { value: "two_days_old", label: stateLabels.two_days_old },
  { value: "contacted", label: stateLabels.contacted },
  { value: "appointment_booked", label: stateLabels.appointment_booked },
  { value: "consultation_delivered", label: stateLabels.consultation_delivered },
  { value: "archived", label: stateLabels.archived },
  { value: "all", label: "كل الطلبات" },
];

export function buildArchivePayload(reason = "", nowIso = new Date().toISOString()) {
  const cleanReason = String(reason || "").trim().slice(0, 300);
  return {
    status: "archived",
    archive_reason: cleanReason,
    archived_at: nowIso,
  };
}

export function buildRestorePayload() {
  return {
    status: "new",
    archive_reason: "",
    archived_at: null,
  };
}

export function isOlderThanTwoDays(timestamp) {
  const submitted = timestamp?.toDate?.();
  if (!submitted) return false;
  return Date.now() - submitted.getTime() >= 2 * 24 * 60 * 60 * 1000;
}

export function requestState(row) {
  if (["reviewed", "approved"].includes(row.status)) return "consultation_delivered";
  if (row.status === "new" && isOlderThanTwoDays(row.submitted_at)) return "two_days_old";
  if (requestStates.includes(row.status)) return row.status;
  if (row.status === "reviewing") return "contacted";
  return isOlderThanTwoDays(row.submitted_at) ? "two_days_old" : "new";
}

export function statusFilterMatches(row, filter) {
  const state = requestState(row);
  if (filter === "all") return true;
  if (filter === "active") return state !== "consultation_delivered" && state !== "archived";
  return state === filter;
}

export function formatDate(row, withTime = false) {
  const date = row.submitted_at?.toDate?.();
  if (!date) return "الآن";
  return new Intl.DateTimeFormat(
    "ar-SA",
    withTime
      ? { dateStyle: "medium", timeStyle: "short" }
      : { day: "numeric", month: "short", year: "numeric" },
  ).format(date);
}

export function displayName(row) {
  return (
    row.full_name ||
    `${row.first_name || ""} ${row.last_name || ""}`.trim() ||
    "بدون اسم"
  );
}

export function requestDescription(row) {
  return row.request_description || row.ai_need || "بدون وصف";
}

export function customerTypeLabel(row) {
  return optionalCustomerTypeLabel(row);
}

export function serviceTypeLabel(row) {
  return (
    {
      short_session: "جلسة قصيرة",
      deep_session: "جلسة معمقة",
      service: "خدمة",
      appointment: "طلب حجز موعد",
    }[row.service_type] || "طلب سابق"
  );
}

export function serviceRequestLabel(row) {
  const area = typeof row.request_area === "string" ? row.request_area.trim() : "";
  return area || serviceTypeLabel(row);
}

export function requestPriorityLabel(row) {
  if (row.request_priority === "urgent") return "عاجل";
  if (row.request_priority === "normal") return "عادي";
  return row.description_mode === "with_description" ? "بوصف · متوسطة" : "بدون وصف · أقل";
}

export function serviceTypeLabelValue(value) {
  return (
    {
      short_session: "جلسة قصيرة",
      deep_session: "جلسة معمقة",
      service: "خدمة",
      unclear: "طلب يحتاج توضيح",
      appointment: "طلب حجز موعد",
    }[value] || "طلب سابق"
  );
}

export function typeSuggestionPayload(row, suggestion, decision) {
  return {
    from: row.service_type || "",
    to: suggestion.serviceType,
    confidence: suggestion.confidence,
    reason: suggestion.reason,
    key: suggestion.key,
    decision,
  };
}

export async function saveTypeSuggestionDecision(id, row, action, suggestion) {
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

export function whatsappNumber(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (/^05\d{8}$/.test(digits)) return `966${digits.slice(1)}`;
  if (/^5\d{8}$/.test(digits)) return `966${digits}`;
  return digits;
}

export function buildWhatsAppUrl(row, message) {
  if (!row?.phone) return "";
  return `https://wa.me/${whatsappNumber(row.phone)}?text=${encodeURIComponent(message || "")}`;
}

export function standardContactMessage(row) {
  return buildApprovedMessage(displayName(row), BOOKING_URL);
}
