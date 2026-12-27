const STORE_KEY = "planner-plus-2027";
const COLORS = [
  { id: "lime", name: "Lime", hex: "#d7ff62" }, { id: "orange", name: "Orange", hex: "#ff9b62" },
  { id: "cyan", name: "Cyan", hex: "#63e4dc" }, { id: "violet", name: "Violet", hex: "#b59cff" },
  { id: "rose", name: "Rose", hex: "#ff7a96" }, { id: "ice", name: "Ice", hex: "#82baff" }
];
const PLACES = ["Studio", "Berge", "Küste", "Wald", "Stadt", "Wüste"];
const MUSCLE_GROUPS = ["Brust", "Schultern", "Trizeps", "Rücken", "Bizeps", "Beine", "Gesäß", "Waden"];
const DEFAULTS = {
  settings: { savingsTarget: 5000, gymWeekly: 5, runWeekly: 3, basketballWeekly: 3, benchTarget: 100, fiveKTarget: 20, fiftyKTarget: 6, gradeTarget: 2, theme: "lime", place: "Studio", customLook: null },
  selectedDate: "2027-01-01", view: "home", days: {}, goals: { saved: 0, bench: 0, fiveK: null, fiftyK: null, grade: null },
  trips: [], workouts: [], imports: [], activities: []
};
let state = loadState();
let toastTimer;
let deferredInstallPrompt = null;

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (saved && typeof saved === "object") return { ...structuredClone(DEFAULTS), ...saved, settings: { ...DEFAULTS.settings, ...(saved.settings || {}) }, goals: { ...DEFAULTS.goals, ...(saved.goals || {}) } };
  } catch (error) { console.warn("Saved planner data could not be read", error); }
  return structuredClone(DEFAULTS);
}
function persist() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
  catch { notify("Speicher ist voll. Exportiere ein Backup oder entferne das Look-Foto."); }
}
function dayData(date = state.selectedDate) {
  if (!state.days[date]) state.days[date] = { tasks: [], food: { water: 0, meal: false, snack: "" }, learning: "", activity: "", notes: "", workout: false, brief: null };
  const day = state.days[date];
  day.tasks ||= []; day.food ||= { water: 0, meal: false, snack: "" };
  return day;
}
function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function formatDate(date) { return new Date(`${date}T12:00:00`).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" }); }
function money(value) { return new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(Number(value) || 0); }
function yearProgress(date = state.selectedDate) {
  const time = new Date(`${date}T12:00:00`), start = new Date("2027-01-01T12:00:00"), end = new Date("2027-12-31T12:00:00");
  return Math.max(0, Math.min(1, (time - start) / (end - start)));
}
function seasonIsActive(date = state.selectedDate) { return date < "2027-05-01"; }
function scoreFor(date = state.selectedDate) {
  const day = dayData(date);
  const tasks = Math.min(30, day.tasks.slice(0, 3).filter(task => task.done).length * 10);
  const food = Math.min(8, Math.round((Number(day.food.water) || 0) / 8 * 8)) + (day.food.meal ? 10 : 0) + ({ green: 4, amber: 2, red: 0 }[day.food.snack] || 0);
  const logs = (day.learning.trim() ? 9 : 0) + (day.activity.trim() ? 9 : 0);
  const training = day.workout ? 30 : 0;
  return { total: Math.min(100, tasks + food + logs + training), tasks, food, logs, training };
}
function activeWeekWorkouts(date = state.selectedDate) {
  const target = new Date(`${date}T12:00:00`), day = (target.getDay() + 6) % 7;
  const monday = new Date(target); monday.setDate(target.getDate() - day); monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday); sunday.setDate(monday.getDate() + 7);
  return state.workouts.filter(entry => { const d = new Date(`${entry.date}T12:00:00`); return d >= monday && d < sunday; });
}
function render() {
  applyLook();
  document.querySelectorAll(".nav-tab").forEach(button => button.classList.toggle("active", button.dataset.view === state.view));
  const main = document.querySelector("#main-content");
  if (state.view === "home") main.innerHTML = renderHome();
  else if (state.view === "planner") main.innerHTML = renderPlanner();
  else if (state.view === "fitness") main.innerHTML = renderFitness();
  else main.innerHTML = renderYear();
}
function applyLook() {
  document.documentElement.dataset.theme = state.settings.theme || "lime";
  document.documentElement.dataset.place = state.settings.place || "Studio";
  const placeColors = { Studio: "#d7ff62", Berge: "#83b1c2", Küste: "#53b9d1", Wald: "#79b98c", Stadt: "#bd8be8", Wüste: "#e6a56a" };
  document.documentElement.style.setProperty("--place-glow", placeColors[state.settings.place] || placeColors.Studio);
  if (state.settings.customLook) document.documentElement.style.setProperty("--look-photo", `url("${state.settings.customLook}")`);
  else document.documentElement.style.removeProperty("--look-photo");
}
function scoreMarkup(score) {
  return `<div class="score-orb" style="--score:${score.total * 3.6}deg"><div><b>${score.total}</b><span>HEUTE</span></div></div>`;
}
function renderHome() {
  const date = state.selectedDate, day = dayData(date), score = scoreFor(date), week = activeWeekWorkouts(date);
  const gymCount = week.filter(item => item.type === "gym").length, runCount = week.filter(item => item.type === "run").length;
  const basketballCount = week.filter(item => item.type === "basketball").length;
  return `<section class="hero-panel">
    <div class="hero-copy"><p class="eyebrow">DEIN JAHR. DEIN RHYTHMUS.</p><h1>Ein Tag nach<br><em>dem anderen.</em></h1><p class="muted">Ziele, Alltag und Training an einem Ort. Alles lokal gespeichert.</p><button class="button primary" data-act="view" data-view="planner">Heute planen <span>↗</span></button></div>
    <div class="hero-score">${scoreMarkup(score)}<span class="score-label">Tages-Score</span></div>
    <div class="hero-stamp">2027<br><span>◉</span></div>
  </section>
  <section class="section-heading"><div><p class="eyebrow">${escapeHTML(formatDate(date)).toUpperCase()}</p><h2>Dein Überblick</h2></div><div class="date-nav"><button data-act="date-shift" data-days="-1" aria-label="Tag zurück">←</button><button data-act="date-shift" data-days="1" aria-label="Tag vor">→</button></div></section>
  <section class="dashboard-grid">
    <article class="card focus-card"><div class="card-top"><div><p class="eyebrow">FOKUS</p><h3>Top 3 für heute</h3></div><button class="plain-link" data-act="view" data-view="planner">Plan öffnen ↗</button></div>
      ${day.tasks.slice(0, 3).map((task, i) => `<label class="task-line ${task.done ? "done" : ""}"><span class="task-number">0${i + 1}</span><input type="checkbox" data-task-check="${i}" ${task.done ? "checked" : ""}><span>${escapeHTML(task.text)}</span></label>`).join("") || `<p class="muted">Deine Top-3-Aufgaben erscheinen hier.</p>`}
    </article>
    <article class="card progress-card"><div class="card-top"><div><p class="eyebrow">ZIELE IN BEWEGUNG</p><h3>2027 Check-in</h3></div><span class="mini-icon">↗</span></div>
      <div class="goal-mini"><div><span>GESPART</span><strong>${money(state.goals.saved)}</strong></div><div class="mini-progress"><span style="width:${Math.min(100, state.goals.saved / state.settings.savingsTarget * 100)}%"></span></div><small>${money(state.settings.savingsTarget)} bis Jahresende</small></div>
      <div class="goal-pills"><span>🏋 ${gymCount}/${state.settings.gymWeekly} Gym</span><span>🏃 ${runCount}/${state.settings.runWeekly} Lauf</span>${seasonIsActive(date) ? `<span>🏀 ${basketballCount}/${state.settings.basketballWeekly} Ball</span>` : ""}</div>
    </article>
    <article class="card food-card"><div class="card-top"><div><p class="eyebrow">GUT ZU DIR</p><h3>Essens-Checkpoints</h3></div><span class="mini-icon">✳</span></div>
      <div class="water-line"><span>Wasser heute</span><div class="water-controls"><button data-act="water" data-delta="-1" aria-label="Wasserglas entfernen">−</button><b>${day.food.water || 0}<small> / 8</small></b><button data-act="water" data-delta="1" aria-label="Wasserglas hinzufügen">+</button></div></div>
      <label class="check-row"><input type="checkbox" data-food="meal" ${day.food.meal ? "checked" : ""}><span>Eine gute, vollwertige Mahlzeit</span></label>
      <div class="snack-row"><span>Snack-Check</span>${[["green", "Gut"], ["amber", "Okay"], ["red", "Anders"]].map(([key, label]) => `<button class="snack-choice snack-${key} ${day.food.snack === key ? "selected" : ""}" data-act="snack" data-value="${key}">${label}</button>`).join("")}</div>
    </article>
    <article class="card training-card"><div class="card-top"><div><p class="eyebrow">BEWEGUNG</p><h3>Trainingsrhythmus</h3></div><button class="plain-link" data-act="view" data-view="fitness">Fitness ↗</button></div>
      <div class="training-summary"><div><b>${gymCount}<small> / ${state.settings.gymWeekly}</small></b><span>GYM</span></div><div><b>${runCount}<small> / ${state.settings.runWeekly}</small></b><span>LAUFEN</span></div><div><b>${seasonIsActive(date) ? basketballCount : "—"}<small>${seasonIsActive(date) ? ` / ${state.settings.basketballWeekly}` : ""}</small></b><span>BASKETBALL</span></div></div>
      <p class="muted tiny">${seasonIsActive(date) ? "Basketball-Fokus aktiv bis 30. April." : "Basketball-Saison beendet. Fokus jetzt auf Gym & Laufen."}</p>
    </article>
  </section>
  <section class="section-heading compact-heading"><div><p class="eyebrow">KLEINE SCHRITTE, ECHTE SPUREN</p><h2>Ziele & Meilensteine</h2></div><button class="plain-link" data-act="view" data-view="planner">Alle Ziele ↗</button></section>
  <section class="goal-strip">${goalCards().slice(0, 4).map(renderGoalCard).join("")}</section>
  <section class="section-heading compact-heading"><div><p class="eyebrow">DRANBLEIBEN</p><h2>Medaillen-Wand</h2></div><span class="muted small">${medals().filter(item => item.earned).length} / 12 verdient</span></section>
  <section class="medal-strip">${medals().map(item => `<div class="medal ${item.earned ? "earned" : "locked"}" title="${escapeHTML(item.name)}"><span>${item.earned ? item.icon : "·"}</span><small>${escapeHTML(item.name)}</small></div>`).join("")}</section>`;
}
function goalCards() {
  const p = yearProgress(), expected = state.settings.savingsTarget * p;
  const moneyStatus = state.goals.saved >= state.settings.savingsTarget ? "Geschafft" : state.goals.saved >= expected ? "Ahead" : "Behind";
  const benchStatus = state.goals.bench >= state.settings.benchTarget ? "Geschafft" : (state.goals.bench >= state.settings.benchTarget * p ? "Ahead" : "Behind");
  const gradeStatus = state.goals.grade == null ? "Noch offen" : state.goals.grade < state.settings.gradeTarget ? "Im Ziel" : "Weiter dran";
  const fiveStatus = state.goals.fiveK == null ? "Noch offen" : state.goals.fiveK < state.settings.fiveKTarget ? "Im Ziel" : "Weiter dran";
  return [
    { title: "Sparziel", value: money(state.goals.saved), target: `${money(state.settings.savingsTarget)} bis 31.12.`, pct: state.goals.saved / state.settings.savingsTarget * 100, status: moneyStatus, key: "saved", step: 50, unit: "€" },
    { title: "Bankdrücken", value: `${state.goals.bench} kg`, target: `${state.settings.benchTarget} kg Bench`, pct: state.goals.bench / state.settings.benchTarget * 100, status: benchStatus, key: "bench", step: 2.5, unit: " kg" },
    { title: "5 km Lauf", value: state.goals.fiveK == null ? "—" : `${state.goals.fiveK} min`, target: `unter ${state.settings.fiveKTarget} min`, pct: state.goals.fiveK != null && state.goals.fiveK < state.settings.fiveKTarget ? 100 : 8, status: fiveStatus, key: "fiveK", step: -0.5, unit: " min", open: true },
    { title: "Lernen", value: state.goals.grade == null ? "—" : state.goals.grade.toFixed(1), target: `Schnitt unter ${state.settings.gradeTarget.toFixed(1)}`, pct: state.goals.grade != null && state.goals.grade < state.settings.gradeTarget ? 100 : 8, status: gradeStatus, key: "grade", open: true }
  ];
}
function renderGoalCard(goal) {
  return `<article class="goal-card"><div class="goal-card-top"><span>${escapeHTML(goal.title)}</span><span class="status ${goal.status.toLowerCase().replaceAll(" ", "-")}">${escapeHTML(goal.status)}</span></div><strong>${escapeHTML(goal.value)}</strong><div class="mini-progress"><span style="width:${Math.max(3, Math.min(100, goal.pct || 0))}%"></span></div><small>${escapeHTML(goal.target)}</small><button class="quick-add" data-act="goal-add" data-goal="${goal.key}" data-step="${goal.step || 1}">${goal.open ? "Eintrag hinzufügen +" : `+ ${goal.step}${goal.unit}`}</button></article>`;
}
function renderPlanner() {
  const day = dayData();
  const prompt = buildDailyPrompt();
  return `<section class="page-heading"><div><p class="eyebrow">2027 PLANNER PLUS</p><h1>Alltag mit <em>Richtung.</em></h1><p class="muted">Ein Plan, der dich unterstützt statt Druck zu machen.</p></div><div class="page-score">${scoreMarkup(scoreFor())}</div></section>
    ${datePicker()}
    <section class="planner-top-grid"><article class="card letter-card"><div class="card-top"><div><p class="eyebrow">A LETTER FROM CLAUDE</p><h2>Dein Tages-Brief</h2></div><button class="button secondary small-button" data-act="copy-daily">Prompt kopieren ↗</button></div><div class="letter-body">${day.brief ? `<div class="brief-summary"><strong>Deine 3 wichtigsten Aufgaben</strong><ol>${day.brief.top3.map(item => `<li>${escapeHTML(item)}</li>`).join("")}</ol></div><details><summary>Brief vollständig anzeigen</summary><p>${escapeHTML(day.brief.text).replaceAll("\n", "<br>")}</p></details>` : `<p class="letter-placeholder">„Du musst nicht alles heute schaffen. Nur den nächsten guten Schritt.“</p><p class="muted tiny">Kopiere den Prompt, füge ihn bei Claude ein und bring die Antwort hierher zurück.</p>`}</div><textarea id="claude-answer" rows="4" placeholder="Claud e-Antwort hier einfügen …"></textarea><button class="button primary" data-act="parse-daily">Brief übernehmen</button><p class="muted tiny">Kalender und E-Mails können nur in den Claude-Einstellungen verbunden werden.</p></article>
      <article class="card top3-card"><div class="card-top"><div><p class="eyebrow">DIE WICHTIGEN DREI</p><h2>Top 3</h2></div><span class="mini-icon">✳</span></div><div class="task-editor">${[0, 1, 2].map((index) => { const item = day.tasks[index] || { text: "", done: false }; return `<div class="task-edit-row"><span>0${index + 1}</span><input type="checkbox" data-task-check="${index}" ${item.done ? "checked" : ""}><input type="text" data-task-text="${index}" value="${escapeHTML(item.text)}" placeholder="Wichtigste Aufgabe …" maxlength="120"></div>`; }).join("")}</div><p class="muted tiny">Deine Top 3 fließen gemeinsam in den Tages-Score ein.</p><div class="score-breakdown">${scoreBreakdown()}</div></article></section>
    <section class="planner-columns"><article class="card"><div class="card-top"><div><p class="eyebrow">LERNEN & MACHEN</p><h2>Aktivitäts-Logbuch</h2></div><span class="mini-icon">✎</span></div><label class="field-label" for="learning-input">Was habe ich gelernt?</label><textarea id="learning-input" data-day-field="learning" rows="3" placeholder="Ein Gedanke, ein Thema, ein kleiner Fortschritt …">${escapeHTML(day.learning)}</textarea><label class="field-label" for="activity-input">Was habe ich gemacht?</label><textarea id="activity-input" data-day-field="activity" rows="3" placeholder="Aktivitäten, Erlebnisse oder Dinge, die du erledigt hast …">${escapeHTML(day.activity)}</textarea><label class="field-label" for="notes-input">Notiz</label><textarea id="notes-input" data-day-field="notes" rows="2" placeholder="Freie Notiz …">${escapeHTML(day.notes)}</textarea><button class="button secondary" data-act="save-log">Logbuch speichern</button></article>
      <article class="card"><div class="card-top"><div><p class="eyebrow">GESÜNDER ESSEN</p><h2>Einfache Checkpoints</h2></div><span class="mini-icon">♡</span></div><div class="checkpoint-meter"><div class="checkpoint-icon">${day.food.water} <small>Gläser</small></div><div class="checkpoint-copy"><strong>Wasser trinken</strong><span>Ein Glas nach dem anderen, Ziel: 8.</span></div><div class="water-controls"><button data-act="water" data-delta="-1" aria-label="Wasser minus">−</button><button data-act="water" data-delta="1" aria-label="Wasser plus">+</button></div></div><label class="check-row"><input type="checkbox" data-food="meal" ${day.food.meal ? "checked" : ""}><span>Vollwertige Mahlzeit gegessen</span></label><p class="field-label">Snack-Check — ganz ohne Kalorien zählen</p><div class="snack-row wide-snacks">${[["green", "Grün", "Passt für mich"], ["amber", "Gelb", "Neutral"], ["red", "Rot", "Würde ich anders planen"]].map(([key, label, tip]) => `<button class="snack-detail snack-${key} ${day.food.snack === key ? "selected" : ""}" data-act="snack" data-value="${key}"><b>${label}</b><small>${tip}</small></button>`).join("")}</div><label class="field-label" for="food-note">Optionaler Notiz-Tag</label><input id="food-note" type="text" data-food-note value="${escapeHTML(day.food.note || "")}" placeholder="z. B. gemeinsam gekocht"></article></section>
    <section class="section-heading compact-heading"><div><p class="eyebrow">ZIELE 2027</p><h2>Fortschritt in deinem Tempo</h2></div></section><section class="goal-strip planner-goals">${goalCards().map(renderGoalCard).join("")}</section>
    <section class="planner-columns logbook-row"><article class="card"><div class="card-top"><div><p class="eyebrow">OFFENES ZIEL</p><h2>Reise-Logbuch</h2></div><button class="button secondary small-button" data-act="add-trip">Trip eintragen +</button></div><p class="muted">Reisen zählt über erlebte Trips — ohne starre Zahl, Budgetvorgabe oder Rückstand.</p>${state.trips.length ? `<div class="trip-list">${state.trips.slice().reverse().map(trip => `<div><span>✈</span><div><b>${escapeHTML(trip.place)}</b><small>${escapeHTML(trip.date || "Datum offen")}${trip.note ? ` · ${escapeHTML(trip.note)}` : ""}</small></div></div>`).join("")}</div>` : `<p class="empty-state">Noch keine Trips geloggt. Der erste Eintrag beginnt dein Reise-Jahr.</p>`}<b class="trip-count">${state.trips.length} ${state.trips.length === 1 ? "Trip" : "Trips"} in 2027</b></article>
      <article class="card"><div class="card-top"><div><p class="eyebrow">DEIN ZIELBILD</p><h2>Lern- & Sport-Benchmarks</h2></div></div><div class="benchmark-list"><div><span>🏋 Bankdrücken</span><b>${state.goals.bench} / ${state.settings.benchTarget} kg</b><button data-act="goal-add" data-goal="bench" data-step="2.5">+</button></div><div><span>🏃 5 km unter ${state.settings.fiveKTarget} min</span><b>${state.goals.fiveK == null ? "—" : `${state.goals.fiveK} min`}</b><button data-act="goal-add" data-goal="fiveK" data-step="-0.5">+</button></div><div><span>🏃 50 km unter ${state.settings.fiftyKTarget} h</span><b>${state.goals.fiftyK == null ? "—" : `${state.goals.fiftyK} h`}</b><button data-act="goal-add" data-goal="fiftyK" data-step="-0.5">+</button></div><div><span>📚 Notenschnitt unter ${state.settings.gradeTarget.toFixed(1)}</span><b>${state.goals.grade == null ? "—" : state.goals.grade.toFixed(1)}</b><button data-act="goal-add" data-goal="grade" data-step="-0.1">+</button></div><div><span>💶 Sparen bis Ende 2027</span><b>${money(state.goals.saved)} / ${money(state.settings.savingsTarget)}</b><button data-act="goal-add" data-goal="saved" data-step="50">+</button></div></div></article></section>`;
}
function scoreBreakdown() {
  const score = scoreFor();
  return `<div><span>Top 3</span><b>${score.tasks}<small> / 30</small></b></div><div><span>Essen</span><b>${score.food}<small> / 22</small></b></div><div><span>Lernen & Aktivität</span><b>${score.logs}<small> / 18</small></b></div><div><span>Training</span><b>${score.training}<small> / 30</small></b></div>`;
}
function datePicker() {
  return `<div class="date-picker"><button data-act="date-shift" data-days="-1">← Zurück</button><label><input type="date" min="2027-01-01" max="2027-12-31" data-date value="${state.selectedDate}"><span>${escapeHTML(formatDate(state.selectedDate))}</span></label><button data-act="date-shift" data-days="1">Weiter →</button><button class="text-button" data-act="view" data-view="year">Jahresübersicht</button></div>`;
}
function renderFitness() {
  const active = seasonIsActive(), week = activeWeekWorkouts(), gymCount = week.filter(item => item.type === "gym").length;
  const runCount = week.filter(item => item.type === "run").length, ballCount = week.filter(item => item.type === "basketball").length;
  const draft = state.draftWorkout || null;
  const latest = state.workouts[state.workouts.length - 1];
  const exerciseList = draft ? draft.exercises : [];
  return `<section class="page-heading"><div><p class="eyebrow">2027 FITNESS PLANNER PLUS</p><h1>Trainier mit <em>System.</em></h1><p class="muted">Logbuch, Muskelkarte und klare nächste Schritte. Es ist ein Logbuch, kein Arzt.</p></div><div class="fitness-mark">FIT<br><b>27</b></div></section>
    ${datePicker()}
    <section class="season-banner ${active ? "season-active" : "season-ended"}"><div><p class="eyebrow">SAISONPLAN</p><h2>${active ? "Basketball aktiv bis Ende April" : "Basketball-Saison beendet"}</h2><p>${active ? "Januar–April 2027 · ab Mai rückt Gym & Laufen in den Fokus." : "Seit Mai 2027: mehr Raum für Gym und Laufen. Basketball ist ausgeblendet."}</p></div><div class="season-icon">${active ? "🏀" : "↗"}</div></section>
    <section class="fitness-overview"><article class="card week-card"><div class="card-top"><div><p class="eyebrow">DIESE WOCHE</p><h2>Dein Bewegungsziel</h2></div><span class="mini-icon">◷</span></div>${weeklyBar("Gym", gymCount, state.settings.gymWeekly, "gym")}${weeklyBar("Laufen", runCount, state.settings.runWeekly, "run")}${active ? weeklyBar("Basketball", ballCount, state.settings.basketballWeekly, "basketball") : `<div class="season-note">🏀 Basketball bis April abgeschlossen</div>`}<p class="muted tiny">Die Wochen zählen Trainingseinträge innerhalb der Kalenderwoche des ausgewählten Tages.</p></article>
      <article class="card muscle-card"><div class="card-top"><div><p class="eyebrow">MUSKELKARTE</p><h2>Wo du gearbeitet hast</h2></div><div class="toggle-pills"><button class="${state.bodySide !== "back" ? "selected" : ""}" data-act="body-side" data-side="front">Vorne</button><button class="${state.bodySide === "back" ? "selected" : ""}" data-act="body-side" data-side="back">Hinten</button></div></div>${bodyMap(state.bodySide || "front")}<div class="muscle-legend"><span><i></i>Trainiert am ausgewählten Tag</span><small>${escapeHTML(formatDate(state.selectedDate))}</small></div></article></section>
    <section class="fitness-actions"><article class="card do-card"><div class="card-top"><div><p class="eyebrow">NEXT UP</p><h2>Do it.</h2></div><span class="next-arrow">↗</span></div><p class="muted">Die nächste Muskelgruppe in deinem Split, die du diese Woche noch nicht geloggt hast.</p><div class="next-muscle">${nextMuscle(week)}</div><button class="button primary full-button" data-act="do-it">In Training übernehmen</button><button class="button secondary full-button" data-act="load-last" ${latest ? "" : "disabled"}>${latest ? "Vom letzten Training starten" : "Noch kein Training gespeichert"}</button></article>
      <article class="card workout-card"><div class="card-top"><div><p class="eyebrow">TRAININGS-LOG</p><h2>${draft ? "Deine Einheit" : "Neue Einheit"}</h2></div><button class="plain-link" data-act="start-workout">${draft ? "Neu starten ↺" : "Einheit beginnen +"}</button></div>${draft ? workoutEditor(draft) : `<p class="empty-state">Starte eine Einheit oder übernimm die nächste Muskelgruppe. Deine letzte Einheit und Gewichte bleiben für den nächsten Start gespeichert.</p>`}</article></section>
    <section class="fitness-lower"><article class="card trainer-card"><div class="card-top"><div><p class="eyebrow">COPY MY WEEKS</p><h2>Claude als Trainer</h2></div><span class="mini-icon">✳</span></div><p class="muted">Exportiere deine Trainingswoche als Prompt. Füge die Antwort von Claude ein, um Vorschläge für deine nächste Woche zu übernehmen.</p><button class="button secondary" data-act="copy-weeks">Wochen-Prompt kopieren ↗</button><textarea id="trainer-answer" rows="4" placeholder="Beispiel: Bankdrücken — 45 kg × 8"></textarea><button class="button primary" data-act="parse-trainer">Vorschläge übernehmen</button><p class="muted tiny">It’s a log, not a doctor. Steigere Gewichte nur, wenn es sich sicher und kontrolliert anfühlt.</p></article>
      <article class="card imports-card"><div class="card-top"><div><p class="eyebrow">DATEI-IMPORT</p><h2>Garmin & mehr</h2></div><span class="mini-icon">⇧</span></div><p class="muted">Kein Live-Sync. Wähle einen Export von deinem Gerät oder Dienst aus.</p><div class="import-actions"><button class="button secondary" data-act="pick-import">Garmin-Datei importieren</button><button class="button secondary" data-act="pick-import">Strong / Hevy / Apple Health</button><input id="import-file" type="file" accept=".csv,.gpx,.fit,.xml,.tcx,application/xml,text/csv" hidden></div>${state.imports.length ? `<div class="import-list">${state.imports.slice(-5).reverse().map(item => `<div><b>${escapeHTML(item.name)}</b><span>${escapeHTML(item.summary)}</span></div>`).join("")}</div>` : `<p class="empty-state small-empty">CSV, GPX und Apple-Health-XML werden lokal ausgewertet. FIT-Fallback erfasst Trainings- und Streckendatensätze.</p>`}<div class="fit-note"><b>Formate</b><span>Garmin CSV / GPX / FIT · Strong & Hevy CSV · Apple Health XML</span></div></article></section>
    <section class="section-heading compact-heading"><div><p class="eyebrow">DEIN WEG SEIT JANUAR</p><h2>Trainings-Logbuch</h2></div><span class="muted small">${state.workouts.length} Einheiten</span></section><section class="workout-history">${state.workouts.length ? state.workouts.slice().reverse().slice(0, 12).map(workout => `<article class="history-item"><span class="history-icon">${workout.type === "run" ? "↗" : workout.type === "basketball" ? "◉" : "✳"}</span><div><b>${escapeHTML(workout.label || workoutTypeLabel(workout.type))}</b><small>${escapeHTML(workout.date)} · ${workout.muscles.map(escapeHTML).join(" · ") || "Aktivität"}</small></div><span class="history-meta">${workout.exercises.length ? `${workout.exercises.length} Übungen` : "geloggt"}</span></article>`).join("") : `<div class="card empty-state">Deine ersten Trainings erscheinen hier.</div>`}</section>`;
}
function weeklyBar(name, count, target, type) {
  const pct = Math.min(100, count / Math.max(1, target) * 100);
  return `<div class="weekly-row"><div><span>${name}</span><b>${count}<small> / ${target}</small></b></div><div class="mini-progress"><span style="width:${pct}%"></span></div><button class="quick-log" data-act="quick-workout" data-type="${type}" aria-label="${name} manuell eintragen">+</button></div>`;
}
function trainedMuscles(date = state.selectedDate) {
  return state.workouts.filter(item => item.date === date).flatMap(item => item.muscles || []);
}
function bodyMap(side) {
  const trained = trainedMuscles();
  const isOn = group => trained.includes(group) ? "muscle-on" : "";
  const front = side !== "back";
  return `<div class="body-map"><svg viewBox="0 0 280 350" role="img" aria-label="${front ? "Vorderseite" : "Rückseite"} des Körpers">
    <g class="body-base"><circle cx="140" cy="42" r="24"/><path d="M113 72 Q140 62 167 72 L184 95 L175 157 L169 194 L111 194 L105 157 L96 95Z"/><path d="M97 91 L76 101 L58 177 L69 181 L96 134Z M183 91 L204 101 L222 177 L211 181 L184 134Z"/><path d="M111 194 L169 194 L176 253 L166 327 L151 327 L140 252 L129 327 L114 327 L104 253Z"/></g>
    ${front ? `<g class="muscle-spots"><path class="spot ${isOn("Brust")}" d="M111 91 Q140 82 140 119 Q119 126 108 112Z M169 91 Q140 82 140 119 Q161 126 172 112Z"/><path class="spot ${isOn("Schultern")}" d="M105 83 Q94 80 96 101 L108 108 116 91Z M175 83 Q186 80 184 101 L172 108 164 91Z"/><path class="spot ${isOn("Trizeps")}" d="M91 111 L77 153 85 160 101 128Z M189 111 L203 153 195 160 179 128Z"/><path class="spot ${isOn("Bizeps")}" d="M103 115 L94 142 102 149 111 123Z M177 115 L186 142 178 149 169 123Z"/><path class="spot ${isOn("Beine")}" d="M115 202 L139 204 134 251 119 286 110 252Z M165 202 L141 204 146 251 161 286 170 252Z"/><path class="spot ${isOn("Waden")}" d="M116 281 L130 278 125 319 114 319Z M164 281 L150 278 155 319 166 319Z"/><path class="spot ${isOn("Gesäß")}" d="M112 190 Q140 182 168 190 L166 215 Q140 220 114 215Z"/></g>` : `<g class="muscle-spots"><path class="spot ${isOn("Schultern")}" d="M105 82 Q94 80 96 101 L111 108 117 90Z M175 82 Q186 80 184 101 L169 108 163 90Z"/><path class="spot ${isOn("Rücken")}" d="M117 84 Q140 76 163 84 L166 134 140 148 114 134Z"/><path class="spot ${isOn("Trizeps")}" d="M94 111 L79 153 87 160 103 128Z M186 111 L201 153 193 160 177 128Z"/><path class="spot ${isOn("Bizeps")}" d="M105 116 L97 142 104 149 113 124Z M175 116 L183 142 176 149 167 124Z"/><path class="spot ${isOn("Gesäß")}" d="M112 185 Q140 178 168 185 L166 215 Q140 223 114 215Z"/><path class="spot ${isOn("Beine")}" d="M115 207 L139 210 133 254 119 284 110 252Z M165 207 L141 210 147 254 161 284 170 252Z"/><path class="spot ${isOn("Waden")}" d="M116 281 L130 278 125 319 114 319Z M164 281 L150 278 155 319 166 319Z"/></g>`}
  </svg><div class="body-label">${front ? "FRONT" : "BACK"}</div></div>`;
}
function nextMuscle(week) {
  const used = new Set(week.flatMap(item => item.muscles || []));
  const sequence = ["Brust", "Rücken", "Beine", "Schultern", "Arme", "Beine"];
  const next = sequence.find(group => group === "Arme" ? !used.has("Bizeps") || !used.has("Trizeps") : !used.has(group)) || "Beine";
  return next === "Arme" ? "Arme · Bizeps & Trizeps" : next;
}
function workoutEditor(draft) {
  return `<div class="workout-meta"><label>Art<select id="workout-type"><option value="gym" ${draft.type === "gym" ? "selected" : ""}>Gym</option><option value="run" ${draft.type === "run" ? "selected" : ""}>Laufen</option><option value="basketball" ${draft.type === "basketball" ? "selected" : ""} ${!seasonIsActive() ? "disabled" : ""}>Basketball</option></select></label><label>Split<select id="workout-split">${["Push", "Pull", "Legs", "Upper", "Full Body", "Intervalle", "Kurz", "Entspannt", "Lang"].map(split => `<option ${draft.split === split ? "selected" : ""}>${split}</option>`).join("")}</select></label></div>
    <label class="field-label">Trainierte Muskelgruppen</label><div class="muscle-tags">${MUSCLE_GROUPS.map(group => `<button class="muscle-tag ${(draft.muscles || []).includes(group) ? "selected" : ""}" data-act="toggle-muscle" data-muscle="${group}">${group}</button>`).join("")}</div>
    <div class="exercise-heading"><span>ÜBUNG</span><span>GEWICHT</span><span>WIEDERHOLUNGEN</span><span></span></div>${draft.exercises.map((exercise, index) => `<div class="exercise-row"><input data-ex-name="${index}" value="${escapeHTML(exercise.name)}" aria-label="Übung"><div class="weight-cell"><button data-act="weight" data-index="${index}" data-delta="-5" aria-label="Gewicht minus 5 kg">−</button><b>${exercise.weight} <small>kg</small></b><button data-act="weight" data-index="${index}" data-delta="5" aria-label="Gewicht plus 5 kg">+</button></div><label><input type="number" min="1" data-ex-reps="${index}" value="${exercise.reps}"><span>×</span></label><button class="remove-exercise" data-act="remove-exercise" data-index="${index}" aria-label="Übung entfernen">×</button></div>${index === 0 ? `<div class="plate-display"><div class="barbell"><i></i><div class="plate-stack">${platesFor(exercise.weight)}</div><i class="bar-end"></i></div><span>Gesamtgewicht ${exercise.weight} kg · inkl. 20 kg Stange</span></div>` : ""}`).join("")}
    <div class="workout-tools"><button class="text-button" data-act="add-exercise">+ Übung hinzufügen</button><button class="text-button" data-act="load-last">Letzte Gewichte laden</button></div><label class="field-label">Notiz zur Einheit</label><input type="text" id="workout-note" value="${escapeHTML(draft.note || "")}" placeholder="Wie hat es sich angefühlt?"><button class="button primary full-button save-workout" data-act="save-workout">Training speichern</button>`;
}
function platesFor(total) {
  let remainder = Math.max(0, (Number(total) - 20) / 2), values = "";
  for (const [weight, height] of [[25, 38], [20, 34], [15, 30], [10, 26], [5, 21], [2.5, 16], [1.25, 12]]) {
    if (remainder + 0.001 >= weight) { remainder -= weight; values += `<b style="--plate-h:${height}px">${weight < 5 ? "" : weight}</b>`; }
  }
  return values || `<b style="--plate-h:20px">5</b>`;
}
function workoutTypeLabel(type) { return ({ gym: "Gym", run: "Laufen", basketball: "Basketball" })[type] || "Training"; }
function renderYear() {
  const monthNames = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  return `<section class="page-heading year-heading"><div><p class="eyebrow">DAS POP-UP-BOOK 2027</p><h1>Ein ganzes Jahr. <em>365 Chancen.</em></h1><p class="muted">Tippe einen Tag an oder ziehe über den Kalender, um ihn auszuwählen. Jede Kachel zeigt deinen Tages-Score.</p></div><div class="year-score-preview">${scoreMarkup(scoreFor())}<span>${escapeHTML(formatDate(state.selectedDate))}</span></div></section>
    <section class="year-toolbar"><div class="legend"><span><i class="score-0"></i> Noch offen</span><span><i class="score-low"></i> 1–39</span><span><i class="score-mid"></i> 40–69</span><span><i class="score-high"></i> 70–99</span><span><i class="score-perfect"></i> 100</span></div><button class="button primary" data-act="open-selected">Tag öffnen ↗</button></section>
    <section class="year-months">${monthNames.map((name, month) => `<article class="month-card"><div class="month-title"><h2>${name}</h2><small>${new Date(2027, month + 1, 0).getDate()} Tage</small></div><div class="month-weekdays">${["M", "D", "M", "D", "F", "S", "S"].map(letter => `<span>${letter}</span>`).join("")}</div><div class="month-days">${renderMonthDays(month)}</div></article>`).join("")}</section>
    <section class="year-bottom"><article class="card"><div class="card-top"><div><p class="eyebrow">ERINNERUNGEN</p><h2>Das Jahr in Zahlen</h2></div></div><div class="year-stats"><div><b>${Object.keys(state.days).filter(date => scoreFor(date).total > 0).length}</b><span>Tage mit Score</span></div><div><b>${state.workouts.length}</b><span>Trainings</span></div><div><b>${state.trips.length}</b><span>Trips</span></div><div><b>${money(state.goals.saved)}</b><span>Gespart</span></div></div></article><article class="card medal-wall"><div class="card-top"><div><p class="eyebrow">DEINE MEILENSTEINE</p><h2>Medaillen-Wand</h2></div><span class="muted small">${medals().filter(item => item.earned).length} / 12</span></div><div class="medal-grid">${medals().map(item => `<div class="medal ${item.earned ? "earned" : "locked"}" title="${escapeHTML(item.description)}"><span>${item.earned ? item.icon : "·"}</span><small>${escapeHTML(item.name)}</small></div>`).join("")}</div></article></section>`;
}
function renderMonthDays(month) {
  const firstDay = new Date(2027, month, 1).getDay(), offset = (firstDay + 6) % 7, count = new Date(2027, month + 1, 0).getDate();
  let html = "";
  for (let blank = 0; blank < offset; blank++) html += `<span class="day-blank"></span>`;
  for (let day = 1; day <= count; day++) {
    const date = `2027-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`, score = scoreFor(date).total;
    const level = score === 100 ? "score-perfect" : score >= 70 ? "score-high" : score >= 40 ? "score-mid" : score > 0 ? "score-low" : "score-0";
    html += `<button class="year-day ${level} ${date === state.selectedDate ? "selected" : ""}" data-date-select="${date}" title="${date} · Score ${score}" aria-label="${day}. ${month + 1}. 2027, Score ${score}">${day}</button>`;
  }
  return html;
}
function medals() {
  const scoredDates = Object.keys(state.days).filter(date => scoreFor(date).total > 0).sort();
  const best = Math.max(0, ...scoredDates.map(date => scoreFor(date).total));
  return [
    { name: "Los geht’s", icon: "✦", description: "Erster Top-3-Schritt erledigt", earned: Object.values(state.days).some(day => day.tasks?.some(task => task.done)) },
    { name: "Halbe Kraft", icon: "◐", description: "Erster Tages-Score ab 50", earned: Object.keys(state.days).some(date => scoreFor(date).total >= 50) },
    { name: "100 Prozent", icon: "✹", description: "Ein perfekter Tages-Score", earned: best === 100 },
    { name: "Eine Woche", icon: "▦", description: "Sieben geloggte Tage", earned: scoredDates.length >= 7 },
    { name: "Erstes Set", icon: "⚒", description: "Erste Trainingseinheit", earned: state.workouts.length >= 1 },
    { name: "Dranbleiben", icon: "↗", description: "Zehn Trainingseinheiten", earned: state.workouts.length >= 10 },
    { name: "100 kg Club", icon: "◈", description: "100 kg Bankdrücken geloggt", earned: state.goals.bench >= state.settings.benchTarget },
    { name: "Sub 20", icon: "⌁", description: "5 km unter 20 Minuten", earned: state.goals.fiveK != null && state.goals.fiveK < state.settings.fiveKTarget },
    { name: "Erste 1.000", icon: "€", description: "1.000 Euro gespart", earned: state.goals.saved >= 1000 },
    { name: "5K Ziel", icon: "★", description: "5.000 Euro gespart", earned: state.goals.saved >= state.settings.savingsTarget },
    { name: "Klassen-Ziel", icon: "A", description: "Notenschnitt unter 2,0", earned: state.goals.grade != null && state.goals.grade < state.settings.gradeTarget },
    { name: "Weit weg", icon: "✈", description: "Erste Reise geloggt", earned: state.trips.length > 0 }
  ];
}
function buildDailyPrompt() {
  const day = dayData(), tasks = day.tasks.slice(0, 3).map((task, index) => `${index + 1}. ${task.text}`).join("\n") || "Noch offen";
  return `Du bist mein freundlicher Planungs-Coach. Erstelle einen kurzen, realistischen Tages-Brief für ${state.selectedDate}.\n\nMeine 2027-Ziele: ${state.settings.savingsTarget} Euro sparen; ${state.settings.gymWeekly}x Gym und ${state.settings.runWeekly}x Laufen pro Woche; Basketball ${seasonIsActive() ? "bis Ende April aktiv" : "ab Mai beendet"}; Reisen als offenes Logbuch; Notenschnitt unter ${state.settings.gradeTarget.toFixed(1)}.\n\nBisherige Top-Aufgaben:\n${tasks}\n\nLernen: ${day.learning || "noch nichts notiert"}\nAktivität: ${day.activity || "noch nichts notiert"}\nCheckpoints: Wasser ${day.food.water || 0}/8, Mahlzeit ${day.food.meal ? "ja" : "offen"}.\n\nBitte gib zuerst genau drei kurze, konkrete Top-3-Aufgaben (nummeriert) und danach einen unterstützenden Brief mit machbaren nächsten Schritten. Kein Schuldgefühl, keine medizinischen Empfehlungen.`;
}
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); notify("Prompt kopiert — füge ihn bei Claude ein."); }
  catch { const area = document.createElement("textarea"); area.value = text; document.body.append(area); area.select(); document.execCommand("copy"); area.remove(); notify("Prompt kopiert."); }
}
function parseBrief(text) {
  const clean = text.trim();
  const top3Section = clean.match(/(?:top\s*3|wichtigste\s+aufgaben)[^\n]*\n([\s\S]*?)(?=\n\s*\n|brief|liebe|dein tag|$)/i);
  const source = (top3Section?.[1] || clean).split("\n");
  const items = source.map(line => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim()).filter(line => line.length > 2 && !/^top\s*3/i.test(line)).slice(0, 3);
  const day = dayData();
  day.brief = { text: clean, top3: items.length ? items : ["Deinen wichtigsten nächsten Schritt wählen", "Eine Lern- oder Bewegungszeit einplanen", "Abends kurz einchecken"] };
  if (items.length) day.tasks = items.map((item, index) => ({ text: item, done: day.tasks[index]?.done || false }));
  persist(); render(); notify("Claude-Brief und Top 3 übernommen.");
}
function changeGoal(goal, step) {
  if (["fiveK", "fiftyK", "grade"].includes(goal)) {
    const label = goal === "fiveK" ? "Aktuelle Bestzeit über 5 km in Minuten" : goal === "fiftyK" ? "Aktuelle Zeit über 50 km in Stunden" : "Aktueller Notenschnitt";
    const value = Number(prompt(label, state.goals[goal] ?? (goal === "grade" ? "2.5" : goal === "fiveK" ? "25" : "6.5")));
    if (!Number.isFinite(value) || value <= 0) return;
    state.goals[goal] = goal === "grade" ? Math.round(value * 10) / 10 : value;
  } else state.goals[goal] = Math.max(0, Math.round(((Number(state.goals[goal]) || 0) + Number(step)) * 10) / 10);
  persist(); render();
}
function newDraft(type = "gym", split = "Push", muscles = []) {
  const last = [...state.workouts].reverse().find(item => item.type === type);
  const defaultName = type === "run" ? "Lauf" : type === "basketball" ? "Basketball-Training" : "Bankdrücken";
  state.draftWorkout = { type, split, muscles: [...muscles], note: "", exercises: last?.exercises?.length ? last.exercises.map(item => ({ ...item })) : [{ name: defaultName, weight: type === "gym" ? 40 : 0, reps: type === "gym" ? 8 : 1 }] };
}
function setDraftField(id, property) {
  const element = document.getElementById(id); if (element && state.draftWorkout) state.draftWorkout[property] = element.value;
}
function saveWorkout() {
  if (!state.draftWorkout) return;
  setDraftField("workout-type", "type"); setDraftField("workout-split", "split"); setDraftField("workout-note", "note");
  document.querySelectorAll("[data-ex-name]").forEach(input => { const exercise = state.draftWorkout.exercises[Number(input.dataset.exName)]; if (exercise) exercise.name = input.value; });
  document.querySelectorAll("[data-ex-reps]").forEach(input => { const exercise = state.draftWorkout.exercises[Number(input.dataset.exReps)]; if (exercise) exercise.reps = Number(input.value) || 1; });
  const draft = state.draftWorkout;
  const type = draft.type === "basketball" && !seasonIsActive() ? "gym" : draft.type;
  const entry = { date: state.selectedDate, type, label: type === "gym" ? `${draft.split} · Gym` : workoutTypeLabel(type), split: draft.split, muscles: draft.muscles, note: draft.note, exercises: draft.exercises.map(item => ({ ...item })) };
  state.workouts.push(entry); dayData().workout = true; state.draftWorkout = null;
  persist(); render(); notify("Training gespeichert.");
}
function startFromLast() {
  const last = [...state.workouts].reverse()[0];
  if (!last) return notify("Speichere zuerst eine Einheit.");
  state.draftWorkout = { type: last.type, split: last.split || "Push", muscles: [...(last.muscles || [])], note: "", exercises: last.exercises.map(item => ({ ...item })) };
  persist(); render();
}
function buildWeekPrompt() {
  const week = activeWeekWorkouts();
  const lines = week.map(item => `${item.date} · ${item.label} · ${item.muscles.join(", ")}\n${item.exercises.map(exercise => `  ${exercise.name}: ${exercise.weight} kg × ${exercise.reps}`).join("\n")}`).join("\n");
  return `Du bist mein vorsichtiger Trainingsplaner. Prüfe nur meine letzte Woche und schlage kleine, realistische Anpassungen für die nächste Woche vor. Keine medizinischen Diagnosen.\n\nSplit: Push / Pull / Legs / Upper / Full Body. Laufen: Intervalle, kurz, entspannt, lang. Saison: Basketball bis Ende April 2027, danach Gym und Laufen priorisieren.\n\nMeine geloggte Woche:\n${lines || "Noch keine Einheiten"}\n\nAntworte mit einer Zeile pro Vorschlag im Format: Übungsname — Gewicht kg × Wiederholungen. Gib einen kurzen Sicherheitshinweis dazu.`;
}
function parseTrainer(text) {
  if (!state.draftWorkout) newDraft("gym", "Push");
  let updates = 0;
  const lines = text.split("\n");
  for (const line of lines) {
    const match = line.match(/^\s*(?:[-*•]|\d+[.)])?\s*(.+?)\s*(?:—|-|:|,)?\s*(\d+(?:[.,]\d+)?)\s*kg\s*(?:[x×]|,)?\s*(\d+)\s*(?:reps?|wiederholungen|wdh)?/i);
    if (!match) continue;
    const name = match[1].trim().replace(/[—,:-]$/, "").trim(), weight = Number(match[2].replace(",", ".")), reps = Number(match[3]);
    let exercise = state.draftWorkout.exercises.find(item => item.name.toLowerCase() === name.toLowerCase());
    if (!exercise) { exercise = { name, weight, reps }; state.draftWorkout.exercises.push(exercise); }
    else { exercise.weight = weight; exercise.reps = reps; }
    updates++;
  }
  persist(); render(); notify(updates ? `${updates} Trainingsvorschlag${updates === 1 ? "" : "e"} übernommen.` : "Keine Gewichtszeilen erkannt. Format: Bankdrücken — 45 kg × 8");
}
function nextDate(days) {
  const d = new Date(`${state.selectedDate}T12:00:00`); d.setDate(d.getDate() + Number(days));
  const value = d.toISOString().slice(0, 10); if (!value.startsWith("2027")) return;
  state.selectedDate = value; persist(); render();
}
function selectDay(date) { if (!date?.startsWith("2027-")) return; state.selectedDate = date; persist(); render(); }
function addTrip() {
  const place = prompt("Wohin ging dein Trip?"); if (!place?.trim()) return;
  const date = prompt("Datum (optional, z. B. 2027-06-10)", state.selectedDate) || "";
  const note = prompt("Eine Erinnerung dazu? (optional)", "") || "";
  state.trips.push({ place: place.trim(), date, note }); persist(); render(); notify("Trip ins Logbuch aufgenommen.");
}
function notify(message) {
  const toast = document.querySelector("#toast"); toast.textContent = message; toast.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove("show"), 3000);
}
function exportBackup() {
  const data = { app: "2027 Planner Plus", version: 1, exportedAt: new Date().toISOString(), data: state };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = `planner-2027-backup-${new Date().toISOString().slice(0, 10)}.json`; link.click(); URL.revokeObjectURL(link.href); notify("JSON-Backup heruntergeladen.");
}
function restoreBackup(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result), restored = parsed.data || parsed;
      if (!restored || typeof restored !== "object" || !restored.settings || !restored.days || !restored.goals) throw new Error("Das ist kein Planner-Backup.");
      state = { ...structuredClone(DEFAULTS), ...restored, settings: { ...DEFAULTS.settings, ...restored.settings }, goals: { ...DEFAULTS.goals, ...restored.goals } };
      persist(); render(); notify("Backup wiederhergestellt.");
    } catch (error) { notify(error.message || "Datei konnte nicht gelesen werden."); }
  };
  reader.readAsText(file);
}
function openSettings() {
  const dialog = document.querySelector("#settings-dialog");
  for (const [id, key] of [["setting-savings", "savingsTarget"], ["setting-gym", "gymWeekly"], ["setting-run", "runWeekly"], ["setting-basketball", "basketballWeekly"], ["setting-bench", "benchTarget"], ["setting-5k", "fiveKTarget"], ["setting-50k", "fiftyKTarget"], ["setting-grade", "gradeTarget"]]) document.getElementById(id).value = state.settings[key];
  renderSettingsChoices();
  document.querySelector("#clear-look").hidden = !state.settings.customLook;
  dialog.showModal();
}
function renderSettingsChoices() {
  document.querySelector("#theme-options").innerHTML = COLORS.map(color => `<button type="button" class="theme-swatch ${state.settings.theme === color.id ? "selected" : ""}" data-theme-choice="${color.id}" title="${color.name}" style="--swatch:${color.hex}"><span>${state.settings.theme === color.id ? "✓" : ""}</span></button>`).join("");
  document.querySelector("#place-options").innerHTML = PLACES.map(place => `<button type="button" class="place-choice ${state.settings.place === place ? "selected" : ""}" data-place-choice="${place}">${place}</button>`).join("");
}
function saveSettings() {
  for (const [id, key] of [["setting-savings", "savingsTarget"], ["setting-gym", "gymWeekly"], ["setting-run", "runWeekly"], ["setting-basketball", "basketballWeekly"], ["setting-bench", "benchTarget"], ["setting-5k", "fiveKTarget"], ["setting-50k", "fiftyKTarget"], ["setting-grade", "gradeTarget"]]) {
    const value = Number(document.getElementById(id).value); if (Number.isFinite(value) && value > 0) state.settings[key] = value;
  }
  persist(); render();
}
function optimizeImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader(); reader.onerror = reject;
    reader.onload = () => {
      const image = new Image(); image.onerror = reject;
      image.onload = () => { const scale = Math.min(1, 1000 / Math.max(image.width, image.height)), canvas = document.createElement("canvas"); canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale); canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height); resolve(canvas.toDataURL("image/jpeg", 0.72)); };
      image.src = reader.result;
    }; reader.readAsDataURL(file);
  });
}
function haversine(a, b) { const rad = value => value * Math.PI / 180, dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon); const part = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2; return 6371 * 2 * Math.atan2(Math.sqrt(part), Math.sqrt(1 - part)); }
function parseCSV(text) {
  const rows = [], lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
  for (const line of lines) { let cells = [], cell = "", quoted = false; for (let i = 0; i < line.length; i++) { const char = line[i]; if (char === '"' && line[i + 1] === '"' && quoted) { cell += '"'; i++; } else if (char === '"') quoted = !quoted; else if ((char === "," || char === ";" || char === "\t") && !quoted) { cells.push(cell); cell = ""; } else cell += char; } cells.push(cell); rows.push(cells); }
  return rows;
}
function parseFit(buffer) {
  const bytes = new Uint8Array(buffer), view = new DataView(buffer); if (bytes.length < 14 || String.fromCharCode(...bytes.slice(8, 12)) !== ".FIT") throw new Error("FIT-Datei enthält keinen gültigen .FIT-Header.");
  const headerSize = bytes[0], dataSize = view.getUint32(4, true), end = Math.min(bytes.length, headerSize + dataSize), definitions = new Map(), records = []; let cursor = headerSize;
  const readNumber = (offset, size, base, little) => {
    if (offset + size > end) return null;
    if ([0x00, 0x02, 0x0a, 0x0c, 0x0d].includes(base)) return size === 1 ? view.getUint8(offset) : size === 2 ? view.getUint16(offset, little) : view.getUint32(offset, little);
    if ([0x01, 0x0b].includes(base)) return size === 1 ? view.getInt8(offset) : size === 2 ? view.getInt16(offset, little) : view.getInt32(offset, little);
    return null;
  };
  while (cursor < end) {
    const header = bytes[cursor++];
    if (header & 0x80) { const local = (header >> 5) & 3, definition = definitions.get(local); if (!definition) break; const timestamp = header & 0x1f; const values = readFitFields(definition, bytes, view, cursor, end, readNumber); cursor += definition.fields.reduce((sum, item) => sum + item.size, 0); records.push({ global: definition.global, values, compressedTimestamp: timestamp }); continue; }
    const local = header & 0x0f;
    if (header & 0x40) {
      if (cursor + 5 > end) break; const little = bytes[cursor + 1] === 0; cursor += 2; const global = little ? view.getUint16(cursor, true) : view.getUint16(cursor, false); cursor += 2; const fieldCount = bytes[cursor++], fields = [];
      for (let n = 0; n < fieldCount && cursor + 2 < end; n++) { fields.push({ number: bytes[cursor], size: bytes[cursor + 1], base: bytes[cursor + 2] & 0x1f }); cursor += 3; }
      if ((header & 0x20) && cursor < end) { const developerCount = bytes[cursor++]; cursor += developerCount * 3; }
      definitions.set(local, { global, little, fields });
    } else {
      const definition = definitions.get(local); if (!definition) break; const values = readFitFields(definition, bytes, view, cursor, end, readNumber); cursor += definition.fields.reduce((sum, item) => sum + item.size, 0); records.push({ global: definition.global, values });
    }
  }
  return records;
}
function readFitFields(definition, bytes, view, cursor, end, readNumber) {
  const values = {};
  for (const field of definition.fields) { if (cursor + field.size > end) break; let value = readNumber(cursor, field.size, field.base, definition.little); if (value !== null) { if (definition.global === 20 && field.number === 5 && field.size === 4) value /= 100; values[field.number] = value; } cursor += field.size; }
  return values;
}
async function importActivity(file) {
  const ext = file.name.split(".").pop().toLowerCase(); let summary = "", importedWorkouts = [];
  try {
    if (ext === "gpx") {
      const xml = new DOMParser().parseFromString(await file.text(), "application/xml"), points = [...xml.querySelectorAll("trkpt")].map(point => ({ lat: Number(point.getAttribute("lat")), lon: Number(point.getAttribute("lon")), time: Date.parse(point.querySelector("time")?.textContent || "") })).filter(point => Number.isFinite(point.lat) && Number.isFinite(point.lon));
      let km = 0; for (let i = 1; i < points.length; i++) km += haversine(points[i - 1], points[i]);
      const hours = points.length > 1 && Number.isFinite(points[0].time) && Number.isFinite(points.at(-1).time) ? (points.at(-1).time - points[0].time) / 3600000 : 0;
      summary = `${points.length} GPS-Punkte · ${km.toFixed(2)} km${hours > 0 ? ` · ${(hours * 60).toFixed(0)} min` : ""}`;
      if (points.length) importedWorkouts.push({ date: points[0].time ? new Date(points[0].time).toISOString().slice(0, 10) : state.selectedDate, type: "run", label: `Garmin GPX · ${km.toFixed(2)} km`, split: "Lauf", muscles: [], note: "Importiert aus GPX", exercises: [] });
    } else if (ext === "fit") {
      const records = parseFit(await file.arrayBuffer()), sessions = records.filter(record => record.global === 18), samples = records.filter(record => record.global === 20), distances = [...samples.map(record => record.values[5]), ...sessions.map(record => record.values[7])].filter(Number.isFinite);
      summary = `${records.length} FIT-Datensätze · ${sessions.length} Session(s) · ${distances.length ? `${(Math.max(...distances) / 1000).toFixed(2)} km` : `${file.size.toLocaleString("de-DE")} Bytes`}`;
      if (sessions.length || samples.length) importedWorkouts.push({ date: state.selectedDate, type: "run", label: `Garmin FIT · ${sessions.length || samples.length} Datensätze`, split: "Lauf", muscles: [], note: summary, exercises: [] });
    } else if (ext === "xml" || ext === "tcx") {
      const xml = new DOMParser().parseFromString(await file.text(), "application/xml"), entries = [...xml.querySelectorAll("Record, Workout, Activity, Trackpoint")];
      if (entries.length && [...xml.querySelectorAll("Record")].length) summary = `${[...xml.querySelectorAll("Record")].length} Apple-Health-Einträge lokal erkannt`;
      else { const distance = [...xml.querySelectorAll("DistanceMeters")].map(node => Number(node.textContent)).filter(Number.isFinite).reduce((a, b) => a + b, 0); summary = `${entries.length || 1} Aktivität(en)${distance ? ` · ${(distance / 1000).toFixed(2)} km` : ""}`; }
      if (entries.length) importedWorkouts.push({ date: state.selectedDate, type: "run", label: "Apple Health / TCX Import", split: "Lauf", muscles: [], note: summary, exercises: [] });
    } else {
      const rows = parseCSV(await file.text()); if (rows.length < 2) throw new Error("Die CSV enthält keine Datenzeilen.");
      const header = rows[0].map(value => value.trim().toLowerCase()), records = rows.slice(1).filter(row => row.some(Boolean));
      const distanceIndex = header.findIndex(key => /distance|distanz|km/.test(key)), dateIndex = header.findIndex(key => /date|datum|start time|startzeit/.test(key));
      const totalKm = records.reduce((sum, row) => { const value = Number(String(row[distanceIndex] || "0").replace(",", ".")); return sum + (Number.isFinite(value) ? value : 0); }, 0);
      const strongLike = header.some(key => /exercise|übung/.test(key)) && header.some(key => /weight|gewicht/.test(key));
      summary = `${records.length} CSV-Zeile(n)${distanceIndex >= 0 ? ` · ${totalKm.toFixed(2)} in Distanz-Spalten` : ""}${strongLike ? " · Trainingsdaten erkannt" : ""}`;
      if (strongLike) {
        const exerciseIndex = header.findIndex(key => /exercise|übung/.test(key)), weightIndex = header.findIndex(key => /weight|gewicht/.test(key)), repsIndex = header.findIndex(key => /reps|wiederhol/.test(key));
        const exercises = records.map(row => ({ name: row[exerciseIndex] || "Übung", weight: Number(String(row[weightIndex] || "0").replace(",", ".")) || 0, reps: Number(row[repsIndex]) || 1 }));
        importedWorkouts.push({ date: state.selectedDate, type: "gym", label: file.name.replace(/\.csv$/i, ""), split: "Full Body", muscles: [], note: "Importiert aus CSV", exercises });
      } else if (records.length) {
        const dateValue = records[0][dateIndex]; const date = dateValue && /^\d{4}-\d{2}-\d{2}/.test(dateValue) ? dateValue.slice(0, 10) : state.selectedDate;
        importedWorkouts.push({ date, type: "run", label: `CSV Import · ${totalKm.toFixed(2)} km`, split: "Lauf", muscles: [], note: "Garmin / Aktivitäts-CSV", exercises: [] });
      }
    }
    state.imports.push({ name: file.name, summary, at: new Date().toISOString() });
    state.workouts.push(...importedWorkouts); for (const item of importedWorkouts) dayData(item.date).workout = true;
    persist(); render(); notify(`${file.name}: ${summary}`);
  } catch (error) { notify(`Import fehlgeschlagen: ${error.message}`); }
}

