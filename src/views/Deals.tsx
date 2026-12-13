import { useCallback, useEffect, useState } from "react";
import { ArrowUpDown, BadgeDollarSign, CalendarClock, Check, ChevronDown, Clapperboard, Crown, FileText, Megaphone, MessageCircle, Sparkles, Trash2, X } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";
import { api, API, type CampaignWindow, type Deal } from "../api";
import { budgetError, deadlineError, today, filterBrandOffers } from "../offerTools";
import { getToken } from "../auth";
import { useStudio } from "../store";
import { Button, Empty, Select, Spinner } from "../ui";
import { DealForm, dealReady, emptyDeal } from "./Deal";
import { defaultBrief } from "./Look";
import { useProfile, type ArtistProfile } from "../profile";

type Details = { deliverables?: number; deadline?: string; dos?: string; donts?: string; usage?: string; notes?: string; contactName?: string; contactRole?: string };
type Contact = { name: string; role: string | null; picture: string | null };
type ArtistEvidence = { genre?: string; bio?: string; audience?: string; site?: string; socials?: string; audioUrl?: string; markets?: string[] };
type Application = { evidence?: ArtistEvidence; applicationId: string; artistId: string; artistName: string; songTitle: string | null; note: string | null; status: "pending" | "approved" | "rejected" };
type Offer = {
  offerId: string; deal: Deal; details: Details; budget: string | null; amount: number | null; currency: string; status: string; brandName: string; brandContact?: Contact;
  mine: boolean; bid: boolean; targetName: string | null; targetUser: string | null; acceptedBy: string | null; acceptedName: string | null; acceptedByMe: boolean; planId: string | null; invoice: boolean;
  myApplication: { status: string; note: string | null } | null; applications: Application[];
  campaign: CampaignWindow | null; artistPaidAt: string | null;
};

