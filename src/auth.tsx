import { useEffect, useRef, useState } from "react";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:8787";
const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? "";
const KEY = "earcut.session";

export type User = { sub: string; email: string; name?: string; picture?: string };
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

export function GoogleButton({ onUser }: { onUser: (u: User) => void }) {
  const el = useRef<HTMLDivElement>(null);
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
          const r = await fetch(`${API}/auth/google`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ credential }) });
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
