// Render both public HTML versions and a local, first-party language switch.
// Only authored strings are translated. Imported artwork and user text stay opaque.
import { readFileSync } from "node:fs";
const records = JSON.parse(readFileSync(new URL("./english.json", import.meta.url), "utf8"));
const en = value => Object.hasOwn(records, value) ? records[value] : value;

export function englishMarkup(markup, home, product) {
  function translated(value) {
    const raw = value.trim();
    const key = raw.replace(/\r\n?/g, '\n');
    if (!key) return value;
    if (/[\u3400-\u9fff]/u.test(key) && !Object.hasOwn(records, key))
      throw new Error("Untranslated public text: " + key.slice(0, 90));
    return value.replace(raw, () => en(key).replaceAll("&", "&amp;").replaceAll('"', "&quot;"));
  }
  return markup.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<!--[\s\S]*?-->|<(?:[^>"']|"[^"]*"|'[^']*')+>|[^<]+/gi, part => {
    if (/^<script\b/i.test(part)) {
      if (!part.includes('type="application/ld+json"')) return part;
      return part.replace(/\{[\s\S]*\}/, raw => {
        const graph = JSON.parse(raw);
        const site = graph["@graph"].find(rec => rec["@type"] === "WebSite");
        site.name = product;
        site.alternateName = site.alternateName.filter(x => x !== product);
        site.inLanguage = ["zh-CN", "en"];
        return JSON.stringify(graph, null, 2);
      });
    }
    if (/^<style\b|^<!--/i.test(part)) return part;
    if (!part.startsWith("<")) return translated(part);
    if (/^<html\b/i.test(part)) return part.replace('lang="zh-CN"', 'lang="en"');
    if (/^<link\b/.test(part) && part.includes('rel="alternate"')) return part;
    if (/^<link\b/.test(part) && part.includes('rel="canonical"') || /^<meta\b/.test(part) && part.includes('property="og:url"'))
      return part.replace(home, home + "en/");
    return part.replace(/\b(alt|title|aria-label|aria-description|placeholder|content|href|data-tip)="([^"]*)"/g,
      (_, attr, value) => attr + '="' + translated(value) + '"');
  });
}

export function alternates(home) {
  return [["zh-CN",home],["en",home+"en/"],["x-default",home]]
    .map(([lang, url]) => '<link rel="alternate" hreflang="'+lang+'" href="'+url+'">').join("\n");
}

function chooseInitial(storageName, initial) {
  const valid = value => value === "zh-CN" || value === "en";
  const explicit = new URL(location.href).searchParams.get("lang");
  if (valid(explicit)) return explicit;
  if (initial === "en" || /^\/en(?:\/|$)/.test(location.pathname)) return "en";
  try {
    const preferred = localStorage.getItem(storageName);
    if (valid(preferred)) return preferred;
  } catch {}
  for (const entry of navigator.languages?.length ? navigator.languages : [navigator.language]) {
    if (/^zh(?:-|$)/i.test(entry)) return "zh-CN";
    if (/^en(?:-|$)/i.test(entry)) return "en";
  }
  return "zh-CN";
}

export function languageScript(storageName) {
  return "(" + bootstrap.toString() + ")(" + JSON.stringify(records) + "," + JSON.stringify(storageName) + "," + chooseInitial.toString() + ");";
}

// Independent privacy/license pages have no editor. Use their authored
// documents for both languages, including the standalone no-script fallback.
export function documentLanguageScript(storageName, name) {
  return "(" + showDocument.toString() + ")(" + JSON.stringify(storageName) + "," +
    JSON.stringify(name) + "," + chooseInitial.toString() + ");";
}

function showDocument(storageName, name, chooseInitial) {
  "use strict";
  const root = document.documentElement;
  const initial = root.lang;
  const current = chooseInitial(storageName, initial);
  const base = new URL(initial === "en" ? "../" : "./", location.href);
  const alternate = document.getElementById("other-language");
  if (current !== initial) {
    document.querySelector("main").replaceWith(alternate.content.cloneNode(true));
    document.title = alternate.dataset.title;
    root.lang = current;
  }
  alternate.remove();
  const home = document.querySelector("main a:first-child");
  const switchLink = document.querySelector("main a[hreflang]");
  const english = current === "en";
  const target = english ? "zh-CN" : "en";
  const forced = new URL(location.href).searchParams.get("lang") === "zh-CN";
  home.href = new URL(english ? "en/" : forced ? "?lang=zh-CN" : "./", base).href;
  switchLink.lang = target;
  switchLink.title = english ? "切换到中文" : "Switch to English";
  switchLink.href = new URL(english ? name + "?lang=zh-CN" : "en/" + name, base).href;
  switchLink.addEventListener("click", () => {
    try { localStorage.setItem(storageName, target); } catch {}
  });
}

