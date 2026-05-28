/* ============================================================
   Zelal — Kurmancî · Türkçe · English learning app
   Vanilla JS, no dependencies. Data: window.DICTIONARY
   ============================================================ */

const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

const LANG  = { ku: "Kurmancî", tr: "Türkçe", en: "English" };
const FIELD = { ku: "kurmanji", tr: "turkish", en: "english" };

/* ---------- diacritic-insensitive folding (forgiving search) ---------- */
const FOLD_MAP = { "ı":"i","î":"i","ê":"e","û":"u","ü":"u","ö":"o","ç":"c","ş":"s","ğ":"g","â":"a" };
function fold(s) {
  return (s || "")
    .toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")        // strip combining accents
    .replace(/[ıîêûüöçşğâ]/g, c => FOLD_MAP[c] || c);
}
function esc(s) {
  return (s || "").replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
}

/* ---------- persistent state ---------- */
const SKEY = "zelal_v1";
function loadState() {
  const def = { xp: 0, streakCount: 0, streakLast: "", mastered: [], favorites: [],
                quizPlayed: 0, quizCorrect: 0, theme: "dark", wotdDate: "", wotdId: 0 };
  try { return Object.assign(def, JSON.parse(localStorage.getItem(SKEY)) || {}); }
  catch { return def; }
}
const state = loadState();
const mastered  = new Set(state.mastered);   // keyed by folded kurmanji headword
const favorites = new Set(state.favorites);  // keyed by entry id
function save() {
  state.mastered  = [...mastered];
  state.favorites = [...favorites];
  try { localStorage.setItem(SKEY, JSON.stringify(state)); } catch {}
}
function toggle(set, v) { set.has(v) ? set.delete(v) : set.add(v); }

/* ---------- data prep ---------- */
let DICT = [];
function prepData() {
  DICT = (window.DICTIONARY || []).map((e, i) => {
    e.id = i;
    e._blob = fold(`${e.kurmanji} ${e.turkish} ${e.english}`);
    e._first = firstBucket(e.kurmanji);
    return e;
  });
}
function firstBucket(w) {
  const c = (w || "#")[0];
  return /\p{L}/u.test(c) ? c.toLocaleUpperCase("tr") : "#";
}

