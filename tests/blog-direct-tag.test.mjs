import test from 'node:test';
import assert from 'node:assert/strict';
import { DIRECT_TAG, tagsHTML } from '../workers/blog/content.mjs';

test('posts published from the admin always end with the direct tag, exactly once', () => {
  const count = (html) => html.split(`>${DIRECT_TAG}<`).length - 1;
  assert.equal(count(tagsHTML([])), 1);
  assert.equal(count(tagsHTML(['随笔', DIRECT_TAG, 'AI'])), 1);
  const html = tagsHTML(['<b>', '随笔'], ' data-astro-cid-x');
  assert.ok(html.includes('&lt;b&gt;'));
  assert.ok(html.endsWith(`<span class="chip direct" title="在网站后台直接写下并发布" data-astro-cid-x>${DIRECT_TAG}</span>`));
});
