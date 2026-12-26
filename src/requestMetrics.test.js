import { describe, expect, it } from "vitest";
import { summarizeRequestStates } from "./requestMetrics";

describe("summarizeRequestStates", () => {
  it("groups the live request states into dashboard metrics", () => {
    const result = summarizeRequestStates([
      "two_days_old",
      "two_days_old",
      "two_days_old",
      "two_days_old",
      "contacted",
      "contacted",
      "contacted",
      "appointment_booked",
      "consultation_delivered",
      "consultation_delivered",
      "consultation_delivered",
      "consultation_delivered",
      "consultation_delivered",
      "consultation_delivered",
      "consultation_delivered",
      "consultation_delivered",
    ]);

    expect(result).toEqual({
      total: 16,
      fresh: 0,
      reviewing: 8,
      completed: 8,
      donePercent: 50,
    });
  });

  it("does not divide by zero", () => {
    expect(summarizeRequestStates()).toEqual({
      total: 0,
      fresh: 0,
      reviewing: 0,
      completed: 0,
      donePercent: 0,
    });
  });
});
