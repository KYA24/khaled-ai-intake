export const REQUEST_TYPE_OPTIONS = [
  { value: "short_session", label: "جلسة قصيرة", hint: "20–30 دقيقة" },
  { value: "deep_session", label: "جلسة معمقة", hint: "حتى 60 دقيقة" },
  { value: "service", label: "خدمة / مشروع", hint: "تنفيذ مدفوع" },
];

export function serviceDurationFor(value) {
  return {
    short_session: "20-30_min",
    deep_session: "up_to_60_min",
    service: null,
    appointment: null,
  }[value] ?? null;
}

export function isEditableRequestType(value) {
  return REQUEST_TYPE_OPTIONS.some((option) => option.value === value);
}