document.addEventListener("click", async event => {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton && !event.target.matches(".nav-tab")) { state.view = viewButton.dataset.view; persist(); render(); document.querySelector("#main-content").focus(); return; }
  const action = event.target.closest("[data-act]")?.dataset.act;
  if (!action) return;
  const button = event.target.closest("[data-act]");
  if (action === "view") { state.view = button.dataset.view; persist(); render(); }
  else if (action === "date-shift") nextDate(button.dataset.days);
  else if (action === "water") { const food = dayData().food; food.water = Math.max(0, Math.min(20, (Number(food.water) || 0) + Number(button.dataset.delta))); persist(); render(); }
  else if (action === "snack") { dayData().food.snack = button.dataset.value; persist(); render(); }
  else if (action === "goal-add") changeGoal(button.dataset.goal, Number(button.dataset.step));
  else if (action === "copy-daily") await copyText(buildDailyPrompt());
  else if (action === "parse-daily") { const answer = document.querySelector("#claude-answer").value; if (!answer.trim()) return notify("Füge zuerst die Claude-Antwort ein."); parseBrief(answer); }
  else if (action === "save-log") { dayData().learning = document.querySelector("#learning-input").value; dayData().activity = document.querySelector("#activity-input").value; dayData().notes = document.querySelector("#notes-input").value; persist(); render(); notify("Logbuch gespeichert."); }
  else if (action === "add-trip") addTrip();
  else if (action === "body-side") { state.bodySide = button.dataset.side; persist(); render(); }
  else if (action === "start-workout") { newDraft(); persist(); render(); }
  else if (action === "do-it") { const next = nextMuscle(activeWeekWorkouts()); let muscles = next.startsWith("Arme") ? ["Bizeps", "Trizeps"] : [next]; let split = next === "Brust" || next === "Schultern" || next === "Trizeps" ? "Push" : next === "Rücken" || next === "Bizeps" ? "Pull" : "Legs"; newDraft("gym", split, muscles); persist(); render(); }
  else if (action === "load-last") startFromLast();
  else if (action === "toggle-muscle") { const muscle = button.dataset.muscle; const muscles = state.draftWorkout.muscles; state.draftWorkout.muscles = muscles.includes(muscle) ? muscles.filter(item => item !== muscle) : [...muscles, muscle]; persist(); render(); }
  else if (action === "weight") { const index = Number(button.dataset.index); state.draftWorkout.exercises[index].weight = Math.max(0, Number(state.draftWorkout.exercises[index].weight) + Number(button.dataset.delta)); persist(); render(); }
  else if (action === "add-exercise") { state.draftWorkout.exercises.push({ name: "Neue Übung", weight: 20, reps: 8 }); persist(); render(); }
  else if (action === "remove-exercise") { state.draftWorkout.exercises.splice(Number(button.dataset.index), 1); persist(); render(); }
  else if (action === "save-workout") saveWorkout();
  else if (action === "quick-workout") { const type = button.dataset.type; const group = type === "run" ? "Lang" : type === "basketball" ? "Full Body" : "Push"; newDraft(type, group); saveWorkout(); }
  else if (action === "copy-weeks") await copyText(buildWeekPrompt());
  else if (action === "parse-trainer") { const answer = document.querySelector("#trainer-answer").value; if (!answer.trim()) return notify("Füge zuerst die Antwort von Claude ein."); parseTrainer(answer); }
  else if (action === "pick-import") document.querySelector("#import-file").click();
  else if (action === "open-selected") { state.view = "planner"; persist(); render(); }
  else if (action === "backup") exportBackup();
});

