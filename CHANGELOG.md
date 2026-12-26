# Changelog

## [0.13.0] - 2026-12-24

- `<Embed>`: le mappe chiedono la categoria `preferences`, come nella tabella dei servizi (prima `marketing`). Per tenere quella di prima: `category="marketing"`. Nuove proprietà `service`, `start` e `lang`.
- `autoMark` blocca lo script con il default di Consent Mode se contiene anche un altro fornitore, e fa partire lo stesso gli script bloccati che aspettano `DOMContentLoaded` o `load`.
- `autoMark` riconosce i tag con `>` dentro un attributo tra virgolette, gli iframe e i pixel dentro `<noscript>`, gli id `GT-`, `ns.html` di Tag Manager, `m.youtube.com` e altri indirizzi di Google Maps.
- Licenza: da MIT a PolyForm Shield 1.0.0 (codice visibile, uso libero anche nei siti dei clienti, vietati i prodotti concorrenti). Le versioni già pubblicate su npm restano MIT.
- `autoMark` toglie i `<link>` con `preconnect`, `dns-prefetch`, `preload`, `prefetch` e `modulepreload` verso i servizi bloccati: il browser li contattava prima del consenso.
- Autore «SitoANorma» nel `package.json`; titolare dei diritti EDX Media SRLS nel `LICENSE` (riga `Required Notice`).

## [0.12.0] - 2026-12-03

Prima versione pubblica.
