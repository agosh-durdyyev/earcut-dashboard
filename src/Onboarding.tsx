import { useEffect, useState } from "react";
import { Check, Plus, Trash2, X } from "lucide-react";
import { useNavigate } from "react-router";
import { api } from "./api";
import { useStudio } from "./store";
import { Button, Spinner } from "./ui";
import { UploadForm } from "./views/Songs";
import {
  DISCIPLINES, emptyArtist, emptyBrand, evenShares, isMusic, saveProfile, useProfile,
  type ArtistProfile, type BrandProfile, type Member,
} from "./profile";

// First run, one flow per role. Artists: what they make, solo or group (members and payout split), then a released
// song (music) or a waitlist note (other disciplines). Brands: company, billing for invoices, then the first offer.
// mode "edit" reopens the profile steps from the rail.
const FIELD = "min-h-11 w-full rounded-xl border border-white/10 bg-ink px-3 text-base";
const SMALL = "min-h-10 w-full rounded-xl border border-white/10 bg-ink px-3 text-sm";
const dismissKey = (role: string) => `earcut.onboarded.${role}`;

export function Onboarding({ role, mode = "first", onClose }: { role: "artist" | "brand"; mode?: "first" | "edit"; onClose?(): void }) {
  const { profiles, reload } = useProfile();
  const [dismissed, setDismissed] = useState(() => { try { return mode === "first" && !!localStorage.getItem(dismissKey(role)); } catch { return false; } });
  if (!profiles || dismissed) return null;
  if (mode === "first" && profiles[role]?.onboarded) return null;
  const close = () => {
    if (mode === "first") { try { localStorage.setItem(dismissKey(role), "1"); } catch { /* ignore */ } setDismissed(true); }
    reload(); onClose?.();
  };
  return (
    <div onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); close(); } }} role="dialog" aria-modal aria-label={mode === "edit" ? "Edit profile" : "Welcome to Earcut"} className="fixed inset-0 z-30 grid place-items-center bg-black/70 p-4">
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-panel p-6 shadow-2xl ring-1 ring-white/10 sm:p-8">
        {role === "artist"
          ? <ArtistFlow initial={{ ...emptyArtist(), ...profiles.artist }} edit={mode === "edit"} onClose={close} />
          : <BrandFlow initial={{ ...emptyBrand(), ...profiles.brand }} edit={mode === "edit"} onClose={close} />}
      </div>
    </div>
  );
}

function Header({ steps, step, onClose, edit }: { steps: string[]; step: number; onClose(): void; edit: boolean }) {
  return (
    <div className="mb-6 flex items-center gap-2">
      <ol className="flex flex-1 items-center gap-2 text-sm">
        {steps.map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            {i > 0 && <span className="h-px w-6 bg-white/15" aria-hidden />}
            <span className={`grid size-7 place-items-center rounded-full text-xs font-bold ${i < step ? "bg-leaf text-ink" : i === step ? "bg-sel text-on-sel" : "bg-white/10 text-paper/60"}`}>{i < step ? <Check size={14} strokeWidth={3} /> : i + 1}</span>
            <span className={`hidden sm:inline ${i === step ? "font-semibold" : "text-paper/55"}`}>{s}</span>
          </li>
        ))}
      </ol>
      <button onClick={onClose} aria-label={edit ? "Close" : "Skip the welcome"} className="grid size-9 place-items-center rounded-lg text-paper/60 hover:bg-white/[0.06] hover:text-paper"><X size={18} /></button>
    </div>
  );
}

const Field = ({ label, children }: { label: string; children: React.ReactNode }) =>
  <label className="block"><span className="mb-1.5 block text-xs font-medium text-paper/50">{label}</span>{children}</label>;

