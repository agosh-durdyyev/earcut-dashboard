import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

// Dark by default; the choice is remembered per browser.
export function ThemeToggle({ className = "" }: { className?: string }) {
  const [light, setLight] = useState(() => document.documentElement.dataset.theme === "light");
  useEffect(() => {
    if (light) document.documentElement.dataset.theme = "light"; else delete document.documentElement.dataset.theme;
    const value = light ? "light" : "dark";
    try { localStorage.setItem("earcut.theme", value); } catch { /* ignore */ }
    // Shared with earcut.com: browser storage is per origin, a cookie on the parent domain is not.
    if (location.hostname.endsWith("earcut.com")) document.cookie = `earcut_theme=${value}; Domain=.earcut.com; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
  }, [light]);
  return (
    <button type="button" onClick={() => setLight((l) => !l)} aria-label={light ? "Switch to dark theme" : "Switch to light theme"} title={light ? "Dark theme" : "Light theme"}
      className={`grid size-10 place-items-center rounded-xl text-paper/70 transition hover:bg-white/[0.08] hover:text-paper ${className}`}>
      {light ? <Moon size={18} /> : <Sun size={18} />}
    </button>
  );
}
