import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { languageScript } from '../scripts/language.mjs';

const load = ({ path = '/', saved = null, languages = [], deny = false } = {}) => {
  const writes = [];
  const root = { lang: path.startsWith('/en/') ? 'en' : 'zh-CN' };
  const document = {
    documentElement: root, title: 'Test',
    body: { querySelectorAll: () => [] },
    createTreeWalker: () => ({ nextNode: () => null }),
  };
  const env = {
    window: {}, document, URL, NodeFilter: { SHOW_TEXT: 4 }, navigator: { languages },
    location: { href: 'https://test.example' + path },
    localStorage: {
      getItem() { if (deny) throw Error('denied'); return saved; },
      setItem(key, value) { if (deny) throw Error('denied'); writes.push([key, value]); },
    },
    history: { state: null, replaceState(_, title, url) { env.location.href = url.href; } },
  };
  runInNewContext(languageScript('app.language'), env);
  return { language: env.window.ForgeLanguage, root, writes, location: env.location };
};

test('explicit language, saved preference, ordered browser languages and Chinese fallback', () => {
  for (const [path, saved, languages, expected] of [
    ['/en/?lang=zh-CN','en',['en-US'],'zh-CN'],
    ['/en/','zh-CN',['zh'],'en'],
    ['/?lang=en','zh-CN',['zh'],'en'],
    ['/?lang=de','en',['zh'],'en'],
    ['/','zh-CN',['en-US'],'zh-CN'],
    ['/',null,['fr','en-GB','zh-TW'],'en'],
    ['/',null,['de','zh-Hant','en'],'zh-CN'],
    ['/',null,['de','ja'],'zh-CN'],
    ['/',null,[],'zh-CN'],
  ]) {
    const app = load({path,saved,languages});
    assert.equal(app.root.lang, expected);
    assert.equal(app.language.current(),expected);
    assert.deepEqual(app.writes, []);
  }
});

test('only an explicit toggle persists and preserves unrelated URL state', () => {
  const app = load({ path: '/en/?next=42#part' });
  let refreshes = 0;
  app.language.onChange(() => refreshes++);
  app.language.toggle();
  assert.deepEqual(app.writes,[['app.language','zh-CN']]);
  assert.equal(app.root.lang,'zh-CN');
  assert.equal(app.location.href,'https://test.example/en/?next=42&lang=zh-CN#part');
  app.language.toggle();
  assert.equal(app.root.lang,'en');
  assert.equal(refreshes,2);
  const blocked = load({deny:true,languages:['en-US']});
  blocked.language.toggle();
  assert.equal(blocked.root.lang,'zh-CN');
  assert.deepEqual(blocked.writes,[]);
});

test('the two bundled examples use their official character names', () => {
  const app = load({path: '/en/'});
  assert.equal(app.language.tr('黑猫'), 'Meow-O');
  assert.equal(app.language.tr('骨头'), 'Skeleton');
  app.language.toggle();
  assert.equal(app.language.tr('黑猫'), '黑猫');
});
