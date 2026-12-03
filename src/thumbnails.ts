/**
 * embedThumbnails: in build scarica la miniatura dei video YouTube e Vimeo usati con <sa-embed> senza poster e la salva
 * tra i file del sito. La richiesta parte dalla macchina che fa la build, mai dal browser del visitatore.
 */
import { parseAttrs } from './automark.ts';

export interface EmbedRef {
  provider: 'youtube' | 'vimeo';
  id: string;
}

const EMBED_RE = /<sa-embed\b([^>]*)>/gi;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** <sa-embed> YouTube o Vimeo senza poster, con un video-id valido. */
export function findEmbeds(html: string): EmbedRef[] {
  const out: EmbedRef[] = [];
  for (const m of html.matchAll(EMBED_RE)) {
    const attrs = parseAttrs(m[1] ?? '');
    const a = (n: string) => attrs.find((x) => x.name.toLowerCase() === n)?.value ?? undefined;
    const provider = a('provider');
    const id = a('video-id');
    if ((provider !== 'youtube' && provider !== 'vimeo') || !id || !ID_RE.test(id) || a('poster') !== undefined) continue;
    if (!out.some((e) => e.provider === provider && e.id === id)) out.push({ provider, id });
  }
  return out;
}

export function thumbFile(e: EmbedRef): string {
  return `${e.provider}-${e.id}.jpg`;
}

/** Aggiunge poster="url" ai <sa-embed> per cui c'è una miniatura salvata. */
export function addPosters(html: string, posters: Map<string, string>): string {
  return html.replace(EMBED_RE, (whole, attrs: string) => {
    const list = parseAttrs(attrs);
    const a = (n: string) => list.find((x) => x.name.toLowerCase() === n)?.value ?? undefined;
    if (a('poster') !== undefined) return whole;
    const url = posters.get(`${a('provider')}:${a('video-id')}`);
    if (!url) return whole;
    const selfClosing = /\/\s*$/.test(attrs);
    const base = selfClosing ? attrs.replace(/\/\s*$/, '') : attrs;
    return `<sa-embed${base.replace(/\s*$/, '')} poster="${url}"${selfClosing ? ' /' : ''}>`;
  });
}

type Fetch = (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown>; arrayBuffer(): Promise<ArrayBuffer> }>;

/** Scarica la miniatura; null se non disponibile. */
export async function fetchThumb(e: EmbedRef, f: Fetch = fetch): Promise<Uint8Array | null> {
  let url: string;
  if (e.provider === 'youtube') url = `https://i.ytimg.com/vi/${e.id}/hqdefault.jpg`;
  else {
    const r = await f(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(`https://vimeo.com/${e.id}`)}&width=1280`);
    if (!r.ok) return null;
    const j = (await r.json()) as { thumbnail_url?: unknown };
    if (typeof j.thumbnail_url !== 'string' || !j.thumbnail_url.startsWith('https://')) return null;
    url = j.thumbnail_url;
  }
  const r = await f(url);
  if (!r.ok) return null;
  return new Uint8Array(await r.arrayBuffer());
}
