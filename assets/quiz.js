(function () {
  'use strict';
  const data = window.QUIZ_DATA;
  const itemMap = new Map(data.items.map(x => [x.id, x]));
  const $ = id => document.getElementById(id);
  const card = $('question-card');
  const empty = $('quiz-empty');
  const resultCard = $('result-card');
  const optionList = $('option-list');
  const prompt = $('question-prompt');
  const feedback = $('feedback');
  const nextButton = $('btn-next');
  const multiButton = $('btn-confirm-multi');
  let mode = 'random', chapterNo = null, queue = [], index = 0, results = [];
  let answered = false, selected = new Set();

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function currentItem() { return queue[index]; }
  function chapterExists(no) { return Review.chapterMeta(no) !== null; }
  function readMode() {
    const params = new URLSearchParams(location.search);
    const raw = params.get('ch');
    const ch = raw === null ? null : Number(raw);
    const requested = params.get('mode');
    if (ch !== null && Number.isInteger(ch) && chapterExists(ch)) {
      mode = 'chapter'; chapterNo = ch;
    } else if (requested === 'wrong') {
      mode = 'wrong'; chapterNo = null;
    } else {
      mode = 'random'; chapterNo = null;
    }
  }
  function buildQueue() {
    if (mode === 'chapter') {
      const done = new Set(Review.getDoneIds());
      return data.items.filter(x => x.ch === chapterNo && !done.has(x.id));
    }
    if (mode === 'wrong') return Review.shuffle(Review.getWrongIds().map(id => itemMap.get(id)).filter(Boolean));
    return Review.shuffle(data.items).slice(0, 20);
  }
  function updateHeading() {
    if (mode === 'chapter') {
      $('quiz-title').textContent = Review.chapterFullTitle(chapterNo);
      $('quiz-mode-label').textContent = '章节练习';
    } else if (mode === 'wrong') {
      $('quiz-title').textContent = '错题重做';
      $('quiz-mode-label').textContent = '答对后自动移出';
    } else {
      $('quiz-title').textContent = '随机 20 题';
      $('quiz-mode-label').textContent = '全部单元混合练习';
    }
    if (mode === 'chapter') {
      const total = Review.chapterItems(chapterNo).length;
      const done = Math.min(total, Math.max(0, total - queue.length + index + (answered ? 1 : 0)));
      $('quiz-position').textContent = `已做 ${done} / ${total}`;
      $('quiz-progress').style.width = `${total ? done / total * 100 : 0}%`;
      return;
    }
    const position = queue.length ? Math.min(index + 1, queue.length) : 0;
    $('quiz-position').textContent = `${position} / ${queue.length}`;
    $('quiz-progress').style.width = `${queue.length ? position / queue.length * 100 : 0}%`;
  }
  function showEmpty() {
    card.hidden = true;
    resultCard.hidden = true;
    empty.hidden = false;
    $('empty-action').href = 'index.html';
    $('empty-action').textContent = '返回首页';
    delete $('empty-action').dataset.confirmReset;
    if (mode === 'wrong') {
      $('empty-title').textContent = '错题本是空的';
      $('empty-text').textContent = '做错的题会自动收进错题本，以后再集中重做。';
    } else {
      $('empty-title').textContent = '暂时没有可练习的题';
      $('empty-text').textContent = '返回首页选择其他练习方式。';
    }
  }
  function showChapterComplete() {
    const summary = Review.chapterSummary(chapterNo);
    card.hidden = true;
    resultCard.hidden = true;
    empty.hidden = false;
    $('empty-title').textContent = '本章已经刷完了';
    $('empty-text').textContent = `本章 ${summary.total} 题全部做过，累计正确率 ${summary.accuracy === null ? 0 : summary.accuracy}%。错题可以去错题本重做；想从头再来，就点下面的按钮。`;
    const action = $('empty-action');
    action.href = `quiz.html?ch=${chapterNo}&reset=1`;
    action.textContent = '重刷本章';
    action.dataset.confirmReset = '1';
    $('quiz-position').textContent = `已做 ${summary.done} / ${summary.total}`;
    $('quiz-progress').style.width = '100%';
  }
  function addOptionState(button, text) {
    button.querySelector('.option-state').textContent = text;
  }
  function chooseSingle(letter) {
    if (answered) return;
    selected = new Set([letter]);
    optionList.querySelectorAll('.option-button').forEach(button => {
      const on = button.dataset.letter === letter;
      button.classList.toggle('selected', on);
      button.setAttribute('aria-pressed', String(on));
    });
    gradeObjective();
  }
  function toggleMulti(button) {
    if (answered) return;
    const letter = button.dataset.letter;
    if (selected.has(letter)) selected.delete(letter); else selected.add(letter);
    const on = selected.has(letter);
    button.classList.toggle('selected', on);
    button.setAttribute('aria-pressed', String(on));
  }
  function renderOptions(item) {
    optionList.replaceChildren();
    item.opts.forEach((text, i) => {
      const letter = String.fromCharCode(65 + i);
      const button = make('button', 'option-button');
      button.type = 'button';
      button.dataset.letter = letter;
      button.setAttribute('aria-pressed', 'false');
      button.appendChild(make('span', 'option-letter', letter));
      button.appendChild(make('span', 'option-text', text));
      button.appendChild(make('span', 'option-state'));
      button.addEventListener('click', () => item.type === 'single' ? chooseSingle(letter) : toggleMulti(button));
      optionList.appendChild(button);
    });
  }
  function renderQuestion() {
    const item = currentItem();
    if (!item) { showEmpty(); return; }
    answered = false;
    selected = new Set();
    empty.hidden = true;
    resultCard.hidden = true;
    card.hidden = false;
    optionList.replaceChildren();
    feedback.hidden = true;
    feedback.replaceChildren();
    nextButton.hidden = true;
    multiButton.hidden = item.type !== 'multi';
    $('question-chapter').textContent = Review.chapterFullTitle(item.ch);
    $('question-type').textContent = Review.TYPE_LABELS[item.type] || item.type;
    prompt.replaceChildren();
    Review.setMultiline(prompt, item.q);
    renderOptions(item);
    updateHeading();
  }
  function answerText(item) {
    const letters = item.ans.split('');
    return letters.map(l => {
      const i = l.charCodeAt(0) - 65;
      return item.opts[i] ? `${l}. ${item.opts[i]}` : l;
    }).join('　');
  }
  function showFeedback(correct, item) {
    feedback.replaceChildren();
    feedback.className = `feedback ${correct ? 'good' : 'bad'}`;
    feedback.appendChild(make('strong', '', correct ? '回答正确' : '回答错误'));
    feedback.appendChild(make('p', '', `正确答案：${answerText(item)}`));
    feedback.hidden = false;
  }
  function finishAnswer(correct) {
    if (answered) return;
    answered = true;
    const item = currentItem();
    Review.recordAnswer(item.id, correct);
    results.push(correct);
    updateHeading();
    nextButton.textContent = index === queue.length - 1 ? '查看结果' : '下一题';
    nextButton.hidden = false;
    showFeedback(correct, item);
  }
  function gradeObjective() {
    const item = currentItem();
    if (answered) return;
    const chosen = [...selected].sort();
    if (item.type === 'multi' && !chosen.length) {
      Review.toast('请先选择至少一项');
      return;
    }
    const correctLetters = item.ans.split('').sort();
    const correct = chosen.length === correctLetters.length && chosen.every((x, i) => x === correctLetters[i]);
    optionList.querySelectorAll('.option-button').forEach(button => {
      const letter = button.dataset.letter;
      const isAnswer = correctLetters.includes(letter);
      const isChosen = chosen.includes(letter);
      button.disabled = true;
      button.classList.remove('selected');
      if (isAnswer) {
        button.classList.add('correct');
        addOptionState(button, '正确答案');
      } else if (isChosen) {
        button.classList.add('wrong');
        addOptionState(button, '你的选择');
      }
    });
    multiButton.hidden = true;
    finishAnswer(correct);
  }
  function showResult() {
    card.hidden = true;
    empty.hidden = true;
    resultCard.hidden = false;
    const correct = results.filter(Boolean).length;
    const wrong = results.length - correct;
    const score = results.length ? Math.round(correct / results.length * 100) : 0;
    const totalWrong = Review.getWrongIds().length;
    if (mode === 'chapter') {
      const summary = Review.chapterSummary(chapterNo);
      $('quiz-position').textContent = `已做 ${summary.done} / ${summary.total}`;
    } else {
      $('quiz-position').textContent = `${queue.length} / ${queue.length}`;
    }
    $('quiz-progress').style.width = '100%';
    $('result-score').textContent = `${score}%`;
    $('result-correct').textContent = correct;
    $('result-wrong').textContent = wrong;
    $('result-total-wrong').textContent = totalWrong;
    $('result-title').textContent = mode === 'chapter'
      ? (score >= 80 ? '这一章掌握得不错' : score >= 60 ? '继续巩固易混点' : '先回头看要点，再练一组')
      : (score >= 80 ? '这一组掌握得不错' : score >= 60 ? '继续巩固易混点' : '先回头看要点，再练一组');
    $('result-note').textContent = mode === 'chapter'
      ? `本次做了 ${results.length} 题，本章 ${Review.chapterItems(chapterNo).length} 题已全部刷完；答错的题已进入错题本。`
      : `本组共 ${results.length} 题，客观题按原卷答案判定；答错的题已进入错题本。`;
    $('btn-again').textContent = mode === 'chapter' ? '重刷本章' : '再来一组';
    const wrongLink = $('btn-do-wrong');
    if (totalWrong) {
      wrongLink.textContent = '做错题';
      wrongLink.href = 'quiz.html?mode=wrong';
      wrongLink.removeAttribute('aria-disabled');
      wrongLink.classList.remove('disabled-link');
      wrongLink.tabIndex = 0;
    } else {
      wrongLink.textContent = '错题已清空';
      wrongLink.href = 'quiz.html?mode=wrong';
      wrongLink.setAttribute('aria-disabled', 'true');
      wrongLink.classList.add('disabled-link');
      wrongLink.tabIndex = -1;
    }
  }
  function initQuiz() {
    readMode();
    const params = new URLSearchParams(location.search);
    if (mode === 'chapter' && params.get('reset') === '1') {
      Review.resetChapter(chapterNo);
      history.replaceState(null, '', `quiz.html?ch=${chapterNo}`);
    }
    queue = buildQueue();
    index = 0;
    results = [];
    answered = false;
    selected = new Set();
    updateHeading();
    if (!queue.length) {
      if (mode === 'chapter' && Review.chapterItems(chapterNo).length) showChapterComplete();
      else showEmpty();
    } else renderQuestion();
  }

  multiButton.addEventListener('click', gradeObjective);
  nextButton.addEventListener('click', () => {
    if (!answered) return;
    if (index < queue.length - 1) {
      index += 1;
      renderQuestion();
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      showResult();
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  });
  $('btn-again').addEventListener('click', () => {
    if (mode === 'chapter' && !window.confirm('重刷本章会清空本章做题记录，确定吗？')) return;
    if (mode === 'chapter') Review.resetChapter(chapterNo);
    initQuiz();
    window.scrollTo({ top: 0, behavior: 'auto' });
  });
  $('empty-action').addEventListener('click', event => {
    if (event.currentTarget.dataset.confirmReset === '1' && !window.confirm('重刷本章会清空本章做题记录，确定吗？')) event.preventDefault();
  });
  $('btn-do-wrong').addEventListener('click', event => {
    if (event.currentTarget.getAttribute('aria-disabled') === 'true') event.preventDefault();
  });
  initQuiz();
})();