/* ---------- XP / level / streak ---------- */
const levelOf = xp => Math.floor(Math.sqrt(xp / 20)) + 1;
function addXP(n) {
  const before = levelOf(state.xp);
  state.xp += n;
  if (levelOf(state.xp) > before) { confettiBurst(); toast(`🎉 Seviye ${levelOf(state.xp)}!`); }
  save(); renderHome();
}
function dayStr(offset = 0) {
  const d = new Date(); d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
function touchStreak() {
  const t = dayStr();
  if (state.streakLast === t) return;
  state.streakCount = (state.streakLast === dayStr(-1)) ? state.streakCount + 1 : 1;
  state.streakLast = t;
  save(); renderHome();
}
function freshenStreak() {
  if (state.streakLast !== dayStr() && state.streakLast !== dayStr(-1)) state.streakCount = 0;
}

/* ============================================================
   Router
   ============================================================ */
function go(view) {
  $$(".view").forEach(v => v.classList.toggle("is-active", v.id === `view-${view}`));
  $$(".nav-btn").forEach(b => b.classList.toggle("is-active", b.dataset.go === view));
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (view === "flashcards" && !deck.length) initDeck();
  if (view === "quiz") resetQuizToSetup();
}

/* ============================================================
   Home
   ============================================================ */
function renderHome() {
  $("#totalWords").textContent  = DICT.length.toLocaleString("tr");
  $("#statXP").textContent       = state.xp.toLocaleString("tr");
  $("#statLevel").textContent    = levelOf(state.xp);
  $("#statMastered").textContent = mastered.size.toLocaleString("tr");
  $("#statAccuracy").textContent = state.quizPlayed ? Math.round(state.quizCorrect / state.quizPlayed * 100) + "%" : "—";
  $("#streakCount").textContent  = state.streakCount;
  // streak ring fills over a 7-day goal
  const deg = Math.min(state.streakCount / 7, 1) * 360;
  $("#streakRing").style.setProperty("--deg", deg + "deg");
}
function renderWotd() {
  const today = dayStr();
  if (state.wotdDate !== today) {
    // deterministic pick for the day
    let h = 0; for (const c of today) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    state.wotdDate = today; state.wotdId = h % DICT.length; save();
  }
  $("#wotdCard").innerHTML = entryHTML(DICT[state.wotdId]);
}

/* ============================================================
   Shared entry card
   ============================================================ */
function entryHTML(e) {
  const fav = favorites.has(e.id) ? "is-on" : "";
  const mas = mastered.has(fold(e.kurmanji)) ? "is-on" : "";
  return `<article class="entry" data-id="${e.id}">
    <div class="entry-head">
      <span class="entry-ku">${esc(e.kurmanji)}</span>
      ${e.phonetic ? `<span class="entry-phon">/${esc(e.phonetic)}/</span>` : ""}
    </div>
    <div class="entry-glosses">
      <span class="tag tag-tr">TR</span><span class="gloss-tr">${esc(e.turkish)}</span>
      <span class="tag tag-en">EN</span><span class="gloss-en">${esc(e.english)}</span>
    </div>
    ${e.example ? `<div class="entry-ex"><div class="ku">“${esc(e.example)}”</div>${e.exampleTr ? `<div class="tr">${esc(e.exampleTr)}</div>` : ""}</div>` : ""}
    <div class="entry-tools">
      <button class="tool fav ${fav}" data-act="fav" title="Favorilere ekle" aria-label="Favori">★</button>
      <button class="tool mastered ${mas}" data-act="master" title="Öğrendim olarak işaretle" aria-label="Öğrendim">✓</button>
      <button class="tool" data-act="speak" title="Seslendir" aria-label="Seslendir">🔊</button>
    </div>
  </article>`;
}
function onEntryClick(ev) {
  const btn = ev.target.closest("[data-act]"); if (!btn) return;
  const e = DICT[+ev.target.closest(".entry").dataset.id];
  const act = btn.dataset.act;
  if (act === "fav")    { toggle(favorites, e.id); btn.classList.toggle("is-on"); save(); }
  if (act === "master") { toggle(mastered, fold(e.kurmanji)); btn.classList.toggle("is-on"); save(); renderHome(); }
  if (act === "speak")  { speak(e.kurmanji); }
}

/* ============================================================
   Dictionary
   ============================================================ */
const PAGE = 48;
let filtered = [], shown = 0, activeLetter = "";

function buildAlpha() {
  const letters = [...new Set(DICT.map(e => e._first))]
    .sort((a, b) => a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b, "tr"));
  $("#alpha").innerHTML =
    `<button data-l="" class="is-active">Tümü</button>` +
    letters.map(l => `<button data-l="${l}">${l}</button>`).join("");
}
function applyFilter() {
  const q = fold($("#search").value.trim());
  filtered = DICT.filter(e =>
    (!activeLetter || e._first === activeLetter) &&
    (!q || e._blob.includes(q))
  );
  shown = 0;
  $("#dictList").innerHTML = "";
  $("#resultCount").textContent = `${filtered.length.toLocaleString("tr")} sonuç`;
  if (!filtered.length) {
    $("#dictList").innerHTML = `<div class="empty"><div class="big">🔍</div>Sonuç bulunamadı.<br>Başka bir kelime dene.</div>`;
    $("#loadMore").hidden = true;
    return;
  }
  renderMore();
}
function renderMore() {
  const slice = filtered.slice(shown, shown + PAGE);
  $("#dictList").insertAdjacentHTML("beforeend", slice.map(entryHTML).join(""));
  shown += slice.length;
  $("#loadMore").hidden = shown >= filtered.length;
}

/* ============================================================
   Flashcards
   ============================================================ */
let deck = [], deckPos = 0, deckKnown = 0;

