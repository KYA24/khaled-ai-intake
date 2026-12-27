import { describe, expect, it } from "vitest";
import { aiTypeSuggestion, needsRequestAnalysis, requestAIHash, requestAIInput } from "./requestAI";

describe("request AI", () => {
  const row = { id: "r1", full_name: "خالد", service_type: "service", customer_type: "individual", request_description: "أحتاج مساعدتك في اختيار المسار التقني المناسب لي" };

  it("creates a stable hash from decision inputs", () => {
    const input = requestAIInput(row, { free_mode: true, free_trial_ends_on: "2026-10-05" });
    expect(requestAIHash(input)).toBe(requestAIHash({ ...input }));
  });

  it("requires analysis when the saved hash is stale", () => {
    expect(needsRequestAnalysis({ ...row, ai_review: { status: "ready", input_hash: "old" } }, "new")).toBe(true);
    expect(needsRequestAnalysis({ ...row, ai_review: { status: "ready", input_hash: "same" } }, "same")).toBe(false);
  });

  it("uses only a ready GLM review for suggestions", () => {
    const analyzed = { ...row, ai_review: { status: "ready", input_hash: "h1", suggested_type: "deep_session", confidence: "high", reason: "النتيجة المطلوبة توجيه وليست تنفيذًا." } };
    expect(aiTypeSuggestion(analyzed)).toMatchObject({ serviceType: "deep_session", confidence: "عالية" });
    expect(aiTypeSuggestion({ ...analyzed, ai_review: { status: "processing" } })).toBeNull();
  });

  it("keeps Khaled's manual classification as the final decision", () => {
    const analyzed = { ...row, service_type_source: "manual", ai_review: { status: "ready", input_hash: "h1", suggested_type: "deep_session", confidence: "high", reason: "اقتراح مختلف" } };
    expect(aiTypeSuggestion(analyzed)).toBeNull();
  });
});
