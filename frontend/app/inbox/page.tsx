"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Bell, BellRing, Building2, CheckCheck, ChevronLeft, ChevronRight, MapPin, Siren, SlidersHorizontal, TriangleAlert } from "lucide-react";
import { useT } from "@/lib/i18n";
import { PageHead } from "@/components/ui";
import { AlertItem, SEV_RANK, Sev, useAlerts } from "@/lib/alerts/center";

const CARD: Record<Sev, string> = { severe: "border-rose-300 bg-rose-50", high: "border-orange-300 bg-orange-50", moderate: "border-amber-300 bg-amber-50", info: "border-sky-200 bg-sky-50" };
const CHIP: Record<Sev, string> = { severe: "bg-rose-600 text-white", high: "bg-orange-500 text-white", moderate: "bg-amber-400 text-amber-950", info: "bg-sky-600 text-white" };
const LABEL: Record<Sev, string> = { severe: "Severe", high: "High", moderate: "Moderate", info: "Info" };
type Filter = "all" | "unread" | Sev;
type Sort = "new" | "severity" | "unread";

function ago(iso: string, t: (s: string) => string) {
  const m = Math.max(0, Math.round((Date.now() - +new Date(iso)) / 60000));
  if (m < 1) return t("just now");
  if (m < 60) return `${m} ${t("min ago")}`;
  if (m < 1440) return `${Math.round(m / 60)} ${t("h ago")}`;
  return new Date(iso).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
}

export default function InboxPage() { return <Suspense><AlertCentre /></Suspense>; }

