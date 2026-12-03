"use client";
import { useT } from "@/lib/i18n";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Gate from "@/components/ui/Gate";
import { useAuth } from "@/components/providers/AuthProvider";

const TABS = [
  { href: "/admin", label: "Overview", staff: true }, { href: "/admin/shelters", label: "Shelters", staff: true },
  { href: "/admin/cities", label: "Cities", staff: true }, { href: "/admin/iot", label: "Sensors", staff: true }, { href: "/admin/users", label: "Users and roles", staff: true },
  { href: "/admin/alerts", label: "Alerts", staff: true }, { href: "/admin/broadcast", label: "Send alert", staff: true }, { href: "/admin/guests", label: "Guests and devices", staff: true }, { href: "/admin/audit", label: "Audit log", staff: true },
  { href: "/admin/ops", label: "Operations", staff: true }, { href: "/admin/settings", label: "Settings" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { t: tr } = useT();
  const { isAdmin } = useAuth();
  return (
    <Gate need={path.startsWith("/admin/settings") ? "admin" : "staff"}>
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <div className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-card" role="tablist">
          {TABS.filter((t) => t.staff || isAdmin).map((t) => {
            const on = t.href === "/admin" ? path === "/admin" : path.startsWith(t.href);
            return <Link key={t.href} href={t.href} className={`whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold transition ${on ? "bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}>{tr(t.label)}</Link>;
          })}
        </div>
      </div>
      {children}
    </Gate>
  );
}
