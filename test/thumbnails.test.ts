import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addPosters, fetchThumb, findEmbeds } from '../src/thumbnails.ts';

const html = '<sa-embed provider="youtube" video-id="dQw4w9WgXcQ" title="A"></sa-embed><sa-embed provider="vimeo" video-id="76979871" title="B"></sa-embed><sa-embed provider="youtube" video-id="x" poster="/p.jpg"></sa-embed><sa-embed provider="maps" q="Roma"></sa-embed>';

test('trova i video senza poster', () => {
  assert.deepEqual(findEmbeds(html), [
    { provider: 'youtube', id: 'dQw4w9WgXcQ' },
    { provider: 'vimeo', id: '76979871' },
  ]);
});

test('aggiunge il poster', () => {
  const out = addPosters(html, new Map([['youtube:dQw4w9WgXcQ', '/_sitoanorma/thumbs/youtube-dQw4w9WgXcQ.jpg']]));
  assert.match(out, /<sa-embed provider="youtube" video-id="dQw4w9WgXcQ" title="A" poster="\/_sitoanorma\/thumbs\/youtube-dQw4w9WgXcQ\.jpg">/);
  assert.match(out, /<sa-embed provider="vimeo" video-id="76979871" title="B">/);
});

test('fetchThumb: YouTube diretto, Vimeo via oEmbed', async () => {
  const calls: string[] = [];
  const f = async (url: string) => {
    calls.push(url);
    return {
      ok: true,
      status: 200,
      json: async () => ({ thumbnail_url: 'https://i.vimeocdn.com/video/1.jpg' }),
      arrayBuffer: async () => new Uint8Array([1, 2]).buffer,
    };
  };
  assert.deepEqual(await fetchThumb({ provider: 'youtube', id: 'abc' }, f), new Uint8Array([1, 2]));
  await fetchThumb({ provider: 'vimeo', id: '7' }, f);
  assert.deepEqual(calls, [
    'https://i.ytimg.com/vi/abc/hqdefault.jpg',
    'https://vimeo.com/api/oembed.json?url=https%3A%2F%2Fvimeo.com%2F7&width=1280',
    'https://i.vimeocdn.com/video/1.jpg',
  ]);
});
