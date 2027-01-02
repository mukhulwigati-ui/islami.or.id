import test from "node:test";
import assert from "node:assert/strict";
import { handleRequest, renderPortableText, PORTAL_ORIGIN, MAIN_ORIGIN } from "./worker.mjs";

const example = {
  slug:"artikel-uji",title:"Judul <b>publik</b>",publishedAt:"2025-01-02T01:00:00Z",category:"artikel",
  excerpt:"Isi singkat & berguna",imageUrl:"https://cdn.sanity.io/images/xqggeww8/production/abcd-1200x630.jpg?bad=danger",
  alt:"Sajadah & ponsel",caption:"Ilustrasi AI",
  content:[
    {_type:"block",style:"h1",children:[{_type:"span",text:"Judul bagian"}]},
    {_type:"block",style:"normal",children:[{_type:"span",text:"<script>alert(1)</script>",marks:["bad"]},{_type:"span",text:"Sumber resmi",marks:["safe","strong"]}],markDefs:[{_type:"link",_key:"bad",href:"javascript:alert(1)"},{_type:"link",_key:"safe",href:"https://sihat.kemenag.go.id/jadwal-salat"}]},
    {_type:"block",listItem:"bullet",children:[{_type:"span",text:"satu"}]},
    {_type:"block",listItem:"bullet",children:[{_type:"span",text:"dua"}]},
  ],
};
const req=(path,init)=>new Request(PORTAL_ORIGIN+path,init);
function stub(result, seen=[]) {
  return async (raw, init) => {
    const url=new URL(raw);
    assert.equal(url.origin, "https://xqggeww8.apicdn.sanity.io");
    assert.equal(url.pathname,"/v2026-09-19/data/query/production");
    assert.equal(url.searchParams.get("perspective"),"published");
    assert.equal(init.method,"GET");
    assert.equal(init.redirect,"error");
    const headers=new Headers(init.headers);
    assert.ok(!headers.has("authorization")&&!headers.has("cookie"));
    const groq=url.searchParams.get("query");
    assert.ok(groq.includes('_type == "news"'));
    assert.ok(!groq.includes("donationTransaction") && !groq.includes("donor") && !groq.includes('program->'));
    seen.push(url);
    return Response.json({result});
  };
}

