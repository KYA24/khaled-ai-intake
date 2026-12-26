import { describe, expect, it } from "vitest";
import {
  buildWeeklyRecommendation,
  defaultFreeConsultation,
  helpedHistory,
  personKey,
  rankWeeklyCandidates,
  weeklyRange,
} from "./weeklyPlanning";

const stamp = (iso) => ({ toDate: () => new Date(iso) });
const review = (suggestedType = "short_session", extraSignals = {}) => ({ status: "ready", suggested_type: suggestedType, need_summary: "ملخص واضح", signals: { clarity: "high", fit: "medium", case_study: "medium", paid_potential: "unknown", ...extraSignals } });
const row = (id, extra = {}) => ({
  id,
  full_name: id,
  phone: `05000000${id.slice(-1)}`,
  service_type: "short_session",
  description_mode: "with_description",
  request_description: "أحتاج نظام أتمتة وتقنية واضحة لفريق العمل",
  submitted_at: stamp("2026-09-01T09:00:00Z"),
  status: "new",
  ai_review: review(),
  ...extra,
});

describe("weekly planning", () => {
  it("starts the Riyadh week on Sunday", () => {
    expect(weeklyRange(new Date("2026-09-21T12:00:00Z"))).toEqual({ key: "2026-09-20", start: "2026-09-20", end: "2026-09-26" });
  });

  it("sets the free trial to fourteen days without disabling it", () => {
    expect(defaultFreeConsultation(new Date("2026-09-21T12:00:00Z"))).toEqual({
      free_mode: true,
      free_trial_started_on: "2026-09-21",
      free_trial_ends_on: "2026-10-05",
    });
  });

  it("uses phone then email as a stable person key", () => {
    expect(personKey({ phone: "+966 50 123 4567", email: "x@test.com" })).toBe("p:501234567");
    expect(personKey({ email: " X@Test.com " })).toBe("e:x@test.com");
  });

  it("keeps requests without real descriptions in waiting", () => {
    const result = buildWeeklyRecommendation([row("1", { request_description: "", ai_need: "", description_mode: "without_description", ai_review: { status: "ready", suggested_type: "unclear", signals: { clarity: "low", fit: "unknown", case_study: "unknown" } } })], [], { short_session: 2, deep_session: 1, service: 0 }, new Date("2026-09-21"));
    expect(result.thisWeek).toHaveLength(0);
    expect(result.waiting.map((item) => item.row.id)).toEqual(["1"]);
  });

  it("ignores missing scoring signals and prefers explicit fit", () => {
    const generic = row("1", { request_description: "أحتاج استشارة واضحة في مساري الحالي", ai_review: review("short_session", { fit: "unknown" }) });
    const fit = row("2", { phone: "0500000002", ai_review: review("short_session", { fit: "high" }) });
    expect(rankWeeklyCandidates([generic, fit], [], new Date("2026-09-21"))[0].row.id).toBe("2");
  });

  it("does not give served people the first-time bonus", () => {
    const served = row("1", { status: "approved" });
    const newRequest = row("2", { phone: served.phone, submitted_at: stamp("2026-08-31T09:00:00Z") });
    const other = row("3", { phone: "0500000003", submitted_at: stamp("2026-09-01T09:00:00Z") });
    const ranked = rankWeeklyCandidates([served, newRequest, other], [], new Date("2026-09-21"));
    expect(ranked.find((item) => item.row.id === "2")?.servedBefore).toBe(true);
    expect(ranked[0].row.id).toBe("3");
  });

  it("respects every lane capacity and keeps service for next week when capacity is zero", () => {
    const rows = [row("1"), row("2", { phone: "0500000002" }), row("3", { phone: "0500000003", service_type: "deep_session", ai_review: review("deep_session") }), row("4", { phone: "0500000004", service_type: "service", ai_review: review("service") })];
    const result = buildWeeklyRecommendation(rows, [], { short_session: 1, deep_session: 1, service: 0 }, new Date("2026-09-21"));
    expect(result.thisWeek.map((item) => item.lane)).toEqual(["short_session", "deep_session"]);
    expect(result.nextWeek.some((item) => item.lane === "service")).toBe(true);
  });

  it("uses Khaled's manual type instead of the GLM suggestion", () => {
    const manual = row("1", { service_type: "service", service_type_source: "manual", ai_review: review("short_session") });
    expect(rankWeeklyCandidates([manual], [], new Date("2026-09-21"))[0].lane).toBe("service");
  });

  it("deduplicates multiple open requests from the same person", () => {
    const result = rankWeeklyCandidates([row("1", { phone: "0500000001" }), row("2", { phone: "0500000001" })], [], new Date("2026-09-21"));
    expect(result).toHaveLength(1);
  });

  it("keeps completed help with its date for the follow-up record", () => {
    const rows = [row("1")];
    const plans = [{ id: "2026-09-13", week_start: "2026-09-13", selections: [{ request_id: "1", lane: "short_session", state: "completed", completed_at: "2026-09-15T10:00:00.000Z" }] }];
    expect(helpedHistory(rows, plans)[0]).toMatchObject({ request_id: "1", lane: "short_session", completed_at: "2026-09-15T10:00:00.000Z" });
  });
});
