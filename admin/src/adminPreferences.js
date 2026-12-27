export const PREFS_STORAGE_KEY = "khaled-admin-prefs-v1";
export const DEFAULT_BOOKING_URL = "https://calendar.app.google/Cvv6iFnYt3VZZXVJ8";

export const ADMIN_THEMES = [
  {
    id: "emerald",
    name: "ورق زمردي",
    hint: "هادئ ومشرق · هوية خالد",
    swatches: ["#f4f5f0", "#ffffff", "#146c51", "#16231e"],
  },
  {
    id: "sage",
    name: "واحة ساج",
    hint: "منعش بتدرّج بحري",
    swatches: ["#edf4f2", "#ffffff", "#0f766e", "#102a2a"],
  },
  {
    id: "copper",
    name: "كتّان ونحاس",
    hint: "دافئ وفخم للعين",
    swatches: ["#f7f1ea", "#fffdf9", "#a35224", "#2a1d14"],
  },
  {
    id: "royal",
    name: "عاج وحبر",
    hint: "تنفيذي مع لمسة ذهبية",
    swatches: ["#f5f5f2", "#ffffff", "#1e3a5f", "#b0893e"],
  },
  {
    id: "obsidian",
    name: "ليلي مخملي",
    hint: "داكن ناعم للمساء",
    swatches: ["#0f1514", "#17201e", "#34b88d", "#eef3f1"],
  },
];

export const VALID_THEME_IDS = new Set(ADMIN_THEMES.map((t) => t.id));
export const VALID_VIEW_MODES = new Set(["focus", "board", "table"]);
export const VALID_MOBILE_CARD_MODES = new Set(["large", "compact"]);
export const VALID_MOTION_LEVELS = new Set(["full", "calm"]);

export const DEFAULT_TABLE_COLUMNS = {
  description: true,
  area: true,
  priority: true,
  status: true,
  contact: true,
  date: true,
};

export const TABLE_COLUMN_OPTIONS = [
  { key: "description", label: "الوصف" },
  { key: "area", label: "المجال / النوع" },
  { key: "priority", label: "الأولوية" },
  { key: "status", label: "الحالة" },
  { key: "contact", label: "التواصل" },
  { key: "date", label: "التاريخ" },
];

export const DEFAULT_ADMIN_PREFS = {
  theme: "emerald",
  defaultView: "focus",
  mobileCardMode: "large",
  motionLevel: "full",
  tableColumns: DEFAULT_TABLE_COLUMNS,
};

export function sanitizeAdminPrefs(raw) {
  const input = raw && typeof raw === "object" ? raw : {};
  const cols =
    input.tableColumns && typeof input.tableColumns === "object"
      ? { ...DEFAULT_TABLE_COLUMNS, ...input.tableColumns }
      : { ...DEFAULT_TABLE_COLUMNS };
  return {
    theme: VALID_THEME_IDS.has(input.theme) ? input.theme : DEFAULT_ADMIN_PREFS.theme,
    defaultView: VALID_VIEW_MODES.has(input.defaultView) ? input.defaultView : DEFAULT_ADMIN_PREFS.defaultView,
    mobileCardMode: VALID_MOBILE_CARD_MODES.has(input.mobileCardMode)
      ? input.mobileCardMode
      : DEFAULT_ADMIN_PREFS.mobileCardMode,
    motionLevel: VALID_MOTION_LEVELS.has(input.motionLevel) ? input.motionLevel : DEFAULT_ADMIN_PREFS.motionLevel,
    tableColumns: cols,
  };
}

export function loadAdminPrefs() {
  if (typeof window === "undefined" || !window.localStorage) return { ...DEFAULT_ADMIN_PREFS };
  try {
    const saved = window.localStorage.getItem(PREFS_STORAGE_KEY);
    return sanitizeAdminPrefs(saved ? JSON.parse(saved) : null);
  } catch {
    return { ...DEFAULT_ADMIN_PREFS };
  }
}

export function saveAdminPrefs(prefs) {
  const clean = sanitizeAdminPrefs(prefs);
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota or private-mode errors.
    }
  }
  return clean;
}

export function applyAdminPrefsToDocument(prefs) {
  if (typeof document === "undefined") return;
  const clean = sanitizeAdminPrefs(prefs);
  document.documentElement.setAttribute("data-admin-theme", clean.theme);
  document.documentElement.setAttribute("data-admin-motion", clean.motionLevel);
}

const EXISTING_TITLE_PREFIX = /^(أ\s*\.|أ\s*\/|أستاذة?|د\s*\.|دكتورة?|م\s*\.|مهندسة?)\s+/;

export function formatHonorificName(rawName) {
  const name = String(rawName || "").trim().replace(/\s+/g, " ");
  if (!name || name === "بدون اسم") return "أ.";
  if (EXISTING_TITLE_PREFIX.test(name)) return name;
  return `أ. ${name}`;
}

export function buildApprovedMessage(rawName, bookingUrl = DEFAULT_BOOKING_URL) {
  const salutation = formatHonorificName(rawName);
  const url = String(bookingUrl || DEFAULT_BOOKING_URL).trim() || DEFAULT_BOOKING_URL;
  return `السلام عليكم ${salutation}، يعطيك العافية.

وصل طلبك وأبشر ولا يهمك، نقدر ندخل اجتماع مبدئي مجاني نطّلع فيه على احتياجك وكيف ممكن نخدمك.

اختر الوقت المناسب لك من هنا:
${url}`;
}

export function optionalCustomerTypeLabel(row) {
  const value = row?.customer_type;
  if (!value) return "";
  return ["organization", "organization_or_project_owner"].includes(value) ? "جهة / مشروع" : "فرد";
}

export function optionalSourceLabel(row) {
  const value = typeof row?.source === "string" ? row.source.trim() : "";
  return value || "";
}
