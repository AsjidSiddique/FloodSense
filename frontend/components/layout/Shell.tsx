"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BarChart3, Bell, BookOpen, Droplets, FileSpreadsheet, GitCompareArrows, History, ImageUp, LayoutDashboard, LogIn, LogOut, Megaphone,
  Menu, MapPin, ScrollText, CloudRain, LifeBuoy, Search, Settings, ShieldCheck, SlidersHorizontal, UserCog, Users, Wand2, X,
  Radio, Siren, Waves, Home, Building2, Camera, Languages, Layers, Gauge, Inbox, Award, Activity, Cpu, TriangleAlert, Download, BellRing, User, Grid2x2, ChevronDown,
} from "lucide-react";
import { useT } from "@/lib/i18n";
import { notifyLocal, usePwa } from "@/lib/pwa/pwa";
import { useReqBadges } from "@/lib/requests/badges";
import AnimatedBackground from "@/components/layout/AnimatedBackground";
import Avatar from "@/components/ui/Avatar";
import AlertStrip from "@/components/layout/AlertStrip";
import { useAlerts } from "@/lib/alerts/center";
import ThemeToggle from "@/components/layout/ThemeToggle";
import { Actor, opsApi, useOps } from "@/lib/auth/ops";
import { api, City } from "@/lib/api";
import { getCities } from "@/lib/api/cities";
import { useAuth } from "@/components/providers/AuthProvider";
import CommandPalette, { PaletteItem } from "@/components/layout/CommandPalette";

type Health = { status: string; risk_model: string; image_model_ready: boolean; image_model_file: string };
type Item = { href: string; label: string; icon: any; badge?: number };
type Banner = { id: string; city_name: string; severity: string; title_en: string; title_ur: string; body_en: string; body_ur: string };

const TITLES: Record<string, string> = {
  "/": "Dashboard", "/predict": "Predict risk", "/scenario": "What-if scenario", "/compare": "Compare cities", "/batch": "Batch prediction",
  "/image": "Image check", "/records": "Training records", "/history": "History", "/about": "About and help", "/login": "Sign in", "/outlook": "7-day rain outlook", "/prepare": "Flood preparedness", "/report": "Report", "/share": "Shared report",
  "/account": "My account", "/alerts": "Alerts", "/admin": "Admin overview", "/admin/users": "Admin: users", "/admin/cities": "Admin: cities",
  "/admin/alerts": "Admin: alerts and broadcast", "/admin/shelters": "Admin: shelters", "/admin/audit": "Admin: audit log", "/admin/settings": "Admin: settings",
  "/command": "Command centre", "/twin": "Flood digital twin", "/evacuate": "Evacuation planner", "/shelters": "Shelters", "/homewatch": "Home-Watch",
  "/reports": "Citizen reports", "/extent": "Flood extent map", "/metrics": "Success metrics", "/inbox": "My alerts", "/settings": "Settings", "/admin/ops": "Operations console", "/admin/broadcast": "Send alert and subscribers", "/checkin": "Shelter check-in", "/live": "Live map",
};

