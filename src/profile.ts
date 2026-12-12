import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

// Onboarding profile, one per role (earcut-be/src/profile.ts holds the rules).
export type Discipline = "musician" | "dj" | "filmmaker" | "dancer" | "photographer" | "other";
export type Member = { name: string; role: string; share: number };
export type ArtistProfile = {
  discipline: Discipline; kind: "solo" | "group"; name: string; members: Member[]; payee: string; authorized: boolean;
  site: string; portfolio: string; socials: { instagram?: string; tiktok?: string; youtube?: string }; onboarded: boolean;
};
export type BrandProfile = {
  company: string; website: string; category: string; billingName: string; billingAddress: string; vatId: string; contactEmail: string; onboarded: boolean;
};
export type Profiles = { role: "artist" | "brand"; artist?: ArtistProfile; brand?: BrandProfile };

export const DISCIPLINES: { id: Discipline; label: string; hint: string }[] = [
  { id: "musician", label: "Musician or singer", hint: "Released songs" },
  { id: "dj", label: "DJ or producer", hint: "Tracks and mixes" },
  { id: "filmmaker", label: "Filmmaker", hint: "Short films, music videos" },
  { id: "dancer", label: "Dancer or creator", hint: "Choreo, short videos" },
  { id: "photographer", label: "Photographer", hint: "Visual stories" },
  { id: "other", label: "Something else", hint: "Tell brands in your bio" },
];
export const isMusic = (d?: Discipline) => d === "musician" || d === "dj";

export const emptyArtist = (): ArtistProfile => ({ discipline: "musician", kind: "solo", name: "", members: [], payee: "", authorized: false, site: "", portfolio: "", socials: {}, onboarded: false });
export const emptyBrand = (): BrandProfile => ({ company: "", website: "", category: "", billingName: "", billingAddress: "", vatId: "", contactEmail: "", onboarded: false });

export function useProfile() {
  const [profiles, setProfiles] = useState<Profiles | null>(null);
  const reload = useCallback(() => api<Profiles>("/profile").then(setProfiles, () => setProfiles({ role: "artist" })), []);
  useEffect(() => { reload(); }, [reload]);
  return { profiles, reload };
}

export const saveProfile = <T,>(role: "artist" | "brand", value: T) =>
  api<{ profile: T }>(`/profile/${role}`, { method: "PUT", body: JSON.stringify(value) }).then((r) => r.profile);

// Split 100% evenly in whole numbers; the remainder goes to the first members.
export function evenShares(n: number) {
  const base = Math.floor(100 / n), extra = 100 - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}