const money = (o: Offer) => (o.amount !== null ? `${o.currency} ${o.amount.toLocaleString("en")}` : o.budget ?? "Budget on request");
// "2026-12-20" -> "Dec 20", read as a local date so it never shifts a day.
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en", { month: "short", day: "numeric" });
const daysLeft = (iso: string) => Math.ceil((new Date(`${iso}T23:59:59`).getTime() - Date.now()) / 86_400_000);
type Sort = "newest" | "budget" | "deadline";
const SORTS: Record<Sort, string> = { newest: "Newest", budget: "Highest budget", deadline: "Soonest deadline" };
function sortOffers(list: Offer[], by: Sort) {
  if (by === "budget") return [...list].sort((a, b) => (b.amount ?? -1) - (a.amount ?? -1));
  if (by === "deadline") return [...list].sort((a, b) => (a.details?.deadline || "9999").localeCompare(b.details?.deadline || "9999"));
  return list;
}
const GRID = "mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3";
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
export default function DealsView({ role = "artist", accountId }: { role?: "artist" | "brand"; accountId: string }) {
  const [params, setParams] = useSearchParams();
  const campaignsOnly = role === "artist" && params.get("view") === "campaigns";
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState<Sort>("newest");
  const load = useCallback(() => api<{ offers: Offer[] }>("/offers").then((r) => setOffers(r.offers)).catch((e) => setError(e.message)), []);
  useEffect(() => { void load(); }, [load]);
  const mine = offers?.filter((o) => o.mine) ?? [];
  const visibleMine = sortOffers(filterBrandOffers(mine, query, status), sort);
  const bids = (offers?.filter((o) => !o.mine && o.bid && o.status === "open") ?? []).sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0));
  const open = sortOffers(offers?.filter((o) => !o.mine && !o.bid && o.status === "open") ?? [], sort);
  const won = offers?.filter((o) => o.acceptedByMe) ?? [];
  const { profiles } = useProfile();
  const group = profiles?.artist?.kind === "group" && profiles.artist.members.length ? profiles.artist : undefined;

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8">
      <div className={`mx-auto space-y-10 ${role === "brand" ? "max-w-5xl" : "max-w-7xl"}`}>
        {error && <p className="rounded-xl bg-[#C84B5C]/15 px-3 py-2 text-sm text-[#f0a3ad]">{error}</p>}
        {!offers ? <div className="grid h-40 place-items-center text-paper/50"><Spinner /></div> : role === "brand" ? <>
          <section>
            <h2 className="flex items-center gap-2 text-xl font-bold"><Megaphone size={20} /> Post an offer</h2>
            <p className="mt-1 text-sm text-paper/55">Be specific: artists apply against these terms, and the invoice uses them.</p>
            <PostOffer key={accountId} accountId={accountId} onPosted={load} />
          </section>
          <section>
            <h2 className="text-xl font-bold">Your offers</h2>
            <div className="mt-3 flex flex-wrap gap-3">
              <label className="min-w-48 flex-1 text-xs text-paper/60">Search offers<input className={FIELD} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Brand, product or artist" /></label>
              <Select label="Offer status" value={status} onChange={setStatus}><option value="all">All statuses</option><option value="open">Open</option><option value="review">Needs review</option><option value="accepted">Accepted</option></Select>
              <Select label="Sort your offers" value={sort} onChange={(v) => setSort(v as Sort)}>{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
            </div>
            <p role="status" className="mt-2 text-xs text-paper/60">{visibleMine.length} of {mine.length} offers</p>
            {visibleMine.length ? <div className="mt-4 space-y-4">{visibleMine.map((o) => <BrandOffer key={o.offerId} offer={o} onChange={load} />)}</div>
              : <div className="mt-4"><Empty icon={<BadgeDollarSign />} title={mine.length ? "No matching offers" : "No offers yet"} text={mine.length ? "Try a different search or status." : "Post your first offer above."} /></div>}
          </section>
        </> : <>
          <div className="inline-flex gap-1 rounded-xl bg-white/[0.04] p-1" role="group" aria-label="Artist offers">
            {([["Browse offers", false], ["Your campaigns", true]] as const).map(([label, c]) => (
              <button key={label} type="button" aria-pressed={campaignsOnly === c} onClick={() => setParams(c ? { view: "campaigns" } : {})}
                className="min-h-9 rounded-lg px-4 text-sm font-semibold text-paper/60 transition hover:text-paper focus-visible:outline-2 focus-visible:outline-leaf aria-pressed:bg-sel aria-pressed:text-on-sel">{label}</button>
            ))}
          </div>
          {won.length > 0 && <section>
            <h2 className="text-xl font-bold">Your paid partnerships</h2>
            <div className={GRID}>{won.map((o) => <ArtistOffer key={o.offerId} offer={o} onChange={load} group={group} />)}</div>
          </section>}
          {campaignsOnly && !won.length && <Empty icon={<BadgeDollarSign />} title="No campaigns yet" text="Accept a direct bid or apply for an open offer to get started." action={<Button onClick={() => setParams({})}>Browse offers</Button>} />}
          {!campaignsOnly && bids.length > 0 && <section>
            <h2 className="flex items-center gap-2 text-xl font-bold"><Crown size={20} className="text-leaf" /> Bids for you</h2>
            <p className="mt-1 text-sm text-paper/55">Brands bid for premium artists. Highest first; accept the one that suits you.</p>
            <div className={GRID}>{bids.map((o) => <ArtistOffer key={o.offerId} offer={o} onChange={load} />)}</div>
          </section>}
          {!campaignsOnly && <section>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">Open offers <span className="ml-1 text-base font-semibold text-paper/40">{open.length}</span></h2>
                <p className="mt-1 text-sm text-paper/55">Apply with one of your songs. The brand approves or declines.</p>
              </div>
              {open.length > 1 && <label className="flex items-center gap-2 text-sm text-paper/55"><ArrowUpDown size={15} aria-hidden />
                <Select label="Sort offers" value={sort} onChange={(v) => setSort(v as Sort)} className="w-48">{Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></label>}
            </div>
            {open.length ? <div className={GRID}>{open.map((o) => <ArtistOffer key={o.offerId} offer={o} onChange={load} />)}</div>
              : <div className="mt-4"><Empty icon={<BadgeDollarSign />} title="No open offers right now" text="When a brand posts an offer, it shows up here." /></div>}
          </section>}
        </>}
      </div>
    </div>
  );
}

// Multi-line terms (one rule per line) read as a list; a single line stays plain text.
function Lines({ text }: { text: string }) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) return <>{text}</>;
  return <ul className="list-disc space-y-0.5 ps-4 marker:text-paper/30">{lines.map((l) => <li key={l}>{l}</li>)}</ul>;
}

