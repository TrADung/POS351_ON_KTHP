// =========================================================================
// STATE MANAGEMENT & APPLICATION LOGIC
// =========================================================================

const STORAGE_KEY = 'cnxhkh_study_v3';
let appState = {
  sessions: [],
  wrongQuestionIds: [],
  topicStats: {
    tqdo: { correct: 0, total: 0, name: 'Chuyên đề 1: Nhập môn, CNXH & Thời kỳ quá độ' },
    gccn: { correct: 0, total: 0, name: 'Chuyên đề 2: Giai cấp công nhân, Dân chủ & Nhà nước XHCN' },
    dantoc: { correct: 0, total: 0, name: 'Chuyên đề 3: Dân tộc, Tôn giáo & Đại đoàn kết' },
    giadinh: { correct: 0, total: 0, name: 'Chuyên đề 4: Vấn đề Gia đình trong thời kỳ quá độ' }
  },
  masteredEssays: [],
  darkMode: false
};

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      appState = { ...appState, ...parsed };
    }
  } catch (e) { console.error(e); }
  applyDarkMode();
  updateDashboardAndStats();
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch (e) { console.error(e); }
  updateDashboardAndStats();
}

// ==================== THEME & NAVIGATION ====================
function toggleDarkMode() {
  appState.darkMode = !appState.darkMode;
  applyDarkMode();
  saveState();
}

