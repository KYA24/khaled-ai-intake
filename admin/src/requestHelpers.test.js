import { describe, expect, it } from "vitest";
import {
  buildArchivePayload,
  buildRestorePayload,
  requestState,
  statusFilterMatches,
} from "./requestHelpers";

describe("request archiving", () => {
  it("recognizes archived state and excludes it from active filter", () => {
    const row = { status: "archived" };
    expect(requestState(row)).toBe("archived");
    expect(statusFilterMatches(row, "active")).toBe(false);
    expect(statusFilterMatches(row, "archived")).toBe(true);
    expect(statusFilterMatches(row, "all")).toBe(true);
  });

  it("builds archive payload with optional reason trimmed or empty", () => {
    expect(buildArchivePayload("  توقف التواصل  ", "2026-12-27T07:00:00.000Z")).toEqual({
      status: "archived",
      archive_reason: "توقف التواصل",
      archived_at: "2026-12-27T07:00:00.000Z",
    });
    expect(buildArchivePayload("", "2026-12-27T07:00:00.000Z")).toEqual({
      status: "archived",
      archive_reason: "",
      archived_at: "2026-12-27T07:00:00.000Z",
    });
  });

  it("builds clean restore payload", () => {
    expect(buildRestorePayload()).toEqual({
      status: "new",
      archive_reason: "",
      archived_at: null,
    });
  });
});
