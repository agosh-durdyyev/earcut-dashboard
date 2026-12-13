import { useEffect, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Sparkles } from "lucide-react";
import { api, type Plan, type Post } from "../api";

type Idea = { title: string; prompt: string; hook: string; caption: string };
type Result = { ideas: Idea[]; videos: number };
type Props = {
  plan: Plan;
  item: Post & { market: string; index: number };
  onChoose(idea: Idea): void;
  editing?: boolean;
};

export function CalendarIdeas(props: Props) {
  const { item, plan } = props;
  if (!plan.deal || item.status !== "draft") return null;
  return <Suggestions key={JSON.stringify([plan.planId, item.market, item.index, item.platform])} {...props} />;
}

function Suggestions({ plan, item, onChoose, editing }: Props) {
  const [result, setResult] = useState<Result>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [copied, setCopied] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [position, select] = useState(0);
  const { market, index, platform } = item;
  const { brand, product } = plan.deal!;
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api<Result>(`/plan/${plan.planId}/ideas`, {
        method: "POST", body: JSON.stringify({ market, index, platform }), signal: controller.signal,
      }).then(data => { if (!controller.signal.aborted) setResult(data); })
        .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [plan.planId, market, index, platform, attempt]);

  const { artist, title } = plan.song;
  const opening = item.template === "lyric_react"
    ? `Start on ${artist} reacting to a line from “${title}”. Cut to ${product} as that line ends.`
    : item.template === "reply_to_fan"
      ? `Film ${artist} answering a real question about “${title}”. Keep ${product} in the shot and let the track play after the answer.`
      : `Open on a close-up of ${product}. Pull back on the first beat of “${title}” to reveal ${artist} getting ready to perform.`;
  const idea = result?.ideas[position];
  const count = result?.ideas.length ?? 0;
  const nav = "grid size-10 place-items-center rounded-full hover:bg-paper/10 focus-visible:outline-leaf";
  return (
    <section aria-label="Suggested video prompts" className="col-span-full min-w-0 rounded-2xl border border-leaf/25 bg-leaf/[0.065] p-4 [overflow-wrap:anywhere]">
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <h3><button type="button" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)} className="flex items-center gap-2 text-sm font-semibold">
          <Sparkles size={16} className="text-leaf" /> Video prompts
          <ChevronDown size={16} className={collapsed ? "" : "rotate-180"} />
        </button></h3>
        {!collapsed && count > 1 && <div className="-my-1 flex items-center text-xs tabular-nums">
          <button type="button" className={nav} aria-label="Previous prompt" onClick={() => select((position + count - 1) % count)}><ChevronLeft size={16} /></button>
          {position + 1} / {count}
          <button type="button" className={nav} aria-label="Next prompt" onClick={() => select((position + 1) % count)}><ChevronRight size={16} /></button>
        </div>}
      </div>
      <div hidden={collapsed}>
      <p className="mt-1 text-xs leading-5 text-paper/70">{brand} × {plan.song.artist} · {market} · Post {index + 1}</p>
      <div aria-live="polite">
        {idea && result ? <>
          <h4 className="mt-3 font-semibold">{idea.title}</h4>
          <p className="mt-1 max-w-prose text-sm leading-relaxed">{idea.prompt}</p>
          <p className="mt-2 text-xs text-paper/65">{result.videos ? `Brief, song and frames from ${result.videos} previous brand video${result.videos === 1 ? "" : "s"}` : "Based on the brief and song only"}</p>
          <details key={position} className="mt-3 text-sm">
            <summary className="cursor-pointer py-1 font-medium">Preview post copy</summary>
            <p className="mt-2 font-semibold">{idea.hook}</p><p className="mt-1 whitespace-pre-wrap">{idea.caption}</p>
          </details>
          <div className="flex flex-wrap items-center gap-x-4">
          <button type="button" onClick={() => onChoose(idea)} className="mt-3 min-h-11 rounded-xl bg-sel px-4 text-sm font-semibold text-on-sel hover:opacity-90">{editing ? "Use opening line and caption" : "Try in draft"}</button>
          <button type="button" className="mt-3 min-h-11 text-sm font-medium hover:underline" onClick={async () => {
            try { await navigator.clipboard.writeText(idea.prompt); setCopied(idea.prompt); }
            catch { setCopied("failed"); }
          }}>{copied === idea.prompt ? "Copied" : "Copy prompt"}</button>
          </div>
          {copied === "failed" && <p className="text-xs">Select the prompt above to copy it manually.</p>}
        </> : <>
          <p className="mt-3 text-sm leading-relaxed">{opening}</p>
          {plan.deal?.brief && <p className="mt-2 line-clamp-3 text-xs text-paper/70">{plan.deal.brief}</p>}
          {failed && <p className="mt-2 text-xs text-paper/65">Starter prompt based on the song and product. Video history wasn’t used.</p>}
          {failed ? <button type="button" className="min-h-11 text-xs underline" onClick={() => { setFailed(false); retry(n => n + 1); }}>Couldn’t load more ideas. Try again</button>
            : <p className="mt-2 text-xs text-paper/60">Checking past videos and preparing prompts…</p>}
        </>}
      </div>
      </div>
    </section>
  );
}
