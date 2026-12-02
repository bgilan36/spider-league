import test from "node:test";
import assert from "node:assert/strict";
import { FEEDBACK_TO, validateFeedback } from "../../supabase/functions/submit-feedback/rules.js";

const id = "a9379a65-a273-4d9f-9a37-4c79638ba9ac";
test("player feedback is sent only to Brian's requested inbox", () => {
  assert.equal(FEEDBACK_TO, "bgilan@gmail.com");
});
test("feedback rejects empty input and trims valid messages", () => {
  assert.ok(validateFeedback({ id, message: "  " }).error);
  assert.deepEqual(validateFeedback({ id, message: " More tournaments! " }), { id, message: "More tournaments!" });
});
test("feedback rejects oversized messages and malformed submission IDs", () => {
  assert.ok(validateFeedback({ id, message: "a".repeat(5001) }).error);
  assert.ok(validateFeedback({ id: "bad", message: "Great tournament" }).error);
});