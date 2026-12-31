import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import vm from "node:vm";
import { build, root } from "../scripts/build.mjs";
import { createStaticServer } from "../scripts/serve.mjs";
const output = build(),
  read = (p) => fs.readFileSync(path.join(root, p), "utf8");
test("web and standalone isolate PWA capabilities", () => {
  const web = read("dist/web/index.html"),
    standalone = read("dist/standalone/index.html");
  assert.match(web, /manifest.webmanifest/);
  assert.match(web, /install\.[a-f0-9]+\.js/);
  assert.doesNotMatch(
    standalone,
    /serviceWorker|manifest.webmanifest|id="installApp"/,
  );
  assert.match(standalone, /connect-src 'none'/);
  assert.doesNotMatch(web, /<!-- [A-Z_]+ -->/);
});
test("shared editor stays local and both code bundles parse", () => {
  for (const file of ["src/core.cjs", "src/editor.js"]) {
    const s = read(file);
    new vm.Script(s);
    assert.doesNotMatch(s, /\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon)\b/);
  }
  new vm.Script(read("dist/web/sw.js"));
  new vm.Script(read("pwa/install.js"));
});
test("manifest and PNG icons support standalone/maskable/subpath", () => {
  const m = JSON.parse(read("dist/web/manifest.webmanifest"));
  assert.equal(m.scope, "./");
  assert.equal(m.start_url, "./");
  assert.equal(m.display, "standalone");
  assert.equal(m.orientation, "any");
  for (const icon of m.icons) {
    const b = fs.readFileSync(path.join(output.web, icon.src));
    const n = Number(icon.sizes.split("x")[0]);
    assert.equal(b.readUInt32BE(16), n);
    assert.equal(b.readUInt32BE(20), n);
  }
  assert(m.icons.some((i) => i.purpose === "maskable"));
});
test("precache uses reload requests with integrity and scoped caches", () => {
  const sw = read("dist/web/sw.js");
  assert.match(sw, /cache:\s*['"]reload['"]/);
  assert.match(sw, /integrity:\s*p.integrity/);
  assert.match(sw, /registration.scope/);
  assert.doesNotMatch(sw, /install[\s\S]{0,120}skipWaiting/);
  const list = JSON.parse(sw.match(/const PRECACHE\s*=\s*(\[[\s\S]*?\]);/)[1]);
  for (const e of list) {
    const b = fs.readFileSync(
      path.join(output.web, e.url.endsWith("/") ? e.url + "index.html" : e.url),
    );
    assert.equal(
      e.integrity,
      "sha256-" + crypto.createHash("sha256").update(b).digest("base64"),
    );
  }
});
test("authorship and artwork boundaries are explicit, no private source identifiers", () => {
  assert.match(read("artworks/LICENSE.md"), /不允许商用/);

  assert.match(read("README.md"), /## English/);
  assert.equal(
    JSON.parse(read("package.json")).license,
    JSON.parse(read("release.config.json")).codeLicense || "UNLICENSED",
  );
  const files = [
    "src/index.html",
    "src/editor.js",
    "src/core.cjs",
    "README.md",
    "docs/ARCHITECTURE.md",
  ];
  for (const p of files)
    assert.doesNotMatch(
      read(p),
      /libfile_[a-f0-9]+|C:\\\\Users\\\\|F:\\\\Coding\\\\|sk-[a-zA-Z0-9]{20,}|ghp_[a-zA-Z0-9]{20,}/,
    );
});

test("app version is consistent in package, lockfile, both builds and cache identity", () => {
  const version = JSON.parse(read("package.json")).version,
    lock = JSON.parse(read("package-lock.json"));
  assert.equal(lock.version, version);
  assert.equal(lock.packages[""].version, version);
  assert.equal(output.appVersion, version);
  for (const target of ["web", "standalone"]) {
    const html = read("dist/" + target + "/index.html");
    assert(
      html.includes('name="application-version" content="' + version + '"'),
    );
    assert(html.replace(/\s+/g, " ").includes("Glintile · " + version));
  }
  assert(output.version.startsWith(version + "-"));
});

test("header uses the generated PWA logo in both builds without a tagline", () => {
  const icon = fs.readFileSync(path.join(output.web, "icons/icon-192.png"));
  for (const target of ["web", "standalone"]) {
    const html = read("dist/" + target + "/index.html"),
      logo = html.match(/<img\s[^>]*class="brand-icon"[^>]*>/)?.[0];
    assert(logo, target + " header must contain an actual logo image");
    const src = logo.match(/src="([^"]+)"/)[1];
    if (target === "web") assert.equal(src, "./icons/icon-192.png");
    else assert.deepEqual(Buffer.from(src.split(",")[1], "base64"), icon);
    assert.doesNotMatch(html, /一颗一颗，点亮小小喜欢|· 试作/);
  }
});

test("share icon preserves the site's established curved-arrow glyph", () => {
  const html = read("dist/web/index.html"),
    share = html.match(/<button\s[^>]*id="headerShare"[\s\S]*?<\/button>/)[0];
  assert(
    share.includes(
      'd="M9 5H6a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-3"',
    ),
  );
  assert(
    share.includes(
      'd="M7 16C7.8 9.6 11.8 6 17 6V2.5L23 8.5L17 14.5V11C12.5 11 9.7 12.7 7 16Z"',
    ),
  );
  assert.match(share, /fill="currentColor"\s+stroke="none"/);
});

test("web feedback gift uses the existing site destination without adding it to standalone", () => {
  const web = read("dist/web/index.html"),
    standalone = read("dist/standalone/index.html");
  assert(
    web.includes(
      'href="https://www.brothforge.com/faq/feedback.html#feedback-q01"',
    ),
  );
  assert(web.includes('aria-label="填写反馈赢「月度共创礼」"'));
  assert(web.includes('d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13"'));
  assert.doesNotMatch(standalone, /class="keep-button site-feedback"/);
  assert(web.includes('aria-label="Glintile · 点灯匣"'));
  assert(web.includes('class="brand-wordmark"'));
});

test("Chinese lettering is drawn from shared geometry while the approved English wordmark is preserved", () => {
  const html = read("src/index.html"),
    english = html.match(/<svg\s+class="brand-wordmark"[\s\S]*?<\/svg>/)[0],
    chinese = html.match(/<svg\s+class="chinese-name"[\s\S]*?<\/svg>/)?.[0];
  assert(
    chinese,
    "Chinese brand must use custom lettering rather than system font text",
  );
  for (const character of ["点", "灯", "匣"])
    assert(chinese.includes('data-character="' + character + '"'));
  assert.equal((chinese.match(/<circle/g) || []).length, 4);
  assert.equal(
    crypto
      .createHash("sha256")
      .update(english.replace(/\s+/g, " "))
      .digest("hex"),
    "8467ead8c36ae1e424e5a3af8469760fccec66bea37a9f021b3ca769da1dd2b1",
  );
});

test("crawler endpoints serve the public canonical URL outside the offline cache", async (t) => {
  const server = createStaticServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port;
  const site = JSON.parse(read("release.config.json")).siteUrl;
  const robots = await fetch(base + "/robots.txt", { redirect: "error" });
  const map = await fetch(base + "/sitemap.xml", { redirect: "error" });
  assert.equal(robots.status, 200);
  assert.equal(map.status, 200);
  assert.match(robots.headers.get("content-type"), /^text\/plain\b/);
  assert.match(map.headers.get("content-type"), /^application\/xml\b/);
  const rules = await robots.text();
  assert.match(rules, /^User-agent: \*\r?\nAllow: \/\r?$/m);
  assert.ok(rules.trim().endsWith("Sitemap: " + site + "/sitemap.xml"));
  const xml = await map.text();
  assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  assert.deepEqual([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]), [site + "/", site + "/en/"]);
  assert.ok(read("dist/web/index.html").includes('rel="canonical" href="' + site + '/"'));
  assert.doesNotMatch(read("dist/web/sw.js"), /robots\.txt|sitemap\.xml/);
});

test("the editor identifies its publisher without exposing drafts or indexing policy pages", async (t) => {
  const server = createStaticServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const base = "http://127.0.0.1:" + server.address().port;
  const site = JSON.parse(read("release.config.json")).siteUrl + "/";
  const editor = await (await fetch(base + "/")).text();
  assert.doesNotMatch(editor, /noindex/i);
  assert.equal(editor.match(/<h1\b/g)?.length, 1);
  assert.match(editor, /<noscript>[\s\S]*?LED[\s\S]*?href="https:\/\/www\.brothforge\.com\/"[\s\S]*?<\/noscript>/);
  const graph = JSON.parse(editor.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];
  const website = graph.find((node) => node["@type"] === "WebSite");
  const publisher = graph.find((node) => node["@type"] === "Organization");
  assert.equal(website.url, site);
  assert.equal(website.publisher["@id"], publisher["@id"]);
  assert.equal(publisher["@id"], "https://www.brothforge.com/#organization");
  assert.equal(publisher.name, "骨汤造物所");
  assert.equal(publisher.alternateName, "Brothforge");
  assert.doesNotMatch(read("dist/standalone/index.html"), /application\/ld\+json|rel="canonical"/);
  for (const page of ["privacy", "legal", "404"]) {
    const response = await fetch(base + "/" + page);
    assert.equal(response.status, 200);
    const body = await response.text();
    assert.match(body, /<meta name="robots" content="noindex, follow">/);
    assert.equal(body, read("dist/web/" + page + ".html"));
    if (page !== "404") assert.ok(editor.includes('href="./' + page + '.html"'));
  }
  for (const page of ["/does-not-exist/deep", "/not-an-asset.js"]) {
    const response = await fetch(base + page);
    assert.equal(response.status, 404);
    assert.equal(await response.text(), read("dist/web/404.html"));
  }
});

test("web visitor tools and the About disclosure work without a floating footer", () => {
  const html = read("dist/web/index.html");
  for (const [dir, labels] of [
    ["", ["关于点灯匣", "含 AI 生成/辅助内容", "服务条款", "隐私政策", "退款政策", "联系店长"]],
    ["en/", ["About Glintile", "Includes AI-generated or AI-assisted content", "Terms of Service", "Privacy Policy", "Refund Policy", "Contact the Keeper"]],
  ]) {
    const doc = read("dist/web/" + dir + "index.html");
    assert.doesNotMatch(doc, /data-bfv-footer/);
    const about = doc.match(/<details class="site-legal"[^>]* open>[\s\S]*?<\/details>/)[0];
    assert.deepEqual([...about.matchAll(/href="([^"]+)"/g)].map((m) => m[1]),
      ["copyright", "terms", "privacy", "refund", "contact"].map((slug) => "https://www.brothforge.com/" + dir + slug));
    for (const text of ["© Brothforge", ...labels])
      assert.ok(about.includes(">" + text + "<"));
    assert.match(about, /<span role="note" tabindex="0">/);
    assert.doesNotMatch(about, /policy-q01|©\s*\d{4}|\/faq\//);
  }
  assert.doesNotMatch(read("dist/standalone/index.html"), /bf-visitor|visitor-tools|BrothforgeVisitor|site-legal/);
  for (const name of ["visitor", "visitor-ui"]) {
    assert.ok(html.includes("./" + output.assets[name]));
    assert.ok(output.list.includes("./" + output.assets[name]));
  }
  new vm.Script(read("pwa/bf-visitor.js"));
  new vm.Script(read("pwa/site-footer.js"));
});

test("two separately crawlable language entries share a local PWA and an unchanged artwork library", async (t) => {
  const server = createStaticServer({ basePath: "/preview/" });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const root = "http://127.0.0.1:" + server.address().port + "/preview/";
  const home = JSON.parse(read("release.config.json")).siteUrl + "/";
  for (const [dir, locale] of [["", "zh-CN"], ["en/","en"]]) {
    const url = root + dir;
    const res = await fetch(url, { redirect: "error" });
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.ok(html.includes('<html lang="' + locale + '">'));
    assert.ok(html.includes('rel="canonical" href="' + home + dir + '"'));
    assert.match(html, /name="robots" content="index, follow"/);
    for (const [lang, path] of [["zh-CN", ""],["en","en/"],["x-default",""]])
      assert.ok(html.includes('hreflang="' + lang + '" href="' + home + path + '"'));
    for (const match of html.matchAll(/(?:href|src)="(\.\.?\/[^"]+)"/g)) {
      const target = new URL(match[1], url);
      assert.ok(target.href.startsWith(root));
      assert.equal((await fetch(target)).status, 200, target.href);
    }
    const manifest = await (await fetch(url + "manifest.webmanifest")).json();
    assert.equal(new URL(manifest.id, url).href, root);
    assert.equal(new URL(manifest.scope, url).href, root);
    assert.equal(new URL(manifest.start_url, url).href, url);
    assert.equal(manifest.lang, locale);
    for (const page of ["privacy","legal","not-a-page"]) {
      const doc = await fetch(url + page);
      assert.equal(doc.status, page === "not-a-page" ? 404 : 200);
      const text = await doc.text();
      assert.ok(text.includes('<html lang="' + locale + '">'));
      assert.match(text, /name="robots" content="noindex, follow"/);
      if (page === "not-a-page") {
        assert.ok(text.includes('href="/?lang=zh-CN">返回点灯匣</a>'));
        assert.ok(text.includes('href="/en/">Return to Glintile</a>'));
      }
    }
  }
  for (const name of ["language","core","editor","install","site-footer"])
    new vm.Script(read("dist/web/" + output.assets[name]));
  assert.doesNotMatch(read("dist/standalone/index.html"), /ForgeLanguage/);
  assert.doesNotMatch(read("dist/web/sw.js"), /404\.html/);
});

test("both public licenses and the web editor use the official character names", () => {
  for (const page of ["legal.html","en/legal.html","en/index.html"]) {
    const text = read("dist/web/" + page).replace(/<script[^>]*>[\s\S]*?<\/script>/g, "");
    assert.ok(text.includes("Meow-O and Skeleton"));
    if (page === "en/legal.html") assert.match(text, /in the <a [^>]*>LICENSE file/);
    assert.doesNotMatch(text, /black[ -]?cat|\bBone\b/i);
  }
});

test("auxiliary pages respect browser, remembered and explicit language without overwriting preferences", () => {
  for (const name of ["privacy","legal"]) {
    for (const [dir, query, saved, languages, expected] of [
      ["", "", null, ["fr","en-US","zh"], "en"],
      ["", "", "zh-CN", ["en"], "zh-CN"],
      ["", "", "en", ["zh"], "en"],
      ["", "?lang=zh-CN", "en", ["en"], "zh-CN"],
      ["", "?lang=en", "zh-CN", ["zh"], "en"],
      ["en/", "", "zh-CN", ["zh"], "en"],
      ["en/", "?lang=zh-CN", "en", ["en"], "zh-CN"],
    ]) {
      const html = read("dist/web/" + dir + name + ".html");
      const source = html.match(/<script>([\s\S]*?)<\/script>/)[1];
      const digest = crypto.createHash("sha256").update(source).digest("base64");
      assert.ok(html.includes("default-src 'none'; script-src 'sha256-" + digest + "';"));
      assert.ok(html.includes('name="robots" content="noindex, follow"'));
      const initial = dir ? "en" : "zh-CN";
      const home = {}, language = {addEventListener:(_name, fn)=>{language.switch=fn;}};
      let replaced = false;
      const main = {replaceWith:()=>{replaced=true;}};
      const document = {
        documentElement:{lang:initial},
        getElementById:()=>({content:{cloneNode:()=>({})}, dataset:{title:"other"}, remove(){}}),
        querySelector:selector=>selector==="main" ? main : selector.includes("hreflang") ? language : home,
      };
      const writes = [];
      const localStorage = {getItem:()=>saved,setItem:(key,val)=>writes.push([key,val])};
      const base = "https://localhost/site/";
      const location = new URL(base + dir + name + query);
      vm.runInNewContext(source,{URL,document,location,navigator:{languages},localStorage});
      assert.equal(document.documentElement.lang,expected);
      assert.equal(replaced,expected!==initial);
      assert.deepEqual(writes,[]);
      assert.equal(home.href,base + (expected==="en" ? "en/" : query));
      assert.equal(language.href,base + (expected==="en" ? name+".html?lang=zh-CN" : "en/"+name+".html"));
      assert.equal(language.lang,expected==="en" ? "zh-CN" : "en");
      assert.equal(language.title,expected==="en" ? "切换到中文" : "Switch to English");
      language.switch();
      assert.deepEqual(writes,[["glintile.language", expected==="en" ? "zh-CN" : "en"]]);
    }
  }
});
