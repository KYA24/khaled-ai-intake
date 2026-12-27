import { describe, expect, it } from "vitest";
import {
  buildApprovedMessage,
  DEFAULT_ADMIN_PREFS,
  DEFAULT_BOOKING_URL,
  formatHonorificName,
  optionalCustomerTypeLabel,
  optionalSourceLabel,
  sanitizeAdminPrefs,
} from "./adminPreferences";

describe("formatHonorificName", () => {
  it("prepends أ. before plain Arabic names", () => {
    expect(formatHonorificName("احمد")).toBe("أ. احمد");
    expect(formatHonorificName("فيصل   الدوسري")).toBe("أ. فيصل الدوسري");
  });

  it("does not duplicate an existing honorific or academic title", () => {
    expect(formatHonorificName("أ. احمد")).toBe("أ. احمد");
    expect(formatHonorificName("أ/ خالد")).toBe("أ/ خالد");
    expect(formatHonorificName("أستاذ خالد")).toBe("أستاذ خالد");
    expect(formatHonorificName("د. سارة")).toBe("د. سارة");
  });

  it("handles empty or placeholder names safely", () => {
    expect(formatHonorificName("")).toBe("أ.");
    expect(formatHonorificName("بدون اسم")).toBe("أ.");
  });
});

describe("buildApprovedMessage", () => {
  it("includes أ. honorific and provided booking URL", () => {
    const message = buildApprovedMessage("احمد", "https://example.test/book");
    expect(message).toContain("السلام عليكم أ. احمد، يعطيك العافية.");
    expect(message.endsWith("https://example.test/book")).toBe(true);
  });

  it("falls back to default booking URL when empty", () => {
    const message = buildApprovedMessage("سارة", "");
    expect(message).toContain("السلام عليكم أ. سارة، يعطيك العافية.");
    expect(message.endsWith(DEFAULT_BOOKING_URL)).toBe(true);
  });
});

describe("sanitizeAdminPrefs", () => {
  it("falls back cleanly for unknown values", () => {
    expect(sanitizeAdminPrefs({ theme: "invalid", defaultView: "nope", mobileCardMode: "huge", motionLevel: "fast" })).toEqual(DEFAULT_ADMIN_PREFS);
  });

  it("keeps valid custom selections and column toggles", () => {
    const prefs = sanitizeAdminPrefs({
      theme: "copper",
      defaultView: "table",
      mobileCardMode: "compact",
      motionLevel: "calm",
      tableColumns: { date: false },
    });
    expect(prefs.theme).toBe("copper");
    expect(prefs.defaultView).toBe("table");
    expect(prefs.mobileCardMode).toBe("compact");
    expect(prefs.motionLevel).toBe("calm");
    expect(prefs.tableColumns.date).toBe(false);
    expect(prefs.tableColumns.priority).toBe(true);
  });
});

describe("optional honest metadata helpers", () => {
  it("returns empty string when skills_site_v1 omits customer_type or source", () => {
    expect(optionalCustomerTypeLabel({ intake_format: "skills_site_v1" })).toBe("");
    expect(optionalSourceLabel({ intake_format: "skills_site_v1" })).toBe("");
  });

  it("returns labels when fields are actually present", () => {
    expect(optionalCustomerTypeLabel({ customer_type: "individual" })).toBe("فرد");
    expect(optionalCustomerTypeLabel({ customer_type: "organization_or_project_owner" })).toBe("جهة / مشروع");
    expect(optionalSourceLabel({ source: "tiktok" })).toBe("tiktok");
  });
});
