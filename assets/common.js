/* 习近平新时代中国特色社会主义思想概论复习站：共享状态、题库工具与离线缓存 */
(function () {
  'use strict';

  const STORE_KEY = 'xiThoughtReview.v1';
  const TYPE_LABELS = { single: '单项选择', multi: '多项选择' };
  let toastTimer = null;

  function freshStore() { return { version: 1, stats: {}, wrong: [], excluded: [] }; }
  function loadStore() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (!parsed || typeof parsed !== 'object') return freshStore();
      return {
        version: 1,
        stats: parsed.stats && typeof parsed.stats === 'object' ? parsed.stats : {},
        wrong: Array.isArray(parsed.wrong) ? [...new Set(parsed.wrong.filter(x => typeof x === 'string'))] : [],
        excluded: Array.isArray(parsed.excluded) ? [...new Set(parsed.excluded.filter(x => typeof x === 'string'))] : []
      };
    } catch (e) { return freshStore(); }
  }
  let store = loadStore();

  const THEME_KEY = 'xiThoughtTheme';
  const THEME_META = { light: '#f6f3ec', dark: '#121418' };
  function themeIsDark() {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  }
  function applyTheme(theme, persist) {
    const dark = theme === 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? THEME_META.dark : THEME_META.light);
    const button = document.getElementById('theme-toggle');
    if (button) {
      const nextLabel = dark ? '日间模式' : '夜间模式';
      button.setAttribute('aria-pressed', dark ? 'true' : 'false');
      button.setAttribute('aria-label', `切换到${nextLabel}`);
      button.setAttribute('title', `切换到${nextLabel}`);
      const icon = button.querySelector('.theme-toggle-icon');
      const label = button.querySelector('.theme-toggle-label');
      if (icon) icon.textContent = dark ? '☀' : '☾';
      if (label) label.textContent = dark ? '日间' : '夜间';
    }
    if (persist) {
      try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (e) { /* 隐私模式下只当次生效 */ }
    }
  }
  function initTheme() {
    applyTheme(themeIsDark() ? 'dark' : 'light', false);
    const button = document.getElementById('theme-toggle');
    if (button) {
      button.addEventListener('click', () => applyTheme(themeIsDark() ? 'light' : 'dark', true));
    }
    const media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    if (!media) return;
    const onSystemChange = event => {
      let saved = null;
      try { saved = localStorage.getItem(THEME_KEY); } catch (e) {}
      if (!saved) applyTheme(event.matches ? 'dark' : 'light', false);
    };
    if (media.addEventListener) media.addEventListener('change', onSystemChange);
    else if (media.addListener) media.addListener(onSystemChange);
  }

  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) { /* 存储不可用时仍可当次答题 */ }
  }
  function recordAnswer(id, correct) {
    const old = store.stats[id] || { attempts: 0, correct: 0, lastCorrect: null, lastAt: null };
    old.attempts += 1;
    if (correct) old.correct += 1;
    old.lastCorrect = !!correct;
    old.lastAt = Date.now();
    store.stats[id] = old;
    const wrong = new Set(store.wrong);
    if (correct) wrong.delete(id); else wrong.add(id);
    store.wrong = [...wrong];
    saveStore();
  }
  function getWrongIds() {
    const valid = new Set((window.QUIZ_DATA?.items || []).map(x => x.id));
    return store.wrong.filter(id => valid.has(id));
  }
  function getDoneIds() {
    return Object.keys(store.stats).filter(id => (store.stats[id]?.attempts || 0) > 0);
  }
  function getExcludedIds() {
    const valid = new Set((window.QUIZ_DATA?.items || []).map(x => x.id));
    return store.excluded.filter(id => valid.has(id));
  }
  function excludeQuestion(id) {
    if (!store.excluded.includes(id)) store.excluded.push(id);
    delete store.stats[id];
    store.wrong = store.wrong.filter(x => x !== id);
    saveStore();
  }
  function restoreQuestion(id) {
    store.excluded = store.excluded.filter(x => x !== id);
    saveStore();
  }
  function restoreChapterExclusions(ch) {
    const ids = new Set(chapterItems(ch).map(x => x.id));
    store.excluded = store.excluded.filter(id => !ids.has(id));
    saveStore();
  }
  function resetChapter(ch) {
    const ids = new Set(chapterItems(ch).map(x => x.id));
    Object.keys(store.stats).forEach(id => { if (ids.has(id)) delete store.stats[id]; });
    store.wrong = store.wrong.filter(id => !ids.has(id));
    saveStore();
  }
  function chapterItems(ch) {
    return (window.QUIZ_DATA?.items || []).filter(x => x.ch === Number(ch));
  }
  function chapterSummary(ch) {
    const all = chapterItems(ch);
    const excludedSet = new Set(getExcludedIds());
    const items = all.filter(item => !excludedSet.has(item.id));
    let attempts = 0, correct = 0, done = 0;
    items.forEach(item => {
      const s = store.stats[item.id];
      if (!s) return;
      if (s.attempts > 0) done += 1;
      attempts += s.attempts || 0;
      correct += s.correct || 0;
    });
    return { total: items.length, done, attempts, correct, accuracy: attempts ? Math.round(correct / attempts * 100) : null, excluded: all.length - items.length };
  }
  function overallSummary() {
    const items = window.QUIZ_DATA?.items || [];
    const done = items.filter(x => store.stats[x.id]?.attempts > 0).length;
    return { done, total: items.length, wrong: getWrongIds().length, excluded: getExcludedIds().length };
  }
  function clearStore() { store = freshStore(); saveStore(); }
  function weakIdsForChapter(ch) {
    const wrong = new Set(getWrongIds());
    return chapterItems(ch)
      .map(item => {
        const s = store.stats[item.id] || { attempts: 0, correct: 0 };
        const misses = Math.max(0, (s.attempts || 0) - (s.correct || 0));
        return { id: item.id, wrong: wrong.has(item.id), misses, attempted: (s.attempts || 0) > 0 };
      })
      .filter(x => x.wrong || x.misses > 0)
      .sort((a, b) => Number(b.wrong) - Number(a.wrong) || b.misses - a.misses)
      .slice(0, 8).map(x => x.id);
  }
  function shuffle(input) {
    const arr = [...input];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
  function chapterMeta(no) {
    return (window.QUIZ_DATA?.chapters || []).find(c => c.no === Number(no)) || null;
  }
  function chapterLabel(no) {
    return chapterMeta(no)?.label || `第${no}章`;
  }
  function chapterName(no) {
    const meta = chapterMeta(no);
    if (!meta) return `第${no}章`;
    return meta.no === 0 ? '导论' : (meta.title || meta.name);
  }
  function chapterFullTitle(no) {
    const meta = chapterMeta(no);
    if (!meta) return `第${no}章`;
    return meta.no === 0 ? '导论' : `${meta.label} ${meta.title || meta.name}`;
  }
  function setMultiline(el, text) {
    el.replaceChildren();
    String(text || '').split(/\n+/).forEach(line => {
      if (!line.trim()) return;
      const p = document.createElement('p');
      p.textContent = line.trim();
      el.appendChild(p);
    });
  }
  function toast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    clearTimeout(toastTimer);
    el.textContent = message;
    el.hidden = false;
    toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
  }

  window.Review = {
    STORE_KEY, TYPE_LABELS, recordAnswer, getWrongIds, getDoneIds, getExcludedIds, excludeQuestion, restoreQuestion, restoreChapterExclusions, resetChapter, chapterItems, chapterSummary,
    overallSummary, clearStore, weakIdsForChapter, shuffle, chapterMeta,
    chapterLabel, chapterName, chapterFullTitle, setMultiline, toast
  };

  initTheme();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