document.addEventListener("change", event => {
  const target = event.target;
  if (target.matches("[data-task-check]")) { const index = Number(target.dataset.taskCheck), day = dayData(); if (!day.tasks[index]) day.tasks[index] = { text: "", done: false }; if (target.checked && !day.tasks[index].text.trim()) { day.tasks[index].done = false; notify("Gib der Aufgabe erst einen Namen."); } else day.tasks[index].done = target.checked; persist(); render(); }
  else if (target.matches("[data-task-text]")) { const index = Number(target.dataset.taskText), day = dayData(); while (day.tasks.length <= index) day.tasks.push({ text: "", done: false }); day.tasks[index].text = target.value; persist(); render(); }
  else if (target.matches("[data-food]")) { dayData().food[target.dataset.food] = target.checked; persist(); render(); }
  else if (target.matches("[data-day-field]")) { dayData()[target.dataset.dayField] = target.value; persist(); }
  else if (target.matches("[data-food-note]")) { dayData().food.note = target.value; persist(); }
  else if (target.matches("[data-date]")) selectDay(target.value);
  else if (target.matches("#workout-type")) { state.draftWorkout.type = target.value; persist(); render(); }
  else if (target.matches("#workout-split")) { state.draftWorkout.split = target.value; persist(); }
  else if (target.matches("[data-ex-name]")) { const ex = state.draftWorkout?.exercises[Number(target.dataset.exName)]; if (ex) { ex.name = target.value; persist(); } }
  else if (target.matches("[data-ex-reps]")) { const ex = state.draftWorkout?.exercises[Number(target.dataset.exReps)]; if (ex) { ex.reps = Number(target.value); persist(); } }
  else if (target.matches("#workout-note")) { state.draftWorkout.note = target.value; persist(); }
  else if (target.matches("#import-file") && target.files[0]) { const file = target.files[0]; target.value = ""; importActivity(file); }
  else if (target.matches("#restore-file") && target.files[0]) { const file = target.files[0]; target.value = ""; restoreBackup(file); }
});