function ArtistFlow({ initial, edit, onClose }: { initial: ArtistProfile; edit: boolean; onClose(): void }) {
  const { songs, refresh, setSongId } = useStudio();
  const navigate = useNavigate();
  const [p, setP] = useState(initial);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reading, setReading] = useState<"" | "reading" | "done" | "failed">("");
  const music = isMusic(p.discipline);
  const group = p.kind === "group";
  const steps = edit ? ["What you make", "Profile"] : ["What you make", "Profile", music ? "Released song" : "You're in"];
  const set = (patch: Partial<ArtistProfile>) => setP((v) => ({ ...v, ...patch }));

  // Going from solo to group starts with you plus one empty row, split evenly.
  useEffect(() => {
    if (group && p.members.length === 0) set({ members: [{ name: "", role: "", share: 50 }, { name: "", role: "", share: 50 }] });
  }, [group]); // eslint-disable-line react-hooks/exhaustive-deps

  const setMember = (i: number, patch: Partial<Member>) => set({ members: p.members.map((m, j) => (j === i ? { ...m, ...patch } : m)) });
  const resplit = (members: Member[]) => { const s = evenShares(members.length || 1); return members.map((m, i) => ({ ...m, share: s[i] })); };
  const total = p.members.reduce((s, m) => s + (Number(m.share) || 0), 0);

  async function saveDetails(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (group && p.members.some((m) => !m.name.trim())) return setError("Give every member a name, or remove the empty row.");
    if (group && Math.round(total) !== 100) return setError(`Shares add up to ${total}%. Make them 100%.`);
    if (group && !p.authorized) return setError("Confirm you can accept deals for the group.");
    setSaving(true);
    try {
      const members = group ? p.members.map((m) => ({ ...m, share: Number(m.share) || 0 })) : [];
      await saveProfile("artist", { ...p, members, payee: group ? p.payee : "", onboarded: true });
    } catch (err) { setSaving(false); return setError((err as Error).message); }
    setSaving(false);
    if (music && p.name.trim() && p.site.trim()) readSite();
    if (edit || (music && songs.length > 0)) return onClose();
    setStep(2);
  }

  // Music acts: read the website into a brand kit while they add a song (same as before onboarding split by role).
  function readSite() {
    const url = /^https?:\/\//i.test(p.site.trim()) ? p.site.trim() : `https://${p.site.trim()}`;
    setReading("reading");
    const source = { artist: p.name.trim(), sourceUrl: url };
    api<Record<string, unknown>>("/brand-kits/analyze", { method: "POST", body: JSON.stringify(source) })
      .then((draft) => {
        const links = Object.values(p.socials).map((v) => (v ?? "").trim()).filter(Boolean);
        const details = { ...((draft.details as Record<string, string> | undefined) ?? {}) };
        if (links.length) details.socialLinks = [details.socialLinks, ...links].filter(Boolean).join("\n").slice(0, 800);
        return api("/brand-kits", { method: "POST", body: JSON.stringify({ ...draft, ...source, details }) });
      })
      .then(() => setReading("done"), () => setReading("failed"));
  }

  return (
    <>
      <Header steps={steps} step={step} onClose={onClose} edit={edit} />

      {step === 0 && (
        <div className="space-y-5">
          <div><h2 className="text-2xl font-bold">What do you make?</h2><p className="mt-1 text-sm text-paper/60">Brands look for different creators. Pick the one that fits you best.</p></div>
          <div className="grid gap-2 sm:grid-cols-3">
            {DISCIPLINES.map((d) => (
              <button key={d.id} type="button" onClick={() => set({ discipline: d.id })} aria-pressed={p.discipline === d.id}
                className={`rounded-2xl p-3 text-left ring-1 transition ${p.discipline === d.id ? "bg-leaf/15 ring-leaf" : "bg-ink ring-white/10 hover:ring-white/25"}`}>
                <span className="block text-sm font-semibold">{d.label}</span><span className="block text-xs text-paper/50">{d.hint}</span>
              </button>
            ))}
          </div>
          <div>
            <p className="mb-2 text-sm font-semibold">Are you solo or a group?</p>
            <div className="inline-flex rounded-xl bg-ink p-1 ring-1 ring-white/10">
              {(["solo", "group"] as const).map((k) => (
                <button key={k} type="button" onClick={() => set({ kind: k })} aria-pressed={p.kind === k}
                  className={`min-h-10 rounded-lg px-4 text-sm font-medium ${p.kind === k ? "bg-sel text-on-sel" : "text-paper/65 hover:text-paper"}`}>{k === "solo" ? "Solo" : music ? "Band or group" : "Group or crew"}</button>
              ))}
            </div>
          </div>
          {!music && <p className="rounded-xl bg-white/[0.04] p-3 text-sm text-paper/70">Earcut's campaigns are built around songs today. Set up your profile now and we'll let you know when brand offers for {DISCIPLINES.find((d) => d.id === p.discipline)?.label.toLowerCase()}s open.</p>}
          <div className="flex justify-end"><Button onClick={() => setStep(1)} className="min-h-11 px-6">Continue</Button></div>
        </div>
      )}

      {step === 1 && (
        <form onSubmit={saveDetails} className="space-y-5">
          <div><h2 className="text-2xl font-bold">{group ? (music ? "Your band" : "Your group") : "Your artist profile"}</h2>
            <p className="mt-1 text-sm text-paper/60">{group ? "Brands sign one deal with the whole group. Add who's in it and how the fee is shared." : "This name appears on your applications, deals and invoices."}</p></div>
          <Field label={group ? (music ? "Band name" : "Group name") : "Artist name"}>
            <input value={p.name} onChange={(e) => set({ name: e.target.value })} autoFocus required maxLength={120} placeholder={group ? "e.g. The Paper Lanterns" : "e.g. Mara Vey"} className={FIELD} />
          </Field>

          {group && (
            <div className="space-y-2">
              <div className="flex items-end justify-between gap-2">
                <p className="text-sm font-semibold">Members and fee split</p>
                <button type="button" onClick={() => set({ members: resplit(p.members) })} className="text-xs text-leaf hover:underline">Split evenly</button>
              </div>
              {p.members.map((m, i) => (
                <div key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1.3fr_1fr_88px_auto]">
                  <input value={m.name} onChange={(e) => setMember(i, { name: e.target.value })} placeholder={i === 0 ? "Your name" : "Member name"} aria-label={`Member ${i + 1} name`} className={`${SMALL} col-span-1`} />
                  <input value={m.role} onChange={(e) => setMember(i, { role: e.target.value })} placeholder={music ? "Vocals, guitar…" : "Director, editor…"} aria-label={`Member ${i + 1} role`} className={`${SMALL} order-3 col-span-2 sm:order-none sm:col-span-1`} />
                  <label className="relative order-4 sm:order-none"><span className="sr-only">Member {i + 1} share</span>
                    <input value={m.share} onChange={(e) => setMember(i, { share: Number(e.target.value.replace(/[^\d.]/g, "")) || 0 })} inputMode="decimal" className={`${SMALL} pr-7 text-right`} />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-paper/45">%</span></label>
                  <button type="button" onClick={() => set({ members: resplit(p.members.filter((_, j) => j !== i)) })} disabled={p.members.length <= 2} aria-label={`Remove member ${i + 1}`}
                    className="grid size-10 place-items-center rounded-lg text-paper/50 hover:bg-white/[0.06] hover:text-paper disabled:opacity-30"><Trash2 size={16} /></button>
                </div>
              ))}
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => set({ members: resplit([...p.members, { name: "", role: "", share: 0 }]) })} disabled={p.members.length >= 12}
                  className="inline-flex items-center gap-1.5 text-sm text-paper/70 hover:text-paper disabled:opacity-40"><Plus size={15} /> Add member</button>
                <span className={`text-xs ${Math.round(total) === 100 ? "text-paper/50" : "text-amber-400"}`}>Total {total}%</span>
              </div>
              <Field label="Brand payments go to">
                <select value={p.payee} onChange={(e) => set({ payee: e.target.value })} className={SMALL}>
                  <option value="">{p.name.trim() ? `${p.name.trim()} (band account or company)` : "The band's account or company"}</option>
                  {p.members.filter((m) => m.name.trim()).map((m) => <option key={m.name} value={m.name.trim()}>{m.name.trim()}</option>)}
                </select>
              </Field>
              <p className="text-xs text-paper/50">Brands pay one account. That person or company then pays each member their share. The split is shown on your invoices as a record; Earcut doesn't move the money.</p>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={p.authorized} onChange={(e) => set({ authorized: e.target.checked })} className="mt-1 size-4 accent-[#74A54D]" />
                <span>The other members agreed that I can accept brand deals for the group.</span></label>
            </div>
          )}

          {music ? (
            <>
              <Field label="Website or Linktree"><input value={p.site} onChange={(e) => set({ site: e.target.value })} inputMode="url" autoCapitalize="none" placeholder="paperlanterns.band or linktr.ee/…" className={FIELD} /></Field>
            </>
          ) : (
            <Field label="Portfolio or showreel link"><input value={p.portfolio} onChange={(e) => set({ portfolio: e.target.value })} inputMode="url" autoCapitalize="none" placeholder="vimeo.com/… or your site" className={FIELD} /></Field>
          )}
          <div className="grid gap-2 sm:grid-cols-3">
            {([["instagram", "Instagram", "instagram.com/…"], ["tiktok", "TikTok", "tiktok.com/@…"], ["youtube", "YouTube", "youtube.com/@…"]] as const).map(([k, label, ph]) => (
              <Field key={k} label={label}><input value={p.socials[k] ?? ""} onChange={(e) => set({ socials: { ...p.socials, [k]: e.target.value } })} inputMode="url" autoCapitalize="none" placeholder={ph} className={SMALL} /></Field>
            ))}
          </div>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => setStep(0)} className="text-sm text-paper/55 hover:text-paper">Back</button>
            <Button type="submit" disabled={saving} className="min-h-11 px-6">{saving ? <Spinner /> : edit ? "Save profile" : music ? "Add a released song" : "Finish"}</Button>
          </div>
        </form>
      )}

      {step === 2 && music && (
        <div className="space-y-4">
          <div><h2 className="text-2xl font-bold">Add a released song</h2>
            <p className="mt-1 text-sm text-paper/60">Upload the file, or paste a YouTube or SoundCloud link. Use a track {group ? "the band has" : "you have"} permission to pair with a brand's product.</p></div>
          {reading && <p className="text-xs text-paper/50">{reading === "reading" ? "Reading your website…" : reading === "done" ? "Website read and saved to your brand kit." : "We couldn't read the website."}</p>}
          <div className="-mx-4 sm:-mx-8"><UploadForm bare onDone={async (id) => { await refresh(); setSongId(id); onClose(); navigate("/deals"); }} /></div>
        </div>
      )}

      {step === 2 && !music && (
        <div className="space-y-4">
          <h2 className="text-2xl font-bold">You're on the list</h2>
          <p className="text-sm text-paper/65">Your profile is saved. Brand offers on Earcut are built around songs today; we'll tell you when campaigns for your kind of work open. Meanwhile you can look around the open offers.</p>
          <div className="flex justify-end"><Button onClick={() => { onClose(); navigate("/deals"); }} className="min-h-11 px-6">See open offers</Button></div>
        </div>
      )}
    </>
  );
}

