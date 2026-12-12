import { useCallback, useEffect, useState } from "react";
import { BadgeDollarSign, Check, Crown, FileText, Megaphone, MessageCircle, Trash2, X } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";
import { api, API, type CampaignWindow, type Deal } from "../api";
import { getToken } from "../auth";
import { useStudio } from "../store";
import { Button, Empty, Select, Spinner } from "../ui";
import { DealForm, dealReady, emptyDeal } from "./Deal";
import { PreparePlan } from "./PreparePlan";
import { useProfile, type ArtistProfile } from "../profile";

type Details = { deliverables?: number; deadline?: string; dos?: string; donts?: string; usage?: string; notes?: string };
type Application = { applicationId: string; artistId: string; artistName: string; songTitle: string | null; note: string | null; status: "pending" | "approved" | "rejected" };
type Offer = {
  offerId: string; deal: Deal; details: Details; budget: string | null; amount: number | null; currency: string; status: string; brandName: string;
  mine: boolean; bid: boolean; targetName: string | null; targetUser: string | null; acceptedBy: string | null; acceptedName: string | null; acceptedByMe: boolean; planId: string | null; invoice: boolean;
  myApplication: { status: string; note: string | null } | null; applications: Application[];
  campaign: CampaignWindow | null; artistPaidAt: string | null;
};

const money = (o: Offer) => (o.amount !== null ? `${o.currency} ${o.amount.toLocaleString("en")}` : o.budget ?? "Budget on request");
const FIELD = "min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-sm placeholder:text-paper/30";

async function downloadInvoice(offerId: string) {
  const r = await fetch(`${API}/offers/${offerId}/invoice.pdf`, { headers: { authorization: `Bearer ${getToken()}` } });
  if (!r.ok) return;
  const url = URL.createObjectURL(await r.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: `earcut-invoice-${offerId.slice(0, 8)}.pdf` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// Brand owners post offers or bid for premium artists; artists apply, accept bids and download invoices.
export default function DealsView({ role = "artist" }: { role?: "artist" | "brand" }) {
  const [params, setParams] = useSearchParams();
  const campaignsOnly = role === "artist" && params.get("view") === "campaigns";
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api<{ offers: Offer[] }>("/offers").then((r) => setOffers(r.offers)).catch((e) => setError(e.message)), []);
  useEffect(() => { void load(); }, [load]);
  const mine = offers?.filter((o) => o.mine) ?? [];
  const bids = (offers?.filter((o) => !o.mine && o.bid && o.status === "open") ?? []).sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0));
  const open = offers?.filter((o) => !o.mine && !o.bid && o.status === "open") ?? [];
  const won = offers?.filter((o) => o.acceptedByMe) ?? [];
  const { profiles } = useProfile();
  const group = profiles?.artist?.kind === "group" && profiles.artist.members.length ? profiles.artist : undefined;

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8">
      <div className="mx-auto max-w-5xl space-y-10">
        {error && <p className="rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
        {!offers ? <div className="grid h-40 place-items-center text-paper/50"><Spinner /></div> : role === "brand" ? <>
          <section>
            <h2 className="flex items-center gap-2 text-xl font-bold"><Megaphone size={20} /> Post an offer</h2>
            <p className="mt-1 text-sm text-paper/55">Be specific: artists apply against these terms, and the invoice uses them.</p>
            <PostOffer onPosted={load} />
          </section>
          <section>
            <h2 className="text-xl font-bold">Your offers</h2>
            {mine.length ? <div className="mt-4 space-y-4">{mine.map((o) => <BrandOffer key={o.offerId} offer={o} onChange={load} />)}</div>
              : <div className="mt-4"><Empty icon={<BadgeDollarSign />} title="No offers yet" text="Post your first offer above." /></div>}
          </section>
        </> : <>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Artist offers">
            <Button variant={campaignsOnly ? "ghost" : "soft"} onClick={() => setParams({})}>Browse offers</Button>
            <Button variant={campaignsOnly ? "soft" : "ghost"} onClick={() => setParams({ view: "campaigns" })}>Your campaigns</Button>
          </div>
          {won.length > 0 && <section>
            <h2 className="text-xl font-bold">Your paid partnerships</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">{won.map((o) => <ArtistOffer key={o.offerId} offer={o} onChange={load} group={group} />)}</div>
          </section>}
          {campaignsOnly && !won.length && <Empty icon={<BadgeDollarSign />} title="No campaigns yet" text="Accept a direct bid or apply for an open offer to get started." action={<Button onClick={() => setParams({})}>Browse offers</Button>} />}
          {!campaignsOnly && bids.length > 0 && <section>
            <h2 className="flex items-center gap-2 text-xl font-bold"><Crown size={20} className="text-leaf" /> Bids for you</h2>
            <p className="mt-1 text-sm text-paper/55">Brands bid for premium artists. Highest first; accept the one that suits you.</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">{bids.map((o) => <ArtistOffer key={o.offerId} offer={o} onChange={load} />)}</div>
          </section>}
          {!campaignsOnly && <section>
            <h2 className="text-xl font-bold">Open offers</h2>
            <p className="mt-1 text-sm text-paper/55">Apply with one of your songs. The brand approves or declines.</p>
            {open.length ? <div className="mt-4 grid gap-4 sm:grid-cols-2">{open.map((o) => <ArtistOffer key={o.offerId} offer={o} onChange={load} />)}</div>
              : <div className="mt-4"><Empty icon={<BadgeDollarSign />} title="No open offers right now" text="When a brand posts an offer, it shows up here." /></div>}
          </section>}
        </>}
      </div>
    </div>
  );
}

