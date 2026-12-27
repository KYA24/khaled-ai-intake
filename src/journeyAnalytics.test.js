import { describe, expect, it } from "vitest";
import { summarizeJourney } from "./journeyAnalytics";
const entries = (id, names, extra = {}) => names.map((event_name, index) => ({
  session_id: id, event_name, created_at: { toMillis: () => index + 1 }, ...extra,
}));
const base = ["form_view", "customer_type_selected", "service_type_selected"];
describe("customer journey", () => {
  it("includes optional description, skipped description and older journeys in contact", () => {
    const rows = [
      ...entries("with", [...base, "description_mode_selected", "request_started", "contact_step_reached", "generate_lead"]),
      ...entries("without", [...base, "description_mode_selected", "contact_step_reached", "generate_lead"]),
      ...entries("older", [...base, "contact_step_reached"]),
    ];
    const result = summarizeJourney(rows);
    expect(result.stages.map(({value}) => value)).toEqual([3,3,3,2,3,2]);
    expect(result.stages[4].rate).toBe(100);
    expect(result.startedDescription).toBe(1);
    expect(result.conversion).toBe(67);
  });
  it("filters by session, keeping the visit before the service selection", () => {
    const rows = [
      ...entries("a", ["form_view"]),
      ...entries("a", ["service_type_selected","generate_lead"], { service_type: "service" }),
      ...entries("b", ["form_view","service_type_selected"], { service_type: "short_session" }),
    ];
    const result = summarizeJourney(rows, { service: "service" });
    expect([result.sessions, result.views, result.leads, result.conversion]).toEqual([1,1,1,100]);
  });
  it("deduplicates events and does not treat a submission with no recorded visit as a converted visit", () => {
    const rows = [...entries("legacy", ["generate_lead"]), ...entries("view", ["form_view", "form_view"])];
    const result = summarizeJourney(rows);
    expect([result.views, result.leads, result.conversion]).toEqual([1,1,0]);
    expect(summarizeJourney(rows, { cutoff: 3 }).conversion).toBeNull();
  });
});
