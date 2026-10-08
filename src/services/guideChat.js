export async function requestGuideExplanation(topicId, signal) {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ topicId }),
    signal
  });
  if (!response.ok) throw new Error("explanation_unavailable");
  const result = await response.json();
  if (!["ai", "guide"].includes(result.source) || typeof result.answer !== "string" || result.answer.length > 700) {
    throw new Error("invalid_explanation");
  }
  return result;
}
