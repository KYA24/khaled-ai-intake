export const scriptFields = ["proofSpeech", "proofVisual", "payoffSpeech", "payoffVisual"];

export function studioScriptFields(input, firstShot = "") {
  return Object.fromEntries(scriptFields.map((key) => [
    key, typeof input?.[key] === "string" ? input[key]
      : key === "proofVisual" && typeof firstShot === "string" ? firstShot : "",
  ]));
}
