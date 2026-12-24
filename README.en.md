<p align="center">
  <a href="https://sitoanorma.it/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=astro">
    <img src="https://raw.githubusercontent.com/sitoanorma/astro/main/.github/logo.svg" alt="SitoANorma" width="72" height="72">
  </a>
</p>

<h1 align="center">@sitoanorma/astro</h1>

<p align="center">
  Astro integration for the free cookie banner by <a href="https://sitoanorma.it/?utm_source=github&amp;utm_medium=readme&amp;utm_campaign=astro"><strong>SitoANorma</strong></a>.<br>
  Config and Consent Mode in the <code>&lt;head&gt;</code>, trackers marked at build time, components for company details, preferences and embeds.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@sitoanorma/astro"><img src="https://img.shields.io/npm/v/@sitoanorma/astro?color=1a56db" alt="npm"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-PolyForm_Shield-1a56db" alt="PolyForm Shield 1.0.0 license"></a>
</p>

- Adds the banner configuration to every page and, if requested, the **Google Consent Mode v2** default, before any
  other script.
- Loads the [`@sitoanorma/cookie-banner`](https://www.npmjs.com/package/@sitoanorma/cookie-banner) banner from the site
  bundle: no CDN.
- **autoMark**: at build time finds scripts and iframes of known trackers (GA4, Google Tag Manager, Meta Pixel,
  YouTube…) and rewrites them with the [data-legal](https://github.com/sitoanorma/cookie-banner) markup that blocks them
  until consent.
- Components `<CookieBanner/>`, `<CookiePreferencesLink/>`, `<CompanyInfo/>`, `<Embed/>`.

Italiano: [README.md](README.md)

## Installation

```sh
npm i @sitoanorma/astro @sitoanorma/cookie-banner
# only for <Embed/>:
npm i @sitoanorma/embed
```

Requires Astro 5 or later (tested with Astro 7) and Node 22.18 or later.

## Usage

```js
// astro.config.mjs
import { defineConfig } from 'astro/config';
import sitoanorma from '@sitoanorma/astro';

export default defineConfig({
  integrations: [
    sitoanorma({
      banner: {
        lang: 'en',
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

No layout changes are needed: the integration adds to every page the inline script with `window.legalConsentConfig`
(and the Consent Mode snippet) and a module that calls `init()`.

## Options

| Option | Type | Default | Effect |
| --- | --- | --- | --- |
| `banner` | `Config` | `{}` | Banner configuration, the same as `init()` ([options](https://github.com/sitoanorma/cookie-banner/blob/main/README.en.md#options)). |
| `consentMode` | `boolean \| { waitForUpdate, adsDataRedaction, urlPassthrough }` | `false` | Writes the Consent Mode v2 default (all denied) inline and enables `googleConsentMode` in the banner. |
| `autoMark` | `boolean \| { trackers, exclude }` | `false` | Marks known trackers at build time; see below. |
| `embedThumbnails` | `boolean` | `false` | Downloads YouTube and Vimeo thumbnails at build time for `<sa-embed>` elements without `poster`. |
| `inject` | `boolean` | `true` | `false` adds neither config nor banner, to use the `<CookieBanner/>` component instead. |

The config ends up in the HTML as JSON: options that are functions (`onConsent`, `reopenHidden`, `record` as a function)
are removed with a warning in the log. Use the `legal:ready` and `legal:consent` events, or `record` with an endpoint
URL, instead.

### Order in the `<head>`

At build time the integration moves the config script right after `<meta charset>`, before any other script, so the
Consent Mode default comes before Google tags. In `astro dev` the script stays where Astro puts it.

Moving the script does not change its content: Astro's CSP hashes remain valid.

## autoMark

At build time, after the pages are generated (`astro:build:done`), it reads the HTML files and rewrites the recognised
elements:

```html
<!-- before -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXX"></script>
<iframe src="https://www.youtube.com/embed/abc" title="Video"></iframe>

<!-- after -->
<script type="text/plain" async data-legal-category="analytics" data-legal-service="google-analytics"
        data-legal-src="https://www.googletagmanager.com/gtag/js?id=G-XXXX"></script>
<iframe title="Video" data-legal-category="marketing" data-legal-service="youtube"
        data-legal-src="https://www.youtube.com/embed/abc"></iframe>
```

It then writes the service declaration (`<script type="application/json" data-legal="cookie-declaration">`) into the
`<head>`, with the services from `banner.services` plus those found on the site, and prints a summary:

```
[@sitoanorma/astro] Servizi aggiunti alla dichiarazione: youtube.
[@sitoanorma/astro] autoMark: 3 elementi marcati in 12 pagine.
[@sitoanorma/astro]   google-analytics: 2
[@sitoanorma/astro]   youtube: 1
```

| Service (`data-legal-service`) | Category | Recognised by |
| --- | --- | --- |
| `google-tag-manager` | marketing | `googletagmanager.com/gtm.js` (script or inline snippet) |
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

`<link>` tags with `preconnect`, `dns-prefetch`, `preload`, `prefetch` and `modulepreload` to these services are removed too:
the browser would contact them before the choice. To keep one, add `data-automark="off"`.

Iframes and pixel images inside `<noscript>` are blocked too: without JavaScript the visitor cannot choose, so the provider is
not contacted.

Left unchanged:

- elements that already have `data-legal-category`, those with `data-automark="off"`,
  comments, scripts whose `type` is not JavaScript (for example JSON-LD);
- inline scripts that also contain the Consent Mode default (`gtag('consent', 'default', …)`): blocking them would delay
  the default. The log reports it; split the default from the tag. This applies to GA4 and Google Ads: with another provider in
  the same script (Tag Manager, Meta, Clarity…) it is blocked.

Extra trackers or different categories:

```js
sitoanorma({
  autoMark: {
    exclude: ['plausible'],
    trackers: [
      { id: 'matomo', category: 'analytics', service: { name: 'Matomo', provider: 'Example Ltd' }, src: [/\/matomo\.js/] },
      // same id as a default entry: replaces it
      { id: 'google-maps', category: 'marketing', service: { name: 'Google Maps' }, iframe: [/google\.[a-z.]+\/maps\/embed/] },
    ],
  },
});
```

In `astro dev` the HTML is not rewritten: a small module reports unmarked trackers in the browser console. Scripts found
in development stay active.

autoMark only sees pages generated at build time (`static` output or prerendered pages). Pages rendered on demand must
be marked by hand.

The table entries are a starting point: check provider, purpose and cookies in the declaration and correct them in
`banner.services` (entries with the same `id` take precedence over the table).

## embedThumbnails

With `embedThumbnails: true`, for every `<sa-embed provider="youtube|vimeo" video-id="…">` without `poster` the
integration downloads the thumbnail during the build (YouTube from `i.ytimg.com`, Vimeo via oEmbed), saves it in
`dist/_sitoanorma/thumbs/` and adds `poster="/_sitoanorma/thumbs/…"`. The request is made by the machine running the
build, not by the visitor's browser: before consent the page does not contact YouTube or Vimeo. If the download fails,
the embed stays without a poster and the log reports it.

## Components

### `<CookieBanner/>`

Manual alternative to the integration, to be placed in the layout `<head>` before other scripts. Set `inject: false` in
the integration (or do not use the integration).

```astro
---
import CookieBanner from '@sitoanorma/astro/CookieBanner.astro';
---
<head>
  <meta charset="utf-8" />
  <CookieBanner config={{ lang: 'en', policyVersion: '2026-12-01', cookiePolicyUrl: '/cookie-policy' }} consentMode nonce={nonce} />
</head>
```

### `<CookiePreferencesLink/>`

Button with `data-legal-action="reopen"` that reopens the choices. The default text is «Preferenze cookie»; pass your
own in the slot.

```astro
---
import CookiePreferencesLink from '@sitoanorma/astro/CookiePreferencesLink.astro';
---
<CookiePreferencesLink class="footer-link">Cookie settings</CookiePreferencesLink>
```

### `<CompanyInfo/>`

Company details with `data-legal="company-info"` and one `data-legal-field` per field, in the order of the standard.

```astro
---
import CompanyInfo from '@sitoanorma/astro/CompanyInfo.astro';
---
<CompanyInfo
  name="Rossi" legalForm="S.r.l." vat="01234567890" address="Via Roma 1, 20100 Milano (MI)"
  rea="MI-1234567" capital="€10,000 fully paid" pec="rossi@pec.it" lang="en" as="address"
/>
```

Props: `name`, `legalForm`, `vat`, `taxCode`, `address`, `rea`, `capital`, `pec`, `email`, `phone`; then `lang` (`'it'` or
`'en'`), `labels` (per-field labels), `as` (`p`, `div`, `address`, `span`), `separator`, `class`.

### `<Embed/>`

Wrapper for `<sa-embed>` from [`@sitoanorma/embed`](https://www.npmjs.com/package/@sitoanorma/embed): the video or map
loads after consent to its category or after a click.

```astro
---
import Embed from '@sitoanorma/astro/Embed.astro';
import '@sitoanorma/embed/css';
---
<Embed provider="youtube" videoId="dQw4w9WgXcQ" title="Introduction" />
<Embed provider="maps" q="Piazza del Duomo, Milano" title="Where we are" category="preferences" />
```

Props: `provider`, `videoId`, `src`, `q`, `title`, `category`, `service`, `poster`, `aspect`, `start`, `lang`, `class`. Maps ask for `preferences` when `category` is missing.

## API

For build scripts or tests, the package also exports the pure functions used by the integration:

```js
import { autoMark, buildServices, markedServices, TRACKERS, companyInfoHtml, headScript } from '@sitoanorma/astro';

const { html, changes, warnings } = autoMark(source, { exclude: ['youtube'] });
```

## Legal note

This package is a tool, not legal advice: the cookie policy, the list of services and the categories remain the
responsibility of the site owner.

## License

[PolyForm Shield 1.0.0](LICENSE) © [Magazzini UFO](https://magazziniufo.it): source available, free to use on your own sites and on your clients' sites, including
paid work. You may not use it to build a competing product, not even a free one.