document.addEventListener("input", event => {
  if (event.target.matches("[data-task-text]")) {
    const index = Number(event.target.dataset.taskText), day = dayData(); while (day.tasks.length <= index) day.tasks.push({ text: "", done: false }); day.tasks[index].text = event.target.value; persist();
  }
  if (event.target.matches("[data-ex-reps]")) { const ex = state.draftWorkout?.exercises[Number(event.target.dataset.exReps)]; if (ex) { ex.reps = Number(event.target.value); persist(); } }
  if (event.target.matches("#workout-note")) { state.draftWorkout.note = event.target.value; persist(); }
});

document.addEventListener("pointerdown", event => {
  if (!event.target.matches("[data-date-select]")) return;
  state.dragSelectingYear = true; state.selectedDate = event.target.dataset.dateSelect;
  document.querySelectorAll(".year-day.selected").forEach(day => day.classList.remove("selected")); event.target.classList.add("selected");
  const label = document.querySelector(".year-score-preview span"); if (label) label.textContent = formatDate(state.selectedDate);
  persist();
});
document.addEventListener("pointerover", event => {
  if (!state.dragSelectingYear || !event.target.matches("[data-date-select]")) return;
  state.selectedDate = event.target.dataset.dateSelect;
  document.querySelectorAll(".year-day.selected").forEach(day => day.classList.remove("selected")); event.target.classList.add("selected");
  const label = document.querySelector(".year-score-preview span"); if (label) label.textContent = formatDate(state.selectedDate);
});
document.addEventListener("pointerup", () => { if (state.dragSelectingYear) persist(); state.dragSelectingYear = false; });
document.addEventListener("click", event => { if (event.target.matches("[data-date-select]") && !state.dragSelectingYear) selectDay(event.target.dataset.dateSelect); });
document.querySelectorAll(".nav-tab").forEach(button => button.addEventListener("click", () => { state.view = button.dataset.view; persist(); render(); }));
document.querySelector("#menu-button").addEventListener("click", openSettings);
document.querySelector("#backup-button").addEventListener("click", exportBackup);
document.querySelector("#settings-form").addEventListener("submit", saveSettings);
document.querySelector("#restore-button").addEventListener("click", () => document.querySelector("#restore-file").click());
document.querySelector("#settings-backup-button").addEventListener("click", exportBackup);
document.querySelector("#look-upload").addEventListener("change", async event => { const file = event.target.files[0]; if (!file) return; try { state.settings.customLook = await optimizeImage(file); persist(); document.querySelector("#clear-look").hidden = false; render(); notify("Dein Foto-Look ist gespeichert."); } catch { notify("Das Bild konnte nicht geladen werden."); } });
document.querySelector("#clear-look").addEventListener("click", event => { state.settings.customLook = null; persist(); event.currentTarget.hidden = true; render(); notify("Eigenes Foto entfernt."); });
document.querySelector("#theme-options").addEventListener("click", event => { const button = event.target.closest("[data-theme-choice]"); if (!button) return; state.settings.theme = button.dataset.themeChoice; persist(); renderSettingsChoices(); render(); });
document.querySelector("#place-options").addEventListener("click", event => { const button = event.target.closest("[data-place-choice]"); if (!button) return; state.settings.place = button.dataset.placeChoice; persist(); renderSettingsChoices(); render(); });
document.querySelector("#help-button").addEventListener("click", () => document.querySelector("#help-dialog").showModal());
document.querySelector("#help-dialog").addEventListener("click", event => { if (event.target === event.currentTarget) event.currentTarget.close(); });
document.querySelector("#install-button").addEventListener("click", async () => { if (deferredInstallPrompt) { deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice; deferredInstallPrompt = null; document.querySelector("#install-button").hidden = true; } else document.querySelector("#help-dialog").showModal(); });
window.addEventListener("beforeinstallprompt", event => { event.preventDefault(); deferredInstallPrompt = event; document.querySelector("#install-button").hidden = false; });
window.addEventListener("appinstalled", () => notify("Planner Plus wurde installiert."));
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) navigator.serviceWorker.register("./sw.js").catch(error => console.warn("Offline caching unavailable", error));
render();
