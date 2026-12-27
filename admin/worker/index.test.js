import { describe, expect, it } from "vitest";
import { composeContactDraft, parseAnalysisOutput, validateAnalysis } from "./index";

describe("GLM structured request review", () => {
  it("reads JSON returned by GLM even when fenced", () => {
    const payload = { suggestedType: "service", confidence: "high", needSummary: "تنفيذ منصة تعليمية", reason: "العميل يطلب بناء وتسليم منتج.", evidence: ["أبغى منصة"], signals: { clarity: "high", fit: "high", caseStudy: "medium", paidPotential: "high" }, draft: "السلام عليكم، اطلعت على طلبك ونحتاج نتواصل لفهم نطاق التنفيذ قبل الاتفاق والتسعير." };
    expect(parseAnalysisOutput(`\`\`\`json\n${JSON.stringify(payload)}\n\`\`\``)).toEqual(payload);
  });

  it("keeps the manual type as the message decision", () => {
    const value = { suggestedType: "deep_session", confidence: "high", needSummary: "مراجعة احتياج", reason: "يحتاج تحليلًا.", evidence: [], signals: {}, draft: "السلام عليكم، الجلسة الأولى مجانية. احجز الوقت المناسب لك." };
    const reviewed = validateAnalysis(value, { manualTypeLocked: true, submittedType: "service", bookingUrl: "https://example.test/book" });
    expect(reviewed.analysis.suggested_type).toBe("deep_session");
    expect(reviewed.draft).not.toContain("الجلسة الأولى مجانية");
    expect(reviewed.draft).not.toContain("https://example.test/book");
  });

  it("keeps the approved Khaled style for consultation messages", () => {
    const draft = composeContactDraft({ name: "خالد الخميس", bookingUrl: "https://example.test/book", freeConsultation: { enabled: true, endsOn: "2099-12-31" } }, "deep_session", "مساعدة في تحديد المسار التقني المناسب");
    expect(draft.split("\n\n")).toHaveLength(4);
    expect(draft).toContain("السلام عليكم أ. خالد الخميس، يعطيك العافية.");
    expect(draft).toContain("اطلعت على طلبك، وفهمت أنك تحتاج مساعدة عملية في جلسة معمقة");
    expect(draft).toContain("الجلسة الأولى مجانية.");
    expect(draft.endsWith("https://example.test/book")).toBe(true);
  });

  it("does not duplicate an existing أ. or academic title in worker drafts", () => {
    expect(composeContactDraft({ name: "أ. احمد" }, "service")).toContain("السلام عليكم أ. احمد، يعطيك العافية.");
    expect(composeContactDraft({ name: "د. سارة" }, "unclear")).toContain("السلام عليكم د. سارة، يعطيك العافية.");
  });

  it("does not leak invented plans or customer-service phrasing", () => {
    const maliciousModelDraft = "مرحباً بسمه، يسعدني مساعدتك. سنستعرض سيناريوهات الهجوم والدفاع ومنع التكرار.";
    const reviewed = validateAnalysis({ suggestedType: "deep_session", confidence: "high", needSummary: "تحديد اتجاه مشروع مادة أمن المعلومات", reason: "يحتاج تحليلًا", evidence: [], signals: {}, draft: maliciousModelDraft }, { name: "بسمه", bookingUrl: "https://example.test/book", freeConsultation: { enabled: true, endsOn: "2099-12-31" } });
    expect(reviewed.draft).not.toMatch(/مرحب|يسعدني|سنستعرض|الهجوم|الدفاع|منع التكرار/);
    expect(reviewed.draft).toContain("مساعدة عملية في جلسة معمقة");
    expect(reviewed.draft).not.toContain("أمن المعلومات");
  });

  it("keeps a short grounded message for Abdulkarim", () => {
    const draft = composeContactDraft({ name: "عبدالكريم", bookingUrl: "https://example.test/book", freeConsultation: { enabled: true, endsOn: "2099-12-31" } }, "short_session", "استخدام الذكاء الاصطناعي في مشروع هاكثون");
    expect(draft).toContain("مساعدة عملية في جلسة قصيرة");
    expect(draft).not.toContain("هاكثون");
    expect(draft).not.toMatch(/هاكثونك القادم|الأدوات المناسبة|السيناريوهات العملية|هل يمكنك/);
  });

  it("does not mention free consultation when the mode is off", () => {
    const draft = composeContactDraft({ name: "عميل", bookingUrl: "https://example.test/book", freeConsultation: { enabled: false } }, "short_session", "اختيار اتجاه مناسب");
    expect(draft).not.toContain("مجانية");
  });

  it("uses a separate service message without booking or promises", () => {
    const draft = composeContactDraft({ name: "مشعل", bookingUrl: "https://example.test/book", freeConsultation: { enabled: true, endsOn: "2099-12-31" } }, "service", "تنفيذ منصة تفاعلية للمدرسة");
    expect(draft).toContain("السلام عليكم أ. مشعل، يعطيك العافية.");
    expect(draft).toContain("تحتاج مساعدة في خدمة أو مشروع");
    expect(draft).not.toContain("منصة تفاعلية");
    expect(draft).toContain("أفهم النطاق والمتطلبات");
    expect(draft).not.toMatch(/احجز|مجانية|مشروع مؤكد|https?:\/\//);
  });
});
