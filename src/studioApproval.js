export const approvalFields = [
  { name: "title", label: "عنوان الفكرة", max: 150, rows: 1 },
  { name: "reason", label: "زاوية الفكرة وليه تناسب جمهورك", max: 380, rows: 2 },
  { name: "hook", label: "الهوك", max: 220, rows: 2 },
  { name: "plan", label: "خطة التصوير", max: 2600, rows: 4 },
  { name: "note", label: "المرجع أو ملاحظة له (اختياري)", max: 350, rows: 2, optional: true },
];

export function buildApprovedIdea(input, batchId) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(batchId)) throw new Error("invalid-studio-id");
  const idea = {};
  for (const { name, label, max, optional } of approvalFields) {
    const text = typeof input[name] === "string" ? input[name].trim() : "";
    if ((!text && !optional) || [...text].length > max) throw new Error(`راجع خانة «${label}».`);
    idea[name] = text;
  }
  return { ...idea, batchId, index: 0, evidence: [], decision: "approved", hookRating: "" };
}
