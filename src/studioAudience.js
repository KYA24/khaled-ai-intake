const topics = [
  ["شرح وخطوات تطبيق", /شرح|اشرح|خطو[هةا]|طريق[هة]|كيف|شلون|علمنا|علمني|تعليم|توتوريال/u],
  ["طلب أداة أو مورد", /سكيل|برومبت|رابط|قالب|اداه|اسم البرنامج|اسم الموقع|وين احصل|وين الاقي|تحميل/u],
  ["أمثلة وتجارب عملية", /جرب|تجربه|مثال|طبق|تطبيق عملي|ورنا|ورني|نتيجه|قبل وبعد/u],
  ["مقارنة واختيار", /مقارنه|افضل|الفرق|الفرق بين|اي واحد|وش تختار|ايهم/u],
  ["اللغة وطريقة العرض", /بالعربي|اللغه|بالانجليزي|ترجم|الصوت|اختصر|بالتفصيل/u],
  ["التكلفة والوصول", /مجاني|ببلاش|اشتراك|سعر|كم يكلف|مدفوع|تكلفه|دفع/u],
];

function normalize(text) {
  return text.toLowerCase().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه")
    .replace(/[\u064B-\u065F\u0640]/g, "").replace(/[^\p{L}\p{N}\s؟?]/gu, " ").replace(/\s+/g, " ").trim();
}

export function audienceSignals(sources) {
  const comments = sources.filter(({ kind }) => kind === "comment");
  const groups = new Map();
  const strong = [];
  const seen = new Set();
  for (const comment of comments) {
    const normalized = normalize(comment.text);
    if (normalized.split(" ").length < 3) continue;
    const key = comment.url + ":" + normalized;
    if (seen.has(key)) continue;
    seen.add(key);
    const topic = topics.find(([, pattern]) => pattern.test(normalized));
    if (!topic) continue;
    const [label] = topic;
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(comment);
    if (comment.likes >= 3 && normalized.split(" ").length >= 5) strong.push(comment);
  }
  return {
    sampleSize: comments.length,
    groupedCount: [...groups.values()].reduce((count, group) => count + group.length, 0),
    recurring: [...groups.entries()].filter(([, group]) => group.length >= 2)
      .map(([label, group]) => ({ label, count: group.length, sources: group, videos: new Set(group.map(({ url }) => url).filter(Boolean)).size }))
      .sort((a, b) => b.count - a.count),
    strong: strong.sort((a, b) => b.likes - a.likes).slice(0, 3),
  };
}
