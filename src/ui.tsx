import type { ReactNode } from "react";
import { MARKET_COLOR } from "./api";

export function MarketBadge({ code, small }: { code: string; small?: boolean }) {
  const c = MARKET_COLOR[code] ?? "#9AA3AE";
  return <span className={`inline-flex items-center rounded-md font-bold ${small ? "px-1.5 py-0 text-[10px]" : "px-2 py-0.5 text-xs"}`} style={{ color: c, background: c + "22" }}>{code}</span>;
}

export function Button({ children, variant = "primary", className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "soft" }) {
  const v = variant === "primary" ? "bg-leaf text-ink hover:brightness-110" : variant === "soft" ? "bg-white/[0.06] text-paper hover:bg-white/10" : "text-paper/70 hover:text-paper hover:bg-white/[0.06]";
  return <button {...rest} className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-leaf ${v} ${className}`}>{children}</button>;
}

export function Empty({ icon, title, text, action }: { icon: ReactNode; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="grid h-full place-items-center p-10 text-center">
      <div className="max-w-sm">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-white/[0.05] text-leaf">{icon}</div>
        <h2 className="text-xl font-bold">{title}</h2>
        <p className="mt-2 text-sm text-paper/60">{text}</p>
        {action && <div className="mt-6 flex justify-center">{action}</div>}
      </div>
    </div>
  );
}

export function Select({ value, onChange, children, className = "", label }: { value: string; onChange(v: string): void; children: ReactNode; className?: string; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
      className={`min-h-10 rounded-xl border border-white/10 bg-ink px-3 text-sm text-paper focus-visible:outline-2 focus-visible:outline-leaf ${className}`}>{children}</select>
  );
}

export const Spinner = () => <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />;
