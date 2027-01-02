import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from './adsense-worker.mjs';
const ads = readFileSync(new URL('../public/ads.txt',import.meta.url),'utf8');
test('only exact apex and www ads.txt GET and HEAD return the expected static proof', async()=>{
  for(const host of ['islami.or.id','www.islami.or.id']) {
    const url = `https://${host}/ads.txt`;
    const r=worker.fetch(new Request(url));assert.equal(r.status,200);assert.match(r.headers.get('content-type'),/^text\/plain/);assert.equal(await r.text(),ads);assert.equal(r.headers.get('set-cookie'),null);
    const h=worker.fetch(new Request(url,{method:'HEAD'}));assert.equal(h.status,200);assert.equal(await h.text(),'');
    for(const method of ['POST','PUT','DELETE','OPTIONS'])assert.equal(worker.fetch(new Request(url,{method})).status,405);
    for(const path of ['/','/ads.txt/other','/akun','/api/donate','/checkout'])assert.equal(worker.fetch(new Request(`https://${host}${path}`)).status,404);
  }
  assert.equal(worker.fetch(new Request('https://berita.islami.or.id/ads.txt')).status,404);
});