export default function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { user, profile, isStaff, isAdmin, signOut } = useAuth();
  const { t, locale, setLocale } = useT();
  const ops = useOps();
  const pwa = usePwa();
  const { unread: inboxUnread, strip: alertStrip } = useAlerts();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [health, setHealth] = useState<Health | null>(null);
  const [offline, setOffline] = useState(false);
  const [fails, setFails] = useState(0);
  const [cities, setCities] = useState<City[]>([]);
  const banner = "";
  const menuRef = useRef<HTMLDivElement>(null);
  const [pal, setPal] = useState(false);

  useEffect(() => { setOpen(false); setMenu(false); }, [path]);
  useEffect(() => {
    let off = false;
    const ping = () => api<Health>("/api/health").then((h) => { if (!off) { setHealth(h); setOffline(false); setFails(0); } }).catch(() => { if (!off) { setOffline(true); setFails((n) => n + 1); } });
    ping();
    const t = setInterval(ping, offline ? 4000 : 20000);       // retry quickly while a free host wakes up
    getCities().then((c) => !off && setCities(c)).catch(() => {});
    return () => { off = true; clearInterval(t); };
  }, [user, offline]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPal((v) => !v); } };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenu(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const { c: rb } = useReqBadges();
  const isStaffReq = !!rb.staff;
  const shelterBadge = isStaffReq ? rb.staff!.pending : rb.mine.unseen;      // staff: requests waiting for an answer; family: answers not yet seen
  const role = ops.role;
  const staffOps = role === "officer" || role === "analyst" || role === "admin";
  const staff = isStaff || staffOps;                       // signed in through the API (e-mail, Google or admin account) or through Supabase
  const admin = isAdmin || role === "admin";
  const staffName = role ?? profile?.role;
  const groups: { group: string; items: Item[] }[] = [
    { group: "Overview", items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard }, { href: "/inbox", label: "Alerts", icon: Bell }, ...(staff ? [{ href: "/admin", label: role === "admin" || isAdmin ? "Admin control" : "Staff control", icon: ShieldCheck }] : [])] },
    { group: "Response", items: [
      { href: "/live", label: "Live map", icon: Radio }, { href: "/twin", label: "Flood digital twin", icon: Waves }, { href: "/evacuate", label: "Evacuation planner", icon: Siren },
      { href: "/shelters", label: "Shelters", icon: Building2, badge: shelterBadge }, ...(isStaffReq ? [{ href: "/shelters?tab=requests", label: "Place requests", icon: Inbox, badge: rb.staff!.pending }] : ops.actor || rb.mine.active > 0 ? [{ href: "/shelters?tab=mine", label: "My shelter requests", icon: Inbox, badge: rb.mine.unseen }] : []), { href: "/homewatch", label: "Home-Watch", icon: Home },
      { href: "/extent", label: "Flood extent map", icon: Layers }, { href: "/reports", label: "Citizen reports", icon: Camera } ] },
    { group: "Analyse", items: [
      { href: "/predict", label: "Predict risk", icon: SlidersHorizontal }, { href: "/scenario", label: "What-if scenario", icon: Wand2 },
      { href: "/compare", label: "Compare cities", icon: GitCompareArrows }, { href: "/batch", label: "Batch (CSV)", icon: FileSpreadsheet },
      { href: "/outlook", label: "Rain outlook", icon: CloudRain }, { href: "/image", label: "Image check", icon: ImageUp } ] },
  ];
  if (staffOps) groups.push({ group: "Operations", items: [
    { href: "/command", label: "Command centre", icon: Gauge }, { href: "/metrics", label: "Success metrics", icon: Activity },
    ...(role !== "analyst" ? [{ href: "/admin/ops", label: "Operations console", icon: Cpu }] : []) ] });
  groups.push({ group: "Data", items: [{ href: "/records", label: "Training records", icon: BarChart3 }, { href: "/history", label: "History", icon: History }] });
  if (ops.actor) groups.push({ group: "My account", items: [{ href: "/account", label: "Account and my city", icon: UserCog }] });
  if (staff) {
    const items: Item[] = [{ href: "/admin/shelters", label: "Shelters", icon: Building2 }, { href: "/admin/cities", label: "Cities and data", icon: MapPin }, { href: "/admin/broadcast", label: "Send alert and subscribers", icon: BellRing }];
    if (admin) items.push({ href: "/admin/users", label: "Users and roles", icon: Users }, { href: "/admin/alerts", label: "Alerts and broadcast", icon: Megaphone },
      { href: "/admin/audit", label: "Audit log", icon: ScrollText }, { href: "/admin/settings", label: "Settings", icon: Settings });
    groups.push({ group: staffName === "admin" ? "Admin" : staffName === "officer" ? "Officer" : "Analyst", items });
  }
  groups.push({ group: "Help", items: [{ href: "/prepare", label: "Preparedness", icon: LifeBuoy }, { href: "/settings", label: "Settings", icon: SlidersHorizontal }, { href: "/about", label: "About and help", icon: BookOpen }] });

  const paletteItems: PaletteItem[] = [
    ...groups.flatMap((g) => g.items.map((i) => ({ label: t(i.label), href: i.href, group: t(g.group), icon: i.icon }))),
    ...cities.map((c) => ({ label: c.name, href: `/city/${c.id}`, group: "City", hint: c.province })),
    ...cities.map((c) => ({ label: `Predict: ${c.name}`, href: `/predict?city=${c.id}`, group: "Action", icon: SlidersHorizontal })),
    ...(!user ? [{ label: "Sign in", href: "/login", group: "Account", icon: LogIn }] : []),
  ];
  const activeHref = (href: string) => (href.includes("?") ? false : href === "/" ? path === "/" : href === "/admin" ? path === "/admin" : path.startsWith(href));
  const remoteApi = !/localhost|127\.0\.0\.1/.test(process.env.NEXT_PUBLIC_API_URL ?? "");
  const waking = offline && remoteApi && fails < 20;     // a free host sleeping: retry for about 90 seconds before saying "offline"
  const topSev = alertStrip.some((b) => b.sev === "severe") ? "Severe" : alertStrip.some((b) => b.sev === "high") ? "High" : null;
  const initials = (profile?.full_name || profile?.email || "?").slice(0, 1).toUpperCase();

  const tabs: { href: string; label: string; icon: any; badge?: number }[] = [
    { href: "/", label: "Home", icon: Home },
    { href: "/shelters", label: "Shelters", icon: Building2, badge: shelterBadge }, { href: "/inbox", label: "Alerts", icon: Bell, badge: inboxUnread },
    { href: user ? "/account" : `/login?next=${encodeURIComponent(path)}`, label: user ? "Account" : "Sign in", icon: user ? UserCog : LogIn },
    { href: "#menu", label: "Menu", icon: Grid2x2 },
  ];

  const Sidebar = (
    <div className="flex h-full flex-col bg-gradient-to-b from-ink-950 via-ink-900 to-ink-950 text-slate-300">
      <Link href="/" className="flex items-center gap-3 px-5 py-5">
        <span className="grid h-10 w-10 animate-glow place-items-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 shadow-glow"><Droplets className="h-5 w-5 animate-floaty text-white" /></span>
        <span className="leading-tight"><span className="block text-base font-bold tracking-tight text-white">FloodSense</span><span className="block text-[10px] font-medium uppercase tracking-[.18em] text-sky-300/80">{t("Flood warning and response")}</span></span>
      </Link>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4 pt-2">
        {groups.map((g) => (
          <div key={g.group}>
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[.16em] text-slate-500">{t(g.group)}</p>
            <ul className="space-y-0.5">
              {g.items.map(({ href, label, icon: Icon, badge }) => {
                const active = activeHref(href);
                return (
                  <li key={href}>
                    <Link href={href} className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${active ? "bg-gradient-to-r from-sky-500/30 to-indigo-600/10 text-white ring-1 ring-sky-400/30 before:absolute before:inset-y-2 before:start-0 before:w-1 before:rounded-full before:bg-sky-300" : "hover:translate-x-0.5 hover:bg-white/5 hover:text-white rtl:hover:-translate-x-0.5"}`}>
                      <Icon className={`h-[18px] w-[18px] transition-transform duration-200 group-hover:scale-110 ${active ? "text-sky-300" : "text-slate-400"}`} /> {t(label)}
                      {(href === "/inbox" ? inboxUnread : badge ?? 0) > 0 && <span className="ms-auto rounded-full bg-rose-500 px-1.5 text-[10px] font-bold text-white">{href === "/inbox" ? inboxUnread : badge}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="m-3 rounded-2xl border border-white/10 bg-white/5 p-3.5 text-xs">
        <div className="flex items-center gap-2 font-semibold text-white">
          <span className={`h-2 w-2 rounded-full ${offline ? "bg-rose-400" : "animate-pulse bg-emerald-400"}`} />
          {offline ? (waking ? t("Waking the free server...") : t("API offline")) : health ? t("API online") : t("Connecting...")}
        </div>
        {health && (
          <dl className="mt-2 space-y-1 text-slate-400">
            <div className="flex justify-between gap-2"><dt>Risk model</dt><dd className="text-slate-200">{health.risk_model}</dd></div>
            <div className="flex justify-between gap-2"><dt>Image model</dt><dd className="text-slate-200">{health.image_model_file.includes("CLIP") ? "CLIP" : "CNN"}</dd></div>
            <div className="flex justify-between gap-2"><dt>{t("Signed in as")}</dt><dd className={user ? "text-emerald-300" : "text-amber-300"}>{user ? (profile?.full_name ?? "").split(" (")[0] : t("Guest")}</dd></div>
          </dl>
        )}
        {offline && <p className="mt-2 text-slate-400">{waking ? t("Free servers sleep when idle. This takes up to a minute.") : "Start it: python -m uvicorn main:app --port 8000"}</p>}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:ps-64 print:ps-0">
      <AnimatedBackground alert={topSev} />
      <CommandPalette open={pal} onClose={() => setPal(false)} items={paletteItems} />
      <aside className="fs-top fixed inset-y-0 start-0 z-40 hidden w-64 lg:block">{Sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-[55] lg:hidden print:hidden">
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="animate-sheet absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col overflow-hidden rounded-t-3xl bg-ink-950 shadow-2xl" role="dialog" aria-label="Menu">
            <div className="flex items-center justify-between px-5 pb-1 pt-3"><span className="mx-auto h-1.5 w-12 rounded-full bg-white/20" /></div>
            <div className="flex items-center justify-between px-5 pb-2 pt-1">
              <p className="text-base font-bold text-white">{t("Menu")}</p>
              <div className="flex items-center gap-2"><button onClick={() => setLocale(locale === "ur" ? "en" : "ur")} className="flex h-8 items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-xs font-semibold text-white" aria-label="Language"><Languages className="h-3.5 w-3.5" />{locale === "ur" ? "English" : "اردو"}</button><button onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-white" aria-label="Close menu"><X className="h-4 w-4" /></button></div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto pb-6">{Sidebar}</div>
          </div>
        </div>
      )}
      <div className="flex min-h-screen flex-col">
        <header className="fs-top sticky top-0 z-30 border-b border-slate-200/70 bg-white/80 backdrop-blur-xl">
          <div className="relative z-20 flex h-16 items-center gap-3 px-4 sm:px-6">
            <Link href="/" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 shadow-glow lg:hidden" aria-label="FloodSense home"><Droplets className="h-5 w-5 text-white" /></Link>
            <div className="min-w-0"><p className="truncate text-[11px] font-semibold uppercase tracking-wider text-slate-400">FloodSense</p><h1 className="truncate text-base font-bold text-slate-900">{t(TITLES[path] ?? (path.startsWith("/city/") ? "City profile" : path.startsWith("/share/") ? "Shared report" : path.startsWith("/checkin/") ? "Shelter check-in" : "FloodSense"))}</h1></div>
            <div className="ms-auto flex items-center gap-2">
              {pwa.canInstall && <button onClick={() => pwa.install()} className="btn-shine hidden h-10 animate-glow items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-3.5 text-sm font-bold text-white shadow-glow sm:flex"><Download className="h-4 w-4" /> {t("Install app")}</button>}
              {!pwa.canInstall && !pwa.installed && <button onClick={pwa.openPrompt} className="hidden h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700 xl:flex"><Download className="h-4 w-4" /> {t("Get the app")}</button>}
              {pwa.installed && pwa.notif === "default" && <button onClick={pwa.enableNotifications} className="hidden h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-sm font-semibold text-emerald-700 sm:flex"><BellRing className="h-4 w-4" /> {t("Turn on notifications")}</button>}
              <button onClick={() => setPal(true)} className="hidden h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-400 hover:bg-slate-50 md:flex" aria-label="Search"><Search className="h-4 w-4" /> {t("Search")} <kbd className="rounded border border-slate-200 px-1.5 text-[10px] font-semibold">Ctrl K</kbd></button>
              <select className="field hidden w-48 xl:block" value="" onChange={(e) => e.target.value && router.push(`/predict?city=${e.target.value}`)} aria-label="Jump to a city">
                <option value="">{t("Jump to a city...")}</option>{cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <ThemeToggle />
              <button onClick={() => setLocale(locale === "ur" ? "en" : "ur")} className="hidden h-10 items-center sm:flex gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 hover:bg-slate-50" aria-label="Language"><Languages className="h-4 w-4 text-sky-600" />{locale === "ur" ? "English" : "اردو"}</button>
              {<Link href="/inbox" className="relative hidden h-10 w-10 sm:grid place-items-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50" aria-label="My alerts"><Inbox className="h-5 w-5" />{inboxUnread > 0 && <span className="absolute -end-1 -top-1 grid h-5 min-w-[1.25rem] place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{inboxUnread}</span>}</Link>}
              {!user && <Link href={`/login?next=${encodeURIComponent(path)}`} className="btn-primary px-3.5 py-2 sm:px-4"><LogIn className="h-4 w-4" /> <span className="hidden min-[400px]:inline">{t("Sign in")}</span></Link>}
              {user && (
                <div className="relative" ref={menuRef}>
                  <button onClick={() => setMenu((m) => !m)} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white py-1 pl-1 pr-3 hover:bg-slate-50">
                    <Avatar name={profile?.full_name ?? "Account"} src={profile?.avatar_url} />
                    <span className="hidden text-left leading-tight sm:block"><span className="block max-w-[9rem] truncate text-sm font-semibold text-slate-800">{profile?.full_name ?? "Account"}</span><span className="block text-[10px] font-bold uppercase tracking-wider text-sky-600">{profile?.role ?? ""}</span></span>
                  </button>
                  {menu && (
                    <div className="absolute end-0 z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                      <div className="border-b border-slate-100 px-4 py-3"><p className="truncate text-sm font-semibold text-slate-900">{profile?.full_name}</p><p className="truncate text-xs text-slate-500">{profile?.email}</p></div>
                      <Link href="/account" className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"><UserCog className="h-4 w-4" /> {t("My account")}</Link>
                      <Link href="/inbox" className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"><Inbox className="h-4 w-4" /> {t("My alerts")}</Link>
                      {staff && <Link href="/admin" className="flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"><ShieldCheck className="h-4 w-4" /> Admin</Link>}
                      <button onClick={signOut} className="flex w-full items-center gap-2 border-t border-slate-100 px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50"><LogOut className="h-4 w-4" /> {t("Sign out")}</button>
                    </div>
                  )}
                </div>
              )}
              
              <span className={`chip hidden sm:inline-flex ${offline ? (waking ? "bg-amber-100 text-amber-800" : "bg-rose-100 text-rose-700") : "bg-emerald-100 text-emerald-700"}`}><span className={`h-1.5 w-1.5 rounded-full ${offline ? (waking ? "animate-pulse bg-amber-500" : "bg-rose-500") : "bg-emerald-500"}`} />{offline ? (waking ? t("Waking") : "Offline") : "Live"}</span>
            </div>
          </div>
          <AlertStrip />
          {banner && <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm font-medium text-amber-900">{banner}</div>}
        </header>
        <main key={path} className="page-in flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</main>
        <footer className="hidden border-t border-slate-200/70 bg-white/50 px-4 py-5 text-xs text-slate-500 backdrop-blur-md sm:block sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2"><p>FloodSense · {t("Flood Forecasting, Warning and Response System")} (PBL, NUST)</p><p>{t("City presets are illustrative values, not official measurements.")}</p></div>
        </footer>
      </div>
      {/* phone tab bar (like Daraz / Viro): thumb-reach navigation instead of a top hamburger */}
      <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_-12px_rgba(15,23,42,.25)] backdrop-blur-xl lg:hidden print:hidden" aria-label="Main">
        <ul className="mx-auto grid max-w-xl grid-cols-5">
          {tabs.map(({ href, label, icon: Icon, badge }) => {
            const on = href === "#menu" ? open : !open && activeHref(href);
            const inner = (
              <>
                <span className={`relative grid h-8 w-12 place-items-center rounded-full transition-all duration-200 ${on ? "bg-sky-100 text-sky-700" : "text-slate-500"}`}>
                  <Icon className={`h-[22px] w-[22px] transition-transform ${on ? "scale-110" : ""}`} strokeWidth={on ? 2.4 : 2} />
                  {!!badge && <span className="absolute -end-0.5 -top-1 grid h-4 min-w-[1rem] place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">{badge}</span>}
                </span>
                <span className={`mt-0.5 text-[11px] font-semibold leading-tight ${on ? "text-sky-700" : "text-slate-500"}`}>{t(label)}</span>
              </>
            );
            return (
              <li key={href}>
                {href === "#menu"
                  ? <button onClick={() => setOpen((v) => !v)} className="flex w-full flex-col items-center py-2" aria-label="Open menu" aria-expanded={open}>{inner}</button>
                  : <Link href={href} className="flex flex-col items-center py-2" aria-current={on ? "page" : undefined}>{inner}</Link>}
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
