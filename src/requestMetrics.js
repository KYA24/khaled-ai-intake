const IN_REVIEW_STATES = new Set([
  "two_days_old",
  "contacted",
  "appointment_booked",
]);

export function summarizeRequestStates(states = []) {
  const total = states.length;
  const fresh = states.filter((state) => state === "new").length;
  const reviewing = states.filter((state) => IN_REVIEW_STATES.has(state)).length;
  const completed = states.filter((state) => state === "consultation_delivered").length;

  return {
    total,
    fresh,
    reviewing,
    completed,
    donePercent: total ? Math.round((completed / total) * 100) : 0,
  };
}
