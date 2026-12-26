export const CONTENT_STUDIO_PATH = "/admin/content-studio";
export const CONTENT_STUDIO_SIZE = 5;
export const STUDIO_HEARTBEAT_MS = 5 * 60_000;

export const sourceLabels = {
  video: "مقطع من حسابك",
  comment: "تعليق",
  keyword: "اقتراح بحث",
  trend: "رائج في التقنية",
  caption: "كابشن مرجعي",
  "verified-hook": "افتتاحية موثّقة",
};

const cleanText = (value, limit) => typeof value === "string" ? value.trim().slice(0, limit) : "";

export function validTikTokLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      (url.hostname === "tiktok.com" || url.hostname === "www.tiktok.com") ? url.href : "";
  } catch {
    return "";
  }
}

export function validTikTokCover(value) {
  if (typeof value !== "string" || value.length > 2048) return "";
  try {
    const url = new URL(value);
    const host = url.hostname;
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      (host.endsWith(".tiktokcdn.com") || host.endsWith(".tiktokcdn-us.com") || host.endsWith(".tiktokcdn-eu.com") ||
        host.endsWith(".tiktokv.com") || host.endsWith(".muscdn.com")) ? url.href : "";
  } catch {
    return "";
  }
}

function canShowCover(kind, url) {
  return ["video", "caption", "comment", "verified-hook"].includes(kind) && /\/video\/\d+$/.test(new URL(url).pathname);
}

function validateSource(source) {
  const id = cleanText(source?.id, 80);
  const kind = source?.kind;
  const text = cleanText(source?.text, 700);
  const rawUrl = cleanText(source?.url, 500);
  const url = validTikTokLink(rawUrl);
  if (!id || !Object.hasOwn(sourceLabels, kind) || !text || (rawUrl && !url)) {
    throw new Error("content-studio-invalid-source");
  }

  const item = { id, kind, text, url };
  const coverUrl = url && canShowCover(kind, url) && (validTikTokCover(source.coverUrl) ||
    (typeof source.coverUrl === "string" && source.coverUrl.length <= 18_000 &&
      /^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(source.coverUrl) ? source.coverUrl : ""));
  if (coverUrl) item.coverUrl = coverUrl;
  if (["caption", "verified-hook"].includes(kind) && Number.isSafeInteger(source.views) && source.views >= 0) item.views = source.views;
  if (kind === "comment") {
    for (const key of ["likes", "replies"]) {
      if (Number.isSafeInteger(source[key]) && source[key] >= 0) item[key] = source[key];
    }
  }
  if (kind === "video") {
    const publishedAt = Date.parse(source.publishedAt);
    if (Number.isFinite(publishedAt)) item.publishedAt = new Date(publishedAt).toISOString();
    for (const key of ["views", "comments"]) {
      if (Number.isSafeInteger(source[key]) && source[key] >= 0) item[key] = source[key];
    }
  }
  return item;
}

export function validateContentBatch(input) {
  if (!Array.isArray(input?.ideas) || input.ideas.length !== CONTENT_STUDIO_SIZE ||
    !Array.isArray(input.sources) || input.sources.length > 80) {
    throw new Error("content-studio-invalid-batch");
  }
  const sources = input.sources.map(validateSource);
  const byId = new Map(sources.map((source) => [source.id, source]));
  if (byId.size !== sources.length) throw new Error("content-studio-duplicate-source");

  const ideas = input.ideas.map((idea) => {
    const title = cleanText(idea?.title, 150);
    const reason = cleanText(idea?.reason, 380);
    const firstShot = cleanText(idea?.firstShot, 350);
    const hooks = Array.isArray(idea?.hooks) ? idea.hooks.map((hook) => cleanText(hook, 220)) : [];
    const sourceIds = Array.isArray(idea?.sourceIds) ? [...new Set(idea.sourceIds)].slice(0, 8) : [];
    if (!title || !reason || !firstShot || hooks.length !== 2 || !hooks.every(Boolean) ||
      new Set(hooks).size !== 2 || !sourceIds.every((id) => byId.has(id))) {
      throw new Error("content-studio-invalid-idea");
    }

    const hookSourceId = cleanText(idea.hookSourceId, 80);
    const hookObservation = cleanText(idea.hookObservation, 350);
    if (hookSourceId && (!(["caption", "verified-hook"].includes(byId.get(hookSourceId)?.kind)) ||
      !sourceIds.includes(hookSourceId) || !hookObservation)) {
      throw new Error("content-studio-invalid-hook-reference");
    }
    const confidence = idea.confidence === "evidence" && sourceIds.length ? "evidence" : "experiment";
    return { title, reason, firstShot, hooks, sourceIds, confidence, hookSourceId, hookObservation };
  });
  if (new Set(ideas.map(({ title }) => title)).size !== CONTENT_STUDIO_SIZE) {
    throw new Error("content-studio-duplicate-idea");
  }
  return { ideas, sources };
}

export function studioDate(value) {
  const date = value?.toDate?.() ?? new Date(value ?? "");
  return Number.isFinite(date.getTime()) ? date : null;
}

export function studioRunnerAvailable(runner, now = Date.now()) {
  const seenAt = studioDate(runner?.seenAt)?.getTime();
  return runner?.status === "ready" && Number.isFinite(seenAt) && now - seenAt < STUDIO_HEARTBEAT_MS;
}

export function filmingPlan(idea, example) {
  return [
    idea.title,
    `ليه نجرّبها: ${idea.reason}`,
    `الهوك المقترح: ${idea.hooks[0]}`,
    `هوك بديل: ${idea.hooks[1]}`,
    `أول لقطة: ${idea.firstShot}`,
    example && `${sourceLabels[example.kind]}: ${example.text}\n${idea.hookObservation}`,
  ].filter(Boolean).join("\n\n");
}


export const feedbackLabels = {
  worth: "تسوى",
  reject: "ما نعتمد",
  direction: "خذ التوجّه",
  approved: "نعتمد",
};

export function feedbackContext(records) {
  const format = (record) => ({
    decision: feedbackLabels[record.decision] ?? "",
    title: record.title,
    angle: record.reason,
    hook: record.hook,
    hookRating: record.hookRating,
    evidence: record.evidence,
    note: record.note,
  });
  const selected = new Set(Object.keys(feedbackLabels).flatMap((decision) =>
    records.filter((record) => record.decision === decision).slice(0, 6)));
  for (const rating of ["keep", "revise"]) {
    for (const record of records.filter((item) => item.hookRating === rating).slice(0, 6)) selected.add(record);
  }
  return records.filter((record) => selected.has(record)).map(format);
}
