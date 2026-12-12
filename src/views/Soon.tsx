import { Clapperboard, Palette } from "lucide-react";
import { Empty } from "../ui";

export default function Soon({ kind }: { kind: "videos" | "brand" }) {
  return kind === "videos"
    ? <Empty icon={<Clapperboard />} title="Videos are coming next" text="The video engine renders each planned post as a 9:16 video cut to the beat. Until then, plan the week and polish the hooks." />
    : <Empty icon={<Palette />} title="Brand kit is coming" text="Paste the artist's website and Earcut learns their colours, fonts and voice, so every video and caption looks and sounds like them." />;
}
