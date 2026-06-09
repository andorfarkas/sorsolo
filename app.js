/* ===========================================================
 * Sorsoló — glassmorphism slot machine
 * ===========================================================*/

// ----- Állapot -----
let participants = [];
let isDrawing = false;

// ----- DOM hivatkozások -----
const $ = (id) => document.getElementById(id);

const nameInput        = $("nameInput");
const addBtn           = $("addBtn");
const fileInput        = $("fileInput");
const listEl           = $("participantList");
const countEl          = $("count");
const clearBtn         = $("clearBtn");
const winnerCountEl    = $("winnerCount");
const removeAfterEl    = $("removeAfterDraw");
const drawBtn          = $("drawBtn");
const slotReel         = $("slotReel");
const winnersBox       = $("winners");
const winnerListEl     = $("winnerList");
const confettiCanvas   = $("confetti");

// ----- Véletlen (crypto) -----
function rand() {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
}

function randInt(maxExclusive) {
  return Math.floor(rand() * maxExclusive);
}

// Fisher–Yates shuffle (új tömböt ad vissza)
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ----- Résztvevőkezelés -----
function addParticipant(name) {
  const trimmed = name.trim();
  if (!trimmed) return false;
  if (participants.some((p) => p.toLowerCase() === trimmed.toLowerCase())) {
    return false; // duplikáció
  }
  participants.push(trimmed);
  return true;
}

function addMany(names) {
  let added = 0;
  for (const n of names) {
    if (addParticipant(n)) added++;
  }
  return added;
}

function removeParticipant(index) {
  participants.splice(index, 1);
  renderAll();
}

function clearAll() {
  if (participants.length === 0) return;
  if (!confirm("Biztosan törlöd az összes résztvevőt?")) return;
  participants = [];
  renderAll();
}

// ----- Fájl import (CSV / TXT) -----
function importFile(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const text = String(e.target.result || "");
    // Vessző, pontosvessző, tabulátor, sortörés mind elválasztó
    const tokens = text.split(/[\r\n,;\t]+/);
    const added = addMany(tokens);
    renderAll();
    if (added === 0) {
      alert("Nem találtam új nevet a fájlban (vagy mind duplikáció volt).");
    }
  };
  reader.onerror = () => alert("Nem sikerült olvasni a fájlt.");
  reader.readAsText(file, "UTF-8");
}

// ----- Renderelés -----
function renderList() {
  listEl.innerHTML = "";

  if (participants.length === 0) {
    const li = document.createElement("li");
    li.className = "empty";
    li.textContent = "Nincs résztvevő még…";
    listEl.appendChild(li);
    return;
  }

  participants.forEach((name, idx) => {
    const li = document.createElement("li");

    const span = document.createElement("span");
    span.textContent = name;

    const btn = document.createElement("button");
    btn.className = "remove-btn";
    btn.title = "Eltávolítás";
    btn.textContent = "✕";
    btn.addEventListener("click", () => removeParticipant(idx));

    li.appendChild(span);
    li.appendChild(btn);
    listEl.appendChild(li);
  });
}

function renderCount() {
  countEl.textContent = String(participants.length);
}

function renderControls() {
  const n = participants.length;

  // Nyertesek száma max = résztvevők száma
  winnerCountEl.max = Math.max(1, n);
  if (Number(winnerCountEl.value) > n && n > 0) {
    winnerCountEl.value = n;
  }
  if (n === 0) winnerCountEl.value = 1;

  drawBtn.disabled = isDrawing || n === 0;
}

