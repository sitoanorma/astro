/** Codice inline dell'<head>: configurazione del banner e default di Consent Mode. Funzioni pure. */
import { consentDefaultSnippet, type Config, type GoogleConsentModeOptions, type Service } from '@sitoanorma/cookie-banner';

export const CONFIG_MARK = '/*sitoanorma*/';

/** JSON sicuro dentro <script>: niente "</script>", "<!--" né separatori di riga. */
export function safeJson(value: unknown): string {
  return JSON.stringify(value).replace(/[<>\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

/** Chiavi della Config che sono funzioni e non possono finire nell'HTML. */
export const FUNCTION_KEYS = ['onConsent', 'reopenHidden', 'record'] as const;

/** Config serializzabile: toglie le funzioni e restituisce i nomi tolti. */
export function serializableConfig(config: Config): { config: Config; dropped: string[] } {
  const out: Record<string, unknown> = {};
  const dropped: string[] = [];
  for (const [k, v] of Object.entries(config)) {
    if (typeof v === 'function') dropped.push(k);
    else out[k] = v;
  }
  return { config: out as Config, dropped };
}

export interface HeadOptions {
  config: Config;
  consentMode: boolean | GoogleConsentModeOptions;
}

/** Corpo dello script inline: config del banner, poi (se richiesto) il default di Consent Mode. */
export function headScript(o: HeadOptions): string {
  const cm = o.consentMode;
  const config: Config = { ...o.config };
  if (cm) config.googleConsentMode = config.googleConsentMode ?? (cm === true ? true : cm);
  let js = `${CONFIG_MARK}window.legalConsentConfig=${safeJson(config)};`;
  if (cm) js += consentDefaultSnippet(cm === true ? (typeof config.googleConsentMode === 'object' ? config.googleConsentMode : {}) : cm);
  return js;
}

/** Codice del modulo che avvia il banner con la config inline (bundle del sito, nessun CDN). */
export const INIT_MODULE = `import { init } from '@sitoanorma/cookie-banner';
{
  const c = window.legalConsentConfig;
  if (c !== false) init(c || {});
}`;

/** Elemento JSON della dichiarazione dei servizi (SPEC, "Dichiarazione dei servizi"). */
export function declarationTag(services: Service[], updated?: string): string {
  const d: Record<string, unknown> = { v: '0.1' };
  // Solo una data: una versione come "v3" non deve stare in `updated` (SPEC, sezione 12).
  if (updated && /^\d{4}-\d{2}-\d{2}$/.test(updated)) d.updated = updated;
  d.services = services;
  return `<script type="application/json" data-legal="cookie-declaration">${safeJson(d)}</script>`;
}

/**
 * Sposta lo script inline della config subito dopo l'apertura di <head> (dopo <meta charset>, se c'è), prima di ogni
 * altro script; inserisce `insert` (es. la dichiarazione) accanto. Senza lo script della config restituisce l'HTML com'è.
 */
export function hoistHead(html: string, insert = ''): string {
  const re = new RegExp(`<script\\b[^>]*>\\s*${CONFIG_MARK.replace(/[*/]/g, '\\$&')}[\\s\\S]*?<\\/script\\s*>`, 'i');
  const m = re.exec(html);
  if (!m) return html;
  const without = html.slice(0, m.index) + html.slice(m.index + m[0].length);
  const block = m[0] + insert;
  const head = /<head\b[^>]*>/i.exec(without);
  if (!head) return html;
  let at = head.index + head[0].length;
  const charset = /^\s*<meta\s+charset\s*=\s*["']?[^"'>\s]+["']?\s*\/?>/i.exec(without.slice(at));
  if (charset) at += charset[0].length;
  return without.slice(0, at) + block + without.slice(at);
}
