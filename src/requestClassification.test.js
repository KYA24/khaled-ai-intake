import { describe, expect, it } from "vitest";
import { isEditableRequestType, serviceDurationFor } from "./requestClassification";

describe("admin request classification", () => {
  it.each([
    ["short_session", "20-30_min"],
    ["deep_session", "up_to_60_min"],
    ["service", null],
  ])("maps %s to the correct duration", (type, duration) => {
    expect(serviceDurationFor(type)).toBe(duration);
  });

  it("accepts only the three editable classifications", () => {
    expect(isEditableRequestType("short_session")).toBe(true);
    expect(isEditableRequestType("deep_session")).toBe(true);
    expect(isEditableRequestType("service")).toBe(true);
    expect(isEditableRequestType("appointment")).toBe(false);
    expect(isEditableRequestType("anything")).toBe(false);
  });
});