test("portal home lists real published editorial entries, no credentials or incoming cookies",async()=>{
  const seen=[];
  const resp=await handleRequest(req("/",{headers:{Cookie:"fake=secret",Authorization:"Bearer ignored"}}),stub([example],seen));
  const body=await resp.text();
  assert.equal(resp.status,200);
  assert.equal(seen.length,1);
  assert.match(body,/rel="canonical" href="https:\/\/berita.islami.or.id\//);
  assert.match(body,/href="\/news\/artikel-uji"/);
  assert.match(body,/Judul &lt;b&gt;publik&lt;\/b&gt;/);
  assert.doesNotMatch(body,/bad=danger/);
  assert.match(body,/src="https:\/\/cdn.sanity.io\/images\/xqggeww8\/production\/abcd-1200x630.jpg/);
  assert.equal(resp.headers.get("set-cookie"),null);
  assert.equal(resp.headers.get("access-control-allow-origin"),null);
  assert.match(resp.headers.get("content-security-policy"),/script-src 'none'/);
});
test("article details are self-canonical on the editorial subdomain and safe",async()=>{
  const seen=[];
  const resp=await handleRequest(req("/news/artikel-uji"),stub(example,seen));
  const body=await resp.text();
  assert.equal(resp.status,200);
  assert.equal(seen[0].searchParams.get("$slug"),'"artikel-uji"');
  assert.match(body,new RegExp('rel="canonical" href="'+PORTAL_ORIGIN+'/news/artikel-uji"'));
  assert.match(body,/Ilustrasi AI/);
  assert.match(body,/property="og:url" content="https:\/\/berita.islami.or.id\/news\/artikel-uji"/);
  const json=JSON.parse(body.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);
  assert.equal(json["@graph"][0].url,PORTAL_ORIGIN+"/news/artikel-uji");
  assert.equal(json["@graph"][0].headline,example.title);
  assert.equal(json["@graph"][0].datePublished,"2025-01-02T01:00:00.000Z");
  assert.ok(!("author" in json["@graph"][0]));
  assert.equal(json["@graph"][1].itemListElement[2].item,PORTAL_ORIGIN+"/news/artikel-uji");
  assert.doesNotMatch(body,/situs utama islami.or.id<\/a>/);
  assert.match(body,/https:\/\/sihat.kemenag.go.id\/jadwal-salat/);
  assert.match(body,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(body,/javascript:|<script>/);
  assert.match(body,/<ul><li>satu<\/li><li>dua<\/li><\/ul>/);
  assert.equal((body.match(/<h1(?:\s[^>]*)?>/g)||[]).length,1);
});
test("Laporan Umum is an honest empty state, not a donor or transaction feed",async()=>{
  const seen=[];
  const resp=await handleRequest(req("/laporan"),stub([],seen));
  assert.equal(resp.status,200);
  assert.equal(seen[0].searchParams.get("$category"),'"laporan"');
  const body=await resp.text();
  assert.match(body,/Belum ada laporan umum/);
  assert.match(body,/name="robots" content="noindex,follow"/);
});
test("raw reports, unknown categories and future entries are never presented as editorial news",async()=>{
  const resp=await handleRequest(req("/laporan"),stub([{...example,category:"artikel"},{...example,category:"laporan",publishedAt:"2099-01-01T00:00:00Z"}]));
  const body=await resp.text();
  assert.equal(resp.status,200);
  assert.match(body,/Belum ada laporan umum/);
  assert.doesNotMatch(body,/artikel-uji/);
});
test("schema-safe reports become public only via explicit published news category",async()=>{
  const resp=await handleRequest(req("/laporan"),stub([{...example,category:"laporan"}]));
  assert.equal(resp.status,200);
  const body=await resp.text();
  assert.match(body,/artikel-uji/);
  assert.doesNotMatch(body,/Belum ada laporan umum/);
  assert.match(body,/name="robots" content="index,follow/);
});
test("sitemap lists unique published canonical article URLs and populated public sections",async()=>{
  const docs=[example,{...example,slug:"berita-uji",category:"berita"},example,{...example,slug:"belum",publishedAt:"2099-01-01T00:00:00Z"},{...example,slug:"rahasia",category:"private"},{...example,slug:"a/b"}];
  const seen=[];
  const resp=await handleRequest(req("/sitemap.xml"),stub(docs,seen));
  assert.equal(resp.status,200);
  assert.match(resp.headers.get("content-type"),/xml/);
  assert.match(seen[0].searchParams.get("query"),/\[0\.\.\.200\]/);
  const xml=await resp.text();
  assert.match(xml,/berita.islami.or.id\/artikel/);
  assert.match(xml,/berita.islami.or.id\/berita/);
  assert.match(xml,/berita.islami.or.id\/news\/artikel-uji/);
  assert.match(xml,/berita.islami.or.id\/news\/berita-uji/);
  assert.equal((xml.match(/news\/artikel-uji/g)||[]).length,1);
  assert.doesNotMatch(xml,/www.islami|\/laporan|\/rahasia|\/belum|\/a%2F/);
  const robots=await (await handleRequest(req("/robots.txt"),stub([]))).text();
  assert.match(robots,/Sitemap: https:\/\/berita.islami.or.id\/sitemap.xml/);
});
test("sitemap uses bounded pages for future published detail URLs",async()=>{
  const seen=[];
  const page=Array.from({length:200},(_,i)=>({...example,slug:"artikel-"+i}));
  const fetcher=async(raw,init)=>stub(seen.length===0?page:[{...example,slug:"artikel-200"}],seen)(raw,init);
  const r=await handleRequest(req("/sitemap.xml"),fetcher);
  assert.equal(r.status,200);
  assert.equal(seen.length,2);
  assert.match(seen[1].searchParams.get("query"),/\[200\.\.\.400\]/);
  const xml=await r.text();
  assert.match(xml,/news\/artikel-200/);
  assert.equal((xml.match(/<loc>/g)||[]).length,203);
});
test("private routes, invalid slug and non-read methods never touch upstream",async()=>{
  const reject=async()=>{throw new Error("Unexpected upstream")};
  for(const path of ["/api/campaign/x","/api/news","/auth/callback","/login","/studio","/akun","/donasi-saya","/payment","/checkout","/campaign/a","/news/a%2Fb","/news","/random","/constructor"]) {
    assert.equal((await handleRequest(req(path),reject)).status,404,path);
  }
  // The WHATWG URL parser normalizes encoded dot segments before dispatch;
  // navigating to the resulting root may only access the public editorial list.
  const normalized=req("/news/%2e%2e");
  assert.equal(new URL(normalized.url).pathname,"/");
  assert.equal((await handleRequest(normalized,stub([example]))).status,200);
  const bad=await handleRequest(req("/",{method:"POST"}),reject);
  assert.equal(bad.status,405);
  assert.equal(bad.headers.get("allow"),"GET, HEAD");
  for(const origin of ["https://www.islami.or.id","https://berita.islami.or.id.evil.example","http://berita.islami.or.id","https://unrelated.example"]) {
    assert.equal((await handleRequest(new Request(origin+"/"),reject)).status,421);
  }
});
test("HEAD never returns a body; outage is 503 and missing content is a real 404",async()=>{
  const head=await handleRequest(req("/",{method:"HEAD"}),stub([example]));
  assert.equal(head.status,200);
  assert.equal(await head.text(),"");
  const missing=await handleRequest(req("/news/artikel-uji"),stub(null));
  assert.equal(missing.status,404);
  const unavailable=await handleRequest(req("/"),async()=>new Response("error",{status:503}));
  assert.equal(unavailable.status,503);
  assert.equal(unavailable.headers.get("cache-control"),"no-store");
  assert.equal(unavailable.headers.get("retry-after"),"120");
});
test("pagination is bounded and escapes query parameters; missing pages do not soft-404",async()=>{
  const seen=[];
  const resp=await handleRequest(req("/artikel?page=2"),stub([example],seen));
  assert.equal(resp.status,200);
  assert.match(seen[0].searchParams.get("query"),/\[18\.\.\.37\]/);
  assert.match(await resp.text(),/canonical" href="https:\/\/berita.islami.or.id\/artikel\?page=2"/);
  for (const path of ["/artikel?page=1&page=2","/artikel?page=-1","/artikel?page=999","/artikel?page=%3Cscript%3E","/artikel?page=2"]) {
    assert.equal((await handleRequest(req(path),stub([]))).status,404,path);
  }
});
test("unsafe image origins and editor-injected tags are rejected/escaped",async()=>{
  for(const imageUrl of ["javascript:alert(1)","https://evil.example/image.jpg","https://cdn.sanity.io/images/other-project/production/foo.jpg"]) {
    const body=await (await handleRequest(req("/news/artikel-uji"),stub({...example,imageUrl}))).text();
    assert.ok(body.includes(MAIN_ORIGIN+"/opengraph-image.jpg"));
    assert.doesNotMatch(body,/javascript:|evil.example|other-project/);
  }
  assert.equal(renderPortableText([{_type:"html",children:[{_type:"span",text:"<img onerror=alert(1)>"}]}]),"");
});

test("masthead uses official optimized ISLAMI logo, functional search and four-column latest design",async()=>{
  const next={...example,slug:"artikel-lain",title:"Publikasi lainnya"};
  const resp=await handleRequest(req("/"),stub([example,next]));
  const body=await resp.text();
  assert.equal(resp.status,200);
  assert.match(body,/src="https:\/\/www.islami.or.id\/images\/logo-islami.png"/);
  assert.match(body,/srcset="https:\/\/www.islami.or.id\/_next\/image\?url=%2Fimages%2Flogo-islami.png&amp;w=640&amp;q=75"/);
  assert.doesNotMatch(body,/brand-mark|LIPUTAN|liputan6/);
  assert.match(body,/<form class="search" action="\/cari" method="get" role="search">/);
  assert.match(body,/name="q" maxlength="80"/);
  assert.match(body,/aria-current="page">Beranda/);
  assert.match(body,/aria-label="Jelajahi publikasi"/);
  assert.match(body,/class="spotlight"/);
  assert.match(body,/class="side-list"/);
  assert.match(body,/Publikasi lainnya/);
  assert.doesNotMatch(body,/Terpopuler|Trending/);
  assert.equal((body.match(/class="card"/g)||[]).length,2);
  assert.match(body,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
  assert.match(body,/-webkit-line-clamp:2/);
  assert.match(body,/\.card\{[^}]*box-shadow:none/);
  assert.match(resp.headers.get("content-security-policy"),/form-action 'self'/);
  assert.match(resp.headers.get("content-security-policy"),/script-src 'none'/);
  assert.match(body,/class="date" datetime="2025-01-02T01:00:00.000Z"/);
});

test("portal search is read-only, bounded, parameterized, escaped and deliberately non-indexed",async()=>{
  const seen=[];
  const r=await handleRequest(req("/cari?q=jadwal+salat",{headers:{Authorization:"Bearer ignored",Cookie:"private=ignored"}}),stub([example],seen));
  const html=await r.text();
  assert.equal(r.status,200);
  assert.equal(seen.length,1);
  assert.match(seen[0].searchParams.get("query"),/title match \$terms \|\| pt::text\(content\) match \$terms/);
  assert.ok(!seen[0].searchParams.get("query").includes("jadwal"));
  assert.deepEqual(JSON.parse(seen[0].searchParams.get("$terms")),["jadwal","salat"]);
  assert.match(html,/value="jadwal salat"/);
  assert.match(html,/rel="canonical" href="https:\/\/berita.islami.or.id\/cari"/);
  assert.match(html,/name="robots" content="noindex,follow"/);
  assert.match(html,/Hasil yang ditemukan/);
  assert.equal(r.headers.get("cache-control"),"no-store");
  assert.equal(r.headers.get("x-robots-tag"),"noindex, follow");
  const q='"><img src=x onerror=alert(1)>';
  const suspiciousSeen=[];
  const escaped=await handleRequest(req("/cari?q="+encodeURIComponent(q)),stub([],suspiciousSeen));
  const suspiciousHtml=await escaped.text();
  assert.equal(escaped.status,200);
  assert.ok(!suspiciousSeen[0].searchParams.get("query").includes(q));
  assert.doesNotMatch(suspiciousHtml,/<img src=x onerror|<script>/);
  assert.match(suspiciousHtml,/value="&quot;&gt;&lt;img/);
  assert.match(suspiciousHtml,/Tidak ditemukan publikasi/);
});

test("empty and invalid search terms do not query the CMS; pagination keeps search terms",async()=>{
  const deny=async()=>{throw new Error("unexpected upstream")};
  const empty=await handleRequest(req("/cari"),deny);
  assert.equal(empty.status,200);
  assert.match(await empty.text(),/Masukkan kata kunci/);
  for(const path of ["/cari?q=a&q=b","/cari?q="+("x".repeat(81)),"/cari?q=1+2+3+4+5+6+7+8+9","/cari?q=a%00b","/cari?q=test&page=999"]) {
    assert.equal((await handleRequest(req(path),deny)).status,404,path);
  }
  assert.equal((await handleRequest(req("/cari?q=test",{method:"POST"}),deny)).status,405);
  const docs=Array.from({length:19},(_,i)=>({...example,slug:"artikel-"+i}));
  const r=await handleRequest(req("/cari?q=jadwal+salat&page=2"),stub(docs));
  assert.equal(r.status,200);
  const html=await r.text();
  assert.match(html,/href="\/cari\?q=jadwal%20salat&amp;page=3"/);
  assert.match(html,/href="\/cari\?q=jadwal%20salat"/);
});

test("article detail has readable editorial structure, actual WIB publication time and native sharing",async()=>{
  const data={...example,editorialExcerpt:"",publishedAt:"2025-01-02T01:06:00.000Z"};
  const resp=await handleRequest(req("/news/artikel-uji"),stub(data));
  const body=await resp.text();
  assert.equal(resp.status,200);
  assert.match(body,/<nav class="crumbs" aria-label="Jejak navigasi">/);
  assert.match(body,/<h1 id="article-title">Judul &lt;b&gt;publik&lt;\/b&gt;<\/h1>/);
  assert.match(body,/<span class="dek-label">Cuplikan:<\/span> Isi singkat &amp; berguna/);
  assert.match(body,/Publikasi ISLAMI/);
  assert.doesNotMatch(body,/Redaksi ISLAMI ·|Oleh /);
  assert.match(body,/Diterbitkan 2 Januari 2025, 08:06 WIB/);
  assert.match(body,/src="https:\/\/www.islami.or.id\/images\/icon-192x192.png"/);
  const canonical=PORTAL_ORIGIN+"/news/artikel-uji";
  const encoded=encodeURIComponent(canonical);
  assert.ok(body.includes("https://wa.me/?text=" + encodeURIComponent(data.title+" "+canonical)));
  assert.ok(body.includes("https://www.facebook.com/sharer/sharer.php?u="+encoded));
  assert.ok(body.includes("https://twitter.com/intent/tweet?text="+encodeURIComponent(data.title)+"&amp;url="+encoded));
  assert.ok(body.includes("https://t.me/share/url?url="+encoded+"&amp;text="+encodeURIComponent(data.title)));
  assert.match(body,/target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"/);
  assert.match(body,/id="share-url" readonly value="https:\/\/berita.islami.or.id\/news\/artikel-uji"/);
  assert.match(body,/aria-label="Perbesar gambar artikel"/);
  assert.match(body,/w=1600&amp;fit=max/);
  assert.match(body,/<figcaption>Ilustrasi AI<\/figcaption>/);
  assert.match(resp.headers.get("content-security-policy"),/script-src 'none'/);
  assert.doesNotMatch(body,/<script>|navigator\.clipboard|window\.open/);
  assert.match(body,/class="article-grid single"/);
  assert.match(body,/grid-template-columns:minmax\(0,2\.15fr\) minmax\(250px,1fr\)/);
});

test("explicit editorial excerpt is used as supplied, without falsely labeling it a generated summary",async()=>{
  const r=await handleRequest(req("/news/artikel-uji"),stub({...example,editorialExcerpt:"Ringkasan editor <b>asli</b>"}));
  const body=await r.text();
  assert.match(body,/<p class="article-dek">Ringkasan editor &lt;b&gt;asli&lt;\/b&gt;<\/p>/);
  assert.doesNotMatch(body,/<span class="dek-label">Cuplikan:/);
});

test("related and recent article sidebar only queries same published news selector; current article and duplicates excluded",async()=>{
  const related={...example,slug:"terkait-uji",title:"Judul Terkait Asli",category:"artikel"};
  const recent={...example,slug:"berita-uji",title:"Berita Lainnya",category:"berita"};
  const seen=[];
  let requests=0;
  const fetcher=async(raw,init)=>{
    const isDetail=++requests===1;
    return stub(isDetail ? example : {
      related:[example,{...recent,slug:"salah-kategori"},related,related,{...related,slug:"belum-terbit",publishedAt:"2099-01-01T00:00:00Z"}],
      recent:[example,related,recent,recent,{...recent,slug:"rahasia",category:"private"}],
    },seen)(raw,init);
  };
  const r=await handleRequest(req("/news/artikel-uji"),fetcher);
  const body=await r.text();
  assert.equal(r.status,200);
  assert.equal(requests,2);
  assert.equal(seen[1].searchParams.get("$category"),'"artikel"');
  assert.equal(seen[1].searchParams.get("$slug"),'"artikel-uji"');
  assert.match(seen[1].searchParams.get("query"),/category->slug.current == \$category/);
  assert.match(seen[1].searchParams.get("query"),/slug.current != \$slug/);
  const sidebar=body.split('<aside class="article-sidebar"')[1].split('</aside>')[0];
  assert.ok(sidebar);
  assert.match(sidebar,/Publikasi terkait/);
  assert.match(sidebar,/Publikasi terbaru/);
  assert.match(sidebar,/<section class="sidebar-section related" aria-labelledby="sidebar-related">/);
  assert.match(sidebar,/<section class="sidebar-section latest" aria-labelledby="sidebar-latest">/);
  assert.match(sidebar,/<h2 class="sidebar-title" id="sidebar-related">Publikasi terkait<\/h2>/);
  assert.match(sidebar,/<h2 class="sidebar-title" id="sidebar-latest">Publikasi terbaru<\/h2>/);
  assert.match(sidebar,/<li class="sidebar-feature"><a href="\/news\/terkait-uji">/);
  assert.match(sidebar,/w=640&amp;fit=max/);
  assert.match(sidebar,/w=320&amp;fit=max/);
  assert.match(sidebar,/alt="" width="640" height="360" loading="lazy" decoding="async"/);
  assert.match(sidebar,/alt="" width="120" height="90" loading="lazy" decoding="async"/);
  assert.match(sidebar,/<span class="sidebar-index" aria-hidden="true">01<\/span>/);
  assert.match(sidebar,/class="sidebar-more" href="\/artikel"/);
  assert.match(sidebar,/class="sidebar-more" href="\/"/);
  assert.match(body,/<aside class="article-sidebar" aria-label="Bacaan lainnya">/);
  assert.match(body,/@media\(min-width:800px\) and \(min-height:420px\)\{\.article-sidebar\{position:sticky;top:1rem;align-self:start\}\}/);
  assert.doesNotMatch(body,/\.article-sidebar\{[^}]*?(?:overflow-y:auto|max-height:|scrollbar-width:)/);
  assert.doesNotMatch(sidebar,/<script|onclick=|javascript:/i);

  assert.equal((sidebar.match(/href="\/news\/terkait-uji"/g)||[]).length,1);
  assert.equal((sidebar.match(/href="\/news\/berita-uji"/g)||[]).length,1);
  assert.doesNotMatch(sidebar,/artikel-uji|salah-kategori|belum-terbit|rahasia|Terpopuler/);
  assert.match(body,/class="article-related" aria-label="Baca juga"/);
});

test("related feed outage gracefully leaves full published detail available",async()=>{
  let requests=0;
  const r=await handleRequest(req("/news/artikel-uji"),async(...args)=>{
    if (++requests===1) return stub(example)(...args);
    return new Response("temporary error",{status:503});
  });
  assert.equal(r.status,200);
  const body=await r.text();
  assert.match(body,/Judul &lt;b&gt;publik/);
  assert.match(body,/https:\/\/sihat.kemenag.go.id\/jadwal-salat/);
  assert.match(body,/class="article-grid single"/);
  assert.doesNotMatch(body,/<aside class="article-sidebar"/);
});

test("footer uses official ISLAMI logo, structured real navigation, and only verified official destinations",async()=>{
  const r=await handleRequest(req("/"),stub([example]));
  const html=await r.text();
  const footer=html.split('<footer class="site-footer">')[1].split("</footer>")[0];
  assert.ok(footer,"footer rendered");
  assert.match(footer,/<a class="footer-logo" href="\/" aria-label="ISLAMI Berita – Beranda">/);
  assert.match(footer,/src="https:\/\/www.islami.or.id\/images\/logo-islami.png"/);
  assert.match(footer,/srcset="https:\/\/www.islami.or.id\/_next\/image\?url=%2Fimages%2Flogo-islami.png&amp;w=640&amp;q=75"/);
  assert.match(footer,/aria-label="Informasi dan kebijakan ISLAMI"/);
  assert.match(footer,/aria-label="Jelajahi portal berita"/);
  assert.match(footer,/aria-label="Layanan situs utama ISLAMI"/);
  assert.match(footer,/Hubungi Kami/);
  assert.match(footer,/Hak cipta © \d{4} <strong>islami.or.id<\/strong>/);
  const expected=new Set(["/","/berita","/artikel","/laporan",...["/kontak","/tentang-kami","/kebijakan-privasi","/syarat-ketentuan","/bantuan","/faq","/peta-situs","/","/program","/kalkulator"].map(path=>MAIN_ORIGIN+path)]);
  const actual=new Set([...footer.matchAll(/href="([^"]+)"/g)].map(match=>match[1]));
  assert.deepEqual(actual,expected);
  assert.doesNotMatch(footer,/liputan6|IFCN|Trustworthy|facebook\.com|instagram\.com|mailto:|wa\.me|href="#"/i);
  assert.match(html,/\.site-footer\{[^}]*background:#f1f1f2/);
  assert.match(html,/\.footer-legal\{[^}]*flex-wrap:wrap/);
  assert.match(html,/\.footer-directory\{[^}]*grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\)/);
  assert.match(html,/@media\(min-width:650px\).*\.footer-directory\{grid-template-columns:minmax\(0,1\.35fr\) minmax\(0,1fr\) minmax\(0,1\.1fr\)/);
  assert.match(r.headers.get("content-security-policy"),/script-src 'none'/);
});
test("same footer is present on article detail, sections, search and real not-found pages",async()=>{
  for(const [path,data,status] of [["/news/artikel-uji",example,200],["/berita",[],200],["/artikel",[],200],["/laporan",[],200],["/cari?q=trial",[],200],["/news/tidak-ada",null,404]]) {
    const r=await handleRequest(req(path),stub(data));
    assert.equal(r.status,status,path);
    const body=await r.text();
    assert.match(body,/<footer class="site-footer">/);
    assert.match(body,/aria-label="Jelajahi portal berita"/);
    assert.match(body,/href="https:\/\/www.islami.or.id\/kontak"/);
  }
});

test("search renders a compact text-first result list with real source path, date, category and excerpt",async()=>{
  const malicious={...example,slug:"judul-lain",title:"Kabar <img onerror=alert(1)>",excerpt:"Isi <script>alert(1)</script> & informasi jadwal salat "+("panjang ".repeat(80))};
  const r=await handleRequest(req("/cari?q=jadwal+salat"),stub([example,malicious]));
  const html=await r.text();
  const main=html.split('<main id="main" class="wrap">')[1].split("</main>")[0];
  assert.match(main,/Hasil pencarian untuk “jadwal salat”/);
  assert.match(main,/2 hasil pada halaman 1/);
  assert.match(main,/<ol class="search-result-list" aria-label="Hasil yang ditemukan">/);
  assert.equal((main.match(/class="search-result"/g)||[]).length,2);
  assert.match(main,/href="\/news\/artikel-uji"/);
  assert.match(main,/berita.islami.or.id › news › artikel-uji/);
  assert.match(main,/<h2 class="search-result-title">Judul &lt;b&gt;publik&lt;\/b&gt;<\/h2>/);
  assert.match(main,/2 Januari 2025<\/time> · Artikel — Isi singkat &amp; berguna/);
  assert.match(main,/Isi &lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; informasi/);
  assert.match(main,/panjang…/);
  assert.match(main,/<strong>jadwal<\/strong> <strong>salat<\/strong>/);
  assert.doesNotMatch(main,/class="card"|class="grid"|cdn\.sanity\.io|<script>|<img onerror/);
  assert.match(html,/\.search-results\{width:min\(100%,700px\)/);
  assert.match(html,/@media\(min-width:800px\)\{\.search-results/);
  assert.equal((main.match(/<h1>/g)||[]).length,1);
  assert.match(r.headers.get("content-security-policy"),/script-src 'none'/);
});
test("search empty state is query-specific and pagination does not invent totals",async()=>{
  const empty=await handleRequest(req("/cari?q=xyz"),stub([]));
  const emptyHtml=await empty.text();
  assert.match(emptyHtml,/Hasil pencarian untuk “xyz”/);
  assert.match(emptyHtml,/Tidak ditemukan publikasi yang sesuai/);
  assert.match(emptyHtml,/Periksa kembali ejaan kata kunci/);
  assert.doesNotMatch(emptyHtml,/<ol class="search-result-list"|hasil pada halaman/);
  const data=Array.from({length:19},(_,i)=>({...example,slug:"hasil-"+i}));
  const r=await handleRequest(req("/cari?q=jadwal+salat&page=2"),stub(data));
  const html=await r.text();
  assert.match(html,/18 hasil pada halaman 2 · Masih ada hasil lainnya/);
  assert.equal((html.match(/class="search-result"/g)||[]).length,18);
  assert.doesNotMatch(html,/href="\/news\/hasil-18"/);
  assert.match(html,/aria-label="Halaman hasil pencarian"/);
  assert.match(html,/href="\/cari\?q=jadwal%20salat&amp;page=3" rel="next"/);
});

test("search prefers actual matching body text when ordinary excerpt does not contain a query term",async()=>{
  const seen=[];
  const docs=[{...example,excerpt:"Ringkasan awal artikel",matchingExcerpt:"Pengantar ".repeat(40)+"guru <img onerror=alert(1)> berperan dalam pendidikan."},{...example,slug:"artikel-dua",excerpt:"Ringkasan guru dari redaksi",matchingExcerpt:"Bagian guru kedua"}];
  const r=await handleRequest(req("/cari?q=guru+pendidikan"),stub(docs,seen));
  const h=await r.text();
  assert.equal(r.status,200);
  assert.match(seen[0].searchParams.get("query"),/matchingExcerpt.*match \$terms\[0\].*match \$terms\[1\].*children\[0\.\.\.64\]/);
  assert.deepEqual(JSON.parse(seen[0].searchParams.get("$terms")),["guru","pendidikan"]);
  assert.match(h,/…Pengantar .*<strong>guru<\/strong> &lt;img onerror=alert\(1\)&gt; berperan dalam <strong>pendidikan<\/strong>\./);
  assert.match(h,/Ringkasan <strong>guru<\/strong> dari redaksi/);
  assert.doesNotMatch(h,/Ringkasan awal artikel|Bagian guru kedua|<img onerror/);
});

test("case-insensitive old slug resolves to the exact published portal canonical",async()=>{
  const resp=await handleRequest(req("/news/ARTIKEL-UJI"),stub(example));
  assert.equal(resp.status,308);
  assert.equal(resp.headers.get("location"),PORTAL_ORIGIN+"/news/artikel-uji");
  assert.equal((await handleRequest(req("/news/ARTIKEL-UJI"),stub({...example,slug:"unrelated"}))).status,404);
});

test('lead/card delivery negotiates responsive formats without changing JPEG sharing, source photo or enlargement',async()=>{
  const lead=await (await handleRequest(req('/'),stub([example, {...example,slug:'second'}]))).text();
  assert.match(lead,/rel="preconnect" href="https:\/\/cdn\.sanity\.io"/);
  assert.match(lead,/<img class="lead-photo" src="[^\"]*fm=jpg[^\"]*" srcset="[^\"]*w=480&amp;fit=max&amp;auto=format&amp;q=80 480w/);
  assert.match(lead,/<img class="lead-photo"[^>]*fetchpriority="high"/);
  assert.match(lead,/<img class="photo"[^>]*srcset="[^\"]*auto=format[^\"]*"[^>]*loading="lazy"/);
  const detail=await (await handleRequest(req('/news/artikel-uji'),stub(example))).text();
  assert.match(detail,/property="og:image" content="[^\"]*fm=jpg/);
  assert.match(detail,/href="[^\"]*w=1600&amp;fit=max&amp;fm=jpg&amp;q=80" aria-label="Perbesar gambar artikel"/);
  assert.match(detail,/<img class="photo"[^>]*srcset="[^\"]*auto=format/);
  assert.match(detail,/<figcaption>Ilustrasi AI<\/figcaption>/);
  assert.doesNotMatch(detail,/bad=danger/);
});