function renderSlotIdle() {
  if (isDrawing) return;
  slotReel.style.transition = "none";
  slotReel.style.transform = "translateY(0)";
  slotReel.innerHTML = "";

  if (participants.length === 0) {
    const div = document.createElement("div");
    div.className = "slot-item placeholder";
    div.textContent = "Adj hozzá résztvevőket…";
    slotReel.appendChild(div);
    return;
  }

  // Üres + cím középre
  const top = document.createElement("div");
  top.className = "slot-item placeholder";
  top.textContent = "";
  top.style.height = "80px";

  const center = document.createElement("div");
  center.className = "slot-item";
  center.textContent = "🎯 Készen áll";
  center.style.opacity = "0.85";

  const bottom = document.createElement("div");
  bottom.className = "slot-item placeholder";
  bottom.textContent = "";
  bottom.style.height = "80px";

  slotReel.appendChild(top);
  slotReel.appendChild(center);
  slotReel.appendChild(bottom);
}

function renderAll() {
  renderList();
  renderCount();
  renderControls();
  renderSlotIdle();
}

// ----- Slot machine animáció -----
const ITEM_HEIGHT = 80;
const VISIBLE_CENTER_OFFSET = ITEM_HEIGHT; // a slot 240px magas, középső sor a 2. (index 1)

/**
 * Egy győztest mutat be slot-animációval.
 * @param {string} winner - aki középen meg fog állni
 * @param {string[]} pool - a görgetéshez használt nevek (a győztest is tartalmazza)
 */
function runSlotAnimation(winner, pool) {
  return new Promise((resolve) => {
    // Sok ismétlést rakunk a szalagra, hogy hosszan görögjön,
    // majd a végére a győztest helyezzük a "középső" pozícióba.
    const SPIN_LOOPS = 14; // ennyiszer ismételjük a pool-t
    const strip = [];

    for (let i = 0; i < SPIN_LOOPS; i++) {
      for (const n of pool) strip.push(n);
    }
    // A végére: [filler, WINNER, filler] hogy a győztes középre essen
    const beforeWinner = pool[randInt(pool.length)];
    const afterWinner  = pool[randInt(pool.length)];
    strip.push(beforeWinner, winner, afterWinner);

    // DOM építés
    slotReel.innerHTML = "";
    strip.forEach((name) => {
      const div = document.createElement("div");
      div.className = "slot-item";
      div.textContent = name;
      slotReel.appendChild(div);
    });

    // A győztes indexe a strip-en:
    const winnerIndex = strip.length - 2;
    // Eltolás úgy, hogy a győztes a középső (highlight) pozícióba kerüljön.
    // A highlight a slot vertikális közepén van; a slot magassága 240px = 3 * ITEM_HEIGHT.
    // A középső sor felső éle: 80px (offset). Tehát:
    const targetY = winnerIndex * ITEM_HEIGHT - VISIBLE_CENTER_OFFSET;

    // Kezdő pozíció (gyors indítás felülről)
    slotReel.style.transition = "none";
    slotReel.style.transform = "translateY(0)";

    // Force reflow, hogy a következő transition tényleg lefusson
    void slotReel.offsetHeight;

    // Animáció: hosszú lassuló mozgás
    const duration = 3200 + randInt(700); // ms
    slotReel.style.transition = `transform ${duration}ms cubic-bezier(0.15, 0.85, 0.3, 1)`;
    slotReel.style.transform = `translateY(${-targetY}px)`;

    const onEnd = () => {
      slotReel.removeEventListener("transitionend", onEnd);
      // Kis villanás a győztesen
      const items = slotReel.querySelectorAll(".slot-item");
      const w = items[winnerIndex];
      if (w) {
        w.style.color = "#4338ca";
        w.style.textShadow = "0 0 18px rgba(139,92,246,0.4), 0 2px 8px rgba(99,102,241,0.3)";
        w.style.transform = "scale(1.05)";
        w.style.transition = "transform 0.3s ease";
      }
      resolve();
    };
    slotReel.addEventListener("transitionend", onEnd);
  });
}

