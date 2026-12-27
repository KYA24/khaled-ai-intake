import { expect, it } from "vitest";
import { studioScriptFields } from "./studioScript";

it("renders an incomplete stored script without throwing or changing its saved text", () => {
  const stored = { proofSpeech: "النص المحفوظ", proofVisual: null, ready: false };
  const draft = studioScriptFields(stored);
  expect(draft).toEqual({ proofSpeech: "النص المحفوظ", proofVisual: "", payoffSpeech: "", payoffVisual: "" });
  expect(Object.values(draft).every(text => text.trim())).toBe(false);
  expect(stored.proofVisual).toBeNull();
});

it("uses a first shot suggestion for an empty new draft only", () => {
  expect(studioScriptFields(undefined, "الافتتاحية").proofVisual).toBe("الافتتاحية");
});