function buildDeck(dir, source) {
  const fField = FIELD[dir.split("-")[0]];
  let pool;
  if (source === "favorites") {
    pool = DICT.filter(e => favorites.has(e.id));
  } else {
    const seen = new Set(); pool = [];
    for (const e of DICT) { const k = fold(e[fField]); if (!seen.has(k)) { seen.add(k); pool.push(e); } }
    if (source === "unmastered") pool = pool.filter(e => !mastered.has(fold(e.kurmanji)));
  }
  return shuffle(pool);
}
function initDeck() {
  deck = buildDeck($("#fcDir").value, $("#fcDeck").value);
  deckPos = 0; deckKnown = 0;
  $("#fcDone").hidden = true;
  $("#flashcard").style.display = "";
  $$(".fc-controls .btn").forEach(b => b.disabled = false);
  if (!deck.length) {
    $("#flashcard").style.display = "none";
    $("#fcCounter").textContent = "0 / 0";
    $("#fcDone").hidden = false;
    $("#fcDone").innerHTML = `<div class="big" style="font-size:2.4rem">🗂️</div><p>Bu destede kart yok. Favori ekle ya da farklı bir deste seç.</p>`;
    return;
  }
  showCard();
}
function showCard() {
  const card = $("#flashcard");
  card.classList.remove("flipped");
  const e = deck[deckPos];
  const [from, to] = $("#fcDir").value.split("-");
  $("#fcFrontLang").textContent = LANG[from];
  $("#fcBackLang").textContent  = LANG[to];
  $("#fcFront").textContent = e[FIELD[from]];
  $("#fcBack").textContent  = e[FIELD[to]];
  $("#fcExtra").innerHTML =
    `${e.phonetic ? `<div class="phon">/${esc(e.phonetic)}/</div>` : ""}` +
    `${e.example ? `<div class="ex-ku">“${esc(e.example)}”</div>` : ""}` +
    `${e.exampleTr ? `<div class="ex-tr">${esc(e.exampleTr)}</div>` : ""}`;
  $("#fcCounter").textContent = `${deckPos + 1} / ${deck.length}`;
  $("#fcBar").style.width = (deckPos / deck.length * 100) + "%";
}
function gradeCard(known) {
  if (deckPos >= deck.length) return;
  const e = deck[deckPos];
  const key = fold(e.kurmanji);
  if (known) { mastered.add(key); deckKnown++; addXP(5); }
  else       { mastered.delete(key); addXP(1); }
  touchStreak(); save();
  deckPos++;
  if (deckPos >= deck.length) finishDeck();
  else showCard();
}
function finishDeck() {
  $("#fcBar").style.width = "100%";
  $("#flashcard").style.display = "none";
  $$(".fc-controls .btn").forEach(b => b.disabled = true);
  $("#fcCounter").textContent = `${deck.length} / ${deck.length}`;
  $("#fcDone").hidden = false;
  $("#fcDone").innerHTML =
    `<div class="big" style="font-size:2.6rem">🎊</div>
     <h2>Deste bitti!</h2><p style="color:var(--text-dim);margin:8px 0 20px">
      ${deck.length} karttan <strong style="color:var(--green)">${deckKnown}</strong> tanesini bildin.</p>
     <button class="btn btn-primary" onclick="initDeck()">🔁 Yeni deste</button>`;
  confettiBurst();
}

/* ============================================================
   Quiz
   ============================================================ */