function Terms({ o }: { o: Offer }) {
  const d = o.details ?? {};
  return (
    <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
      <dt className="text-paper/45">Budget</dt><dd className="font-semibold">{money(o)}</dd>
      <dt className="text-paper/45">Deliverables</dt><dd>{d.deliverables ?? "–"} videos{d.deadline ? ` by ${d.deadline}` : ""}</dd>
      {d.usage && <><dt className="text-paper/45">Usage</dt><dd>{d.usage}</dd></>}
      {d.dos && <><dt className="text-paper/45">Do</dt><dd>{d.dos}</dd></>}
      {d.donts && <><dt className="text-paper/45">Don't</dt><dd>{d.donts}</dd></>}
      {d.notes && <><dt className="text-paper/45">Notes</dt><dd>{d.notes}</dd></>}
    </dl>
  );
}

function CampaignStatus({ o, group }: { o: Offer; group?: ArtistProfile }) {
  return <div className="space-y-1 text-xs text-paper/65">
    <p className="font-semibold text-leaf">Paid partnership</p>
    {o.campaign && <p>Campaign dates {o.campaign.start} – {o.campaign.end}</p>}
    <p>{o.artistPaidAt ? `Artist payment recorded on ${new Date(o.artistPaidAt).toLocaleDateString()}` : "Artist payment pending"}</p>
    {group && <SplitList o={o} group={group} />}
  </div>;
}

// The band's agreed split of the artist fee (a record for the members; one payee receives the brand's payment).
function SplitList({ o, group }: { o: Offer; group: ArtistProfile }) {
  return <div className="mt-2 rounded-xl bg-white/[0.04] p-2.5">
    <p className="mb-1 font-semibold text-paper/80">Paid to {group.payee || group.name}, then shared</p>
    <ul className="space-y-0.5">{group.members.map((m) => (
      <li key={m.name} className="flex justify-between gap-2"><span>{m.name}{m.role ? ` · ${m.role}` : ""} · {m.share}%</span>
        {o.amount !== null && <span className="tabular-nums">{o.currency} {(Math.round(o.amount * m.share) / 100).toLocaleString("en")}</span>}</li>
    ))}</ul>
  </div>;
}

function OfferHead({ o }: { o: Offer }) {
  return (
    <div className="flex gap-4">
      <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-white text-ink">
        {o.deal.image ? <img src={o.deal.image} alt="" className="h-full w-full object-contain" /> : <span className="px-2 text-center text-xs font-bold">{o.deal.brand}</span>}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold uppercase tracking-wider text-paper/50">{o.deal.brand}{o.bid ? " · bid" : ""}</p>
        <p className="font-bold leading-tight">{o.deal.product}</p>
        {o.deal.brief && <p className="mt-1 text-sm text-paper/65">{o.deal.brief}</p>}
      </div>
    </div>
  );
}

function ArtistOffer({ offer: o, onChange, group }: { offer: Offer; onChange(): void; group?: ArtistProfile }) {
  const { plans, songs, setPlanId, refresh } = useStudio();
  const go = useNavigate();
  const available = plans.filter((p) => p.songId && !p.offerAccepted);
  const [picked, setPick] = useState("");
  const planId = available.some((p) => p.planId === picked) ? picked : available[0]?.planId ?? "";
  const [preparing, setPreparing] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function apply() {
    setBusy(true); setError("");
    try {
      const { result } = await api<{ result: string }>(`/offers/${o.offerId}/apply`, { method: "POST", body: JSON.stringify({ planId, note }) });
      if (result === "accepted") await refresh();
      onChange();
    }
    catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  const app = o.myApplication;
  return (
    <article className="rounded-2xl bg-ink p-4 ring-1 ring-white/[0.06]">
      <OfferHead o={o} />
      <Terms o={o} />
      <div className="mt-3 border-t border-white/[0.06] pt-3">
        {o.acceptedByMe ? (
          <div className="space-y-3">
            <CampaignStatus o={o} group={group} />
            <div className="flex flex-wrap items-center gap-2">
              {o.planId && <>
                <Button variant="soft" onClick={() => { setPlanId(o.planId ?? undefined); go("/videos"); }}>Campaign videos</Button>
                <Button variant="soft" onClick={() => { setPlanId(o.planId ?? undefined); go("/calendar"); }}>Schedule posts</Button>
              </>}
              {o.invoice && <Button variant="soft" onClick={() => downloadInvoice(o.offerId)}><FileText size={15} /> Proforma invoice</Button>}
              <MessageButton offerId={o.offerId} artistId="me" label="Message the brand" />
            </div>
          </div>
        ) : app && !o.bid ? (
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm">{app.status === "pending" ? <span className="text-paper/70">Applied · waiting for the brand</span> : app.status === "approved" ? <span className="text-leaf">Approved</span> : <span className="text-paper/50">Declined</span>}</p><MessageButton offerId={o.offerId} artistId="me" label="Message the brand" /></div>
        ) : songs.length ? (
          <div className="space-y-2">
            {!!available.length && <>
              <Select label="Song" value={planId} onChange={setPick} className="w-full">{available.map((p) => <option key={p.planId} value={p.planId}>{p.song.title} · {p.markets.join(", ")}</option>)}</Select>
              {!o.bid && <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="A note to the brand (optional)" className={FIELD} />}
              <Button onClick={apply} disabled={busy || !planId} className="w-full">{busy ? <Spinner /> : o.bid ? "Accept this bid" : "Apply"}</Button>
            </>}
            <Button variant="soft" onClick={() => setPreparing(true)}>Prepare a plan for this offer</Button>
            <MessageButton offerId={o.offerId} artistId="me" label="Ask the brand a question" />
          </div>
        ) : <Button variant="soft" onClick={() => go("/songs")}>Add a released song</Button>}
        {error && <p className="mt-2 text-xs text-[#f0a3ad]">{error}</p>}
      </div>
      {preparing && <PreparePlan onClose={() => setPreparing(false)} onSaved={setPick} />}
    </article>
  );
}

// Opens the inbox on this offer's conversation with one artist ("me" = the signed-in artist).
function MessageButton({ offerId, artistId, label = "Message" }: { offerId: string; artistId: string; label?: string }) {
  const go = useNavigate();
  return <Button variant="soft" onClick={() => go(`/messages?offer=${offerId}&artist=${encodeURIComponent(artistId)}`)}><MessageCircle size={14} /> {label}</Button>;
}

function BrandOffer({ offer: o, onChange }: { offer: Offer; onChange(): void }) {
  const [busy, setBusy] = useState("");
  const [confirmPayment, setConfirmPayment] = useState(false);
  const [error, setError] = useState("");
  async function act(key: string, path: string) {
    setBusy(key); setError("");
    try { await api(path, { method: "POST" }); setConfirmPayment(false); onChange(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(""); }
  }
  async function withdraw() { await api(`/offers/${o.offerId}`, { method: "DELETE" }).catch(() => {}); onChange(); }
  const pending = o.applications.filter((a) => a.status === "pending");
  return (
    <article className="rounded-2xl bg-ink p-4 ring-1 ring-white/[0.06]">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1"><OfferHead o={o} /></div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${o.status === "accepted" ? "bg-leaf/15 text-leaf" : "bg-white/[0.06] text-paper/70"}`}>
          {o.status === "accepted" ? `Deal with ${o.acceptedName}` : o.bid ? `Bid to ${o.targetName}` : pending.length ? `${pending.length} to review` : "Open"}
        </span>
      </div>
      <Terms o={o} />
      {o.applications.length > 0 && (
        <ul className="mt-3 space-y-2 border-t border-white/[0.06] pt-3">
          {o.applications.map((a) => (
            <li key={a.applicationId} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold">{a.artistName}</span>
              {a.songTitle && <span className="text-paper/55">with “{a.songTitle}”</span>}
              {a.note && <span className="w-full text-xs text-paper/55">“{a.note}”</span>}
              <span className="ml-auto flex items-center gap-2">
                <MessageButton offerId={o.offerId} artistId={a.artistId} />
                {a.status === "pending" && o.status === "open" ? <>
                  <Button variant="soft" onClick={() => act(a.applicationId, `/applications/${a.applicationId}/reject`)} disabled={!!busy}><X size={14} /> Decline</Button>
                  <Button onClick={() => act(a.applicationId, `/applications/${a.applicationId}/approve`)} disabled={!!busy}>{busy === a.applicationId ? <Spinner /> : <Check size={14} />} Approve</Button>
                </> : <span className={`text-xs ${a.status === "approved" ? "text-leaf" : "text-paper/45"}`}>{a.status}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {o.status === "accepted" && <div className="mt-3 border-t border-white/[0.06] pt-3"><CampaignStatus o={o} /></div>}
      <div className="mt-3 flex flex-wrap gap-2">
        {o.invoice && <Button variant="soft" onClick={() => downloadInvoice(o.offerId)}><FileText size={15} /> Proforma invoice</Button>}
        {(o.acceptedBy || o.targetUser) && <MessageButton offerId={o.offerId} artistId={(o.acceptedBy || o.targetUser)!} label={`Message ${o.acceptedName ?? o.targetName ?? "the artist"}`} />}
        {o.status === "accepted" && !o.artistPaidAt && !confirmPayment && <Button variant="soft" onClick={() => setConfirmPayment(true)}>Record artist payment</Button>}
        {o.status === "open" && <button onClick={withdraw} className="ml-auto flex items-center gap-1 text-xs text-paper/50 hover:text-paper"><Trash2 size={13} /> Withdraw</button>}
      </div>
      {confirmPayment && <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.05] p-3">
        <p className="flex-1 text-sm text-paper/75">Confirm you’ve already paid the artist outside Earcut.</p>
        <Button onClick={() => act("payment", `/offers/${o.offerId}/artist-payment`)} disabled={!!busy}>{busy === "payment" ? <Spinner /> : <Check size={14} />} Confirm paid</Button>
        <Button variant="ghost" onClick={() => setConfirmPayment(false)} disabled={!!busy}>Cancel</Button>
      </div>}
      {error && <p role="alert" className="mt-2 text-sm text-[#f0a3ad]">{error}</p>}
    </article>
  );
}

function PostOffer({ onPosted }: { onPosted(): void }) {
  const [deal, setDeal] = useState<Deal>(emptyDeal());
  const [d, setD] = useState({ deliverables: 3, deadline: "", dos: "", donts: "", usage: "Organic posts on the artist's TikTok, Instagram and YouTube for 30 days", notes: "" });
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("EUR");
  const [target, setTarget] = useState("");
  const [premium, setPremium] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { api<{ artists: { id: string; name: string }[] }>("/artists/premium").then((r) => setPremium(r.artists)).catch(() => {}); }, []);
  async function post() {
    setBusy(true); setMsg("");
    try {
      await api("/offers", { method: "POST", body: JSON.stringify({ deal, details: d, amount: amount || undefined, currency, targetUser: target || undefined }) });
      setDeal(emptyDeal()); setAmount(""); setTarget(""); setMsg(target ? "Bid sent." : "Posted. Artists can apply now."); onPosted();
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  }
  const set = (p: Partial<typeof d>) => setD({ ...d, ...p });
  return (
    <div className="mt-4 space-y-4 rounded-2xl bg-ink p-4 ring-1 ring-white/[0.06]">
      <DealForm value={deal} onChange={setDeal} />
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="text-xs text-paper/55">Videos<input type="number" min={1} max={50} value={d.deliverables} onChange={(e) => set({ deliverables: Number(e.target.value) || 1 })} className={`${FIELD} mt-1`} /></label>
        <label className="text-xs text-paper/55">Deadline<input type="date" value={d.deadline} onChange={(e) => set({ deadline: e.target.value })} className={`${FIELD} mt-1 [color-scheme:dark]`} /></label>
        <label className="text-xs text-paper/55">Budget<input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} placeholder="1500" className={`${FIELD} mt-1`} /></label>
        <label className="text-xs text-paper/55">Currency<select value={currency} onChange={(e) => setCurrency(e.target.value)} className={`${FIELD} mt-1`}>{["EUR", "RON", "USD"].map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-paper/55">Do<textarea rows={2} value={d.dos} onChange={(e) => set({ dos: e.target.value })} maxLength={600} placeholder="Show the can in the first 3 seconds; outdoor, daylight" className={`${FIELD} mt-1 py-2`} /></label>
        <label className="text-xs text-paper/55">Don't<textarea rows={2} value={d.donts} onChange={(e) => set({ donts: e.target.value })} maxLength={600} placeholder="No alcohol, no competitor brands, no driving" className={`${FIELD} mt-1 py-2`} /></label>
        <label className="text-xs text-paper/55">Usage rights<input value={d.usage} onChange={(e) => set({ usage: e.target.value })} maxLength={200} className={`${FIELD} mt-1`} /></label>
        <label className="text-xs text-paper/55">Notes<input value={d.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={1000} placeholder="Approval by our team before posting" className={`${FIELD} mt-1`} /></label>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 text-xs text-paper/55">Send to
          <select value={target} onChange={(e) => setTarget(e.target.value)} className={`${FIELD} mt-1`}>
            <option value="">All artists (open offer)</option>
            {premium.map((a) => <option key={a.id} value={a.id}>Bid to premium artist: {a.name}</option>)}
          </select></label>
        <Button onClick={post} disabled={busy || !dealReady(deal)}>{busy ? <Spinner /> : null} {target ? "Send bid" : "Post offer"}</Button>
      </div>
      {msg && <p className="text-sm text-paper/60">{msg}</p>}
    </div>
  );
}
