import { useCallback, useEffect, useState } from "react";
import { BadgeDollarSign, Check, Megaphone, Trash2 } from "lucide-react";
import { useNavigate } from "react-router";
import { api, type Deal } from "../api";
import { useStudio } from "../store";
import { Button, Empty, Select, Spinner } from "../ui";
import { DealForm, dealReady, emptyDeal } from "./Deal";

type Offer = { offerId: string; deal: Deal; budget: string | null; status: string; brandName: string; mine: boolean; acceptedByMe: boolean; acceptedName: string | null; planId: string | null };

// Brands post offers; artists accept one onto a plan and Earcut makes the videos with the product in them.
export default function DealsView({ role = "artist" }: { role?: "artist" | "brand" }) {
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api<{ offers: Offer[] }>("/offers").then((r) => setOffers(r.offers)).catch((e) => setError(e.message)), []);
  useEffect(() => { void load(); }, [load]);
  const open = offers?.filter((o) => !o.mine && o.status === "open") ?? [];
  const accepted = offers?.filter((o) => o.acceptedByMe) ?? [];
  const mine = offers?.filter((o) => o.mine) ?? [];

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8">
      <div className="mx-auto max-w-5xl space-y-10">
        {error && <p className="rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
        {!offers ? <div className="grid h-40 place-items-center text-paper/50"><Spinner /></div> : role === "brand" ? <>
          <section>
            <h2 className="flex items-center gap-2 text-xl font-bold"><Megaphone size={20} /> Post an offer</h2>
            <p className="mt-1 text-sm text-paper/55">Describe the product and what you want. Artists accept it for a song, Earcut makes the videos with your product in them.</p>
            <PostOffer onPosted={load} />
          </section>
          <section>
            <h2 className="text-xl font-bold">Your offers</h2>
            {mine.length ? <div className="mt-4 grid gap-4 sm:grid-cols-2">{mine.map((o) => <OfferCard key={o.offerId} offer={o} onChange={load} />)}</div>
              : <div className="mt-4"><Empty icon={<BadgeDollarSign />} title="No offers yet" text="Post your first offer above." /></div>}
          </section>
        </> : <>
          <section>
            <h2 className="text-xl font-bold">Brand offers</h2>
            <p className="mt-1 text-sm text-paper/55">Accept one and your videos for that song feature the product, with a “Paid partnership” tag.</p>
            {!open.length && !accepted.length
              ? <div className="mt-4"><Empty icon={<BadgeDollarSign />} title="No open offers right now" text="When a brand posts an offer, it shows up here." /></div>
              : <div className="mt-4 grid gap-4 sm:grid-cols-2">{[...accepted, ...open].map((o) => <OfferCard key={o.offerId} offer={o} onChange={load} />)}</div>}
          </section>
        </>}
      </div>
    </div>
  );
}

function OfferCard({ offer, onChange }: { offer: Offer; onChange(): void }) {
  const { plans, setPlanId } = useStudio();
  const go = useNavigate();
  const [planId, setPick] = useState(plans[0]?.planId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const d = offer.deal;
  async function accept() {
    setBusy(true); setError("");
    try { await api(`/offers/${offer.offerId}/accept`, { method: "POST", body: JSON.stringify({ planId }) }); setPlanId(planId); go("/videos"); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  }
  async function remove() { await api(`/offers/${offer.offerId}`, { method: "DELETE" }).catch(() => {}); onChange(); }
  return (
    <article className="flex gap-4 rounded-2xl bg-ink p-4 ring-1 ring-white/[0.06]">
      <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-white text-ink">
        {d.image ? <img src={d.image} alt="" className="h-full w-full object-contain" /> : <span className="px-2 text-center text-xs font-bold">{d.brand}</span>}
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-paper/50">{d.brand}{offer.budget ? ` · ${offer.budget}` : ""}</p>
        <p className="font-bold leading-tight">{d.product}</p>
        {d.brief && <p className="text-sm text-paper/65">{d.brief}</p>}
        {offer.mine
          ? <div className="flex items-center gap-2 pt-1 text-xs">{offer.status === "accepted" ? <span className="flex items-center gap-1 text-leaf"><Check size={14} /> Accepted by {offer.acceptedName}</span> : <><span className="text-paper/50">Open</span><button onClick={remove} className="ml-auto flex items-center gap-1 text-paper/50 hover:text-paper"><Trash2 size={13} /> Withdraw</button></>}</div>
          : offer.acceptedByMe
            ? <button onClick={() => { if (offer.planId) setPlanId(offer.planId); go("/videos"); }} className="flex items-center gap-1 pt-1 text-sm font-semibold text-leaf"><Check size={14} /> Accepted · see the videos</button>
            : plans.length
              ? <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Select label="Plan" value={planId} onChange={setPick} className="min-w-0 flex-1">{plans.map((p) => <option key={p.planId} value={p.planId}>{p.song.title}</option>)}</Select>
                  <Button onClick={accept} disabled={busy || !planId}>{busy ? <Spinner /> : "Accept"}</Button>
                </div>
              : <p className="pt-1 text-xs text-paper/50">Make videos for a song first, then accept.</p>}
        {error && <p className="text-xs text-[#f0a3ad]">{error}</p>}
      </div>
    </article>
  );
}

function PostOffer({ onPosted }: { onPosted(): void }) {
  const [deal, setDeal] = useState<Deal>(emptyDeal());
  const [budget, setBudget] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function post() {
    setBusy(true); setMsg("");
    try { await api("/offers", { method: "POST", body: JSON.stringify({ deal, budget }) }); setDeal(emptyDeal()); setBudget(""); setMsg("Posted. Artists can see it now."); onPosted(); }
    catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  }
  return (
    <div className="mt-4 space-y-3 rounded-2xl bg-ink p-4 ring-1 ring-white/[0.06]">
      <DealForm value={deal} onChange={setDeal} />
      <div className="flex flex-wrap items-center gap-3">
        <input value={budget} onChange={(e) => setBudget(e.target.value)} maxLength={60} placeholder="Budget, e.g. €800 for 5 videos" aria-label="Budget" className="min-h-10 min-w-0 flex-1 rounded-xl border border-white/10 bg-panel px-3 text-sm placeholder:text-paper/30" />
        <Button onClick={post} disabled={busy || !dealReady(deal)}>{busy ? <Spinner /> : null} Post offer</Button>
      </div>
      {msg && <p className="text-sm text-paper/60">{msg}</p>}
    </div>
  );
}
