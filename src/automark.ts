/**
 * autoMark: trova nell'HTML script e iframe di tracker noti non ancora marcati e li riscrive con il markup data-legal
 * (type="text/plain", data-legal-src, data-legal-category, data-legal-service). Toglie anche i <link> che aprono in anticipo
 * una connessione con i fornitori bloccati. Funzioni pure, senza DOM.
 */
import type { Service } from '@sitoanorma/cookie-banner';
import { hintBlocker } from './hints.ts';
import { TRACKERS, serviceOf, type Tracker } from './trackers.ts';

export interface AutoMarkOptions {
  /** Tracker in più (o che sostituiscono quelli predefiniti con lo stesso id). */
  trackers?: Tracker[];
  /** Id di tracker predefiniti da ignorare. */
  exclude?: string[];
}

export interface AutoMarkChange {
  service: string;
  category: string;
  element: 'script' | 'iframe';
  /** Indirizzo dello script o dell'iframe; vuoto per gli script inline. */
  src: string;
}

export interface AutoMarkResult {
  html: string;
  changes: AutoMarkChange[];
  /** Elementi riconosciuti ma lasciati come sono, con il motivo. */
  warnings: string[];
}

interface Attr {
  name: string;
  value: string | null;
  quote: '"' | "'" | '';
}

