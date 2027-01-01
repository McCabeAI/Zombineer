import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Script} from 'node:vm';
import {renderHTML} from '../build.mjs';

const html = await readFile('index.html', 'utf8');

test('the committed HTML matches a clean build from source', async () => {
  assert.equal(html === await renderHTML(), true, 'Run npm run build and commit index.html');
});

test('the game loads as one classic script with inline styles and no network assets', () => {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1);
  new Script(scripts[0][1]);
  const markup = html.replace(scripts[0][0], '');
  assert.doesNotMatch(markup, /<script\b|\bsrc\s*=|@import|url\(|<link[^>]+stylesheet/i);
  assert.match(markup, /<style>[\s\S]+<\/style>/);
  assert.match(markup, /connect-src 'none'/);
  assert.match(markup, /The MIT License[\s\S]+three\.js authors/);
  assert.match(markup, /Planck\.js[\s\S]+Erin Catto, Ali Shakiba/);
  for (const place of ['camp', 'valley', 'town']) {
    assert.ok(markup.includes('data-place="' + place + '"'));
  }
});
