(function () {
  'use strict';
  const data = window.QUIZ_DATA;
  const list = document.getElementById('chapter-list');
  const clearButton = document.getElementById('btn-clear');

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function render() {
    const overall = Review.overallSummary();
    document.getElementById('stat-done').textContent = overall.done;
    document.getElementById('stat-wrong').textContent = overall.wrong;
    document.getElementById('stat-total').textContent = overall.total;
    document.getElementById('wrong-link-count').textContent = `${overall.wrong} 题`;
    clearButton.disabled = overall.done === 0 && overall.wrong === 0 && overall.excluded === 0;
    list.replaceChildren();

    data.chapters.forEach(chapter => {
      const summary = Review.chapterSummary(chapter.no);
      const link = make('a', 'chapter-row');
      link.href = `quiz.html?ch=${chapter.no}`;
      link.setAttribute('aria-label', `${chapter.label} ${chapter.title || chapter.name}，${summary.total}题，已做${summary.done}题`);
      link.appendChild(make('span', 'chapter-no', chapter.no === 0 ? '导' : String(chapter.no).padStart(2, '0')));

      const copy = make('span', 'chapter-copy');
      copy.appendChild(make('span', 'chapter-name', chapter.no === 0 ? '导论' : `${chapter.label} ${chapter.title || chapter.name}`));
      let meta;
      if (!summary.total) {
        meta = `已全部剔除（${summary.excluded} 题）`;
      } else {
        meta = `${summary.total} 题${summary.excluded ? ` · 已剔除 ${summary.excluded}` : ''}`;
        meta += summary.attempts
          ? ` · 已做 ${summary.done}/${summary.total} · 正确率 ${summary.accuracy}%`
          : ' · 尚未开始';
      }
      copy.appendChild(make('span', 'chapter-meta', meta));
      const track = make('span', 'chapter-progress');
      const fill = make('span');
      fill.style.width = `${summary.total ? summary.done / summary.total * 100 : 0}%`;
      track.appendChild(fill);
      copy.appendChild(track);
      link.appendChild(copy);
      link.appendChild(make('span', 'chapter-action', summary.done ? '继续 ›' : summary.excluded ? '查看 ›' : '开始 ›'));
      list.appendChild(link);
    });
  }

  clearButton.addEventListener('click', () => {
    if (!confirm('确定清空全部做题进度、错题本和剔除记录吗？')) return;
    if (!confirm('再次确认：此操作无法撤销，题库本身不会受影响。')) return;
    Review.clearStore();
    render();
    Review.toast('做题记录已清空');
  });
  window.addEventListener('pageshow', render);
  render();
})();