function bootstrap(labels, storageName, chooseInitial) {
  "use strict";
  const root = document.documentElement;
  const initial = root.lang === "en" ? "en" : "zh-CN";
  let lang = chooseInitial(storageName, initial);
  let pinned = ["zh-CN","en"].includes(new URL(location.href).searchParams.get("lang"));
  const listeners = [];
  const active = new Map();
  const base = document.currentScript?.src ? new URL("../", document.currentScript.src) : null;
  const display = [];
  const originals = new Map(Object.entries(labels).reverse().map(([zh, en]) => [en, zh]));
  const tr = key => lang === "en" && Object.hasOwn(labels, key) ? labels[key] : key;
  function track(value, change) {
    const raw = value.trim();
    if (!raw) return;
    const key = initial === "en" ? originals.get(raw) : raw;
    if (key && Object.hasOwn(labels, key)) {
      display.push(() => change(value.replace(raw, () => tr(key))));
    }
  }
  // Capture static text and accessibility labels exactly once, before the app
  // restores any user-entered data. Never walk or rewrite the live editor.
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.parentElement.closest("script,style,noscript,textarea")) continue;
    const target = node;
    track(target.data, value => { if (target.isConnected) target.data = value; });
  }
  const attrs = ["title","aria-label","aria-description","alt","placeholder","data-tip"];
  for (const element of document.body.querySelectorAll("a[href],[title],[aria-label],[aria-description],[alt],[placeholder],[data-tip]")) {
    for (const name of element.matches("a") ? [...attrs, "href"] : attrs) {
      if (element.hasAttribute(name)) track(element.getAttribute(name), value => element.setAttribute(name, value));
    }
  }
  track(document.title, value => { document.title = value; });
  function paint() {
    root.lang = lang;
    for (const change of display) change();
    for (const [element, render] of active) element.textContent = render();
    if (base) {
      for (const anchor of document.body.querySelectorAll('.pwa-panel a[href]')) {
        const name = new URL(anchor.getAttribute("href"), base).pathname.split("/").pop();
        if (["privacy.html","legal.html"].includes(name)) {
          const link = new URL((lang === "en" ? "en/" : "") + name, base);
          if (pinned && lang === "zh-CN") link.searchParams.set("lang", lang);
          anchor.href = link.href;
        }
      }
    }
    for (const notify of listeners) notify();
  }
  const api = {
    bindText(element, render) {
      active.set(element, render);
      element.textContent = render();
    },
    unbind: element => active.delete(element),
    localize: text => tr(originals.get(text) ?? text),
    tr, current: () => lang, onChange: fn => listeners.push(fn),
    toggle() {
      pinned = true;
      lang = lang === "en" ? "zh-CN" : "en";
      try { localStorage.setItem(storageName, lang); } catch {}
      // Keep the displayed page in place, including a running game, an
      // unsaved canvas, an embed token and the scroll position.
      try {
        const url = new URL(location.href);
        url.searchParams.set("lang", lang);
        history.replaceState(history.state, "", url);
      } catch {}
      paint();
    },
  };
  const template = document.body.querySelector?.("#savedWorkTemplate");
  if (template) listeners.push(() => {
    template.content.querySelector('[data-action="overwrite"]').textContent = tr("覆盖存档");
  });
  window.ForgeLanguage = api;
  paint();
}