const ATTR_RE = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
const JS_TYPES = new Set(['', 'text/javascript', 'application/javascript', 'module', 'text/ecmascript', 'application/ecmascript']);
const CONSENT_DEFAULT_RE = /gtag\(\s*['"]consent['"]\s*,\s*['"]default['"]/;
/**
 * Commenti, <noscript>, <textarea> e <style> restano intatti; poi script completi, tag di apertura degli iframe, <link> e i
 * confini dei <template>, dove i <link> non si toccano perché il browser non li segue.
 */
const TOKEN_RE = /<!--[\s\S]*?-->|<(noscript|textarea|style)(?=[\s/>])[\s\S]*?<\/\1\s*>|<script\b([^>]*)>([\s\S]*?)<\/script\s*>|<iframe\b([^>]*)>|<link(?=[\s/>])((?:[^>"']|"[^"]*"|'[^']*')*)>|<(\/?)template(?=[\s/>])[^>]*>/gi;

export function parseAttrs(s: string): Attr[] {
  const out: Attr[] = [];
  for (const m of s.matchAll(ATTR_RE)) {
    const [, name, dq, sq, uq] = m;
    if (!name) continue;
    if (dq !== undefined) out.push({ name, value: dq, quote: '"' });
    else if (sq !== undefined) out.push({ name, value: sq, quote: "'" });
    else if (uq !== undefined) out.push({ name, value: uq, quote: '"' });
    else out.push({ name, value: null, quote: '' });
  }
  return out;
}

function get(attrs: Attr[], name: string): string | null | undefined {
  const a = attrs.find((x) => x.name.toLowerCase() === name);
  return a ? (a.value ?? '') : undefined;
}

function serialize(attrs: Attr[]): string {
  return attrs
    .map((a) => {
      if (a.value === null) return ` ${a.name}`;
      const q = a.quote === "'" ? "'" : '"';
      const v = q === '"' ? a.value.replace(/"/g, '&quot;') : a.value;
      return ` ${a.name}=${q}${v}${q}`;
    })
    .join('');
}

/** Tabella effettiva: predefinita, meno gli esclusi, con quelli dell'utente (che vincono a parità di id). */
export function trackerTable(o: AutoMarkOptions = {}): Tracker[] {
  const extra = o.trackers ?? [];
  const ids = new Set(extra.map((t) => t.id));
  const exclude = new Set(o.exclude ?? []);
  return [...extra, ...TRACKERS.filter((t) => !ids.has(t.id) && !exclude.has(t.id))];
}

function match(list: RegExp[] | undefined, text: string): boolean {
  return !!list?.some((re) => re.test(text));
}

export function findTracker(table: Tracker[], kind: 'src' | 'inline' | 'iframe', text: string): Tracker | undefined {
  return table.find((t) => match(t[kind], text));
}

function skipped(attrs: Attr[]): boolean {
  return get(attrs, 'data-legal-category') !== undefined || get(attrs, 'data-automark') === 'off';
}

function mark(attrs: Attr[], t: Tracker, extra: Attr[]): Attr[] {
  const drop = new Set(['type', 'src', 'data-legal-category', 'data-legal-service', 'data-legal-src', 'data-legal-type']);
  return [
    ...extra.filter((a) => a.name === 'type'),
    ...attrs.filter((a) => !drop.has(a.name.toLowerCase())),
    { name: 'data-legal-category', value: t.category, quote: '"' },
    { name: 'data-legal-service', value: t.id, quote: '"' },
    ...extra.filter((a) => a.name !== 'type'),
  ];
}

export function autoMark(html: string, options: AutoMarkOptions = {}): AutoMarkResult {
  const table = trackerTable(options);
  const changes: AutoMarkChange[] = [];
  const warnings: string[] = [];

  const blockedHint = hintBlocker(table);
  let templates = 0;

  const out = html.replace(TOKEN_RE, (whole, _raw: string | undefined, sAttrs: string | undefined, body: string | undefined, fAttrs: string | undefined, lAttrs: string | undefined, closing: string | undefined) => {
    if (closing !== undefined) {
      templates = closing ? Math.max(0, templates - 1) : templates + 1;
      return whole;
    }
    if (lAttrs !== undefined) {
      if (templates) return whole;
      const attrs = parseAttrs(lAttrs);
      return !skipped(attrs) && blockedHint(get(attrs, 'rel') ?? '', get(attrs, 'href') ?? '') ? '' : whole;
    }
    if (sAttrs !== undefined) {
      const attrs = parseAttrs(sAttrs);
      if (skipped(attrs)) return whole;
      const type = (get(attrs, 'type') ?? '').trim().toLowerCase();
      if (!JS_TYPES.has(type)) return whole;
      const src = get(attrs, 'src');
      const text = body ?? '';
      const t = src ? findTracker(table, 'src', src) : findTracker(table, 'inline', text);
      if (!t) return whole;
      if (!src && (CONSENT_DEFAULT_RE.test(text) || text.includes('legalConsentConfig'))) {
        warnings.push(`${t.id}: script inline con il default di Consent Mode, lasciato attivo; separa il default dal tag.`);
        return whole;
      }
      const extra: Attr[] = [{ name: 'type', value: 'text/plain', quote: '"' }];
      if (type === 'module') extra.push({ name: 'data-legal-type', value: 'module', quote: '"' });
      if (src) extra.push({ name: 'data-legal-src', value: src, quote: '"' });
      changes.push({ service: t.id, category: t.category, element: 'script', src: src ?? '' });
      return `<script${serialize(mark(attrs, t, extra))}>${text}</script>`;
    }
    if (fAttrs !== undefined) {
      const attrs = parseAttrs(fAttrs.replace(/\/\s*$/, ''));
      if (skipped(attrs)) return whole;
      const src = get(attrs, 'src');
      if (!src) return whole;
      const t = findTracker(table, 'iframe', src);
      if (!t) return whole;
      changes.push({ service: t.id, category: t.category, element: 'iframe', src });
      return `<iframe${serialize(mark(attrs, t, [{ name: 'data-legal-src', value: src, quote: '"' }]))}>`;
    }
    return whole;
  });

  return { html: out, changes, warnings };
}

/** Servizi già marcati a mano nella pagina (data-legal-service), per includerli nella dichiarazione. */
export function markedServices(html: string): string[] {
  const ids = new Set<string>();
  for (const m of html.matchAll(/data-legal-service\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi)) {
    const id = m[1] ?? m[2] ?? m[3];
    if (id) ids.add(id);
  }
  // <sa-embed> (@sitoanorma/embed) gestisce da sé il consenso: il servizio va comunque nella dichiarazione.
  const embedService: Record<string, string> = { youtube: 'youtube', vimeo: 'vimeo', maps: 'google-maps' };
  for (const m of html.matchAll(/<sa-embed\b[^>]*?\sprovider\s*=\s*["']?(youtube|vimeo|maps)\b/gi)) {
    const id = embedService[m[1]!.toLowerCase()];
    if (id) ids.add(id);
  }
  return [...ids];
}

/**
 * Elenco dei servizi per il banner: quelli dell'utente restano come sono; per gli id trovati e non dichiarati aggiunge
 * la voce della tabella. Gli id sconosciuti senza voce vengono restituiti in `unknown`.
 */
export function buildServices(found: Iterable<string>, userServices: Service[] = [], options: AutoMarkOptions = {}): { services: Service[]; added: string[]; unknown: string[] } {
  const table = trackerTable(options);
  const services = [...userServices];
  const have = new Set(services.map((s) => s.id));
  const added: string[] = [];
  const unknown: string[] = [];
  for (const id of found) {
    if (have.has(id)) continue;
    const t = table.find((x) => x.id === id);
    if (!t) {
      if (!unknown.includes(id)) unknown.push(id);
      continue;
    }
    services.push(serviceOf(t));
    have.add(id);
    added.push(id);
  }
  return { services, added, unknown };
}

/** Riepilogo leggibile per il log di build. */
export function summary(counts: Map<string, number>, pages: number): string[] {
  if (counts.size === 0) return [`autoMark: nessun tracker da marcare in ${pages} pagine.`];
  const lines = [`autoMark: ${[...counts.values()].reduce((a, b) => a + b, 0)} elementi marcati in ${pages} pagine.`];
  for (const [id, n] of [...counts].sort((a, b) => b[1] - a[1])) lines.push(`  ${id}: ${n}`);
  return lines;
}
