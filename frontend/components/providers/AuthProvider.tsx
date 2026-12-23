"use client";
import { createContext, useContext, useMemo } from "react";
import { Actor, useOps } from "@/lib/auth/ops";

export type Role = "user" | "volunteer" | "officer" | "analyst" | "admin";
export type Profile = {
  id: string; email: string | null; full_name: string | null; avatar_url: string | null; role: Role; is_active: boolean;
  preferred_city_id: string | null; locale: string;
};
type AppUser = { id: string; email: string | null };

type Auth = {
  configured: boolean; loading: boolean; user: AppUser | null; profile: Profile | null; actor: Actor | null;
  role: Role | null; isStaff: boolean; isAdmin: boolean;
  signOut: () => Promise<void>;
};
const Ctx = createContext<Auth>({ configured: true, loading: true, user: null, profile: null, actor: null, role: null, isStaff: false, isAdmin: false, signOut: async () => {} });
export const useAuth = () => useContext(Ctx);

/** One login for the whole app: FloodSense's own accounts (FastAPI). `user` is null for guests, who can browse but not save. */
export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const { actor, ready, logout } = useOps();
  const value = useMemo<Auth>(() => {
    const role: Role | null = actor ? (actor.role === "citizen" ? "user" : actor.role) : null;
    return {
      configured: true, loading: !ready, actor,
      user: actor ? { id: actor.id, email: actor.email } : null,
      profile: actor ? { id: actor.id, email: actor.email, full_name: actor.name, avatar_url: actor.avatar && !actor.avatar.startsWith("#") ? actor.avatar : null, role: role as Role, is_active: !!actor.active, preferred_city_id: actor.city_id, locale: actor.lang } : null,
      role,
      isStaff: !!actor && ["officer", "analyst", "admin"].includes(actor.role),
      isAdmin: actor?.role === "admin",
      signOut: async () => { await logout(); window.location.href = "/"; },
    };
  }, [actor, ready, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
