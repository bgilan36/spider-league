export const FEEDBACK_TO = "bgilan@gmail.com";

export function validateFeedback(input) {
  if (!input || typeof input !== "object") return { error: "Enter your feedback first." };
  if (typeof input.message !== "string" || !input.message.trim()) return { error: "Enter your feedback first." };
  if (input.message.trim().length > 5000) return { error: "Please keep feedback under 5,000 characters." };
  if (typeof input.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.id)) return { error: "Please refresh and try again." };
  return { id: input.id, message: input.message.trim() };
}