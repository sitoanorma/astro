import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { autoMark, buildServices, markedServices, parseAttrs, summary } from '../src/automark.ts';

const page = readFileSync(new URL('./fixtures/page.html', import.meta.url), 'utf8');

test('marca GA4, GTM, Meta Pixel e YouTube; lascia il resto', () => {
  const r = autoMark(page);
  const ids = r.changes.map((c) => c.service);
  assert.deepEqual(ids, ['google-analytics', 'google-analytics', 'google-tag-manager', 'meta-pixel', 'youtube']);
  assert.match(r.html, /<script type="text\/plain" async data-legal-category="analytics" data-legal-service="google-analytics" data-legal-src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-ABC123"><\/script>/);
  assert.match(r.html, /<script type="text\/plain" data-legal-category="marketing" data-legal-service="meta-pixel">\n!function/);
  assert.match(r.html, /<iframe width="560" height="315" title="Video" allowfullscreen data-legal-category="marketing" data-legal-service="youtube" data-legal-src="https:\/\/www\.youtube\.com\/embed\/dQw4w9WgXcQ\?si=a&amp;b=1">/);
  // nessun src rimasto sull'iframe di YouTube
  assert.doesNotMatch(r.html, / src="https:\/\/www\.youtube\.com\/embed\/dQw4w9WgXcQ/);
  // invariati: JSON-LD, script del sito, noscript, commenti, data-automark="off", già marcati
  assert.match(r.html, /<script type="application\/ld\+json">/);
  assert.match(r.html, /<script src="\/js\/app\.js"><\/script>/);
  assert.match(r.html, /<noscript><iframe src="https:\/\/www\.googletagmanager\.com\/ns\.html/);
  assert.match(r.html, /<!-- <iframe src="https:\/\/www\.youtube\.com\/embed\/commentato"><\/iframe> -->/);
  assert.match(r.html, /<iframe src="https:\/\/player\.vimeo\.com\/video\/76979871" data-automark="off"/);
  assert.match(r.html, /<iframe src="https:\/\/www\.google\.com\/maps\/embed\?pb=1" data-legal-category="preferences"/);
});

test('idempotente: una seconda passata non cambia nulla', () => {
  const once = autoMark(page).html;
  const twice = autoMark(once);
  assert.equal(twice.html, once);
  assert.equal(twice.changes.length, 0);
});

test('script module conserva il tipo in data-legal-type', () => {
  const r = autoMark('<script type="module" src="https://static.hotjar.com/c/hotjar-1.js"></script>');
  assert.equal(r.html, '<script type="text/plain" data-legal-category="analytics" data-legal-service="hotjar" data-legal-type="module" data-legal-src="https://static.hotjar.com/c/hotjar-1.js"></script>');
});

test('non tocca lo script con il default di Consent Mode e avvisa', () => {
  const html = "<script>gtag('consent','default',{analytics_storage:'denied'});gtag('js', new Date());gtag('config','G-1');</script>";
  const r = autoMark(html);
  assert.equal(r.html, html);
  assert.equal(r.warnings.length, 1);
});

test('tracker personalizzati ed esclusioni', () => {
  const html = '<script src="https://cdn.matomo.cloud/x/matomo.js"></script><iframe src="https://www.youtube.com/embed/x"></iframe>';
  const r = autoMark(html, {
    exclude: ['youtube'],
    trackers: [{ id: 'matomo', category: 'analytics', service: { name: 'Matomo' }, src: [/matomo\.js/] }],
  });
  assert.deepEqual(r.changes.map((c) => c.service), ['matomo']);
  assert.match(r.html, /<iframe src="https:\/\/www\.youtube\.com\/embed\/x">/);
});

test('attributi tra apici singoli con virgolette', () => {
  const r = autoMark(`<iframe src='https://player.vimeo.com/video/1' title='Il "video"'>`);
  assert.equal(r.html, `<iframe title='Il "video"' data-legal-category="marketing" data-legal-service="vimeo" data-legal-src="https://player.vimeo.com/video/1">`);
});

test('parseAttrs', () => {
  assert.deepEqual(parseAttrs(' async src=a.js data-x="1"'), [
    { name: 'async', value: null, quote: '' },
    { name: 'src', value: 'a.js', quote: '"' },
    { name: 'data-x', value: '1', quote: '"' },
  ]);
});

test('servizi: quelli dell\'utente vincono, quelli trovati si aggiungono, gli sconosciuti si segnalano', () => {
  const marked = autoMark(page).html;
  const found = markedServices(marked);
  assert.deepEqual(markedServices('<sa-embed provider="vimeo" video-id="1"></sa-embed>'), ['vimeo']);
  assert.deepEqual(found.sort(), ['google-analytics', 'google-maps', 'google-tag-manager', 'meta-pixel', 'youtube']);
  const user = [{ id: 'google-analytics', name: 'GA del sito', category: 'analytics' as const }];
  const b = buildServices([...found, 'widget-x'], user);
  assert.equal(b.services[0]?.name, 'GA del sito');
  assert.deepEqual(b.added.sort(), ['google-maps', 'google-tag-manager', 'meta-pixel', 'youtube']);
  assert.deepEqual(b.unknown, ['widget-x']);
  const meta = b.services.find((s) => s.id === 'meta-pixel');
  assert.equal(meta?.category, 'marketing');
  assert.equal(meta?.provider, 'Meta Platforms Ireland Ltd');
});

test('riepilogo per il log', () => {
  assert.deepEqual(summary(new Map(), 3), ['autoMark: nessun tracker da marcare in 3 pagine.']);
  assert.deepEqual(summary(new Map([['youtube', 1], ['google-analytics', 2]]), 2), [
    'autoMark: 3 elementi marcati in 2 pagine.',
    '  google-analytics: 2',
    '  youtube: 1',
  ]);
});