// Budget, number of videos and the deadline: what artists compare offers on.
function KeyFacts({ o }: { o: Offer }) {
  const d = o.details ?? {};
  const left = d.deadline ? daysLeft(d.deadline) : null;
  return (
    <div className="mt-4 grid grid-cols-3 divide-x divide-white/[0.06] rounded-xl bg-white/[0.04] py-2.5 text-center">
      <div className="px-2"><p className="text-[11px] text-paper/45">Budget</p><p className="truncate font-bold tabular-nums">{money(o)}</p></div>
      <div className="px-2"><p className="flex items-center justify-center gap-1 text-[11px] text-paper/45"><Clapperboard size={11} aria-hidden /> Videos</p><p className="font-bold tabular-nums">{d.deliverables ?? "–"}</p></div>
      <div className="px-2"><p className="flex items-center justify-center gap-1 text-[11px] text-paper/45"><CalendarClock size={11} aria-hidden /> Due</p>
        <p className={`font-bold ${left !== null && left <= 7 ? "text-[#f0b36a]" : ""}`} title={left !== null ? `${Math.max(left, 0)} days left` : undefined}>{d.deadline ? day(d.deadline) : "Flexible"}</p></div>
    </div>
  );
}

function TermsDisclosure({ o }: { o: Offer }) {
  const d = o.details ?? {};
  if (!d.usage && !d.dos && !d.donts && !d.notes) return null;
  return (
    <details className="group mt-3 text-xs" open={o.acceptedByMe || undefined}>
      <summary className="flex cursor-pointer list-none items-center gap-1 font-semibold text-paper/60 hover:text-paper [&::-webkit-details-marker]:hidden">
        <ChevronDown size={14} className="transition group-open:rotate-180" aria-hidden /> Terms
      </summary>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
        {d.usage && <><dt className="text-paper/45">Usage</dt><dd><Lines text={d.usage} /></dd></>}
        {d.dos && <><dt className="text-paper/45">Do</dt><dd><Lines text={d.dos} /></dd></>}
        {d.donts && <><dt className="text-paper/45">Don't</dt><dd><Lines text={d.donts} /></dd></>}
        {d.notes && <><dt className="text-paper/45">Notes</dt><dd><Lines text={d.notes} /></dd></>}
      </dl>
    </details>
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

// The brand-side person an artist talks to: their photo, or initials on a colour picked from the name.
function Avatar({ c, size = 20 }: { c: Contact; size?: number }) {
  const [broken, setBroken] = useState(false);
  const initials = c.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const hue = [...c.name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
  return c.picture && !broken
    ? <img src={c.picture} alt="" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="shrink-0 rounded-full object-cover ring-1 ring-white/10" style={{ width: size, height: size }} />
    : <span aria-hidden className="grid shrink-0 place-items-center rounded-full font-bold text-[#1e1f1c]" style={{ width: size, height: size, fontSize: size * 0.42, background: `hsl(${hue} 55% 72%)` }}>{initials}</span>;
}

function OfferHead({ o, compact }: { o: Offer; compact?: boolean }) {
  // Artist cards lead with a large product photo; without one (or in the brand's list), a small tile beside the text.
  const hero = compact && !!o.deal.image;
  return (
    <div className={hero ? "flex flex-col gap-3" : "flex gap-4"}>
      {hero && <div className="-mx-4 -mt-4 aspect-[4/3] overflow-hidden rounded-t-2xl bg-[#f2f2f0]"><img src={o.deal.image} alt={o.deal.product} loading="lazy" className="h-full w-full object-cover" /></div>}
      <div className={`${hero ? "hidden" : "grid"} ${compact ? "size-14" : "size-28"} shrink-0 place-items-center overflow-hidden rounded-xl bg-[#fff] text-[#1e1f1c] ring-1 ring-black/[0.06]`}>
        {o.deal.image ? <img src={o.deal.image} alt="" className="h-full w-full object-contain" /> : <span className={`px-1 text-center font-bold leading-tight break-words ${compact ? "text-[9px]" : "text-xs"}`}>{o.deal.brand}</span>}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-paper/50">{o.deal.brand}{o.bid ? " · bid" : ""}</p>
          {!o.mine && o.brandContact && <span className="flex min-w-0 items-center gap-1.5 text-xs text-paper/70" title={`You'll talk to ${o.brandContact.name}${o.brandContact.role ? `, ${o.brandContact.role}` : ""} at ${o.deal.brand}`}>
            <span aria-hidden className="text-paper/25">·</span><Avatar c={o.brandContact} /><span className="truncate">{o.brandContact.name}</span></span>}
        </div>
        <p className="font-bold leading-tight">{o.deal.product}</p>
        {o.deal.brief && <p className={`mt-1 text-sm text-paper/65 ${compact ? "line-clamp-2" : ""}`} title={compact ? o.deal.brief : undefined}>{o.deal.brief}</p>}
      </div>
    </div>
  );
}

function ArtistOffer({ offer: o, onChange, group }: { offer: Offer; onChange(): void; group?: ArtistProfile }) {
  const { songs, markets, footage, setPlanId, refresh } = useStudio();
  const go = useNavigate();
  const [picked, setPick] = useState("");
  const songId = songs.some((s) => s.songId === picked) ? picked : songs[0]?.songId ?? "";
  const [applying, setApplying] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function apply() {
    setBusy(true); setError("");
    try {
      // The artist picks a song; the campaign plan behind the application is made here, sized to the offer.
      // A fresh plan per application: a plan can back only one accepted offer.
      const market = "RO" in markets ? "RO" : Object.keys(markets)[0] ?? "RO";
      const posts = Math.min(10, Math.max(1, o.details?.deliverables ?? 5));
      const plan = await api<{ planId: string }>("/plan", { method: "POST", body: JSON.stringify({ songId, markets: [market], postsPerMarket: posts, brief: { ...defaultBrief(), background: footage ? "footage" : "clips" } }) });
      await api<{ result: string }>(`/offers/${o.offerId}/apply`, { method: "POST", body: JSON.stringify({ planId: plan.planId, note }) });
      await refresh();
      onChange();
    }
    catch (e) { setError((e as Error).message); }
    setBusy(false);
  }
  const app = o.myApplication;
  const who = o.brandContact?.name ?? "the brand";
  const ask = <MessageButton offerId={o.offerId} artistId="me" label={o.acceptedByMe ? `Message ${who.split(" ")[0]}` : app ? `Message ${who}` : `Ask ${who} a question`} iconOnly={!o.acceptedByMe} />;
  return (
    <article className={`flex h-full flex-col rounded-2xl bg-ink p-4 ring-1 ${o.bid && !o.acceptedByMe ? "ring-leaf/35" : "ring-white/[0.06]"}`}>
      <OfferHead o={o} compact />
      <KeyFacts o={o} />
      <TermsDisclosure o={o} />
      <div className="mt-auto pt-4">
        <div className="border-t border-white/[0.06] pt-3">
        {o.acceptedByMe ? (
          <div className="space-y-3">
            <CampaignStatus o={o} group={group} />
            <div className="grid grid-cols-2 gap-2">
              {o.planId && <>
                <Button className="col-span-2" onClick={() => { setPlanId(o.planId ?? undefined); go("/videos?start=1"); }}><Sparkles size={16} /> Start generating with AI</Button>
                <Button variant="soft" onClick={() => { setPlanId(o.planId ?? undefined); go("/calendar"); }}>Schedule posts</Button>
              </>}
              {o.invoice && <Button variant="soft" onClick={() => downloadInvoice(o.offerId)}><FileText size={15} /> Invoice</Button>}
              {ask}
            </div>
          </div>
        ) : app && !o.bid ? (
          <div className="flex items-center justify-between gap-2"><p className="text-sm">{app.status === "pending" ? <span className="text-paper/70">Applied · waiting for the brand</span> : app.status === "approved" ? <span className="text-leaf">Approved</span> : <span className="text-paper/50">Declined</span>}</p>{ask}</div>
        ) : !songs.length ? (
          <div className="flex gap-2"><Button variant="soft" className="flex-1" onClick={() => go("/songs")}>Add a released song</Button>{ask}</div>
        ) : applying ? (
          <div className="space-y-2">
            <Select label="Song" value={songId} onChange={setPick} className="w-full">{songs.map((s) => <option key={s.songId} value={s.songId}>{s.title ?? "Untitled"}{s.artist ? ` · ${s.artist}` : ""}</option>)}</Select>
            {!o.bid && <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="A note to the brand (optional)" className={FIELD} />}
            <div className="flex gap-2">
              <Button onClick={apply} disabled={busy || !songId} className="flex-1">{busy ? <><Spinner /> Preparing…</> : o.bid ? "Accept bid" : "Send application"}</Button>
              <Button variant="ghost" onClick={() => setApplying(false)} disabled={busy}>Cancel</Button>
            </div>
            {busy && <p className="text-xs text-paper/55">Planning the videos for this offer. This takes a few seconds.</p>}
          </div>
        ) : (
          <div className="flex gap-2">
            <Button onClick={() => setApplying(true)} className="flex-1">{o.bid ? "Accept this bid" : "Apply"}</Button>
            {ask}
          </div>
        )}
        {error && <p className="mt-2 text-xs text-[#f0a3ad]">{error}</p>}
        </div>
      </div>
    </article>
  );
}

// Opens the inbox on this offer's conversation with one artist ("me" = the signed-in artist).
function MessageButton({ offerId, artistId, label = "Message", iconOnly }: { offerId: string; artistId: string; label?: string; iconOnly?: boolean }) {
  const go = useNavigate();
  return <Button variant="soft" aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined} className={iconOnly ? "px-3" : ""}
    onClick={() => go(`/messages?offer=${offerId}&artist=${encodeURIComponent(artistId)}`)}><MessageCircle size={14} />{!iconOnly && ` ${label}`}</Button>;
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
      <KeyFacts o={o} /><TermsDisclosure o={o} />
      {o.applications.length > 0 && (
        <ul className="mt-3 space-y-2 border-t border-white/[0.06] pt-3">
          {o.applications.map((a) => (
            <li key={a.applicationId} className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold">{a.artistName}</span>
              {a.songTitle && <span className="text-paper/55">with “{a.songTitle}”</span>}
              {<ArtistEvidenceView evidence={a.evidence} />}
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

const newDraft = () => ({ deal: emptyDeal(), d: { deliverables: 3, deadline: "", dos: "", donts: "", usage: "Organic posts on the artist's TikTok, Instagram and YouTube for 30 days", notes: "", contactName: "", contactRole: "" }, amount: "", currency: "EUR", target: "" });
function PostOffer({ onPosted, accountId }: { onPosted(): void; accountId: string }) {
  const storageKey = `earcut.offer-draft.${accountId}`;
  const [draft, setDraft] = useState(() => {
    try { const saved = JSON.parse(sessionStorage.getItem(storageKey) || "null"); return saved ? { ...newDraft(), ...saved, deal: { ...emptyDeal(), ...saved.deal }, d: { ...newDraft().d, ...saved.d } } as ReturnType<typeof newDraft> : newDraft(); } catch { return newDraft(); }
  });
  const { deal, d, amount, currency, target } = draft;
  const setDeal = (deal: Deal) => setDraft((v) => ({ ...v, deal }));
  const setD = (d: typeof draft.d) => setDraft((v) => ({ ...v, d }));
  const setAmount = (amount: string) => setDraft((v) => ({ ...v, amount }));
  const setCurrency = (currency: string) => setDraft((v) => ({ ...v, currency }));
  const setTarget = (target: string) => setDraft((v) => ({ ...v, target }));
  const [storageError, setStorageError] = useState(false);
  useEffect(() => { try { sessionStorage.setItem(storageKey, JSON.stringify(draft)); setStorageError(false); } catch { setStorageError(true); } }, [draft, storageKey]);
  const amountError = budgetError(amount), dateError = deadlineError(d.deadline);
  const [premium, setPremium] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => { api<{ artists: { id: string; name: string }[] }>("/artists/premium").then((r) => setPremium(r.artists)).catch(() => {}); }, []);
  async function post() {
    if (!dealReady(deal) || amountError || dateError || d.deliverables < 1 || d.deliverables > 50 || !Number.isInteger(d.deliverables)) return;
    setBusy(true); setMsg("");
    try {
      await api("/offers", { method: "POST", body: JSON.stringify({ deal, details: d, amount: amount || undefined, currency, targetUser: target || undefined }) });
      setDraft(newDraft()); setMsg(target ? "Bid sent." : "Posted. Artists can apply now."); onPosted();
    } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  }
  const set = (p: Partial<typeof d>) => setD({ ...d, ...p });
  return (
    <div className="mt-4 space-y-4 rounded-2xl bg-ink p-4 ring-1 ring-white/[0.06]">
      <p role="status" className="text-xs text-paper/60">{storageError ? "Draft could not be saved in this browser. Keep this page open." : "Draft saved in this tab for your account."}</p>
      <DealForm value={deal} onChange={setDeal} />
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="text-xs text-paper/55">Videos<input type="number" min={1} max={50} value={d.deliverables} onChange={(e) => set({ deliverables: Number(e.target.value) || 1 })} className={`${FIELD} mt-1`} /></label>
        <label className="text-xs text-paper/55">Deadline<input type="date" aria-label="Deadline" min={today()} aria-invalid={!!dateError} aria-describedby={dateError ? "deadline-error" : undefined} value={d.deadline} onChange={(e) => set({ deadline: e.target.value })} className={`${FIELD} mt-1 [color-scheme:dark]`} />{dateError && <span id="deadline-error" role="alert" className="block text-[#f0a3ad]">{dateError}</span>}</label>
        <label className="text-xs text-paper/55">Budget<input aria-label="Budget" inputMode="decimal" value={amount} aria-invalid={!!amountError} aria-describedby={amountError ? "budget-error" : undefined} onChange={(e) => setAmount(e.target.value)} placeholder="1500" className={`${FIELD} mt-1`} />{amountError && <span id="budget-error" role="alert" className="block text-[#f0a3ad]">{amountError}</span>}</label>
        <label className="text-xs text-paper/55">Currency<select value={currency} onChange={(e) => setCurrency(e.target.value)} className={`${FIELD} mt-1`}>{["EUR", "RON", "USD"].map((c) => <option key={c}>{c}</option>)}</select></label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs text-paper/55">Do<textarea rows={4} value={d.dos} onChange={(e) => set({ dos: e.target.value })} maxLength={600} placeholder={"One rule per line, e.g.\nProduct visible in the first 3 seconds\nTag us and use #ad"} className={`${FIELD} mt-1 py-2`} /></label>
        <label className="text-xs text-paper/55">Don't<textarea rows={4} value={d.donts} onChange={(e) => set({ donts: e.target.value })} maxLength={600} placeholder={"One rule per line, e.g.\nNo competitor brands in shot\nNo health claims"} className={`${FIELD} mt-1 py-2`} /></label>
        <label className="text-xs text-paper/55">Usage rights<input value={d.usage} onChange={(e) => set({ usage: e.target.value })} maxLength={200} className={`${FIELD} mt-1`} /></label>
        <label className="text-xs text-paper/55">Contact person<input value={d.contactName} onChange={(e) => set({ contactName: e.target.value })} maxLength={80} placeholder="Your name, shown to artists" className={`${FIELD} mt-1`} /></label>
        <label className="text-xs text-paper/55">Their role<input value={d.contactRole} onChange={(e) => set({ contactRole: e.target.value })} maxLength={80} placeholder="Brand manager" className={`${FIELD} mt-1`} /></label>
        <label className="text-xs text-paper/55">Notes<input value={d.notes} onChange={(e) => set({ notes: e.target.value })} maxLength={1000} placeholder="Approval by our team before posting" className={`${FIELD} mt-1`} /></label>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-0 flex-1 text-xs text-paper/55">Send to
          <select value={target} onChange={(e) => setTarget(e.target.value)} className={`${FIELD} mt-1`}>
            <option value="">All artists (open offer)</option>
            {premium.map((a) => <option key={a.id} value={a.id}>Bid to premium artist: {a.name}</option>)}
          </select></label>
        <Button onClick={post} disabled={busy || !dealReady(deal) || !!amountError || !!dateError || !Number.isInteger(d.deliverables) || d.deliverables < 1 || d.deliverables > 50}>{busy ? <Spinner /> : null} {target ? "Send bid" : "Post offer"}</Button>
      </div>
      {msg && <p className="text-sm text-paper/60">{msg}</p>}
    </div>
  );
}

function ArtistEvidenceView({ evidence: e }: { evidence?: ArtistEvidence }) {
  return <details className="w-full rounded-xl bg-white/[0.03] p-3 text-xs">
    <summary className="cursor-pointer font-semibold text-paper/80">Artist and song details</summary>
    <div className="mt-2 space-y-2 text-paper/65">
      {e?.bio && <p>{e.bio}</p>}
      <p>Genre: {e?.genre || "Not provided"}</p>
      <p>Audience: {e?.audience || "Not provided"}</p>
      {e?.markets?.length ? <p>Campaign markets: {e.markets.join(", ")}</p> : null}
      <p>Verified reach and engagement: not connected. Ask the artist for current figures.</p>
      {e?.site && /^https?:\/\//i.test(e.site) && <a className="block underline" href={e.site} target="_blank" rel="noreferrer">Artist website</a>}
      {e?.socials && <p className="whitespace-pre-line break-words">Official profiles: {e.socials}</p>}
      {e?.audioUrl ? <audio controls preload="none" src={e.audioUrl} aria-label="Application song preview" className="w-full" /> : <p>Song preview unavailable.</p>}
    </div>
  </details>;
}
