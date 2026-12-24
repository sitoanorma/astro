<p align="center">
  <a href="https://sitoanorma.it/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=astro">
    <img src="https://raw.githubusercontent.com/sitoanorma/astro/main/.github/logo.svg" alt="SitoANorma" width="72" height="72">
  </a>
</p>

<h1 align="center">@sitoanorma/astro</h1>

<p align="center">
  Integrazione Astro per il banner dei cookie gratuito di <a href="https://sitoanorma.it/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=astro"><strong>SitoANorma</strong></a>.<br>
  Config e Consent Mode nell'<code>&lt;head&gt;</code>, tracker marcati in build, componenti per dati societari, preferenze ed embed.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@sitoanorma/astro"><img src="https://img.shields.io/npm/v/@sitoanorma/astro?color=1a56db" alt="npm"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licenza-PolyForm_Shield-1a56db" alt="Licenza PolyForm Shield 1.0.0"></a>
</p>

- Inserisce in ogni pagina la configurazione del banner e, se richiesto, il default di **Google Consent Mode v2**, prima
  di ogni altro script.
- Carica il banner [`@sitoanorma/cookie-banner`](https://www.npmjs.com/package/@sitoanorma/cookie-banner) dal bundle del
  sito: nessun CDN.
- **autoMark**: in build trova script e iframe di tracker noti (GA4, Google Tag Manager, Meta Pixel, YouTube…) e li
  riscrive con il markup [data-legal](https://github.com/sitoanorma/cookie-banner) che li blocca fino al consenso.
- Componenti `<CookieBanner/>`, `<CookiePreferencesLink/>`, `<CompanyInfo/>`, `<Embed/>`.

English: [README.en.md](README.en.md)

## Installazione

```sh
npm i @sitoanorma/astro @sitoanorma/cookie-banner
# solo per <Embed/>:
npm i @sitoanorma/embed
```

Richiede Astro 5 o successivo (provato con Astro 7) e Node 22.18 o successivo.

## Uso

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import sitoanorma from '@sitoanorma/astro';

export default defineConfig({
  integrations: [
    sitoanorma({
      banner: {
        policyVersion: '2026-12-01',
        cookiePolicyUrl: '/cookie-policy',
        theme: 'class',
      },
      consentMode: true,
      autoMark: true,
    }),
  ],
});
```

Non servono altre modifiche ai layout: l'integrazione aggiunge a ogni pagina lo script inline con
`window.legalConsentConfig` (e lo snippet di Consent Mode) e un modulo che chiama `init()`.

## Opzioni

| Opzione | Tipo | Predefinito | Effetto |
| --- | --- | --- | --- |
| `banner` | `Config` | `{}` | Configurazione del banner, la stessa di `init()` ([opzioni](https://github.com/sitoanorma/cookie-banner#opzioni)). |
| `consentMode` | `boolean \| { waitForUpdate, adsDataRedaction, urlPassthrough }` | `false` | Scrive inline il default di Consent Mode v2 (tutto negato) e attiva `googleConsentMode` nel banner. |
| `autoMark` | `boolean \| { trackers, exclude }` | `false` | Marca in build i tracker noti; vedi sotto. |
| `embedThumbnails` | `boolean` | `false` | Scarica in build le miniature di YouTube e Vimeo per i `<sa-embed>` senza `poster`. |
| `inject` | `boolean` | `true` | `false` non inserisce config e banner, per usare il componente `<CookieBanner/>`. |

La config finisce nell'HTML come JSON: le opzioni che sono funzioni (`onConsent`, `reopenHidden`, `record` come funzione)
vengono tolte con un avviso nel log. Al loro posto usa gli eventi `legal:ready` e `legal:consent` o `record` con l'URL di
un endpoint.

### Ordine nell'`<head>`

In build l'integrazione sposta lo script della config subito dopo `<meta charset>`, prima di ogni altro script, così il
default di Consent Mode arriva prima dei tag Google. In `astro dev` lo script resta nella posizione scelta da Astro.

Lo spostamento non modifica il contenuto dello script: gli hash della CSP di Astro restano validi.

## autoMark

In build, dopo la generazione delle pagine (`astro:build:done`), legge gli HTML e riscrive gli elementi riconosciuti:

```html
<!-- prima -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXX"></script>
<iframe src="https://www.youtube.com/embed/abc" title="Video"></iframe>

<!-- dopo -->
<script type="text/plain" async data-legal-category="analytics" data-legal-service="google-analytics"
        data-legal-src="https://www.googletagmanager.com/gtag/js?id=G-XXXX"></script>
<iframe title="Video" data-legal-category="marketing" data-legal-service="youtube"
        data-legal-src="https://www.youtube.com/embed/abc"></iframe>
```

Poi scrive nell'`<head>` la dichiarazione dei servizi (`<script type="application/json" data-legal="cookie-declaration">`)
con i servizi di `banner.services` più quelli trovati nel sito, e stampa un riepilogo:

```
[@sitoanorma/astro] Servizi aggiunti alla dichiarazione: youtube.
[@sitoanorma/astro] autoMark: 3 elementi marcati in 12 pagine.
[@sitoanorma/astro]   google-analytics: 2
[@sitoanorma/astro]   youtube: 1
```

| Servizio (`data-legal-service`) | Categoria | Riconosciuto da |
| --- | --- | --- |
| `google-tag-manager` | marketing | `googletagmanager.com/gtm.js` (script o snippet inline) |
| `google-analytics` | analytics | `gtag/js?id=G-…`, `gtag('config', 'G-…')`, `gtag('js', …)` |
| `google-ads` | marketing | `gtag/js?id=AW-…`, `googleadservices.com`, `googlesyndication.com` |
| `meta-pixel` | marketing | `connect.facebook.net/…/fbevents.js`, `fbq('init', …)` |
| `hotjar` | analytics | `static.hotjar.com` |
| `microsoft-clarity` | analytics | `clarity.ms/tag` |
| `linkedin-insight` | marketing | `snap.licdn.com`, `_linkedin_partner_id` |
| `tiktok-pixel` | marketing | `analytics.tiktok.com` |
| `plausible` | analytics | `plausible.io/js/` |
| `youtube` | marketing | iframe `youtube.com/embed`, `youtube-nocookie.com/embed` |
| `vimeo` | marketing | iframe `player.vimeo.com/video` |
| `google-maps` | preferences | iframe `google.…/maps/embed` |

Dalle pagine spariscono anche i `<link>` con `preconnect`, `dns-prefetch`, `preload`, `prefetch` e `modulepreload` verso questi
servizi: il browser li contatterebbe prima della scelta. Per tenerne uno aggiungi `data-automark="off"`.

Si bloccano anche gli iframe e le immagini pixel dentro `<noscript>`: senza JavaScript il visitatore non può scegliere, quindi il
fornitore non viene contattato.

Restano come sono:

- gli elementi che hanno già `data-legal-category`, quelli con `data-automark="off"`, i
  commenti, gli script con un `type` che non è JavaScript (per esempio JSON-LD);
- gli script inline che contengono anche il default di Consent Mode (`gtag('consent', 'default', …)`): bloccarli
  ritarderebbe il default. Il log lo segnala; separa il default dal tag. Vale per GA4 e Google Ads: con un altro fornitore nello
  stesso script (Tag Manager, Meta, Clarity…) si blocca.

Tracker in più o categorie diverse:

```js
sitoanorma({
  autoMark: {
    exclude: ['plausible'],
    trackers: [
      { id: 'matomo', category: 'analytics', service: { name: 'Matomo', provider: 'Esempio Srl' }, src: [/\/matomo\.js/] },
      // stesso id di una voce predefinita: la sostituisce
      { id: 'google-maps', category: 'marketing', service: { name: 'Google Maps' }, iframe: [/google\.[a-z.]+\/maps\/embed/] },
    ],
  },
});
```

In `astro dev` l'HTML non viene riscritto: un piccolo modulo segnala in console del browser i tracker non marcati. Gli
script trovati in sviluppo restano attivi.

L'autoMark vede solo le pagine generate in build (output `static` o pagine prerenderizzate). Le pagine renderizzate a
richiesta vanno marcate a mano nel markup.

Le voci della tabella sono un punto di partenza: controlla fornitore, finalità e cookie nella dichiarazione e correggili
in `banner.services` (le voci con lo stesso `id` vincono su quelle della tabella).

## embedThumbnails

Con `embedThumbnails: true`, per ogni `<sa-embed provider="youtube|vimeo" video-id="…">` senza `poster` l'integrazione
scarica la miniatura durante la build (YouTube da `i.ytimg.com`, Vimeo tramite oEmbed), la salva in
`dist/_sitoanorma/thumbs/` e aggiunge `poster="/_sitoanorma/thumbs/…"`. La richiesta parte dalla macchina che fa la build,
non dal browser del visitatore: prima del consenso la pagina non contatta YouTube o Vimeo. Se il download non riesce,
l'embed resta senza poster e il log lo segnala.

## Componenti

### `<CookieBanner/>`

Alternativa manuale all'integrazione, da mettere in `<head>` nel layout prima degli altri script. Usa `inject: false`
nell'integrazione (o non usare l'integrazione).

```astro
---
import CookieBanner from '@sitoanorma/astro/CookieBanner.astro';
---
<head>
  <meta charset="utf-8" />
  <CookieBanner config={{ policyVersion: '2026-12-01', cookiePolicyUrl: '/cookie-policy' }} consentMode nonce={nonce} />
</head>
```

### `<CookiePreferencesLink/>`

Pulsante con `data-legal-action="reopen"` che riapre le scelte. Il testo predefinito è «Preferenze cookie».

```astro
---
import CookiePreferencesLink from '@sitoanorma/astro/CookiePreferencesLink.astro';
---
<CookiePreferencesLink class="footer-link">Gestisci i cookie</CookiePreferencesLink>
```

### `<CompanyInfo/>`

Dati societari con `data-legal="company-info"` e un `data-legal-field` per campo, nell'ordine dello standard.

```astro
---
import CompanyInfo from '@sitoanorma/astro/CompanyInfo.astro';
---
<CompanyInfo
  name="Rossi" legalForm="S.r.l." vat="01234567890" address="Via Roma 1, 20100 Milano (MI)"
  rea="MI-1234567" capital="10.000 € i.v." pec="rossi@pec.it" as="address"
/>
```

```html
<address data-legal="company-info"><span data-legal-field="name">Rossi</span> <span data-legal-field="legal-form">S.r.l.</span>
 · P.IVA <span data-legal-field="vat">01234567890</span> · Sede legale <span data-legal-field="address">…</span> · …</address>
```

Proprietà: `name`, `legalForm`, `vat`, `taxCode`, `address`, `rea`, `capital`, `pec`, `email`, `phone`; poi `lang`
(`'it'` o `'en'`), `labels` (etichette per campo), `as` (`p`, `div`, `address`, `span`), `separator`, `class`.

### `<Embed/>`

Wrapper di `<sa-embed>` di [`@sitoanorma/embed`](https://www.npmjs.com/package/@sitoanorma/embed): il video o la mappa si
carica dopo il consenso alla categoria o dopo un clic.

```astro
---
import Embed from '@sitoanorma/astro/Embed.astro';
import '@sitoanorma/embed/css';
---
<Embed provider="youtube" videoId="dQw4w9WgXcQ" title="Presentazione" />
<Embed provider="maps" q="Piazza del Duomo, Milano" title="Dove siamo" category="preferences" />
```

Proprietà: `provider`, `videoId`, `src`, `q`, `title`, `category`, `service`, `poster`, `aspect`, `start`, `lang`, `class`. Le mappe chiedono `preferences` se `category` manca.

## API

Per script di build o test, il pacchetto esporta anche le funzioni pure usate dall'integrazione:

```js
import { autoMark, buildServices, markedServices, TRACKERS, companyInfoHtml, headScript } from '@sitoanorma/astro';

const { html, changes, warnings } = autoMark(source, { exclude: ['youtube'] });
```

## Nota legale

Il pacchetto è uno strumento, non una consulenza legale: cookie policy, elenco dei servizi e categorie restano
responsabilità del titolare del sito.

## Licenza

[PolyForm Shield 1.0.0](LICENSE) © [Magazzini UFO](https://magazziniufo.it): codice visibile, uso libero nei propri siti e in quelli dei clienti, anche per
lavoro. Non si può usare per realizzare un prodotto concorrente, nemmeno gratuito.