// ----- Sorsolás -----
async function drawWinners() {
  if (isDrawing) return;

  const total = participants.length;
  const requested = Math.max(1, Math.min(Number(winnerCountEl.value) || 1, total));

  if (total === 0) return;

  isDrawing = true;
  drawBtn.disabled = true;
  addBtn.disabled = true;
  clearBtn.disabled = true;
  winnersBox.hidden = true;
  winnerListEl.innerHTML = "";

  // Kisorsolandó győztesek (Fisher–Yates → első N)
  const shuffled = shuffle(participants);
  const winners = shuffled.slice(0, requested);

  // Görgetéshez használt pool: a teljes lista
  for (let i = 0; i < winners.length; i++) {
    const w = winners[i];

    // Pool: ha még van több ember a listán, használjuk őket; min 8 elem legyen az animációhoz
    const basePool = participants.length >= 4 ? participants : [...participants, ...participants, ...participants];
    const pool = basePool.length >= 8
      ? basePool
      : Array.from({ length: 8 }, (_, k) => basePool[k % basePool.length]);

    await runSlotAnimation(w, pool);

    // Hozzáadás a nyertes listához
    const li = document.createElement("li");
    li.textContent = w;
    winnerListEl.appendChild(li);
    winnersBox.hidden = false;

    // Confetti minden nyertesnél
    fireConfetti();

    // Kis szünet a következő sorsolás előtt
    if (i < winners.length - 1) {
      await sleep(900);
    }
  }

  // Eltávolítás a listából, ha be van pipálva
  if (removeAfterEl.checked) {
    participants = participants.filter((p) => !winners.includes(p));
  }

  isDrawing = false;
  addBtn.disabled = false;
  clearBtn.disabled = false;
  renderAll();
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// ===========================================================
// Confetti (egyszerű canvas)
// ===========================================================
let confettiParticles = [];
let confettiRaf = null;

function resizeConfetti() {
  confettiCanvas.width = window.innerWidth;
  confettiCanvas.height = window.innerHeight;
}

window.addEventListener("resize", resizeConfetti);
resizeConfetti();

function fireConfetti() {
  const ctx = confettiCanvas.getContext("2d");
  const colors = ["#f59e0b", "#ec4899", "#8b5cf6", "#3b82f6", "#10b981", "#fff"];

  for (let i = 0; i < 120; i++) {
    confettiParticles.push({
      x: window.innerWidth / 2 + (rand() - 0.5) * 200,
      y: window.innerHeight / 2 + (rand() - 0.5) * 60,
      vx: (rand() - 0.5) * 14,
      vy: (rand() - 1) * 12 - 4,
      g: 0.35,
      size: 6 + rand() * 6,
      color: colors[randInt(colors.length)],
      rot: rand() * Math.PI * 2,
      vr: (rand() - 0.5) * 0.3,
      life: 0,
      maxLife: 120 + randInt(60),
    });
  }

  if (!confettiRaf) tickConfetti(ctx);
}

function tickConfetti(ctx) {
  ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);

  confettiParticles.forEach((p) => {
    p.vy += p.g;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    p.life++;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.5);
    ctx.restore();
  });

  confettiParticles = confettiParticles.filter(
    (p) => p.life < p.maxLife && p.y < confettiCanvas.height + 30
  );

  if (confettiParticles.length > 0) {
    confettiRaf = requestAnimationFrame(() => tickConfetti(ctx));
  } else {
    ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    confettiRaf = null;
  }
}

// ===========================================================
// Event listenerek
// ===========================================================
addBtn.addEventListener("click", () => {
  if (addParticipant(nameInput.value)) {
    nameInput.value = "";
    renderAll();
  }
  nameInput.focus();
});

nameInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    addBtn.click();
  }
});

fileInput.addEventListener("change", (e) => {
  const file = e.target.files && e.target.files[0];
  if (file) importFile(file);
  e.target.value = ""; // reset, hogy ugyanaz a fájl újra beolvasható legyen
});

clearBtn.addEventListener("click", clearAll);
drawBtn.addEventListener("click", drawWinners);

winnerCountEl.addEventListener("input", () => {
  const n = participants.length;
  if (Number(winnerCountEl.value) > n) winnerCountEl.value = n;
  if (Number(winnerCountEl.value) < 1) winnerCountEl.value = 1;
});

// ----- Init -----
renderAll();