// Compile the web variant from the same authored literals. The downloadable,
// self-contained editor keeps its original code and storage format.
export function webCode(source, kind) {
  const reverse = new Map(Object.entries(records).map(([key, val]) => [val, key]));
  const strings = /"(?:[^"\\\n]|\\.)*"/g;
  const expression = text => "window.ForgeLanguage.tr(" + JSON.stringify(text) + ")";
  if (kind === "core") {
    return source.replace(strings, token => {
      const key = reverse.get(JSON.parse(token));
      // Only assertion messages and the three validation labels, never schema values.
      return key && (token.endsWith('."') || /^"(?:Project|Conversion options|Raster options)"$/.test(token))
        ? expression(key) : token;
    });
  }
  let code = source.replace(strings, token => {
    const text = JSON.parse(token);
    if (!/[\u3000-\u9fff]/.test(text)) return token;
    if (!Object.hasOwn(records, text)) throw new Error("Untranslated " + kind + " message: " + text);
    return expression(text);
  });
  if (kind !== "editor") return code;
  function change(from, to) {
    if (!code.includes(from)) throw Error("Editor language hook missing: " + from);
    code = code.replaceAll(from, () => to);
  }
  // Root and /en/ share the same draft and named artwork library. A
  // separately hosted preview keeps its own subdirectory scope.
  change('new URL(".", location.href).pathname', 'new URL("../", document.currentScript.src).pathname');
  change('    candidate = null;', '    candidate = null;\n    window.ForgeLanguage.unbind($("previewInfo"));');
  // Built-in examples have authored names. Imported filenames, saved titles
  // and the complete project data do not go through the dictionary.
  change("example.name", "window.ForgeLanguage.tr(example.name)");
  change('const publicSiteUrl = "https://glintile.game.brothforge.com/";',
    'const publicSiteUrl = () => "https://glintile.game.brothforge.com/" + (window.ForgeLanguage.current() === "en" ? "en/" : "");');
  change("= publicSiteUrl;", "= publicSiteUrl();");
  change("url: publicSiteUrl,", "url: publicSiteUrl(),");
  change("writeText(publicSiteUrl)", "writeText(publicSiteUrl())");
  // Replace the previous binding on each status change. No redraw resets
  // the canvas, tool, orientation, undo history or draft in the browser.
  const reactive = /(\$\("(?:saveStatus|pageScrollLabel|hint|previewInfo|orientationHint|selectedColor|restoreNotice)"\)(?:\.querySelector\("span"\))?)\.textContent =\s*([^;]+);/g;
  code = code.replace(reactive, (all, node, value) =>
    "window.ForgeLanguage.bindText(" + node + ", () => " + value + ");");
  change('$("imageName").textContent = window.ForgeLanguage.tr(example.name) + window.ForgeLanguage.tr(" · 内置参考");',
    'window.ForgeLanguage.bindText($("imageName"), () => window.ForgeLanguage.tr(example.name) + window.ForgeLanguage.tr(" · 内置参考"));');
  change('$("imageName").textContent = window.ForgeLanguage.tr("PNG / JPEG / WebP，最多 25 MB");',
    'window.ForgeLanguage.bindText($("imageName"), () => window.ForgeLanguage.tr("PNG / JPEG / WebP，最多 25 MB"));');
  change('f.name + " · " + im.naturalWidth + " × " + im.naturalHeight;',
    'f.name + " · " + im.naturalWidth + " × " + im.naturalHeight;\n      window.ForgeLanguage.unbind($("imageName"));');
  change('  new ResizeObserver(resize).observe(stage);',
    '  window.ForgeLanguage.onChange(' + refreshEditor.toString() + ');\n  new ResizeObserver(resize).observe(stage);');
  return code;
}

// Included only in the web editor closure. Existing dialogs are modal so a
// language switch cannot replace a project name that is being typed.
function refreshEditor() {
  const { tr, localize } = window.ForgeLanguage;
  $("pageScrollToggle").setAttribute("aria-label", tr(pageScroll
    ? "回编辑：恢复画布上色和缩放" : "滑页面：在图片上也能上下滚动"));
  $("refOpacity").title = tr($("viewMode").value === "trace"
    ? "描绘底图透明度" : "仅在“描着画”模式可用");
  if ($("restore").title) $("restore").title = localize($("restore").title);
  for (const id of ["convert", "offlineStatus", "installHelp"]) {
    const el = $(id);
    if (el) el.textContent = localize(el.textContent);
  }
  for (const button of document.querySelectorAll(".example-button")) {
    const sample = EXAMPLES.find(x => x.id === button.dataset.example);
    if (!sample) continue;
    button.querySelector("strong").textContent = tr(sample.name);
    button.querySelector("img").alt = tr(sample.name) + tr("示例");
    button.querySelector("small").textContent = sample.project.width + " × " +
      sample.project.height + " · " + sample.project.palette.length + tr(" 色");
  }
  // Hide a transient notification rather than inspecting user-authored
  // names or filenames that the notification may contain.
  $("toast").className = "toast";
  status();
  drawReference();
}
