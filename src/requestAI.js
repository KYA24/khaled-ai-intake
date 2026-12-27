export const AI_REVIEW_VERSION = 3;

const normalized = (value) => String(value || "").trim().replace(/\s+/g, " ");

export function requestAIInput(row, settings = {}) {
  return {
    requestId: row.id,
    name: normalized(row.full_name || `${row.first_name || ""} ${row.last_name || ""}`) || "عميل",
    organization: normalized(row.organization_name),
    customerType: normalized(row.customer_type),
    submittedType: normalized(row.service_type),
    serviceKind: normalized(row.service_kind),
    requestArea: normalized(row.request_area),
    manualTypeLocked: row.service_type_source === "manual",
    contactMethod: normalized(row.preferred_contact_method),
    description: normalized(row.request_description || row.ai_need),
    freeConsultation: {
      enabled: Boolean(settings.free_mode),
      endsOn: normalized(settings.free_trial_ends_on),
    },
    bookingUrl: normalized(settings.bookingUrl),
  };
}

export function requestAIHash(input) {
  const source = JSON.stringify({
    description: input.description,
    organization: input.organization,
    customerType: input.customerType,
    submittedType: input.submittedType,
    serviceKind: input.serviceKind,
    requestArea: input.requestArea,
    manualTypeLocked: input.manualTypeLocked,
    freeConsultation: input.freeConsultation,
  });
  let hash = 2166136261;
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `v${AI_REVIEW_VERSION}-${(hash >>> 0).toString(36)}`;
}

export function needsRequestAnalysis(row, inputHash) {
  return Boolean(inputHash && (row?.ai_review?.status !== "ready" || row?.ai_review?.input_hash !== inputHash));
}

export function aiTypeSuggestion(row) {
  if (row?.service_type_source === "manual") return null;
  const review = row?.ai_review;
  if (review?.status !== "ready" || !["short_session", "deep_session", "service"].includes(review.suggested_type)) return null;
  if (review.suggested_type === row.service_type) return null;
  const key = `${review.input_hash}:${review.suggested_type}`;
  if (row.type_suggestion?.ignored_key === key) return null;
  return {
    serviceType: review.suggested_type,
    confidence: { high: "عالية", medium: "متوسطة", low: "منخفضة" }[review.confidence] || "متوسطة",
    reason: review.reason || "اقتراح مبني على سياق الطلب كاملًا.",
    key,
  };
}