function applyDarkMode() {
  if (appState.darkMode) {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
}

function switchTab(tabId) {
  document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
  document.getElementById('tab-' + tabId).classList.remove('hidden');

  // Top Pill Navigation
  document.querySelectorAll('.nav-btn').forEach(btn => {
    if (btn.dataset.tab === tabId) {
      btn.className = 'nav-btn px-5 py-2 rounded-full text-xs font-bold transition bg-ink-900 dark:bg-cream-100 text-cream-50 dark:text-ink-900 shadow-sm';
    } else {
      btn.className = 'nav-btn px-5 py-2 rounded-full text-xs font-bold transition text-ink-600 dark:text-stone-300 hover:text-ink-900 dark:hover:text-white';
    }
  });

  // Left Floating Rail Navigation
  document.querySelectorAll('.rail-btn').forEach(btn => {
    if (btn.dataset.tab === tabId) {
      btn.className = 'rail-btn w-10 h-10 rounded-full flex items-center justify-center text-sm transition bg-ink-900 dark:bg-cream-100 text-cream-50 dark:text-ink-900 shadow-sm';
    } else {
      btn.className = 'rail-btn w-10 h-10 rounded-full flex items-center justify-center text-sm transition text-ink-400 dark:text-stone-400 hover:text-ink-900 dark:hover:text-white hover:bg-cream-100 dark:hover:bg-stone-800';
    }
  });

  // Mobile Liquid Glass Floating Dock
  document.querySelectorAll('.mob-nav-btn').forEach(btn => {
    if (btn.dataset.tab === tabId) {
      btn.className = 'mob-nav-btn liquid-tab-active flex flex-col items-center justify-center py-2 px-1 rounded-full text-[10px] font-bold transition-all duration-200';
    } else {
      btn.className = 'mob-nav-btn liquid-tab-inactive flex flex-col items-center justify-center py-2 px-1 rounded-full text-[10px] font-medium transition-all duration-200';
    }
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function launchTopicQuiz(topicCode) {
  switchTab('quiz');
  resetQuizToSetup();
  document.getElementById('quiz-topic').value = topicCode;
  startQuizSession();
}

function quickPracticeWrong() {
  switchTab('quiz');
  resetQuizToSetup();
  document.getElementById('quiz-topic').value = 'wrong';
  if (appState.wrongQuestionIds.length > 0) {
    startQuizSession();
  }
}

// ==================== QUIZ SESSION LOGIC ====================
let selectedQuizCount = 10;
let selectedQuizMode = 'instant';
let currentQuiz = {
  questions: [],
  userAnswers: [],
  currentIndex: 0,
  startTime: null,
  timerInterval: null,
  elapsedSeconds: 0,
  topic: 'all'
};

function selectQuizCount(count) {
  selectedQuizCount = count;
  document.querySelectorAll('.q-count-btn').forEach(btn => {
    if (parseInt(btn.dataset.count) === count) {
      btn.className = 'q-count-btn active py-2.5 rounded-full border text-xs sm:text-sm font-bold transition border-ink-900 bg-ink-900 text-cream-50 dark:border-cream-100 dark:bg-cream-100 dark:text-ink-900';
    } else {
      btn.className = 'q-count-btn py-2.5 rounded-full border text-xs sm:text-sm font-bold transition border-cream-300 dark:border-stone-700 bg-cream-50 dark:bg-stone-800 text-ink-900 dark:text-stone-200 hover:border-ink-900';
    }
  });
}

function selectQuizMode(mode) {
  selectedQuizMode = mode;
  document.querySelectorAll('.q-mode-btn').forEach(btn => {
    if (btn.dataset.mode === mode) {
      btn.className = 'q-mode-btn active p-4 rounded-2xl border text-left transition border-ink-900 bg-cream-100 dark:border-cream-100 dark:bg-stone-800';
    } else {
      btn.className = 'q-mode-btn p-4 rounded-2xl border text-left transition border-cream-300 dark:border-stone-700 bg-cream-50/60 dark:bg-stone-800/40';
    }
  });
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function startQuizSession() {
  const topic = document.getElementById('quiz-topic').value;
  let pool = [];
  if (topic === 'all') {
    pool = [...QUIZ_BANK];
  } else if (topic === 'wrong') {
    pool = QUIZ_BANK.filter(q => appState.wrongQuestionIds.includes(q.id));
    if (pool.length === 0) {
      alert('Tuyệt vời! Bạn hiện không có câu làm sai nào trong danh sách cần ôn.');
      return;
    }
  } else {
    pool = QUIZ_BANK.filter(q => q.topic === topic);
  }

  const shuffledPool = shuffleArray(pool).slice(0, selectedQuizCount).map(q => {
    const indexedOptions = q.options.map((text, idx) => ({ text, isCorrect: idx === q.answer }));
    const shuffledOpts = shuffleArray(indexedOptions);
    return {
      ...q,
      shuffledOptions: shuffledOpts,
      correctIndex: shuffledOpts.findIndex(o => o.isCorrect)
    };
  });

  currentQuiz = {
    questions: shuffledPool,
    userAnswers: new Array(shuffledPool.length).fill(null),
    currentIndex: 0,
    startTime: Date.now(),
    elapsedSeconds: 0,
    topic: topic
  };

  document.getElementById('quiz-setup').classList.add('hidden');
  document.getElementById('quiz-result').classList.add('hidden');
  document.getElementById('quiz-active').classList.remove('hidden');

  startTimer();
  renderQuizQuestion();
}

function startTimer() {
  clearInterval(currentQuiz.timerInterval);
  currentQuiz.timerInterval = setInterval(() => {
    currentQuiz.elapsedSeconds = Math.floor((Date.now() - currentQuiz.startTime) / 1000);
    document.getElementById('quiz-timer').textContent = formatTime(currentQuiz.elapsedSeconds);
  }, 1000);
}

function formatTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function renderQuizQuestion() {
  const idx = currentQuiz.currentIndex;
  const total = currentQuiz.questions.length;
  const q = currentQuiz.questions[idx];
  const userChoice = currentQuiz.userAnswers[idx];

  document.getElementById('quiz-progress-text').textContent = `Câu ${idx + 1} / ${total}`;
  document.getElementById('quiz-progress-bar').style.width = `${((idx + 1) / total) * 100}%`;
  document.getElementById('quiz-q-tag').innerHTML = `<i class="fa-solid fa-tag text-amber-700 text-[10px]"></i><span>${q.topicName}</span>`;
  document.getElementById('quiz-q-text').textContent = `${idx + 1}. ${q.q}`;

  const optionsContainer = document.getElementById('quiz-options');
  optionsContainer.innerHTML = '';

  const letters = ['A', 'B', 'C', 'D'];
  q.shuffledOptions.forEach((opt, optIdx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    let stateClass = 'border-cream-300 dark:border-stone-800 hover:border-ink-900 dark:hover:border-stone-600 bg-cream-50/70 dark:bg-stone-800/50 text-ink-900 dark:text-stone-100';
    let badgeClass = 'bg-white dark:bg-stone-800 border-cream-300 dark:border-stone-600 text-ink-900 dark:text-stone-200';
    let statusIcon = '';

    if (userChoice !== null) {
      if (selectedQuizMode === 'instant') {
        if (optIdx === q.correctIndex) {
          stateClass = 'border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 font-semibold';
          badgeClass = 'bg-emerald-700 border-emerald-700 text-white';
          statusIcon = '<i class="fa-solid fa-circle-check text-emerald-700 dark:text-emerald-400 ml-auto mt-1"></i>';
        } else if (optIdx === userChoice) {
          stateClass = 'border-red-600 bg-red-50 dark:bg-red-950/60 text-red-950 dark:text-red-200';
          badgeClass = 'bg-red-600 border-red-600 text-white';
          statusIcon = '<i class="fa-solid fa-circle-xmark text-red-600 dark:text-red-400 ml-auto mt-1"></i>';
        } else {
          stateClass = 'border-cream-200 dark:border-stone-800 opacity-55 text-ink-600 dark:text-stone-400';
        }
      } else {
        if (optIdx === userChoice) {
          stateClass = 'border-ink-900 dark:border-cream-100 bg-cream-100 dark:bg-stone-800 font-semibold text-ink-900 dark:text-white';
          badgeClass = 'bg-ink-900 dark:bg-cream-100 border-ink-900 text-cream-50 dark:text-ink-900';
        }
      }
    }

    btn.className = `w-full text-left p-4 rounded-2xl border transition flex items-start gap-3.5 text-sm leading-relaxed ${stateClass}`;
    btn.innerHTML = `
      <span class="w-7 h-7 rounded-full border flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5 ${badgeClass}">${letters[optIdx]}</span>
      <span class="flex-1">${opt.text}</span>
      ${statusIcon}
    `;
    btn.onclick = () => handleSelectOption(optIdx);
    optionsContainer.appendChild(btn);
  });

  const expBox = document.getElementById('quiz-explanation');
  if (selectedQuizMode === 'instant' && userChoice !== null) {
    expBox.classList.remove('hidden');
    document.getElementById('quiz-explanation-text').textContent = q.explain;
  } else {
    expBox.classList.add('hidden');
  }

  document.getElementById('btn-prev-q').disabled = idx === 0;
  if (idx === total - 1) {
    document.getElementById('btn-next-q').classList.add('hidden');
    document.getElementById('btn-submit-quiz').classList.remove('hidden');
  } else {
    document.getElementById('btn-next-q').classList.remove('hidden');
    document.getElementById('btn-submit-quiz').classList.add('hidden');
  }

  renderQuizPalette();
}

function handleSelectOption(optIdx) {
  const idx = currentQuiz.currentIndex;
  if (selectedQuizMode === 'instant' && currentQuiz.userAnswers[idx] !== null) {
    return;
  }
  currentQuiz.userAnswers[idx] = optIdx;
  renderQuizQuestion();
}

function prevQuestion() {
  if (currentQuiz.currentIndex > 0) {
    currentQuiz.currentIndex--;
    renderQuizQuestion();
  }
}

function nextQuestion() {
  if (currentQuiz.currentIndex < currentQuiz.questions.length - 1) {
    currentQuiz.currentIndex++;
    renderQuizQuestion();
  }
}

function renderQuizPalette() {
  const palette = document.getElementById('quiz-palette');
  palette.innerHTML = '';
  currentQuiz.questions.forEach((q, i) => {
    const ans = currentQuiz.userAnswers[i];
    let cls = 'bg-cream-100 dark:bg-stone-800 text-ink-600 dark:text-stone-300 border border-cream-300 dark:border-stone-700';
    if (ans !== null) {
      if (selectedQuizMode === 'instant') {
        cls = ans === q.correctIndex ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-red-600 text-white border-red-600';
      } else {
        cls = 'bg-ink-900 dark:bg-cream-100 text-cream-50 dark:text-ink-900 border-ink-900';
      }
    }
    if (i === currentQuiz.currentIndex) {
      cls += ' ring-2 ring-offset-1 ring-amber-600 dark:ring-offset-stone-900';
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `w-8 h-8 rounded-full text-xs font-bold tabular-nums transition ${cls}`;
    b.textContent = i + 1;
    b.onclick = () => {
      currentQuiz.currentIndex = i;
      renderQuizQuestion();
    };
    palette.appendChild(b);
  });
}

function exitQuiz() {
  if (confirm('Bạn có chắc muốn thoát phiên làm bài hiện tại?')) {
    clearInterval(currentQuiz.timerInterval);
    resetQuizToSetup();
  }
}

function resetQuizToSetup() {
  document.getElementById('quiz-active').classList.add('hidden');
  document.getElementById('quiz-result').classList.add('hidden');
  document.getElementById('quiz-setup').classList.remove('hidden');
}

function finishQuizSession() {
  clearInterval(currentQuiz.timerInterval);
  let correctCount = 0;
  const reviewList = document.getElementById('quiz-review-list');
  reviewList.innerHTML = '';

  currentQuiz.questions.forEach((q, i) => {
    const userAns = currentQuiz.userAnswers[i];
    const isRight = userAns === q.correctIndex;
    if (isRight) {
      correctCount++;
      appState.wrongQuestionIds = appState.wrongQuestionIds.filter(id => id !== q.id);
    } else {
      if (!appState.wrongQuestionIds.includes(q.id)) {
        appState.wrongQuestionIds.push(q.id);
      }
    }

    if (appState.topicStats[q.topic]) {
      appState.topicStats[q.topic].total += 1;
      if (isRight) appState.topicStats[q.topic].correct += 1;
    }

    const userText = userAns !== null ? q.shuffledOptions[userAns].text : 'Chưa chọn đáp án';
    const correctText = q.shuffledOptions[q.correctIndex].text;
    const item = document.createElement('div');
    item.className = `p-5 rounded-2xl border bg-white dark:bg-stone-900 ${isRight ? 'border-emerald-200 dark:border-emerald-900/70' : 'border-red-200 dark:border-red-900/70'}`;
    item.innerHTML = `
      <div class="flex items-start justify-between gap-3 mb-2">
        <span class="font-bold text-sm text-ink-900 dark:text-cream-50 leading-snug">Câu ${i + 1}: ${q.q}</span>
        <span class="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold shrink-0 ${isRight ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'}">
          <i class="fa-solid ${isRight ? 'fa-check' : 'fa-xmark'}"></i>
          <span>${isRight ? 'Đúng' : 'Sai'}</span>
        </span>
      </div>
      <div class="text-xs space-y-1.5 text-ink-600 dark:text-stone-300">
        <div>• Bạn chọn: <strong class="${isRight ? 'text-emerald-800 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}">${userText}</strong></div>
        ${!isRight ? `<div>• Đáp án đúng: <strong class="text-emerald-800 dark:text-emerald-400">${correctText}</strong></div>` : ''}
        <div class="pt-1 text-ink-400 dark:text-stone-400">${q.explain}</div>
      </div>
    `;
    reviewList.appendChild(item);
  });

  const total = currentQuiz.questions.length;
  const score10 = ((correctCount / total) * 10).toFixed(1);
  const timeStr = formatTime(currentQuiz.elapsedSeconds);

  const topicSelect = document.getElementById('quiz-topic');
  const topicLabel = topicSelect.options[topicSelect.selectedIndex].text.split('(')[0].trim();
  appState.sessions.unshift({
    date: new Date().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }),
    mode: selectedQuizMode === 'instant' ? 'Trắc nghiệm (Luyện)' : 'Trắc nghiệm (Thi)',
    topic: topicLabel,
    correct: correctCount,
    total: total,
    duration: timeStr
  });
  saveState();

  document.getElementById('quiz-active').classList.add('hidden');
  document.getElementById('quiz-result').classList.remove('hidden');
  document.getElementById('result-badge').textContent = score10;
  document.getElementById('result-subtitle').textContent = `Bạn trả lời đúng ${correctCount}/${total} câu trong ${timeStr}`;
  document.getElementById('res-correct').textContent = correctCount;
  document.getElementById('res-wrong').textContent = total - correctCount;
  document.getElementById('res-time').textContent = timeStr;
}

// ==================== SHORT ANSWER LOGIC ====================
let shortPool = [...SHORT_QUESTIONS];
let shortIndex = 0;

function renderShortQuestion() {
  const q = shortPool[shortIndex];
  document.getElementById('short-counter').textContent = `Câu ${shortIndex + 1} / ${shortPool.length}`;
  document.getElementById('short-topic-badge').innerHTML = `<i class="fa-solid fa-bookmark text-amber-700 text-[10px]"></i><span>${q.topic}</span>`;
  document.getElementById('short-q-text').textContent = `Câu ${q.id}: ${q.question}`;
  document.getElementById('short-user-input').value = '';
  document.getElementById('short-feedback').classList.add('hidden');
  document.getElementById('short-score-badge').textContent = 'Chưa chấm';
  document.getElementById('short-score-badge').className = 'text-xs font-bold text-ink-400';
}

function normalizeText(str) {
  return str.toLowerCase().normalize('NFC').replace(/[.,\/#!$%\^&\*;:{}=\-_`~()"]/g, ' ');
}

function checkShortAnswer() {
  const input = document.getElementById('short-user-input').value.trim();
  if (!input) {
    alert('Hãy nhập câu trả lời của bạn trước khi kiểm tra Barem!');
    return;
  }
  const q = shortPool[shortIndex];
  const normInput = normalizeText(input);

  let matchedCount = 0;
  const kwContainer = document.getElementById('short-keywords-list');
  kwContainer.innerHTML = '';

  q.keywords.forEach(kw => {
    const isHit = normInput.includes(normalizeText(kw));
    if (isHit) matchedCount++;
    const chip = document.createElement('span');
    chip.className = isHit
      ? 'inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
      : 'inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-semibold bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border border-red-300 dark:border-red-800';
    chip.innerHTML = `<i class="fa-solid ${isHit ? 'fa-check' : 'fa-xmark'}"></i><span>${kw}</span>`;
    kwContainer.appendChild(chip);
  });

  const pct = Math.round((matchedCount / q.keywords.length) * 100);
  const banner = document.getElementById('short-grade-banner');
  const scoreBadge = document.getElementById('short-score-badge');

  if (pct >= 80) {
    banner.className = 'p-4 rounded-2xl text-sm font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800';
    banner.innerHTML = `<i class="fa-solid fa-circle-check mr-2 text-emerald-700"></i>Xuất sắc! Bạn đã nêu trúng ${matchedCount}/${q.keywords.length} từ khóa cốt lõi (${pct}%). Đủ ý ăn trọn điểm barem!`;
    scoreBadge.textContent = `Đạt ${pct}% từ khóa`;
    scoreBadge.className = 'text-xs font-bold text-emerald-700 dark:text-emerald-400';
  } else if (pct >= 50) {
    banner.className = 'p-4 rounded-2xl text-sm font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800';
    banner.innerHTML = `<i class="fa-solid fa-circle-exclamation mr-2 text-amber-600"></i>Khá tốt! Trúng ${matchedCount}/${q.keywords.length} từ khóa (${pct}%). Bổ sung thêm các từ khóa màu đỏ để trọn điểm.`;
    scoreBadge.textContent = `Đạt ${pct}% từ khóa`;
    scoreBadge.className = 'text-xs font-bold text-amber-700 dark:text-amber-400';
  } else {
    banner.className = 'p-4 rounded-2xl text-sm font-semibold bg-red-50 dark:bg-red-950/60 text-red-900 dark:text-red-200 border border-red-200 dark:border-red-800';
    banner.innerHTML = `<i class="fa-solid fa-triangle-exclamation mr-2 text-red-600"></i>Mới trúng ${matchedCount}/${q.keywords.length} từ khóa (${pct}%). Hãy xem đáp án chuẩn bên dưới và thử lại.`;
    scoreBadge.textContent = `Đạt ${pct}% từ khóa`;
    scoreBadge.className = 'text-xs font-bold text-red-600 dark:text-red-400';
  }

  document.getElementById('short-model-answer').textContent = q.modelAnswer;
  document.getElementById('short-feedback').classList.remove('hidden');

  appState.sessions.unshift({
    date: new Date().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }),
    mode: 'Trả lời ngắn',
    topic: q.topic,
    correct: matchedCount,
    total: q.keywords.length,
    duration: '-'
  });
  saveState();
}

function revealShortAnswer() {
  const q = shortPool[shortIndex];
  const kwContainer = document.getElementById('short-keywords-list');
  kwContainer.innerHTML = '';
  q.keywords.forEach(kw => {
    const chip = document.createElement('span');
    chip.className = 'px-3.5 py-1 rounded-full text-xs font-bold bg-cream-200 text-ink-900 dark:bg-stone-800 dark:text-stone-200';
    chip.textContent = kw;
    kwContainer.appendChild(chip);
  });
  const banner = document.getElementById('short-grade-banner');
  banner.className = 'p-4 rounded-2xl text-sm font-semibold bg-cream-100 dark:bg-stone-800 text-ink-900 dark:text-stone-200';
  banner.innerHTML = '<i class="fa-solid fa-book-open mr-2 text-amber-700"></i>Đáp án mẫu chuẩn Barem chấm thi:';
  document.getElementById('short-model-answer').textContent = q.modelAnswer;
  document.getElementById('short-feedback').classList.remove('hidden');
}

function prevShort() {
  shortIndex = (shortIndex - 1 + shortPool.length) % shortPool.length;
  renderShortQuestion();
}

function nextShort() {
  shortIndex = (shortIndex + 1) % shortPool.length;
  renderShortQuestion();
}

function shuffleShortQuestions() {
  shortPool = shuffleArray(SHORT_QUESTIONS);
  shortIndex = 0;
  renderShortQuestion();
}

// ==================== ESSAY ACTIVE RECALL LOGIC (HIGHLIGHTED KEY PILLS) ====================
let activeRecallMode = false;
let selectedEssayFilter = 'all';

function toggleActiveRecall() {
  activeRecallMode = !activeRecallMode;
  const btnText = document.getElementById('recall-text');
  const btnIcon = document.getElementById('recall-icon');
  if (activeRecallMode) {
    btnText.textContent = 'Hiện toàn bộ nội dung';
    btnIcon.className = 'fa-regular fa-eye';
  } else {
    btnText.textContent = 'Che nội dung (Tự nhẩm)';
    btnIcon.className = 'fa-regular fa-eye-slash';
  }
  renderEssays();
}

function toggleEssayMastered(essayId) {
  if (appState.masteredEssays.includes(essayId)) {
    appState.masteredEssays = appState.masteredEssays.filter(id => id !== essayId);
  } else {
    appState.masteredEssays.push(essayId);
  }
  saveState();
  renderEssays();
}

function renderEssays() {
  const pillsContainer = document.getElementById('essay-pills');
  pillsContainer.innerHTML = '';
  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = `px-4 py-2 rounded-full text-xs font-bold shrink-0 transition ${selectedEssayFilter === 'all' ? 'bg-ink-900 dark:bg-cream-100 text-cream-50 dark:text-ink-900 shadow-sm' : 'bg-white dark:bg-stone-900 border border-cream-300 dark:border-stone-800 text-ink-900 dark:text-stone-200 hover:bg-cream-200/60'}`;
  allBtn.textContent = 'Tất cả (5 câu)';
  allBtn.onclick = () => { selectedEssayFilter = 'all'; renderEssays(); };
  pillsContainer.appendChild(allBtn);

  ESSAY_DATA.forEach(item => {
    const b = document.createElement('button');
    b.type = 'button';
    const isMastered = appState.masteredEssays.includes(item.id);
    b.className = `px-4 py-2 rounded-full text-xs font-bold shrink-0 transition inline-flex items-center gap-1.5 ${selectedEssayFilter === item.id ? 'bg-ink-900 dark:bg-cream-100 text-cream-50 dark:text-ink-900 shadow-sm' : 'bg-white dark:bg-stone-900 border border-cream-300 dark:border-stone-800 text-ink-900 dark:text-stone-200 hover:bg-cream-200/60'}`;
    b.innerHTML = `${isMastered ? '<i class="fa-solid fa-circle-check text-emerald-600"></i>' : ''}<span>${item.shortTitle}</span>`;
    b.onclick = () => { selectedEssayFilter = item.id; renderEssays(); };
    pillsContainer.appendChild(b);
  });

  const listContainer = document.getElementById('essay-list');
  listContainer.innerHTML = '';
  const filtered = selectedEssayFilter === 'all' ? ESSAY_DATA : ESSAY_DATA.filter(e => e.id === selectedEssayFilter);

  filtered.forEach(essay => {
    const isMastered = appState.masteredEssays.includes(essay.id);
    const card = document.createElement('div');
    card.className = 'bg-white dark:bg-stone-900 rounded-[24px] border border-cream-300/90 dark:border-stone-800 p-6 sm:p-9 shadow-sm space-y-6';

    let sectionsHtml = '';
    essay.sections.forEach(sec => {
      let bulletsHtml = sec.bullets.map(b => `
        <li class="leading-relaxed text-sm text-ink-600 dark:text-stone-300">
          <strong class="inline-block font-bold text-ink-900 dark:text-amber-100 bg-[#FBF3D5] dark:bg-amber-900/45 border border-amber-200/80 dark:border-amber-700/50 px-2 py-0.5 rounded-md mr-1 shadow-[0_1px_0_rgba(245,158,11,0.12)]">${b.key}</strong>
          <span class="${activeRecallMode ? 'blur-sm select-none hover:blur-none transition cursor-pointer bg-cream-100 dark:bg-stone-800 rounded px-1.5 py-0.5' : ''}" title="${activeRecallMode ? 'Di chuột hoặc chạm vào để hé lộ ý này' : ''}">${b.text}</span>
        </li>
      `).join('');

      sectionsHtml += `
        <div class="space-y-3 pt-2">
          <h4 class="font-editorial font-bold text-2xl text-ink-900 dark:text-amber-300">${sec.heading}</h4>
          ${sec.intro ? `<p class="italic text-sm text-ink-600 dark:text-stone-400 leading-relaxed ${activeRecallMode ? 'blur-sm hover:blur-none transition cursor-pointer' : ''}">${sec.intro}</p>` : ''}
          <ul class="list-disc pl-5 space-y-3 marker:text-ink-900 dark:marker:text-amber-400">${bulletsHtml}</ul>
        </div>
      `;
    });

    card.innerHTML = `
      <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-cream-200 dark:border-stone-800">
        <h3 class="font-bold text-base sm:text-lg text-ink-900 dark:text-cream-50 leading-relaxed">${essay.title}</h3>
        <button type="button" onclick="toggleEssayMastered(${essay.id})" class="shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition ${isMastered ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800' : 'bg-cream-100 dark:bg-stone-800 text-ink-900 dark:text-stone-200 hover:bg-cream-200'}">
          ${isMastered ? '<i class="fa-solid fa-circle-check text-emerald-700"></i>' : ''}
          <span>${isMastered ? 'Đã thuộc câu này' : 'Đánh dấu đã thuộc'}</span>
        </button>
      </div>
      <div class="space-y-4">${sectionsHtml}</div>
    `;
    listContainer.appendChild(card);
  });
}

// ==================== DASHBOARD & STATS RENDERING ====================
function updateDashboardAndStats() {
  const totalSessions = appState.sessions.length;
  document.getElementById('dash-sessions').textContent = totalSessions;

  let sumPct = 0;
  appState.sessions.forEach(s => {
    if (s.total > 0) sumPct += (s.correct / s.total) * 100;
  });
  const avgPct = totalSessions > 0 ? Math.round(sumPct / totalSessions) : 0;
  document.getElementById('dash-avg').textContent = `${avgPct}%`;
  document.getElementById('dash-wrong').textContent = appState.wrongQuestionIds.length;
  document.getElementById('wrong-count-opt').textContent = appState.wrongQuestionIds.length;
  document.getElementById('dash-essay').textContent = `${appState.masteredEssays.length}/5`;

  const barsContainer = document.getElementById('topic-mastery-bars');
  barsContainer.innerHTML = '';
  Object.keys(appState.topicStats).forEach(k => {
    const st = appState.topicStats[k];
    const pct = st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0;
    const bar = document.createElement('div');
    bar.innerHTML = `
      <div class="flex justify-between text-xs font-bold mb-1.5">
        <span class="text-ink-900 dark:text-stone-200">${st.name}</span>
        <span class="text-ink-400 dark:text-stone-400 tabular-nums">${st.correct}/${st.total} câu (${pct}%)</span>
      </div>
      <div class="w-full h-2.5 bg-cream-200 dark:bg-stone-800 rounded-full overflow-hidden">
        <div class="h-full bg-ink-900 dark:bg-amber-400 rounded-full transition-all duration-500" style="width: ${pct}%"></div>
      </div>
    `;
    barsContainer.appendChild(bar);
  });

  const histContainer = document.getElementById('session-history-container');
  if (appState.sessions.length === 0) {
    histContainer.innerHTML = `<p class="text-sm text-ink-400 py-6 text-center">Chưa có phiên làm bài nào. Hãy bắt đầu làm Trắc nghiệm hoặc Trả lời ngắn!</p>`;
  } else {
    let rows = appState.sessions.slice(0, 20).map(s => {
      const pct = Math.round((s.correct / s.total) * 100);
      return `
        <tr class="border-b border-cream-200 dark:border-stone-800 text-xs sm:text-sm">
          <td class="py-3.5 pr-3 text-ink-400 dark:text-stone-400 whitespace-nowrap tabular-nums">${s.date}</td>
          <td class="py-3.5 pr-3 font-bold text-ink-900 dark:text-cream-50 whitespace-nowrap">${s.mode}</td>
          <td class="py-3.5 pr-3 text-ink-600 dark:text-stone-300">${s.topic}</td>
          <td class="py-3.5 pr-3 font-bold text-emerald-800 dark:text-amber-300 whitespace-nowrap tabular-nums">${s.correct}/${s.total} (${pct}%)</td>
          <td class="py-3.5 text-ink-400 dark:text-stone-400 font-mono whitespace-nowrap tabular-nums">${s.duration}</td>
        </tr>
      `;
    }).join('');

    histContainer.innerHTML = `
      <table class="w-full text-left border-collapse">
        <thead>
          <tr class="border-b border-cream-300 dark:border-stone-800 text-[11px] text-ink-400 uppercase tracking-wider">
            <th class="py-2.5 pr-3">Thời gian</th>
            <th class="py-2.5 pr-3">Hình thức</th>
            <th class="py-2.5 pr-3">Chủ đề</th>
            <th class="py-2.5 pr-3">Kết quả</th>
            <th class="py-2.5">Thời lượng</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    `;
  }
}

function clearAllStats() {
  if (confirm('Xóa toàn bộ lịch sử làm bài và thống kê trên trình duyệt này?')) {
    appState.sessions = [];
    appState.wrongQuestionIds = [];
    appState.masteredEssays = [];
    Object.keys(appState.topicStats).forEach(k => {
      appState.topicStats[k].correct = 0;
      appState.topicStats[k].total = 0;
    });
    saveState();
    renderEssays();
  }
}

// ==================== INIT ====================
window.addEventListener('DOMContentLoaded', () => {
  loadState();
  switchTab('dashboard');
  renderShortQuestion();
  renderEssays();
});
