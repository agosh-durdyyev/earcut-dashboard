// Read title/artist from an audio file in the browser: ID3v2 (2.2/2.3/2.4), ID3v1, then the file name.
export type Tags = { title?: string; artist?: string; source: "tags" | "filename" | "none" };

const clean = (s?: string) => s?.replace(/\0/g, "").trim() || undefined;

function text(b: Uint8Array): string | undefined {
  if (!b.length) return undefined;
  const enc = b[0], body = b.subarray(1);
  try {
    if (enc === 0) return clean(new TextDecoder("latin1").decode(body));
    if (enc === 3) return clean(new TextDecoder("utf-8").decode(body));
    if (enc === 2) return clean(new TextDecoder("utf-16be").decode(body));
    // enc 1: UTF-16 with BOM
    const le = !(body[0] === 0xfe && body[1] === 0xff);
    return clean(new TextDecoder(le ? "utf-16le" : "utf-16be").decode(body.subarray(2)));
  } catch { return undefined; }
}

const syncsafe = (b: Uint8Array, i: number) => (b[i] << 21) | (b[i + 1] << 14) | (b[i + 2] << 7) | b[i + 3];

function id3v2(b: Uint8Array): { title?: string; artist?: string } {
  if (b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return {};
  const ver = b[3], flags = b[5], end = Math.min(b.length, 10 + syncsafe(b, 6));
  let i = 10;
  if (flags & 0x40 && ver >= 3) i += ver === 4 ? syncsafe(b, 10) : ((b[10] << 24) | (b[11] << 16) | (b[12] << 8) | b[13]) + 4;
  const out: { title?: string; artist?: string } = {};
  const idLen = ver === 2 ? 3 : 4, head = ver === 2 ? 6 : 10;
  while (i + head <= end) {
    const id = String.fromCharCode(...b.subarray(i, i + idLen));
    if (!/^[A-Z0-9]+$/.test(id)) break; // padding
    const size = ver === 2 ? (b[i + 3] << 16) | (b[i + 4] << 8) | b[i + 5]
      : ver === 4 ? syncsafe(b, i + 4) : ((b[i + 4] << 24) | (b[i + 5] << 16) | (b[i + 6] << 8) | b[i + 7]) >>> 0;
    const data = b.subarray(i + head, i + head + size);
    if (id === "TIT2" || id === "TT2") out.title ??= text(data);
    if (id === "TPE1" || id === "TP1") out.artist ??= text(data);
    if (id === "TPE2" || id === "TP2") out.artist ??= text(data); // album artist as a fallback
    if (out.title && out.artist) break;
    i += head + size;
  }
  return out;
}

function id3v1(b: Uint8Array): { title?: string; artist?: string } {
  if (b.length < 128 || b[0] !== 0x54 || b[1] !== 0x41 || b[2] !== 0x47) return {};
  const d = new TextDecoder("latin1");
  return { title: clean(d.decode(b.subarray(3, 33))), artist: clean(d.decode(b.subarray(33, 63))) };
}

// "Artist - Title", "Artist – Title", "artist_title", "01 Artist - Title (Official Audio)"
export function fromFilename(name: string): { title?: string; artist?: string } {
  const raw = name.replace(/\.[^.]+$/, "");
  const tag = /\s*[([](official|lyric|audio|video|visualizer|hq|prod|4k)[^)\]]*[)\]]/gi;
  // YouTube downloads look like "Title (Official Video) - Channel - Channel": the tag sits right after the title.
  const titleFirst = /^[^-–—]+[([](official|lyric|audio|video|visualizer|4k)[^)\]]*[)\]]\s*[-–—]/i.test(raw);
  let base = raw.replace(tag, "").replace(/^\d{1,2}[\s._-]+/, "").trim();
  const parts = [...new Set(base.split(/\s+[-–—]\s+/).map((x) => x.trim()).filter(Boolean))];
  if (parts.length >= 2) base = titleFirst ? `${parts.slice(1).join(" - ")} - ${parts[0]}` : parts.join(" - ");
  const pretty = (s: string) => {
    s = s.trim();
    if (/\s/.test(s)) return s;
    return s.replace(/[-.]+/g, " ").replace(/\b\p{L}/gu, (c) => c.toUpperCase()); // neon-harbor -> Neon Harbor
  };
  const m = (titleFirst ? base.match(/^(.+)\s+[-–—]\s+(.+?)$/) : null) ?? base.match(/^(.+?)\s+[-–—]\s+(.+)$/) ?? (!/\s/.test(base) ? base.match(/^([^_]+)_([^_]+)$/) : null);
  if (m) return { artist: pretty(m[1]), title: pretty(m[2]) };
  base = pretty(base.replace(/_/g, " "));
  return { title: base || undefined };
}

export async function readTags(file: File): Promise<Tags> {
  try {
    const head = new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer());
    let t = id3v2(head);
    if (!t.title || !t.artist) {
      const tail = id3v1(new Uint8Array(await file.slice(Math.max(0, file.size - 128)).arrayBuffer()));
      t = { title: t.title ?? tail.title, artist: t.artist ?? tail.artist };
    }
    if (t.title || t.artist) {
      const f = fromFilename(file.name);
      return { title: t.title ?? f.title, artist: t.artist ?? f.artist, source: "tags" };
    }
  } catch { /* fall through */ }
  const f = fromFilename(file.name);
  return { ...f, source: f.title || f.artist ? "filename" : "none" };
}
