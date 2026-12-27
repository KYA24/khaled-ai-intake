import React from "react";
import {
  BarChart3,
  FileText,
  ListChecks,
  LogIn,
  LogOut,
  Settings,
  Sparkles,
  WandSparkles,
} from "lucide-react";
import { signOutAdmin } from "../firebase";
import { CONTENT_STUDIO_PATH } from "../contentStudio";

export const adminNavigation = [
  ["/admin", "الطلبات", ListChecks],
  ["/admin/analytics", "التحليلات", BarChart3],
  ["/admin/ai-usage", "استخدام الذكاء", WandSparkles],
  [CONTENT_STUDIO_PATH, "استوديو المحتوى", Sparkles],
  ["/admin/live-reports", "تحليل البثوث", FileText],
  ["/admin/settings", "الإعدادات", Settings],
];

export function AdminLoading() {
  return (
    <main className="admin-login">
      <span className="spinner dark" />
    </main>
  );
}

export function AdminLogin({ onLogin, error }) {
  return (
    <main className="admin-login">
      <section className="admin-login-card">
        <img
          className="admin-app-icon"
          src="/admin-app-icon-v2-512.png"
          alt="أيقونة تطبيق طلبات خالد"
        />
        <p className="admin-kicker">AI · WORKFLOW</p>
        <h1>طلبات خالد</h1>
        <p>راجع طلبات الجلسات والخدمات من مكان واحد.</p>
        <button className="google-button" onClick={onLogin}>
          <LogIn size={19} /> الدخول بحساب Google
        </button>
        <small className="install-hint">
          على الآيفون: افتحها من Safari ثم اختر «إضافة إلى الشاشة الرئيسية».
        </small>
        {error && <div className="submit-error">{error}</div>}
      </section>
    </main>
  );
}

export function AdminHeader({ user }) {
  const path = window.location.pathname.replace(/\/$/, "");
  return (
    <>
      <aside className="admin-rail">
        <a className="admin-brand" href="/admin" aria-label="طلبات خالد — لوحة الإدارة">
          <img src="/khaled-ai-workflow-logo-v1.png" alt="" />
          <span>
            <b>طلبات خالد</b>
            <small>AI Workflow</small>
          </span>
        </a>
        <nav aria-label="التنقل في لوحة الإدارة">
          {adminNavigation.map(([href, label, Icon]) => {
            const active = path === href || (href !== "/admin" && path.startsWith(href + "/"));
            return (
              <a
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                aria-label={label}
                title={label}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span>
              </a>
            );
          })}
        </nav>
      </aside>
      <header className="admin-header admin-account-bar">
        <div className="admin-user">
          <span>
            <b>{user.displayName || "خالد"}</b>
            <small>{user.email}</small>
          </span>
          {user.photoURL && <img src={user.photoURL} alt="" />}
          <button
            type="button"
            onClick={signOutAdmin}
            aria-label="تسجيل الخروج"
            title="تسجيل الخروج"
          >
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
      </header>
    </>
  );
}
