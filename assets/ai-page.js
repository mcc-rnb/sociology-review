(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const requested = Number(params.get('ch'));
  const ch = Number.isInteger(requested) && requested >= 1 && requested <= 10 ? requested : 1;
  const name = Review.chapterName(ch);
  const weakIds = Review.weakIdsForChapter(ch);
  $('ai-title').textContent = `第${ch}章，继续练一组`;
  $('ai-chapter-name').textContent = `第${ch}章 · ${name}`;
  $('ai-back-link').href = `quiz.html?ch=${ch}`;
  $('ai-weak-summary').textContent = weakIds.length
    ? `发现 ${weakIds.length} 道本章错题或薄弱题。生成时会优先围绕这些知识点，但不会照抄原题。`
    : '本章暂时没有错题记录。将按本章综合覆盖出题，也可以改用易混概念、新情境等方向。';

  function make(tag, className, text) {
    const el = document.createElement(tag); if (className) el.className = className; if (text !== undefined) el.textContent = text; return el;
  }
  function count() { return Number(document.querySelector('input[name="ai-count"]:checked').value); }
  function updateButton() { if (!$('btn-generate-ai').disabled) $('btn-generate-ai').textContent = `检索资料并生成${count()}题`; }
  document.querySelectorAll('input[name="ai-count"]').forEach(x => x.addEventListener('change', updateButton));

  function renderRecent() {
    const sets = AIReview.recent(ch);
    $('ai-recent-section').hidden = !sets.length;
    const list = $('ai-recent-list'); list.replaceChildren();
    sets.slice(0, 8).forEach(set => {
      const row = make('div', 'ai-recent-row');
      const a = make('a', 'ai-recent-item');
      a.href = `quiz.html?mode=ai&ch=${ch}&set=${encodeURIComponent(set.setId)}`;
      const copy = make('span', 'ai-recent-copy');
      copy.appendChild(make('strong', '', `${set.count}题 · ${{ weak: '薄弱点', confuse: '易混概念', scenario: '新情境', comprehensive: '综合练习' }[set.focus] || '混合练习'}`));
      const date = new Date(set.createdAt);
      copy.appendChild(make('small', '', Number.isNaN(date.getTime()) ? '已保存在本机' : date.toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })));
      a.appendChild(copy); a.appendChild(make('span', 'chapter-action', '开始 ›'));
      const remove = make('button', 'ai-delete-set', '删除');
      remove.type = 'button'; remove.setAttribute('aria-label', `删除${set.count}题AI练习组`);
      remove.addEventListener('click', () => {
        if (!window.confirm('删除这组AI题及其独立作答记录？原141题进度和错题不受影响。')) return;
        AIReview.deleteSet(set.setId); renderRecent();
      });
      row.appendChild(a); row.appendChild(remove); list.appendChild(row);
    });
  }
  function setBusy(busy) {
    $('btn-generate-ai').disabled = busy;
    $('btn-generate-ai').textContent = busy ? '正在生成并复核……' : `检索资料并生成${count()}题`;
    $('ai-kind').disabled = busy; $('ai-focus').disabled = busy;
    document.querySelectorAll('input[name="ai-count"]').forEach(x => { x.disabled = busy; });
  }
  $('ai-access-code').addEventListener('input', event => sessionStorage.setItem('sociologyReview.aiAccess', event.target.value));
  $('ai-form').addEventListener('submit', async event => {
    event.preventDefault();
    $('ai-error').hidden = true;
    setBusy(true);
    $('ai-status').textContent = '正在检索本章资料，生成后会再做一次答案审校。原题库仍可正常使用。';
    try {
      const set = await AIReview.generate({ ch, count: count(), kind: $('ai-kind').value, focus: $('ai-focus').value });
      $('ai-status').textContent = '本组已生成并通过结构与来源校验，正在进入练习。';
      location.href = `quiz.html?mode=ai&ch=${ch}&set=${encodeURIComponent(set.setId)}`;
    } catch (error) {
      if (error.code === 'ACCESS_CODE_REQUIRED') { $('ai-access-wrap').hidden = false; $('ai-access-code').focus(); }
      $('ai-error').textContent = error.message || '生成失败，请稍后重试。';
      $('ai-error').hidden = false;
      $('ai-status').textContent = '这次没有生成成功，不会写入原题库进度。';
      setBusy(false);
    }
  });
  AIReview.health().then(info => {
    if (!info.keyConfigured || !info.knowledgeReady) {
      $('ai-status').textContent = 'AI服务或私有知识库尚未配置完整，暂时不能生成新题。';
      $('btn-generate-ai').disabled = true;
    } else {
      $('ai-status').textContent = `AI服务已连接 · ${info.chapters}章课程资料就绪${info.accessCodeRequired ? ' · 需要访问码' : ''}`;
      if (info.accessCodeRequired) $('ai-access-wrap').hidden = false;
    }
  }).catch(error => {
    $('ai-status').textContent = `${error.message}。仍可查看本机已生成的练习。`;
  });
  renderRecent(); updateButton();
})();
