import React from "react";
import { AdminHeader } from "./AdminHeader";
import { ADMIN_THEMES } from "../adminPreferences";

export default function SettingsView({ user, prefs, onUpdatePrefs, toast }) {
  return (
    <main className="admin-shell">
      <AdminHeader user={user} />
      <section className="ws-settings ws-animate-in">
        <header className="ws-settings-head">
          <h1>الإعدادات</h1>
          <p>خصّص مظهر لوحة الإدارة، طريقة عرض الطلبات، وكثافة الحركة — تُحفظ تفضيلاتك تلقائيًا على جهازك.</p>
        </header>

        <article className="ws-setting-card">
          <h2>المظهر والثيمات</h2>
          <div className="ws-theme-grid ws-stagger">
            {ADMIN_THEMES.map((theme) => {
              const active = prefs.theme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  className="ws-theme-card ws-animate-in"
                  aria-pressed={active}
                  onClick={() => onUpdatePrefs({ theme: theme.id }, `تم تفعيل ثيم «${theme.name}»`)}
                >
                  <div className="ws-theme-preview" style={{ background: theme.swatches[0] }}>
                    <i style={{ background: theme.swatches[2] }} />
                    <i style={{ background: theme.swatches[1], border: "1px solid rgba(0,0,0,0.08)" }} />
                  </div>
                  <div className="ws-theme-swatches">
                    {theme.swatches.map((color) => (
                      <span key={color} style={{ background: color }} />
                    ))}
                  </div>
                  <div>
                    <b>{theme.name}</b>
                    <small>{theme.hint}</small>
                  </div>
                </button>
              );
            })}
          </div>
        </article>

        <article className="ws-setting-card">
          <h2>تفضيلات العرض والحركة</h2>
          <div className="ws-pref-row">
            <div>
              <b>طريقة العرض الافتراضية للطلبات</b>
              <small>اختر الوضع اللي تفتح عليه لوحة الطلبات تلقائيًا</small>
            </div>
            <div className="ws-view-switch" style={{ display: "inline-flex" }}>
              {[
                ["focus", "تركيز"],
                ["board", "مراحل"],
                ["table", "جدول مرن"],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={prefs.defaultView === id}
                  onClick={() => onUpdatePrefs({ defaultView: id }, `العرض الافتراضي: ${label}`)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="ws-pref-row">
            <div>
              <b>عرض الطلبات على الجوال</b>
              <small>بطاقات كبيرة للتفاصيل أو صغيرة للوصول السريع لواتساب والاتصال</small>
            </div>
            <div className="ws-view-switch" style={{ display: "inline-flex" }}>
              <button
                type="button"
                aria-pressed={prefs.mobileCardMode === "large"}
                onClick={() => onUpdatePrefs({ mobileCardMode: "large" }, "بطاقات الجوال: كبيرة")}
              >
                كبيرة
              </button>
              <button
                type="button"
                aria-pressed={prefs.mobileCardMode === "compact"}
                onClick={() => onUpdatePrefs({ mobileCardMode: "compact" }, "بطاقات الجوال: صغيرة")}
              >
                صغيرة سريعة
              </button>
            </div>
          </div>

          <div className="ws-pref-row">
            <div>
              <b>مستوى الأنيميشن</b>
              <small>تحكم بسرعة ونعومة الانتقالات في الواجهة</small>
            </div>
            <div className="ws-view-switch" style={{ display: "inline-flex" }}>
              <button
                type="button"
                aria-pressed={prefs.motionLevel === "full"}
                onClick={() => onUpdatePrefs({ motionLevel: "full" }, "الأنيميشن: غني وناعم")}
              >
                غني وناعم
              </button>
              <button
                type="button"
                aria-pressed={prefs.motionLevel === "calm"}
                onClick={() => onUpdatePrefs({ motionLevel: "calm" }, "الأنيميشن: هادئ")}
              >
                هادئ
              </button>
            </div>
          </div>
        </article>
      </section>
      {toast && <div className="ws-toast" role="status">{toast}</div>}
    </main>
  );
}
