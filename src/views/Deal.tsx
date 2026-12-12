import { useState } from "react";
import { ImagePlus } from "lucide-react";
import { api, type Deal } from "../api";
import { Spinner } from "../ui";

const FIELD = "min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-sm placeholder:text-paper/30";
export const emptyDeal = (): Deal => ({ brand: "", product: "", brief: "", cta: "" });
export const dealReady = (d?: Deal | null) => !!d && !!d.brand.trim() && !!d.product.trim();

// Brand, product, brief, call to action and a product photo.
export function DealForm({ value, onChange }: { value: Deal; onChange(d: Deal): void }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const set = (p: Partial<Deal>) => onChange({ ...value, ...p });
  async function upload(f: File) {
    setUploading(true); setError("");
    const fd = new FormData(); fd.append("image", f);
    try { set({ image: (await api<{ url: string }>("/deals/image", { method: "POST", body: fd })).url }); }
    catch (e) { setError((e as Error).message); }
    setUploading(false);
  }
  return (
    <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
      <label className="relative grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed border-white/20 bg-ink text-center text-xs text-paper/55 hover:border-white/40">
        {value.image ? <img src={value.image} alt="" className="h-full w-full object-contain" /> : uploading ? <Spinner /> : <span className="flex flex-col items-center gap-1 p-2"><ImagePlus size={20} /> Product photo</span>}
        <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Product photo" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
      </label>
      <div className="grid gap-2 sm:grid-cols-2">
        <input className={FIELD} value={value.brand} maxLength={80} onChange={(e) => set({ brand: e.target.value })} placeholder="Brand, e.g. Coca-Cola" aria-label="Brand" />
        <input className={FIELD} value={value.product} maxLength={120} onChange={(e) => set({ product: e.target.value })} placeholder="Product, e.g. Zero Sugar" aria-label="Product" />
        <input className={`${FIELD} sm:col-span-2`} value={value.brief} maxLength={600} onChange={(e) => set({ brief: e.target.value })} placeholder="What the brand wants, e.g. summer, sharing with friends" aria-label="Brief" />
        <input className={`${FIELD} sm:col-span-2`} value={value.cta} maxLength={60} onChange={(e) => set({ cta: e.target.value })} placeholder="Call to action, e.g. Find it in stores" aria-label="Call to action" />
      </div>
      {error && <p className="text-xs text-[#f0a3ad] sm:col-span-2">{error}</p>}
      <p className="text-[11px] text-paper/45 sm:col-span-2">Videos show the product and a “Paid partnership” tag; captions get #ad.</p>
    </div>
  );
}
