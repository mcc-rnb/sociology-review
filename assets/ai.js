/* AI拓展题：独立存储，不污染原141题的进度与错题本。 */
(function () {
  'use strict';
  const KEY = 'sociologyReview.ai.v1';
  function fresh() { return { version: 1, sets: [], stats: {}, wrong: [] }; }
  function load() {
    try {
      const x = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!x || typeof x !== 'object') return fresh();
      return { version: 1, sets: Array.isArray(x.sets) ? x.sets.slice(0, 20) : [], stats: x.stats && typeof x.stats === 'object' ? x.stats : {}, wrong: Array.isArray(x.wrong) ? [...new Set(x.wrong.filter(v => typeof v === 'string'))] : [] };
    } catch { return fresh(); }
  }
  let store = load();
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); }
    catch {
      store.sets = store.sets.slice(0, 5);
      try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { /* 当次练习仍可继续 */ }
    }
  }
  function base() { return String(window.AI_CONFIG?.apiBase || '').replace(/\/$/, ''); }
  async function request(path, options = {}, timeout = 12000) {
    if (!base() && location.protocol === 'file:') {
      const e = new Error('直接双击HTML时不能连接AI，请通过本地服务器或线上网站使用'); e.code = 'LOCAL_FILE'; throw e;
    }
    if (!base() && location.hostname === 'mcc-rnb.github.io') {
      const e = new Error('线上AI服务尚未连接，原题库仍可正常使用'); e.code = 'API_NOT_CONFIGURED'; throw e;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(base() + path, { ...options, signal: controller.signal });
      let data = null;
      try { data = await response.json(); } catch { data = null; }
      if (!response.ok) {
        const e = new Error(data?.error?.message || `AI服务暂时不可用（HTTP ${response.status}）`);
        e.code = data?.error?.code || 'HTTP_ERROR'; throw e;
      }
      return data;
    } catch (e) {
      if (e.name === 'AbortError') { const x = new Error('生成等待时间过长，请稍后重试'); x.code = 'TIMEOUT'; throw x; }
      if (e instanceof TypeError) { const x = new Error('无法连接AI服务，请检查网络或稍后再试'); x.code = 'NETWORK_ERROR'; throw x; }
      throw e;
    } finally { clearTimeout(timer); }
  }
  async function health() { return request('/api/health', {}, 12000); }
  async function generate(params) {
    const weakIds = Review.weakIdsForChapter(params.ch);
    const avoidStems = store.sets.filter(s => s.ch === params.ch).slice(0, 8).flatMap(s => (s.items || []).map(x => x.q)).slice(0, 40);
    const accessCode = sessionStorage.getItem('sociologyReview.aiAccess') || '';
    const payload = { ch: params.ch, count: params.count, kind: params.kind, focus: params.focus, weakIds, avoidStems, accessCode };
    const set = await request('/api/generate', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    }, Number(window.AI_CONFIG?.requestTimeout || 230000));
    if (!set || typeof set.setId !== 'string' || !Array.isArray(set.items) || set.items.length !== params.count) {
      const e = new Error('AI返回的题目数量或格式不完整'); e.code = 'BAD_SET'; throw e;
    }
    store.sets = [set, ...store.sets.filter(x => x.setId !== set.setId)].slice(0, 20);
    save();
    return set;
  }
  function getSet(id) { return store.sets.find(x => x.setId === id) || null; }
  function recent(ch) { return store.sets.filter(x => !ch || x.ch === ch); }
  function recordAnswer(id, correct) {
    const old = store.stats[id] || { attempts: 0, correct: 0, lastCorrect: null, lastAt: null };
    old.attempts++; if (correct) old.correct++;
    old.lastCorrect = !!correct; old.lastAt = Date.now(); store.stats[id] = old;
    const wrong = new Set(store.wrong);
    if (correct) wrong.delete(id); else wrong.add(id);
    store.wrong = [...wrong]; save();
  }
  function deleteSet(id) {
    const removed = store.sets.find(x => x.setId === id);
    if (!removed) return false;
    const ids = new Set((removed.items || []).map(q => q.id));
    store.sets = store.sets.filter(x => x.setId !== id);
    ids.forEach(qid => { delete store.stats[qid]; });
    store.wrong = store.wrong.filter(qid => !ids.has(qid));
    save(); return true;
  }
  function getWrongIds() {
    const valid = new Set(store.sets.flatMap(x => (x.items || []).map(q => q.id)));
    return store.wrong.filter(id => valid.has(id));
  }
  function statsForSet(setId) {
    const set = getSet(setId);
    if (!set) return { attempts: 0, correct: 0 };
    return set.items.reduce((out, q) => {
      const s = store.stats[q.id];
      if (s) { out.attempts += s.attempts || 0; out.correct += s.correct || 0; }
      return out;
    }, { attempts: 0, correct: 0 });
  }
  window.AIReview = { STORE_KEY: KEY, health, generate, getSet, recent, recordAnswer, deleteSet, getWrongIds, statsForSet };
})();
