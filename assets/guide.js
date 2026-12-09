(function () {
  'use strict';
  const data = window.GUIDE_DATA;
  const searchable = [];
  const $ = id => document.getElementById(id);
  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function chapterLinks(chapters) {
    const box = make('div', 'flow-links');
    chapters.forEach(ch => {
      const a = make('a', '', `${Review.chapterLabel(ch)}练习 →`);
      a.href = `quiz.html?ch=${ch}`;
      box.appendChild(a);
    });
    return box;
  }
  function renderFlow() {
    const container = $('research-flow');
    data.flow.forEach((node, i) => {
      const item = make('div', 'flow-node');
      item.appendChild(make('span', 'flow-number', i + 1));
      const content = make('div', 'flow-content');
      content.appendChild(make('h3', '', node.title));
      content.appendChild(make('p', '', node.text));
      content.appendChild(chapterLinks(node.chapters));
      item.appendChild(content);
      container.appendChild(item);
    });
  }
  function renderComparisons() {
    const container = $('comparison-list');
    data.comparisons.forEach(group => {
      const card = make('section', 'comparison-card searchable-item');
      card.appendChild(make('h3', '', group.title));
      const scroll = make('div', 'table-scroll');
      scroll.tabIndex = 0;
      scroll.setAttribute('role', 'region');
      scroll.setAttribute('aria-label', group.title + '，可横向滚动');
      const table = make('table');
      const thead = make('thead');
      const headRow = make('tr');
      group.columns.forEach(col => {
        const th = make('th');
        th.scope = 'col';
        th.appendChild(make('span', '', col));
        headRow.appendChild(th);
      });
      thead.appendChild(headRow);
      table.appendChild(thead);
      const tbody = make('tbody');
      group.rows.forEach(row => {
        const tr = make('tr');
        row.forEach(value => {
          const td = make('td');
          td.appendChild(make('span', '', value));
          tr.appendChild(td);
        });
        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      scroll.appendChild(table);
      card.appendChild(scroll);
      container.appendChild(card);
      searchable.push({ el: card, text: (group.title + JSON.stringify(group.rows)).toLowerCase() });
    });
  }
  function renderCards() {
    const container = $('difficulty-cards');
    data.cards.forEach((card, i) => {
      const details = make('details', 'difficulty-card searchable-item');
      const summary = make('summary');
      summary.appendChild(make('span', 'card-index', String(i + 1).padStart(2, '0')));
      summary.appendChild(make('span', 'card-title', card.title));
      summary.appendChild(make('span', 'card-toggle', '+'));
      details.appendChild(summary);
      const body = make('div', 'difficulty-body');
      const dl = make('dl');
      [['一句话', card.summary], ['易混点', card.confusion], ['记法', card.memory], ['小例', card.example]].forEach(([label, value]) => {
        dl.appendChild(make('dt', '', label));
        dl.appendChild(make('dd', '', value));
      });
      body.appendChild(dl);
      const links = chapterLinks(card.chapters);
      links.classList.add('card-chapter-links');
      body.appendChild(links);
      details.appendChild(body);
      container.appendChild(details);
      searchable.push({ el: details, text: (card.title + JSON.stringify(card)).toLowerCase() });
      details.addEventListener('toggle', updateExpandLabel);
    });
  }
  function updateExpandLabel() {
    const cards = [...document.querySelectorAll('.difficulty-card')];
    $('btn-expand-all').textContent = cards.some(x => !x.open) ? '全部展开' : '全部收起';
  }
  function filterGuide() {
    const q = $('guide-search').value.trim().toLowerCase();
    let visible = 0;
    searchable.forEach(item => {
      const match = !q || item.text.includes(q);
      item.el.hidden = !match;
      if (match) visible += 1;
    });
    $('search-count').textContent = q ? `${visible} 项` : '';
    $('guide-no-results').hidden = !q || visible > 0;
  }
  $('guide-search').addEventListener('input', filterGuide);
  $('btn-expand-all').addEventListener('click', () => {
    const cards = [...document.querySelectorAll('.difficulty-card')];
    const shouldOpen = cards.some(x => !x.open);
    cards.forEach(x => { x.open = shouldOpen; });
    updateExpandLabel();
  });
  renderFlow();
  renderComparisons();
  renderCards();
})();
