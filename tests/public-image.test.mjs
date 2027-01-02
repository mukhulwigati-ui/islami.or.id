import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { publicImageProps } from '../lib/public-image.mjs';
import { classifyRequest } from '../lib/request-policy.ts';

const asset = 'https://cdn.sanity.io/images/xqggeww8/production/abcd-1536x1024.png';
test('main public images use a bounded responsive source set and retain aspect ratio', () => {
  const thumb = publicImageProps(asset, 'thumb');
  assert.equal(thumb.src, asset + '?w=256&fit=max&auto=format&q=80');
  assert.match(thumb.sizes, /128px, 112px/);
  assert.equal(thumb.srcSet.split(', ').length, 3);
  const hero = publicImageProps(asset, 'banner');
  assert.match(hero.srcSet, /w=900&fit=max&auto=format&q=80 900w$/);
  assert.match(hero.sizes, /448px/);
  assert.match(publicImageProps(asset, 'campaign').sizes, /192px/);
  const small = publicImageProps(asset.replace('1536x1024', '100x80'), 'banner');
  assert.equal(small.srcSet.split(', ').length, 1);
  assert.match(small.srcSet, /w=100&fit=max&auto=format&q=80 100w$/);
});
test('not an arbitrary image proxy; existing crop, third-party and animated image links are unchanged', () => {
  for (const url of [asset+'?rect=0,0,100,100',asset.replace('xqggeww8','another-project'),asset.replace('production','another-dataset'),asset.replace('.png','.gif'),asset.replace('https:','http:'),'https://example.com/file.png','/images/other.png']) {
    assert.deepEqual(publicImageProps(url, 'banner'), {src:url});
  }
});
test('smaller public assets exist and retain their exact image-only access rules', () => {
  assert.deepEqual(publicImageProps('/images/banner.png', 'thumb'), {src:'/images/banner-800.webp'});
  for (const [file, ceiling] of [['logo-islami-384.webp',25000],['banner-800.webp',60000]]) {
    const binary=readFileSync(new URL('../public/images/'+file,import.meta.url));
    assert.equal(binary.subarray(8,12).toString(), 'WEBP');
    assert.ok(binary.length < ceiling);
    assert.equal(classifyRequest('/images/'+file,'GET'),'public');
    assert.equal(classifyRequest('/images/'+file,'POST'),'deny');
  }
});
test('hero is eager and highest priority only for initial banner; program images load lazily; failed derivative retries original', () => {
  const source = file=>readFileSync(new URL('../components/'+file+'.tsx', import.meta.url),'utf8');
  assert.match(source('Hero'), /loading=\{index === 0 \? 'eager' : 'lazy'\}/);
  assert.match(source('Hero'), /fetchPriority=\{index === 0 \? 'high' : 'low'\}/);
  assert.equal((source('Campaign').match(/loading="lazy"/g)||[]).length,4);
  assert.match(source('PublicImage'), /failedSource === src \? \{src\}/);
  assert.match(source('PublicImage'), /if \(image.src !== src\) setFailedSource\(src\)/);
});
