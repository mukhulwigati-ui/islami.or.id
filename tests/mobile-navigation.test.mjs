import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { MOBILE_NAV_ITEMS, showMobileNavigation, activeMobileTab, isStudioPath } from "../lib/mobile-navigation.ts";

const read = name => readFileSync(new URL("../" + name, import.meta.url), "utf8");

test("all five app navigation destinations are existing routes", () => {
  assert.deepEqual(
    MOBILE_NAV_ITEMS.map(item => [item.label, item.href]),
    [["Beranda", "/"], ["Program", "/program"], ["Donasi Saya", "/donasi-saya"], ["Berita", "https://berita.islami.or.id/"], ["Akun", "/akun"]]
  );
  for (const { href } of MOBILE_NAV_ITEMS) {
    if (href.startsWith("https://")) assert.equal(href,"https://berita.islami.or.id/");
    else assert.ok(existsSync(new URL("../app" + (href === "/" ? "" : href) + "/page.tsx", import.meta.url)), href);
  }
  assert.equal(MOBILE_NAV_ITEMS.find(item => item.href === "/akun").private, true);
  assert.equal(MOBILE_NAV_ITEMS.find(item => item.href === "/donasi-saya").private, true);
});

test("nav available on public pages, not over studio or transactional action bars", () => {
  for (const path of ["/", "/program", "/news", "/news/article", "/kalkulator", "/bantuan", "/search", "/login", "/akun", "/donasi-saya"]) {
    assert.ok(showMobileNavigation(path), path);
  }
  for (const path of ["/studio", "/studio/news", "/campaign/wakaf", "/donation/success", "/pay-qris/test", "/thank-you"]) {
    assert.ok(!showMobileNavigation(path), path);
  }
  assert.ok(!isStudioPath("/studio-article"));
  assert.ok(showMobileNavigation("/campaign-article"));
});

test("only one tab is marked active, including subroutes and account redirect", () => {
  for (const [path, activeHref] of [
    ["/", "/"], ["/program", "/program"], ["/kalkulator", "/program"], ["/news/article", null],
    ["/donasi-saya", "/donasi-saya"], ["/kuitansi", "/donasi-saya"], ["/akun", "/akun"], ["/login", "/akun"],
    ["/notifikasi", "/akun"], ["/bantuan", null],
  ]) {
    const active = MOBILE_NAV_ITEMS.filter(item => activeMobileTab(path, item.href));
    assert.deepEqual(active.map(item => item.href), activeHref ? [activeHref] : []);
  }
});

test("single mobile nav is outside the auth-dependent wrapper and no service env is needed", () => {
  const root = read("app/layout.tsx");
  const shell = read("components/MobileAppShell.tsx");
  const wrapper = read("components/LayoutClientWrapper.tsx");
  assert.match(root, /<MobileAppShell>\s*<LayoutClientWrapper>/);
  assert.doesNotMatch(root, /import BottomNav/);
  assert.doesNotMatch(wrapper, /<nav\s+aria-label="Bottom Navigation"/);
  assert.doesNotMatch(shell, /supabase|process\.env|createBrowserClient|fetch\(/i);
  assert.match(shell, /aria-current=/);
  assert.match(shell, /prefetch=\{/);
});

test("desktop/tablet frame and bottom nav share 480px max width, full mobile, safe-area inset", () => {
  const css = read("app/globals.css");
  assert.match(css, /--islami-shell-width:\s*480px/);
  assert.match(css, /--islami-nav-height:\s*65px/);
  assert.match(css, /\.islami-app-shell\s*\{[\s\S]*?width:\s*100%;[\s\S]*?max-width:\s*var\(--islami-shell-width\)/);
  assert.match(css, /\.islami-bottom-nav\s*\{[\s\S]*?position:\s*fixed;[\s\S]*?width:\s*100%;[\s\S]*?max-width:\s*var\(--islami-shell-width\)/);
  assert.match(css, /env\(safe-area-inset-bottom, 0px\)/);
  assert.match(read("app/layout.tsx"), /viewportFit:\s*"cover"/);
});
