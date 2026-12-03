import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG_MARK, declarationTag, headScript, hoistHead, safeJson, serializableConfig } from '../src/head.ts';

test('safeJson non chiude lo script', () => {
  assert.equal(safeJson({ a: '</script><!--' }), '{"a":"\\u003c/script\\u003e\\u003c!--"}');
});

test('headScript: config e poi default di Consent Mode', () => {
  const js = headScript({ config: { policyVersion: '1' }, consentMode: true });
  assert.ok(js.startsWith(`${CONFIG_MARK}window.legalConsentConfig={"policyVersion":"1","googleConsentMode":true};`));
  assert.match(js, /gtag\("consent","default",\{"ad_storage":"denied"/);
  const plain = headScript({ config: {}, consentMode: false });
  assert.doesNotMatch(plain, /gtag/);
});

test('headScript: opzioni di Consent Mode', () => {
  const js = headScript({ config: {}, consentMode: { waitForUpdate: 900, urlPassthrough: true } });
  assert.match(js, /"wait_for_update":900/);
  assert.match(js, /url_passthrough/);
  assert.match(js, /"googleConsentMode":\{"waitForUpdate":900,"urlPassthrough":true\}/);
});

test('serializableConfig toglie le funzioni', () => {
  const r = serializableConfig({ policyVersion: '1', onConsent: () => {} });
  assert.deepEqual(r.config, { policyVersion: '1' });
  assert.deepEqual(r.dropped, ['onConsent']);
});

test('hoistHead porta la config dopo <meta charset> e aggiunge la dichiarazione', () => {
  const html = `<html><head><meta charset="utf-8"><script src="/a.js"></script><title>x</title><script>${CONFIG_MARK}window.legalConsentConfig={};</script></head><body></body></html>`;
  const decl = declarationTag([{ id: 'youtube', name: 'YouTube', category: 'marketing' }], '2026-12-01');
  const out = hoistHead(html, decl);
  assert.equal(
    out,
    `<html><head><meta charset="utf-8"><script>${CONFIG_MARK}window.legalConsentConfig={};</script><script type="application/json" data-legal="cookie-declaration">{"v":"0.1","updated":"2026-12-01","services":[{"id":"youtube","name":"YouTube","category":"marketing"}]}</script><script src="/a.js"></script><title>x</title></head><body></body></html>`,
  );
  assert.equal(hoistHead('<html><head></head></html>'), '<html><head></head></html>');
});
