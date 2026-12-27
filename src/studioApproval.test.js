import { expect, it } from "vitest";
import { buildApprovedIdea } from "./studioApproval";

const id = "ca2107eb-3eb6-4535-bbfd-9b86531a90db";
const input = { title: " فكرة ", hook: "هوك", reason: "زاوية", plan: "خطة" };

it("creates a valid approved review with no dependency on an AI batch", () => {
  expect(buildApprovedIdea(input, id)).toEqual({
    title: "فكرة", hook: "هوك", reason: "زاوية", plan: "خطة", note: "", batchId: id,
    index: 0, decision: "approved", hookRating: "", evidence: [],
  });
});

it("rejects over-length, missing, and malformed approval fields", () => {
  expect(() => buildApprovedIdea({ ...input, hook: "س".repeat(221) }, id)).toThrow(/الهوك/);
  expect(() => buildApprovedIdea({ ...input, plan: " " }, id)).toThrow(/خطة التصوير/);
  expect(() => buildApprovedIdea(input, "wrong")).toThrow("invalid-studio-id");
});
