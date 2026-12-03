"use client";
import { useState } from "react";

/** Profile picture: uploaded photo or Google picture when there is one, otherwise a coloured circle with the first letter. */
export default function Avatar({ name, src, color, className = "h-8 w-8 rounded-lg text-sm" }: { name: string; src?: string | null; color?: string | null; className?: string }) {
  const [bad, setBad] = useState(false);
  const img = src && !src.startsWith("#") && !bad ? src : null;
  if (img) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={img} alt="" className={`${className} object-cover`} referrerPolicy="no-referrer" onError={() => setBad(true)} />;
  }
  const bg = (src && src.startsWith("#") ? src : color) || undefined;
  return <span className={`grid place-items-center font-bold text-white ${bg ? "" : "bg-gradient-to-br from-sky-500 to-blue-600"} ${className}`} style={bg ? { background: bg } : undefined}>{(name || "?").trim().slice(0, 1).toUpperCase()}</span>;
}
