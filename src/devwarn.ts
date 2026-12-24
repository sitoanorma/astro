/** In sviluppo autoMark non riscrive l'HTML: questo modulo, eseguito nel browser, segnala in console i tracker non marcati. */
import type { Tracker } from './trackers.ts';

const re = (list: RegExp[] | undefined) => (list ?? []).map((r) => [r.source, r.flags]);

/** Sorgente del modulo client con la tabella dei tracker serializzata. */
export function devWarnModule(table: Tracker[]): string {
  const data = JSON.stringify(table.map((t) => ({ id: t.id, category: t.category, src: re(t.src), inline: re(t.inline), iframe: re(t.iframe), img: re(t.pixel) })));
  return `{
const T = ${data}.map((t) => ({ ...t, src: t.src.map(([s, f]) => new RegExp(s, f)), inline: t.inline.map(([s, f]) => new RegExp(s, f)), iframe: t.iframe.map(([s, f]) => new RegExp(s, f)), img: t.img.map(([s, f]) => new RegExp(s, f)) }));
const find = (k, s) => T.find((t) => t[k].some((r) => r.test(s)));
const check = () => {
  for (const el of document.querySelectorAll('script:not([data-legal-category]):not([data-automark="off"]),iframe:not([data-legal-category]):not([data-automark="off"]),img:not([data-legal-category]):not([data-automark="off"])')) {
    const isScript = el.tagName === 'SCRIPT';
    if (isScript && el.type && !['text/javascript', 'module', 'application/javascript'].includes(el.type)) continue;
    const src = el.getAttribute('src');
    const t = isScript ? (src ? find('src', src) : find('inline', el.textContent || '')) : src && find(el.tagName.toLowerCase(), src);
    if (t) console.warn('[sitoanorma] ' + t.id + ' non marcato: in build diventa data-legal-category="' + t.category + '" data-legal-service="' + t.id + '". In sviluppo resta attivo.', el);
  }
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check); else check();
}`;
}