function AlertCentre() {
  const { t, locale } = useT();
  const router = useRouter();
  const q = useSearchParams();
  const { items, unread, ready, isRead, markRead, markAllRead } = useAlerts();
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("new");
  const openKey = q.get("open");

  const counts = useMemo(() => ({
    all: items.length, unread,
    severe: items.filter((i) => i.sev === "severe").length, high: items.filter((i) => i.sev === "high").length,
    moderate: items.filter((i) => i.sev === "moderate").length, info: items.filter((i) => i.sev === "info").length,
  }), [items, unread]);

  const list = useMemo(() => {
    let l = items.filter((i) => filter === "all" ? true : filter === "unread" ? !isRead(i.key) : i.sev === filter);
    const byTime = (a: AlertItem, b: AlertItem) => +new Date(b.time) - +new Date(a.time);
    l = [...l].sort(sort === "severity" ? (a, b) => SEV_RANK[b.sev] - SEV_RANK[a.sev] || byTime(a, b)
      : sort === "unread" ? (a, b) => Number(isRead(a.key)) - Number(isRead(b.key)) || byTime(a, b) : byTime);
    return l;
  }, [items, filter, sort, isRead]);

  const sel = openKey ? items.find((i) => i.key === openKey) : undefined;
  useEffect(() => { if (sel) markRead(sel.key); }, [sel?.key]);          // eslint-disable-line react-hooks/exhaustive-deps

  // ---------------------------------------------------------------- details
  if (openKey) {
    if (!sel) return (
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <Link href="/inbox" className="btn-ghost mb-4 inline-flex"><ArrowLeft className="h-4 w-4" /> {t("All alerts")}</Link>
        <div className="card card-pad text-center text-sm text-slate-500">{ready ? t("This alert is no longer available.") : t("Loading...")}</div>
      </div>
    );
    const i = list.findIndex((x) => x.key === sel.key);
    const prev = i > 0 ? list[i - 1] : undefined, next = i >= 0 && i < list.length - 1 ? list[i + 1] : undefined;
    const title = locale === "ur" ? sel.title_ur : sel.title_en, body = locale === "ur" ? sel.body_ur : sel.body_en;
    const go = (k?: string) => k && router.replace(`/inbox?open=${encodeURIComponent(k)}`);
    return (
      <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <Link href="/inbox" className="btn-ghost inline-flex"><ArrowLeft className="h-4 w-4 rtl:rotate-180" /> {t("All alerts")}</Link>
          <div className="flex gap-2">
            <button onClick={() => go(prev?.key)} disabled={!prev} aria-label={t("Newer")} className="btn-ghost px-3 disabled:opacity-40"><ChevronLeft className="h-4 w-4 rtl:rotate-180" /></button>
            <button onClick={() => go(next?.key)} disabled={!next} aria-label={t("Older")} className="btn-ghost px-3 disabled:opacity-40"><ChevronRight className="h-4 w-4 rtl:rotate-180" /></button>
          </div>
        </div>
        <article className={`rounded-3xl border p-5 shadow-sm sm:p-7 ${CARD[sel.sev]}`}>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`chip ${CHIP[sel.sev]}`}>{SEV_RANK[sel.sev] >= 2 ? <TriangleAlert className="h-3.5 w-3.5" /> : <BellRing className="h-3.5 w-3.5" />} {t(LABEL[sel.sev])}</span>
            <span className="chip bg-white/70 text-slate-700"><MapPin className="h-3.5 w-3.5" /> {sel.city}</span>
            <span className="ms-auto text-xs text-slate-500">{new Date(sel.time).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })} · {ago(sel.time, t)}</span>
          </div>
          <h2 className="mt-4 text-2xl font-extrabold leading-snug text-slate-900">{title}</h2>
          <p className="mt-3 whitespace-pre-line text-base leading-relaxed text-slate-800" dir={/[\u0600-\u06FF]/.test(body) ? "rtl" : "ltr"}>{body}</p>
          <p className="mt-5 text-xs text-slate-500">{sel.kind === "warning" ? t("Approved by a District Officer. Official NDMA/PMD warnings take priority.") : t("Sent by the FloodSense control room. Official NDMA/PMD warnings take priority.")}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {sel.city_id && <Link href={`/predict?city=${encodeURIComponent(sel.city_id)}`} className="btn-primary"><SlidersHorizontal className="h-4 w-4" /> {t("Risk forecast for this city")}</Link>}
            <Link href="/shelters" className="btn-ghost"><Building2 className="h-4 w-4" /> {t("Find a shelter")}</Link>
            <Link href="/evacuate" className="btn-ghost"><Siren className="h-4 w-4" /> {t("Evacuation plan")}</Link>
          </div>
        </article>
      </div>
    );
  }

  // ---------------------------------------------------------------- list
  const chips: { k: Filter; label: string; n: number }[] = [
    { k: "all", label: "All", n: counts.all }, { k: "unread", label: "Unread", n: counts.unread },
    { k: "severe", label: "Severe", n: counts.severe }, { k: "high", label: "High", n: counts.high },
    { k: "moderate", label: "Moderate", n: counts.moderate }, { k: "info", label: "Info", n: counts.info },
  ];
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <PageHead title={t("My alerts")} subtitle={t("Alerts for your city: warnings approved by a District Officer and messages from the control room.")}
        right={<button onClick={markAllRead} disabled={unread === 0} className="btn-ghost disabled:opacity-40"><CheckCheck className="h-4 w-4" /> {t("Mark all read")}</button>} />
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className={`chip ${unread > 0 ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>{unread > 0 ? `${unread} ${t("new")}` : t("All caught up")}</span>
        <label className="ms-auto flex items-center gap-2 text-xs font-semibold text-slate-500">{t("Sort")}
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="field !h-9 !py-0 text-sm">
            <option value="new">{t("Newest first")}</option><option value="severity">{t("Most severe first")}</option><option value="unread">{t("Unread first")}</option>
          </select>
        </label>
      </div>
      <div className="no-scrollbar -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
        {chips.filter((c) => c.n > 0 || c.k === "all" || c.k === "unread").map((c) => (
          <button key={c.k} onClick={() => setFilter(c.k)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${filter === c.k ? "border-sky-600 bg-sky-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>{t(c.label)} <span className="opacity-80">{c.n}</span></button>
        ))}
      </div>
      {ready && list.length === 0 && <div className="card card-pad text-center text-sm text-slate-500"><Bell className="mx-auto mb-2 h-6 w-6 text-slate-300" />{filter === "all" ? t("No alerts yet.") : t("Nothing in this filter.")}</div>}
      {!ready && <div className="card card-pad text-center text-sm text-slate-500">{t("Loading...")}</div>}
      <div className="space-y-3">{list.map((a) => {
        const un = !isRead(a.key);
        const title = locale === "ur" ? a.title_ur : a.title_en, body = locale === "ur" ? a.body_ur : a.body_en;
        return (
          <button key={a.key} onClick={() => router.push(`/inbox?open=${encodeURIComponent(a.key)}`)} className={`block w-full rounded-2xl border p-4 text-start transition hover:shadow-md ${CARD[a.sev]} ${un ? "ring-2 ring-sky-400/60" : "opacity-90"}`}>
            <div className="flex items-start gap-3">
              <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${CHIP[a.sev]}`}>{SEV_RANK[a.sev] >= 2 ? <TriangleAlert className="h-5 w-5" /> : <BellRing className="h-5 w-5" />}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {un && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-sky-600" aria-label={t("new")} />}
                  <p className={`truncate text-slate-900 ${un ? "font-extrabold" : "font-semibold"}`}>{title}</p>
                  <span className="ms-auto shrink-0 text-xs text-slate-500">{ago(a.time, t)}</span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-sm text-slate-700" dir={/[\u0600-\u06FF]/.test(body) ? "rtl" : "ltr"}>{body}</p>
                <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-500"><MapPin className="h-3 w-3" /> {a.city} · {t(LABEL[a.sev])}</p>
              </div>
              <ChevronRight className="mt-2 h-4 w-4 shrink-0 text-slate-400 rtl:rotate-180" />
            </div>
          </button>
        );
      })}</div>
    </div>
  );
}
