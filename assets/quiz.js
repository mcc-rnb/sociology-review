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
  const materialQuestions = $('material-questions');
  const answerPanel = $('answer-panel');
  const feedback = $('feedback');
  const selfAssessment = $('self-assessment');
  const nextButton = $('btn-next');
  const multiButton = $('btn-confirm-multi');
  const revealButton = $('btn-reveal');
  let mode = 'random', chapterNo = null, queue = [], index = 0, results = [];
  let answered = false, selected = new Set(), aiSetId = null;

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function currentItem() { return queue[index]; }
  function isObjective(item) { return item.type === 'single' || item.type === 'multi'; }
  function readMode() {
    const params = new URLSearchParams(location.search);
    const ch = Number(params.get('ch'));
    const requested = params.get('mode');
    const validChapter = Number.isInteger(ch) && ch >= 1 && ch <= 10;
    if (requested === 'ai') {
      mode = 'ai'; chapterNo = validChapter ? ch : null; aiSetId = params.get('set') || '';
    } else if (validChapter) {
      mode = 'chapter'; chapterNo = ch; aiSetId = null;
    } else if (requested === 'wrong') {
      mode = 'wrong'; chapterNo = null; aiSetId = null;
    } else {
      mode = 'random'; chapterNo = null; aiSetId = null;
    }
  }
  function buildQueue() {
    if (mode === 'chapter') return data.items.filter(x => x.ch === chapterNo);
    if (mode === 'wrong') return Review.shuffle(Review.getWrongIds().map(id => itemMap.get(id)).filter(Boolean));
    if (mode === 'ai') {
      const set = window.AIReview?.getSet(aiSetId);
      if (set && (!chapterNo || set.ch === chapterNo)) { chapterNo = set.ch; return set.items || []; }
      return [];
    }
    return Review.shuffle(data.items).slice(0, 20);
  }
  function updateHeading() {
    if (mode === 'chapter') {
      $('quiz-title').textContent = `第${chapterNo}章 · ${Review.chapterName(chapterNo)}`;
      $('quiz-mode-label').textContent = '章节练习';
    } else if (mode === 'wrong') {
      $('quiz-title').textContent = '错题重做';
      $('quiz-mode-label').textContent = '答对后自动移出';
    } else if (mode === 'ai') {
      $('quiz-title').textContent = `第${chapterNo || ''}章 · AI拓展练习`;
      $('quiz-mode-label').textContent = '独立记录 · 不计入原141题';
    } else {
      $('quiz-title').textContent = '随机 20 题';
      $('quiz-mode-label').textContent = '十章混合练习';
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
    if (mode === 'wrong') {
      $('empty-title').textContent = '错题本是空的';
      $('empty-text').textContent = '答错或自评“没记住”的题，会出现在这里。';
    } else if (mode === 'ai') {
      $('empty-title').textContent = '没有找到这组AI拓展题';
      $('empty-text').textContent = '它可能已被浏览器清理。可以重新生成，原题库进度不会受影响。';
      $('empty-action').href = `ai.html?ch=${chapterNo || 1}`;
      $('empty-action').textContent = '重新生成AI练习';
    } else {
      $('empty-title').textContent = '暂时没有可练习的题';
      $('empty-text').textContent = '返回首页选择其他练习方式。';
    }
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
  function renderMaterialQuestions(item) {
    materialQuestions.replaceChildren();
    if (item.type !== 'material') return;
    item.subs.forEach(sub => {
      const box = make('div', 'material-sub');
      box.appendChild(make('p', '', sub.q));
      materialQuestions.appendChild(box);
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
    materialQuestions.replaceChildren();
    answerPanel.replaceChildren();
    answerPanel.hidden = true;
    selfAssessment.hidden = true;
    feedback.hidden = true;
    feedback.replaceChildren();
    nextButton.hidden = true;
    multiButton.hidden = item.type !== 'multi';
    revealButton.hidden = isObjective(item);
    revealButton.textContent = item.type === 'material' ? '看参考答案' : '我想好了，看答案';
    $('btn-known').disabled = false;
    $('btn-unknown').disabled = false;
    $('btn-known').classList.remove('picked');
    $('btn-unknown').classList.remove('picked');
    $('question-chapter').textContent = `第${item.ch}章 · ${Review.chapterName(item.ch)}`;
    $('question-type').textContent = `${mode === 'ai' ? 'AI · ' : ''}${Review.TYPE_LABELS[item.type] || item.type}`;
    const sourceBox = $('question-source');
    sourceBox.replaceChildren();
    sourceBox.hidden = mode !== 'ai';
    if (mode === 'ai') {
      const labels = (item.source || []).map(x => x.label).filter(Boolean);
      sourceBox.textContent = `AI拓展题 · 已自动复核，仍可能有误${labels.length ? '\n依据：' + labels.join('；') : ''}`;
    }
    prompt.replaceChildren();
    if (item.type === 'material') {
      prompt.appendChild(make('span', 'material-label', '材料'));
      const materialText = make('div', 'material-text');
      Review.setMultiline(materialText, item.q);
      prompt.appendChild(materialText);
    } else {
      Review.setMultiline(prompt, item.q);
    }
    if (isObjective(item)) renderOptions(item);
    renderMaterialQuestions(item);
    updateHeading();
  }
  function showFeedback(correct, item, subjective) {
    feedback.replaceChildren();
    feedback.className = `feedback ${correct ? 'good' : 'bad'}`;
    if (subjective) {
      feedback.appendChild(make('strong', '', correct ? '已记为“会了”' : '已记为“没记住”'));
      const message = correct
        ? (mode === 'ai' ? '本题已从AI拓展错题记录中移出。' : '如果之前在错题本中，本题现在已移出。')
        : (mode === 'ai' ? '本题已加入AI拓展错题记录，不影响原141题错题本。' : '本题已加入错题本，之后可以集中重做。');
      feedback.appendChild(make('p', '', message));
    } else {
      feedback.appendChild(make('strong', '', correct ? '回答正确' : '回答错误'));
      feedback.appendChild(make('p', '', `正确答案：${item.ans}`));
      if (item.exp) feedback.appendChild(make('p', '', `解析：${item.exp}`));
    }
    feedback.hidden = false;
  }
  function finishAnswer(correct, subjective) {
    if (answered) return;
    answered = true;
    const item = currentItem();
    if (mode === 'ai') window.AIReview.recordAnswer(item.id, correct);
    else Review.recordAnswer(item.id, correct);
    results.push(correct);
    nextButton.textContent = index === queue.length - 1 ? '查看结果' : '下一题';
    nextButton.hidden = false;
    showFeedback(correct, item, subjective);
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
    finishAnswer(correct, false);
  }
  function revealAnswer() {
    const item = currentItem();
    if (!item || isObjective(item)) return;
    answerPanel.replaceChildren();
    answerPanel.appendChild(make('h3', '', '参考答案'));
    if (item.type === 'material') {
      item.subs.forEach((sub, i) => {
        const box = make('div', 'sub-answer');
        box.appendChild(make('h4', '', `第${i + 1}问 · ${sub.q}`));
        const text = make('div');
        Review.setMultiline(text, sub.ans);
        box.appendChild(text);
        answerPanel.appendChild(box);
      });
    } else {
      const text = make('div');
      Review.setMultiline(text, item.ans);
      answerPanel.appendChild(text);
    }
    if (mode === 'ai' && (item.source || []).length) {
      answerPanel.appendChild(make('p', 'answer-source', `依据：${item.source.map(x => x.label).join('；')}`));
    }
    answerPanel.hidden = false;
    selfAssessment.hidden = false;
    revealButton.hidden = true;
  }
  function gradeSubjective(correct) {
    if (answered) return;
    const picked = correct ? $('btn-known') : $('btn-unknown');
    picked.classList.add('picked');
    $('btn-known').disabled = true;
    $('btn-unknown').disabled = true;
    finishAnswer(correct, true);
  }
  function showResult() {
    card.hidden = true;
    empty.hidden = true;
    resultCard.hidden = false;
    const correct = results.filter(Boolean).length;
    const wrong = results.length - correct;
    const score = results.length ? Math.round(correct / results.length * 100) : 0;
    const aiMode = mode === 'ai';
    const totalWrong = aiMode ? window.AIReview.getWrongIds().length : Review.getWrongIds().length;
    $('quiz-position').textContent = `${queue.length} / ${queue.length}`;
    $('quiz-progress').style.width = '100%';
    $('result-score').textContent = `${score}%`;
    $('result-correct').textContent = correct;
    $('result-wrong').textContent = wrong;
    $('result-total-wrong').textContent = totalWrong;
    $('result-wrong-label').textContent = aiMode ? 'AI错题记录' : '错题本总数';
    $('result-title').textContent = score >= 80 ? '这一组掌握得不错' : score >= 60 ? '继续巩固易混点' : '先回头看思路，再练一组';
    $('result-note').textContent = aiMode
      ? `本组共 ${results.length} 道AI拓展题，独立记录且不计入原141题。AI答案仅供复习参考。`
      : `本组共 ${results.length} 题；客观题按答案判定，主观题按你的自评计入。`;
    $('btn-again').textContent = aiMode ? '重做本组' : '再来一组';
    const aiEntry = $('ai-result-entry');
    aiEntry.hidden = mode !== 'chapter';
    $('btn-ai-continue').href = `ai.html?ch=${chapterNo || 1}`;
    const wrongLink = $('btn-do-wrong');
    wrongLink.removeAttribute('aria-disabled');
    wrongLink.classList.remove('disabled-link');
    wrongLink.tabIndex = 0;
    if (aiMode) {
      wrongLink.textContent = 'AI再出一组';
      wrongLink.href = `ai.html?ch=${chapterNo || 1}`;
    } else if (totalWrong) {
      wrongLink.textContent = '做错题';
      wrongLink.href = 'quiz.html?mode=wrong';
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
    queue = buildQueue();
    index = 0;
    results = [];
    updateHeading();
    if (!queue.length) showEmpty(); else renderQuestion();
  }

  multiButton.addEventListener('click', gradeObjective);
  revealButton.addEventListener('click', revealAnswer);
  $('btn-known').addEventListener('click', () => gradeSubjective(true));
  $('btn-unknown').addEventListener('click', () => gradeSubjective(false));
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
    initQuiz();
    window.scrollTo({ top: 0, behavior: 'auto' });
  });
  $('btn-do-wrong').addEventListener('click', event => {
    if (event.currentTarget.getAttribute('aria-disabled') === 'true') event.preventDefault();
  });
  initQuiz();
})();