let qz = null;
function uniquePool(fField) {
  const seen = new Set(), pool = [];
  for (const e of DICT) { const k = fold(e[fField]); if (k && !seen.has(k)) { seen.add(k); pool.push(e); } }
  return pool;
}
function resetQuizToSetup() {
  $("#quizSetup").hidden = false;
  $("#quizPlay").hidden = true;
  $("#quizResult").hidden = true;
}
function startQuiz() {
  const dir = $("#qzDir").value;
  const len = +$("#qzLen").value;
  const [from, to] = dir.split("-");
  const pool = uniquePool(FIELD[to]);                 // answers must be distinct in target language
  const questions = shuffle(uniquePool(FIELD[from])).slice(0, len);
  qz = { dir, from, to, questions, i: 0, score: 0, streak: 0, correct: 0, pool };
  $("#quizSetup").hidden = true;
  $("#quizResult").hidden = true;
  $("#quizPlay").hidden = false;
  renderQuestion();
}
function renderQuestion() {
  const { from, to, questions, i, pool } = qz;
  const e = questions[i];
  $("#qzProgress").textContent = `${i + 1} / ${questions.length}`;
  $("#qzScore").textContent = qz.score;
  $("#qzStreak").textContent = `🔥 ${qz.streak}`;
  $("#qzBar").style.width = (i / questions.length * 100) + "%";
  $("#qzPromptLang").textContent = `${LANG[from]} → ${LANG[to]}`;
  $("#qzPrompt").textContent = e[FIELD[from]];

  // build 4 options: 1 correct + 3 distractors with distinct target text
  const answer = e[FIELD[to]];
  const used = new Set([fold(answer)]);
  const opts = [answer];
  let guard = 0;
  while (opts.length < 4 && guard++ < 999) {
    const cand = pool[Math.floor(Math.random() * pool.length)][FIELD[to]];
    if (cand && !used.has(fold(cand))) { used.add(fold(cand)); opts.push(cand); }
  }
  shuffle(opts);
  const keys = ["1", "2", "3", "4"];
  $("#qzOptions").innerHTML = opts.map((o, k) =>
    `<button class="quiz-opt" data-correct="${o === answer}"><span class="key">${keys[k]}</span><span>${esc(o)}</span></button>`
  ).join("");
  $("#qzFeedback").textContent = "";
  $("#qzFeedback").className = "quiz-feedback";
  $("#qzNext").hidden = true;
}
function answerQuiz(btn) {
  if (btn.disabled) return;
  const correct = btn.dataset.correct === "true";
  $$("#qzOptions .quiz-opt").forEach(b => {
    b.disabled = true;
    if (b.dataset.correct === "true") b.classList.add("correct");
  });
  if (!correct) btn.classList.add("wrong");

  state.quizPlayed++;
  if (correct) {
    state.quizCorrect++; qz.correct++; qz.streak++;
    qz.score += 10 + Math.min(qz.streak, 5) * 2;   // streak bonus
    addXP(10);
    $("#qzFeedback").textContent = pick(["Tam isabet! 🎯", "Süper! ✨", "Doğru! 👏", "Harika! 🌟"]);
    $("#qzFeedback").className = "quiz-feedback good";
    if (qz.streak && qz.streak % 5 === 0) confettiBurst();
  } else {
    qz.streak = 0;
    const ans = qz.questions[qz.i][FIELD[qz.to]];
    $("#qzFeedback").innerHTML = `Doğrusu: <strong>${esc(ans)}</strong>`;
    $("#qzFeedback").className = "quiz-feedback bad";
  }
  touchStreak();
  $("#qzScore").textContent = qz.score;
  $("#qzStreak").textContent = `🔥 ${qz.streak}`;
  $("#qzNext").hidden = false;
  $("#qzNext").textContent = qz.i + 1 >= qz.questions.length ? "Sonuçlar →" : "Sonraki →";
  save();
}
function nextQuestion() {
  qz.i++;
  if (qz.i >= qz.questions.length) finishQuiz();
  else renderQuestion();
}
function finishQuiz() {
  $("#quizPlay").hidden = true;
  $("#quizResult").hidden = false;
  const total = qz.questions.length;
  const pct = Math.round(qz.correct / total * 100);
  const msg = pct >= 80 ? "Muhteşem! 🏆" : pct >= 50 ? "İyi gidiyorsun! 💪" : "Çalışmaya devam! 📚";
  $("#quizResult").innerHTML =
    `<h2>${msg}</h2>
     <div class="result-score">${qz.correct}/${total}</div>
     <div class="result-row">
       <div class="result-chip"><b>${pct}%</b><span>başarı</span></div>
       <div class="result-chip"><b>${qz.score}</b><span>puan</span></div>
       <div class="result-chip"><b>+${qz.correct * 10}</b><span>XP</span></div>
     </div>
     <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
       <button class="btn btn-primary" onclick="startQuiz()">🔁 Tekrar oyna</button>
       <button class="btn btn-ghost" onclick="resetQuizToSetup()">⚙️ Ayarlar</button>
     </div>`;
  if (pct >= 80) confettiBurst();
  renderHome();
}

/* ============================================================
   Helpers: shuffle, speak, confetti, toast, theme
   ============================================================ */
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const pick = a => a[Math.floor(Math.random() * a.length)];

