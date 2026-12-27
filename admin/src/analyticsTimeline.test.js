import { describe, expect, it } from "vitest";
import { aggregateByDay, focusTimeline, localDayKey } from "./analyticsTimeline";

const day = (key, views = 0, leads = 0) => ({ key, label: key, views, leads });
const eventAt = (event_name, isoDate) => ({ event_name, created_at: { toDate: () => new Date(isoDate) } });

describe("focusTimeline", () => {
  it("starts at the first day with measured activity", () => {
    const result = focusTimeline([day("1"), day("2"), day("3", 4), day("4", 0, 1)]);
    expect(result.map((item) => item.key)).toEqual(["3", "4"]);
    expect(result.max).toBe(4);
  });

  it("keeps the full range when activity starts on the first day", () => {
    const source = [day("1", 2), day("2")];
    expect(focusTimeline(source)).toBe(source);
  });

  it("keeps an all-zero range intact", () => {
    const source = [day("1"), day("2")];
    expect(focusTimeline(source)).toBe(source);
  });
});

describe("aggregateByDay", () => {
  it("spans older events beyond 30 days when range is 'all'", () => {
    const now = new Date(2026, 11, 27, 12, 0, 0);
    const oldDate = new Date(2026, 10, 10, 10, 0, 0); // 47 days earlier
    const days = aggregateByDay(
      [
        eventAt("form_view", oldDate.toISOString()),
        eventAt("generate_lead", now.toISOString()),
      ],
      "all",
      now,
    );
    expect(days.length).toBeGreaterThan(40);
    expect(days.find((d) => d.key === localDayKey(oldDate))?.views).toBe(1);
    expect(days.find((d) => d.key === localDayKey(now))?.leads).toBe(1);
  });
});