function BrandFlow({ initial, edit, onClose }: { initial: BrandProfile; edit: boolean; onClose(): void }) {
  const navigate = useNavigate();
  const [p, setP] = useState(initial);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (patch: Partial<BrandProfile>) => setP((v) => ({ ...v, ...patch }));
  const steps = edit ? ["Company", "Billing"] : ["Company", "Billing", "First offer"];

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setError("");
    try { await saveProfile("brand", { ...p, billingName: p.billingName.trim() || p.company, onboarded: true }); }
    catch (err) { setSaving(false); return setError((err as Error).message); }
    setSaving(false);
    if (edit) onClose(); else setStep(2);
  }

  return (
    <>
      <Header steps={steps} step={step} onClose={onClose} edit={edit} />
      {step === 0 && (
        <form onSubmit={(e) => { e.preventDefault(); setStep(1); }} className="space-y-5">
          <div><h2 className="text-2xl font-bold">Tell artists who you are</h2><p className="mt-1 text-sm text-paper/60">Artists see this on every offer and bid you send.</p></div>
          <Field label="Brand or company name"><input value={p.company} onChange={(e) => set({ company: e.target.value })} autoFocus required maxLength={120} placeholder="e.g. Fizz & Co" className={FIELD} /></Field>
          <Field label="Website"><input value={p.website} onChange={(e) => set({ website: e.target.value })} inputMode="url" autoCapitalize="none" placeholder="fizzandco.com" className={FIELD} /></Field>
          <Field label="What do you sell?"><input value={p.category} onChange={(e) => set({ category: e.target.value })} maxLength={60} placeholder="Drinks, fashion, tech, events…" className={FIELD} /></Field>
          <div className="flex justify-end"><Button type="submit" className="min-h-11 px-6">Continue</Button></div>
        </form>
      )}
      {step === 1 && (
        <form onSubmit={save} className="space-y-5">
          <div><h2 className="text-2xl font-bold">Billing details</h2><p className="mt-1 text-sm text-paper/60">Used on the proforma invoices for your deals. You can fill this in later.</p></div>
          <Field label="Legal name"><input value={p.billingName} onChange={(e) => set({ billingName: e.target.value })} maxLength={160} placeholder={p.company ? `${p.company} Ltd` : "Company Ltd"} className={FIELD} /></Field>
          <Field label="Billing address"><textarea value={p.billingAddress} onChange={(e) => set({ billingAddress: e.target.value })} maxLength={300} rows={2} placeholder="Street, city, country" className={`${FIELD} py-2.5`} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="VAT or company number"><input value={p.vatId} onChange={(e) => set({ vatId: e.target.value })} maxLength={40} className={SMALL} /></Field>
            <Field label="Invoice email"><input type="email" value={p.contactEmail} onChange={(e) => set({ contactEmail: e.target.value })} maxLength={200} placeholder="finance@…" className={SMALL} /></Field>
          </div>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => setStep(0)} className="text-sm text-paper/55 hover:text-paper">Back</button>
            <Button type="submit" disabled={saving} className="min-h-11 px-6">{saving ? <Spinner /> : edit ? "Save profile" : "Continue"}</Button>
          </div>
        </form>
      )}
      {step === 2 && (
        <div className="space-y-4">
          <h2 className="text-2xl font-bold">Post your first offer</h2>
          <p className="text-sm text-paper/65">Describe the product, the budget and how many videos you want. Artists apply with a song, and you approve the one that fits. You can also send a direct bid to a premium artist.</p>
          <div className="flex justify-end"><Button onClick={() => { onClose(); navigate("/deals"); }} className="min-h-11 px-6">Write an offer</Button></div>
        </div>
      )}
    </>
  );
}
