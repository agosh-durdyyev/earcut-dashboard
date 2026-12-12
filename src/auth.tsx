import { useEffect, useRef, useState } from "react";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:8787";
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "";
const KEY = "earcut.session";

export type Role = "artist" | "brand";
export type User = { sub: string; email: string; name?: string; picture?: string; role?: Role };
type GoogleId = {
  initialize(o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: string }): void;
  renderButton(el: HTMLElement, o: Record<string, unknown>): void;
  disableAutoSelect(): void;
};
declare global { interface Window { google?: { accounts: { id: GoogleId } } } }

export function getToken(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const token = getToken();
    if (!token) return setReady(true);
    fetch(`${API}/auth/me`, { headers: { authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setUser(d.user))
      .catch(() => { try { localStorage.removeItem(KEY); } catch { /* ignore */ } })
      .finally(() => setReady(true));
  }, []);
  const signOut = () => {
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    window.google?.accounts.id.disableAutoSelect();
    setUser(null);
  };
  return { user, ready, setUser, signOut };
}

export function GoogleButton({ onUser, role }: { onUser: (u: User) => void; role?: Role }) {
  const el = useRef<HTMLDivElement>(null);
  const roleRef = useRef(role);
  roleRef.current = role;
  const [error, setError] = useState("");
  useEffect(() => {
    if (!CLIENT_ID) return setError("Google sign-in isn't configured yet (VITE_GOOGLE_CLIENT_ID).");
    let tries = 0;
    const t = setInterval(() => {
      const gid = window.google?.accounts.id;
      if (!gid || !el.current) { if (++tries > 50) { clearInterval(t); setError("Couldn't load Google sign-in."); } return; }
      clearInterval(t);
      gid.initialize({
        client_id: CLIENT_ID,
        callback: async ({ credential }) => {
          setError("");
          const r = await fetch(`${API}/auth/google`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ credential, role: roleRef.current }) });
          const d = await r.json().catch(() => ({}));
          if (!r.ok) return setError(d.error ?? "Sign-in failed");
          try { localStorage.setItem(KEY, d.token); } catch { /* ignore */ }
          onUser(d.user);
        },
      });
      gid.renderButton(el.current, { theme: "outline", size: "large", shape: "rectangular", text: "continue_with", logo_alignment: "left", width: Math.max(200, Math.min(400, el.current.offsetWidth || 360)) });
    }, 100);
    return () => clearInterval(t);
  }, [onUser]);
  return (
    <div className="flex w-full flex-col items-start gap-3">
      <div ref={el} className="min-h-[44px] w-full max-w-[400px]" />
      {error && <p className="max-w-xs text-sm text-[#9cc97a]">{error}</p>}
    </div>
  );
}

// Pitch demo: one-click sign-in as a fictional artist or brand.
export function DemoButtons({ onUser }: { onUser: (u: User) => void }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function go(role: "artist" | "brand") {
    setBusy(role); setError("");
    const r = await fetch(`${API}/auth/demo`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ role }) });
    const d = await r.json().catch(() => ({}));
    setBusy("");
    if (!r.ok) return setError(d.error ?? "Demo sign-in failed");
    try { localStorage.setItem(KEY, d.token); localStorage.setItem("earcut.onboarded", "1"); } catch { /* ignore */ }
    onUser(d.user);
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-paper/50">Or try the demo:</p>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => go("artist")} disabled={!!busy} className="min-h-11 rounded-xl bg-white/[0.07] px-4 text-sm font-semibold hover:bg-white/[0.12] disabled:opacity-50">{busy === "artist" ? "…" : "I'm an artist"}</button>
        <button onClick={() => go("brand")} disabled={!!busy} className="min-h-11 rounded-xl bg-white/[0.07] px-4 text-sm font-semibold hover:bg-white/[0.12] disabled:opacity-50">{busy === "brand" ? "…" : "I'm a brand"}</button>
      </div>
      {error && <p className="text-sm text-[#f0a3ad]">{error}</p>}
    </div>
  );
}

// Switch between the artist and the brand Studio.
export async function switchRole(role: Role): Promise<void> {
  const r = await fetch(`${API}/auth/role`, { method: "PATCH", headers: { "content-type": "application/json", authorization: `Bearer ${getToken()}` }, body: JSON.stringify({ role }) });
  if (!r.ok) throw new Error("Couldn't switch");
}