function speak(text, lang = "tr-TR") {
  if (!("speechSynthesis" in window)) { toast("Tarayıcı seslendirmeyi desteklemiyor"); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang; u.rate = 0.9;
  speechSynthesis.speak(u);
}

let toastTimer;
function toast(msg) {
  let t = $(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
  t.textContent = msg; requestAnimationFrame(() => t.classList.add("show"));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 1900);
}

function confettiBurst() {
  const c = $("#confetti"), ctx = c.getContext("2d");
  c.width = innerWidth; c.height = innerHeight;
  const colors = ["#F4B740", "#E5484D", "#34B27B", "#2BB3C0", "#E8930C"];
  const parts = Array.from({ length: 130 }, (_, i) => ({
    x: innerWidth / 2 + (Math.random() - .5) * 120, y: innerHeight / 3,
    vx: (Math.random() - .5) * 13, vy: Math.random() * -13 - 4, g: .42 + Math.random() * .3,
    col: colors[i % colors.length], s: 6 + Math.random() * 7, rot: Math.random() * 6, vr: (Math.random() - .5) * .45,
  }));
  let t = 0;
  (function frame() {
    ctx.clearRect(0, 0, c.width, c.height); t++;
    for (const p of parts) {
      p.vy += p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.col; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * .6); ctx.restore();
    }
    if (t < 130) requestAnimationFrame(frame); else ctx.clearRect(0, 0, c.width, c.height);
  })();
}

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  state.theme = theme; save();
  $("#themeToggle .theme-ic").textContent = theme === "dark" ? "🌙" : "☀️";
}

/* ============================================================
   Wire up + init
   ============================================================ */
let _inited = false;
function init() {
  if (_inited) return;
  _inited = true;
  if (!window.DICTIONARY || !window.DICTIONARY.length) {
    $("#splash").innerHTML = `<p class="splash-text">Veri yüklenemedi 😕<br><small>words.js bulunamadı.</small></p>`;
    return;
  }
  prepData();
  freshenStreak();
  setTheme(state.theme);
  buildAlpha();
  renderHome();
  renderWotd();
  applyFilter();

  // navigation (topbar + any [data-go] element)
  document.body.addEventListener("click", ev => {
    const g = ev.target.closest("[data-go]");
    if (g) { ev.preventDefault(); go(g.dataset.go); }
  });

  $("#themeToggle").onclick = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");

  // dictionary
  let deb;
  $("#search").addEventListener("input", () => {
    $("#searchClear").hidden = !$("#search").value;
    clearTimeout(deb); deb = setTimeout(applyFilter, 110);
  });
  $("#searchClear").onclick = () => { $("#search").value = ""; $("#searchClear").hidden = true; applyFilter(); $("#search").focus(); };
  $("#alpha").addEventListener("click", ev => {
    const b = ev.target.closest("button"); if (!b) return;
    activeLetter = b.dataset.l;
    $$("#alpha button").forEach(x => x.classList.toggle("is-active", x === b));
    applyFilter();
  });
  $("#loadMore").onclick = renderMore;
  $("#dictList").addEventListener("click", onEntryClick);
  $("#wotdCard").addEventListener("click", onEntryClick);

  // flashcards
  $("#fcDir").onchange = initDeck;
  $("#fcDeck").onchange = initDeck;
  $("#fcShuffle").onclick = initDeck;
  $("#flashcard").onclick = () => $("#flashcard").classList.toggle("flipped");
  $("#fcKnow").onclick = () => gradeCard(true);
  $("#fcDontKnow").onclick = () => gradeCard(false);
  $("#fcSpeak").onclick = e => { e.stopPropagation(); if (deck[deckPos]) speak(deck[deckPos].kurmanji); };

  // quiz
  $("#qzStart").onclick = startQuiz;
  $("#qzOptions").addEventListener("click", ev => { const b = ev.target.closest(".quiz-opt"); if (b) answerQuiz(b); });
  $("#qzNext").onclick = nextQuestion;

  // keyboard shortcuts
  document.addEventListener("keydown", ev => {
    if ($("#view-flashcards").classList.contains("is-active") && deck.length) {
      if (ev.code === "Space" || ev.key === "Enter") { ev.preventDefault(); $("#flashcard").classList.toggle("flipped"); }
      else if (ev.key === "ArrowRight") gradeCard(true);
      else if (ev.key === "ArrowLeft")  gradeCard(false);
    }
    if ($("#view-quiz").classList.contains("is-active") && !$("#quizPlay").hidden) {
      if (["1","2","3","4"].includes(ev.key)) {
        const btn = $$("#qzOptions .quiz-opt")[+ev.key - 1];
        if (btn && !btn.disabled) answerQuiz(btn);
      } else if ((ev.key === "Enter" || ev.code === "Space") && !$("#qzNext").hidden) { ev.preventDefault(); nextQuestion(); }
    }
  });

  // reveal
  setTimeout(() => $("#splash").classList.add("hide"), 250);
}

document.addEventListener("DOMContentLoaded", init);
// defer scripts may already have fired DOMContentLoaded by parse end:
if (document.readyState !== "loading") init();
