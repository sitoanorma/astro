/**
 * Integrazione Astro per il banner dei cookie @sitoanorma/cookie-banner e lo standard data-legal.
 *
 *   import sitoanorma from '@sitoanorma/astro';
 *   export default defineConfig({ integrations: [sitoanorma({ banner: { policyVersion: '2026-12-01' } })] });
 */
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AstroIntegration } from 'astro';
import type { Config, GoogleConsentModeOptions } from '@sitoanorma/cookie-banner';
import { autoMark, buildServices, markedServices, summary, trackerTable, type AutoMarkOptions } from './automark.ts';
import { INIT_MODULE, declarationTag, headScript, hoistHead, serializableConfig } from './head.ts';
import { addPosters, fetchThumb, findEmbeds, thumbFile } from './thumbnails.ts';
import { devWarnModule } from './devwarn.ts';

export interface SitoanormaOptions {
  /** Configurazione del banner (la stessa di init()). Le opzioni che sono funzioni non arrivano nella pagina. */
  banner?: Config;
  /** Default di Google Consent Mode v2 inline nell'<head>, prima di ogni altro script; attiva anche googleConsentMode nel banner. */
  consentMode?: boolean | GoogleConsentModeOptions;
  /** Marca in build script e iframe di tracker noti; true per la tabella predefinita. Predefinito false. */
  autoMark?: boolean | AutoMarkOptions;
  /** Scarica in build le miniature di YouTube e Vimeo per i <sa-embed> senza poster. Predefinito false. */
  embedThumbnails?: boolean;
  /** false: non inserisce config e banner (per usare il componente <CookieBanner/>). Predefinito true. */
  inject?: boolean;
}

async function htmlFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true, recursive: true })) {
    if (e.isFile() && e.name.endsWith('.html')) out.push(join(e.parentPath, e.name));
  }
  return out;
}

export default function sitoanorma(options: SitoanormaOptions = {}): AstroIntegration {
  const am: AutoMarkOptions | null = options.autoMark ? (options.autoMark === true ? {} : options.autoMark) : null;
  const inject = options.inject !== false;
  let base = '/';

  return {
    name: '@sitoanorma/astro',
    hooks: {
      'astro:config:setup': ({ injectScript, command, logger, config }) => {
        base = config.base.endsWith('/') ? config.base : `${config.base}/`;
        if (inject) {
          const { config: banner, dropped } = serializableConfig(options.banner ?? {});
          if (dropped.length) logger.warn(`Opzioni del banner ignorate perché sono funzioni: ${dropped.join(', ')}. Usa gli eventi legal:consent e legal:ready.`);
          // In build con autoMark i servizi vanno nella dichiarazione scritta dopo la build, completa di quelli trovati.
          if (command === 'build' && am) delete banner.services;
          injectScript('head-inline', headScript({ config: banner, consentMode: options.consentMode ?? false }));
          injectScript('page', INIT_MODULE);
        }
        if (am && command === 'dev') injectScript('page', devWarnModule(trackerTable(am)));
      },

      'astro:build:done': async ({ dir, logger }) => {
        if (!am && !options.embedThumbnails && !inject) return;
        const root = fileURLToPath(dir);
        const files = await htmlFiles(root);
        const pages = new Map<string, string>();
        const counts = new Map<string, number>();
        const found = new Set<string>();

        for (const f of files) {
          let html = await readFile(f, 'utf8');
          if (am) {
            const r = autoMark(html, am);
            html = r.html;
            for (const c of r.changes) counts.set(c.service, (counts.get(c.service) ?? 0) + 1);
            for (const w of r.warnings) logger.warn(`${f.slice(root.length)}: ${w}`);
            for (const id of markedServices(html)) found.add(id);
          }
          pages.set(f, html);
        }

        if (options.embedThumbnails) {
          const refs = new Map<string, ReturnType<typeof findEmbeds>[number]>();
          for (const html of pages.values()) for (const e of findEmbeds(html)) refs.set(`${e.provider}:${e.id}`, e);
          const posters = new Map<string, string>();
          if (refs.size) {
            const out = join(root, '_sitoanorma', 'thumbs');
            await mkdir(out, { recursive: true });
            for (const [key, e] of refs) {
              try {
                const data = await fetchThumb(e);
                if (!data) {
                  logger.warn(`Miniatura non disponibile: ${key}`);
                  continue;
                }
                await writeFile(join(out, thumbFile(e)), data);
                posters.set(key, `${base}_sitoanorma/thumbs/${thumbFile(e)}`);
              } catch (err) {
                logger.warn(`Miniatura non scaricata (${key}): ${(err as Error).message}`);
              }
            }
            logger.info(`embedThumbnails: ${posters.size} miniature salvate in _sitoanorma/thumbs.`);
          }
          for (const [f, html] of pages) pages.set(f, addPosters(html, posters));
        }

        let declaration = '';
        if (am && inject) {
          const b = buildServices(found, options.banner?.services ?? [], am);
          declaration = declarationTag(b.services, options.banner?.policyVersion);
          if (b.added.length) logger.info(`Servizi aggiunti alla dichiarazione: ${b.added.join(', ')}.`);
          if (b.unknown.length) logger.warn(`Servizi marcati senza descrizione (aggiungili a banner.services): ${b.unknown.join(', ')}.`);
        }

        for (const [f, html] of pages) {
          let out = html;
          if (inject) {
            const hasOwn = /data-legal\s*=\s*["']?cookie-declaration/i.test(out);
            out = hoistHead(out, hasOwn ? '' : declaration);
          }
          await writeFile(f, out);
        }
        if (am) for (const line of summary(counts, files.length)) logger.info(line);
      },
    },
  };
}

export { sitoanorma };
export { autoMark, buildServices, markedServices, trackerTable } from './automark.ts';
export type { AutoMarkOptions, AutoMarkResult, AutoMarkChange } from './automark.ts';
export { TRACKERS } from './trackers.ts';
export type { Tracker } from './trackers.ts';
export { companyInfoHtml, companyItems } from './company.ts';
export type { CompanyInfoData, CompanyField, CompanyLabels, CompanyHtmlOptions, CompanyItem } from './company.ts';
export { headScript, safeJson } from './head.ts';
