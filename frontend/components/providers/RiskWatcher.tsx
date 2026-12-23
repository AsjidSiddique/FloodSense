"use client";
import { useEffect } from "react";
import { useOps } from "@/lib/auth/ops";
import { useT } from "@/lib/i18n";
import { getCities, getRank } from "@/lib/api/cities";

/** While the app is open or installed, checks the signed-in person's city every 5 minutes and shows a device notification
 *  when its level rises to High or Severe. Needs the person to allow notifications (Account > Flood alerts). */
const BAD = new Set(["High", "Severe"]);
export default function RiskWatcher() {
  const { actor } = useOps();
  const { t } = useT();
  useEffect(() => {
    if (!actor?.alerts_on || !actor.city_id || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    let off = false;
    const check = async () => {
      try {
        const rows = await getRank(await getCities());
        const me = rows.find((r) => r.id === actor.city_id); if (!me || off) return;
        const key = `fs-lvl:${actor.id}:${me.id}`;
        const prev = localStorage.getItem(key); localStorage.setItem(key, me.level);
        if (BAD.has(me.level) && prev !== me.level) {
          const title = `${t("Flood risk")}: ${me.name} ${t("is")} ${me.level}`;
          const body = t("Open FloodSense for your plan and nearest shelter.");
          const reg = await navigator.serviceWorker?.getRegistration();
          if (reg) reg.showNotification(title, { body, icon: "/icons/icon-192.png", tag: "fs-risk" }); else new Notification(title, { body });
        }
      } catch { /* offline: try again next time */ }
    };
    check(); const i = setInterval(check, 5 * 60_000);
    return () => { off = true; clearInterval(i); };
  }, [actor?.id, actor?.alerts_on, actor?.city_id]);   // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
