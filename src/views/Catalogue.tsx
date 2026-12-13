import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { Button, Select } from "../ui";
import { useProfile } from "../profile";
import { useStudio } from "../store";

type Track = {id:string; artist:string; title:string; bpm?:number; audio?:string; tags?:string; terms?:string; mine?:boolean; listed?:boolean};
type Inbox = {partner:boolean;provider:boolean;tracks:Track[];offers:{id:string;brand:string;product:string}[];
  requests:(Track & {state:string; incoming:boolean; product:string; brand:string; usage:string})[]};
const input="w-full min-h-11 rounded-xl border border-white/15 bg-ink p-3 text-sm";
export default function Catalogue(){
  const {profiles}=useProfile();
  const {songs}=useStudio();
  const [data,setData]=useState<Inbox>();
  const [query,setQuery]=useState("");
  const [hits,setHits]=useState<Track[]>([]);
  const [source,setSource]=useState("artist");
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [offer,setOffer]=useState("");
  const [usage,setUsage]=useState("Private concept");
  const [searched,setSearched]=useState(false);
  const artist=profiles?.artist?.name || songs[0]?.artist || "";
  const started=useRef(false);
  const [artistQuery,setArtistQuery]=useState("");
  useEffect(()=>{
    if(!artist || started.current || profiles?.role!=="artist" || artist.length<2) return;
    const timer=setTimeout(()=>{
      if(started.current)return;
      started.current=true;
      setArtistQuery(artist);
      setQuery(artist);
      void search(artist,"artist");
    },350);
    return ()=>clearTimeout(timer);
  },[artist,profiles?.role]);
  async function refresh(){setData(await api<Inbox>("/catalogue"))}
  useEffect(()=>{refresh().catch(e=>setNotice(e.message))},[]);
  async function search(q:string,mode:string){
    started.current=true;setBusy(true);setNotice("");setHits([]);setSearched(false);
    try{
      const result=await api<{tracks:Track[]}>("/catalogue/search?"+new URLSearchParams({source:mode,q}));
      setHits(result.tracks);setSearched(true)
    }catch(e){setNotice((e as Error).message)}finally{setBusy(false)}
  }
  async function mutate(path:string,body:unknown,method="POST"){
    setBusy(true);setNotice("");
    try{
      const r=await api<{added?:number}>("/catalogue"+path,{method,body:JSON.stringify(body)});
      await refresh();setNotice(r.added===undefined?"Updated.":r.added+" new listings added.")
    }catch(e){setNotice((e as Error).message)}finally{setBusy(false)}
  }
  const local=data?.tracks.filter(t=>[t.artist,t.title,t.bpm,t.tags].join(" ").toLowerCase().includes(query.toLowerCase().trim()));
  return <section className="h-full overflow-y-auto p-4 sm:p-8">
    <div className="mx-auto max-w-3xl space-y-6">
      <header><h2 className="text-2xl font-semibold">Music catalogue</h2>
        <p className="mt-1 text-sm text-paper/70">Find a recording or request campaign terms. No upload needed.</p></header>
      <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void search(query,source)}}>
        <fieldset disabled={busy} className="min-w-0"><Select value={source} label="Search catalogue" onChange={s=>{started.current=true;setSource(s);setHits([]);setSearched(false)}}>
          <option value="artist">Artist releases</option><option value="recording">All recordings</option>
          <option value="licensed" disabled={!data?.provider}>Licensed previews{!data?.provider?" · Offline":""}</option>
        </Select></fieldset>
        <input type="search" aria-label="Search music" placeholder={source==="artist"?"Artist name":"Song, artist or keyword"} minLength={2} required maxLength={100} className={input+" min-w-36 flex-1"} value={query} disabled={busy} onChange={e=>{started.current=true;setQuery(e.target.value);setHits([]);setSearched(false)}}/>
        <Button disabled={busy}>{busy?"Working…":"Search"}</Button>
      </form>
      {artist && (artistQuery!==query||source!=="artist") && <Button variant="soft" disabled={busy} onClick={()=>{setSource("artist");setQuery(artist);void search(artist,"artist")}}>Find releases by {artist}</Button>}
      {notice && <p role="status" className="text-sm text-leaf">{notice}</p>}
      {searched && <div className="divide-y divide-white/10"><p className="pb-2 text-xs text-paper/70">{source==="licensed"?"The Rights Foundry · Listening only. Sync requires a separate license.":"MusicBrainz · Recording metadata only"}</p>
        {!hits.length&&<p className="py-3">No recordings found.</p>}
        {hits.map(t=><div key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><strong>{t.title}</strong><p className="text-sm text-paper/70">{t.artist} {t.bpm&&" · "+t.bpm+" BPM"}</p></div>
          {source==="licensed"?t.audio&&<audio controls preload="none" src={t.audio} className="max-w-full" onPlay={e=>document.querySelectorAll("audio").forEach(a=>{if(a!==e.currentTarget)a.pause()})}/>:<a className="text-sm text-leaf" target="_blank" rel="noopener" href={"https://musicbrainz.org/recording/"+t.id}>Recording ↗</a>}</div>)}</div>}
      {data && <>
        <div className="space-y-3"><h3 className="text-lg font-semibold">Partner catalogue</h3>
          <p className="text-sm text-paper/70">Filter by artist, title, mood or BPM above. Partner approval records intent only. Confirm the master and composition licenses before syncing or exporting.</p>
          {data.offers.length>0&&<div className="flex flex-wrap gap-2">
            <Select value={offer} label="Campaign" onChange={setOffer}><option value="">Choose campaign</option>{data.offers.map(o=><option key={o.id} value={o.id}>{o.brand} · {o.product}</option>)}</Select>
            <Select value={usage} label="Usage" onChange={setUsage}>{["Private concept","Organic post","Paid ad"].map(v=><option key={v}>{v}</option>)}</Select>
          </div>}
          {!local?.length && <p className="text-sm text-paper/70">{data.tracks.length?"No matching partner tracks.":"No partner tracks listed yet."}</p>}
          {local?.map(t=><article key={t.id} className="space-y-2 border-t border-white/10 py-3"><strong>{t.title} · {t.artist}</strong>
            <p className="text-sm">{t.tags} {t.bpm&&"· "+t.bpm+" BPM"}</p><p className="text-sm text-paper/70">{t.terms}</p>
            {t.mine?data.partner&&<Button disabled={busy} variant="soft" onClick={()=>mutate("/tracks/"+t.id,{listed:!t.listed},"PATCH")}>{t.listed?"Unlist":"List track"}</Button>:
              data.offers.length>0&&<Button disabled={!offer||busy} onClick={()=>mutate("/requests",{offer,usage,track:t.id})}>Request terms</Button>}</article>)}
        </div>
        <div><h3 className="text-lg font-semibold">Campaign requests</h3>
          {!data.requests.length&&<p className="mt-2 text-sm text-paper/70">No requests yet.</p>}
          {data.requests.map(r=><article key={r.id} className="space-y-2 border-b border-white/10 py-4">
            <strong>{r.brand} · {r.product}</strong><p>{r.artist} · {r.title}</p>
            <p className="text-sm">{r.usage} · {r.terms}</p><p className="text-leaf">{r.state}</p>
            {r.incoming&&r.state==="pending"&&<div className="flex gap-3">{["approved","declined"].map(state=><Button key={state} variant={state==="approved"?"primary":"soft"} disabled={busy} onClick={()=>mutate("/requests/"+r.id,{state},"PATCH")}>{state==="approved"?"Approve terms":"Decline"}</Button>)}</div>}
          </article>)}
        </div>
        {data.partner&&<form className="space-y-3" onSubmit={e=>{
          e.preventDefault();const form=new FormData(e.currentTarget);
          try{void mutate("/tracks",{confirmed:form.has("authority"),tracks:JSON.parse(String(form.get("tracks")))})}
          catch{setNotice("Provide a JSON array of tracks.")}
        }}><h3 className="font-semibold">Label catalogue import</h3>
          <textarea className={input} name="tracks" required rows={5} aria-label="Track metadata JSON" placeholder='[{"reference":"ISRC or internal ID","title":"Title","artist":"Artist","tags":"Runway, electronic","bpm":124,"terms":"Fee, territory, duration, channels"}]'/>
          <label className="block text-sm"><input required name="authority" type="checkbox"/> I represent the listed recordings and may negotiate these terms.</label>
          <Button disabled={busy}>Import up to 100 tracks</Button>
        </form>}
      </>}
    </div>
  </section>
}
