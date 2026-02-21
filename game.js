(() => {
  // --- State ---
  const state = {
    currentLevel: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    roundCorrect: 0,
    roundTotal: 0,
    totalCorrect: 0,
    totalAnswered: 0,
    currentItem: null,
    options: [],
    answered: false,
    usedIndices: new Set(),
    questionsPerRound: 5,
  };

  // --- DOM refs ---
  const $ = (sel) => document.querySelector(sel);
  const screenStart = $("#screen-start");
  const screenGame = $("#screen-game");
  const screenResults = $("#screen-results");
  const frenchText = $("#french-text");
  const phoneticEl = $("#phonetic");
  const optionsContainer = $("#options-container");
  const feedback = $("#feedback");
  const feedbackText = $("#feedback-text");
  const btnNext = $("#btn-next");
  const btnSpeak = $("#btn-speak");
  const btnStart = $("#btn-start");
  const btnRestart = $("#btn-restart");
  const levelLabel = $("#level-label");
  const levelName = $("#level-name");
  const scoreDisplay = $("#score-display");
  const streakDisplay = $("#streak-display");
  const progressBar = $("#progress-bar");
  const levelUpOverlay = $("#level-up-overlay");
  const levelUpTitle = $("#level-up-title");
  const levelUpDesc = $("#level-up-desc");
  const btnLevelContinue = $("#btn-level-continue");
  const resultsSummary = $("#results-summary");
  const resultsStats = $("#results-stats");

  // --- Screen management ---
  function showScreen(screen) {
    [screenStart, screenGame, screenResults].forEach((s) =>
      s.classList.remove("active")
    );
    screen.classList.add("active");
  }

  // --- Speech ---
  function speak(text) {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "fr-FR";
    utterance.rate = 0.85;
    utterance.pitch = 1;

    // Try to find a French voice
    const voices = window.speechSynthesis.getVoices();
    const frenchVoice = voices.find(
      (v) => v.lang.startsWith("fr") && v.localService
    ) || voices.find((v) => v.lang.startsWith("fr"));
    if (frenchVoice) utterance.voice = frenchVoice;

    window.speechSynthesis.speak(utterance);
  }

  // Preload voices (some browsers load them async)
  if ("speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () =>
      window.speechSynthesis.getVoices();
  }

  // --- Utility ---
  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function getDistractors(correctEn, level) {
    // Gather all English translations from current and adjacent levels
    const pool = new Set();
    const levelRange = [
      Math.max(0, level - 1),
      level,
      Math.min(LEVELS.length - 1, level + 1),
    ];
    for (const li of levelRange) {
      for (const item of LEVELS[li].items) {
        if (item.en !== correctEn) pool.add(item.en);
      }
    }
    return shuffle([...pool]).slice(0, 3);
  }

  // --- Game logic ---
  function startGame() {
    state.currentLevel = 0;
    state.score = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.roundCorrect = 0;
    state.roundTotal = 0;
    state.totalCorrect = 0;
    state.totalAnswered = 0;
    state.usedIndices = new Set();
    updateUI();
    showScreen(screenGame);
    nextQuestion();
  }

  function nextQuestion() {
    state.answered = false;
    feedback.hidden = true;
    btnNext.hidden = true;

    const level = LEVELS[state.currentLevel];
    const items = level.items;

    // Pick an unused item, reset if all used
    if (state.usedIndices.size >= items.length) {
      state.usedIndices.clear();
    }

    let idx;
    do {
      idx = Math.floor(Math.random() * items.length);
    } while (state.usedIndices.has(idx));
    state.usedIndices.add(idx);

    state.currentItem = items[idx];
    const distractors = getDistractors(state.currentItem.en, state.currentLevel);
    state.options = shuffle([state.currentItem.en, ...distractors]);

    renderQuestion();
    // Auto-pronounce the word
    setTimeout(() => speak(state.currentItem.fr), 400);
  }

  function renderQuestion() {
    const level = LEVELS[state.currentLevel];
    frenchText.textContent = state.currentItem.fr;
    phoneticEl.textContent = `/${state.currentItem.phonetic}/`;

    optionsContainer.innerHTML = "";
    state.options.forEach((opt, i) => {
      const btn = document.createElement("button");
      btn.className = "option-btn";
      btn.textContent = opt;
      btn.dataset.index = i;
      btn.addEventListener("click", () => handleAnswer(opt, btn));
      optionsContainer.appendChild(btn);
    });

    updateUI();
  }

  function handleAnswer(selected, btnEl) {
    if (state.answered) return;
    state.answered = true;
    state.roundTotal++;
    state.totalAnswered++;

    const correct = selected === state.currentItem.en;
    const level = LEVELS[state.currentLevel];

    // Highlight buttons
    const allBtns = optionsContainer.querySelectorAll(".option-btn");
    allBtns.forEach((btn) => {
      btn.disabled = true;
      if (btn.textContent === state.currentItem.en) {
        btn.classList.add("correct");
      }
    });

    if (correct) {
      state.score += level.pointsPerCorrect * (1 + Math.floor(state.streak / 3) * 0.5);
      state.score = Math.round(state.score);
      state.streak++;
      state.roundCorrect++;
      state.totalCorrect++;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;

      feedbackText.textContent = getPositiveFeedback();
      feedback.className = "feedback correct";
    } else {
      btnEl.classList.add("wrong");
      state.streak = 0;

      feedbackText.innerHTML = `The answer is: <strong>${state.currentItem.en}</strong>`;
      feedback.className = "feedback wrong";
    }

    feedback.hidden = false;
    btnNext.hidden = false;
    updateUI();
  }

  function getPositiveFeedback() {
    const phrases = [
      "Correct! Très bien!",
      "Parfait!",
      "Exactement!",
      "Bravo!",
      "Magnifique!",
      "C'est ça!",
      "Bien joué!",
    ];
    return phrases[Math.floor(Math.random() * phrases.length)];
  }

  function handleNext() {
    if (state.roundTotal >= state.questionsPerRound) {
      checkLevelProgression();
    } else {
      nextQuestion();
    }
  }

  function checkLevelProgression() {
    const level = LEVELS[state.currentLevel];

    if (state.roundCorrect >= level.requiredCorrect) {
      // Level up
      if (state.currentLevel < LEVELS.length - 1) {
        state.currentLevel++;
        state.roundCorrect = 0;
        state.roundTotal = 0;
        state.usedIndices.clear();
        showLevelUp();
      } else {
        // Completed all levels
        showResults();
      }
    } else if (state.roundCorrect < 2 && state.currentLevel > 0) {
      // Drop down
      state.currentLevel--;
      state.roundCorrect = 0;
      state.roundTotal = 0;
      state.usedIndices.clear();
      showLevelChange(false);
    } else {
      // Stay at same level, new round
      state.roundCorrect = 0;
      state.roundTotal = 0;
      nextQuestion();
    }
  }

  function showLevelUp() {
    const level = LEVELS[state.currentLevel];
    levelUpTitle.textContent = "Niveau Supérieur!";
    levelUpDesc.textContent = `Welcome to Level ${level.id}: ${level.name} — ${level.description}`;
    levelUpOverlay.hidden = false;
    levelUpOverlay.classList.add("visible");
  }

  function showLevelChange(isUp) {
    const level = LEVELS[state.currentLevel];
    levelUpTitle.textContent = isUp ? "Niveau Supérieur!" : "Let's Practice More";
    levelUpDesc.textContent = isUp
      ? `Welcome to Level ${level.id}: ${level.name} — ${level.description}`
      : `Back to Level ${level.id}: ${level.name} — Let's strengthen your skills!`;
    levelUpOverlay.hidden = false;
    levelUpOverlay.classList.add("visible");
  }

  function hideLevelUp() {
    levelUpOverlay.classList.remove("visible");
    setTimeout(() => {
      levelUpOverlay.hidden = true;
      updateUI();
      nextQuestion();
    }, 300);
  }

  function showResults() {
    const accuracy = state.totalAnswered > 0
      ? Math.round((state.totalCorrect / state.totalAnswered) * 100)
      : 0;
    const maxLevel = state.currentLevel + 1;

    resultsSummary.textContent = `You reached Level ${maxLevel} and scored ${state.score} points!`;
    resultsStats.innerHTML = `
      <div class="stat"><span class="stat-value">${state.totalCorrect}/${state.totalAnswered}</span><span class="stat-label">Correct</span></div>
      <div class="stat"><span class="stat-value">${accuracy}%</span><span class="stat-label">Accuracy</span></div>
      <div class="stat"><span class="stat-value">${state.bestStreak}</span><span class="stat-label">Best Streak</span></div>
      <div class="stat"><span class="stat-value">${maxLevel}/5</span><span class="stat-label">Max Level</span></div>
    `;
    showScreen(screenResults);
  }

  function updateUI() {
    const level = LEVELS[state.currentLevel];
    levelLabel.textContent = `Level ${level.id}`;
    levelName.textContent = level.name;
    scoreDisplay.textContent = state.score;

    if (state.streak >= 2) {
      streakDisplay.hidden = false;
      streakDisplay.textContent = `${state.streak}`;
      streakDisplay.classList.add("fire");
    } else {
      streakDisplay.hidden = true;
      streakDisplay.classList.remove("fire");
    }

    // Progress bar: shows progress within current round
    const pct = (state.roundTotal / state.questionsPerRound) * 100;
    progressBar.style.width = `${pct}%`;
  }

  // --- Events ---
  btnStart.addEventListener("click", startGame);
  btnRestart.addEventListener("click", startGame);
  btnNext.addEventListener("click", handleNext);
  btnSpeak.addEventListener("click", () => {
    if (state.currentItem) speak(state.currentItem.fr);
  });
  btnLevelContinue.addEventListener("click", hideLevelUp);

  // Keyboard support
  document.addEventListener("keydown", (e) => {
    if (!screenGame.classList.contains("active")) return;

    if (e.key === "Enter" && state.answered) {
      handleNext();
      return;
    }

    if (!state.answered && e.key >= "1" && e.key <= "4") {
      const idx = parseInt(e.key) - 1;
      const btns = optionsContainer.querySelectorAll(".option-btn");
      if (btns[idx]) btns[idx].click();
    }

    if (e.key === " " || e.key === "r") {
      e.preventDefault();
      if (state.currentItem) speak(state.currentItem.fr);
    }
  });
})();
