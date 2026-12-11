// Space Invaders
// The page has three modes: "ready", "playing", and "over".
// requestAnimationFrame runs every frame. While playing, update()
// moves the world by how much real time passed (dt), then draw() paints it.

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const W = 840;
const H = 680;
const SCALE = 4;
const COLS = 11;
const ROWS = 5;
const CELL_W = 54;
const CELL_H = 42;
const MARGIN = 28;
const BEST_KEY = "space-invaders-best";

const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const waveEl = document.getElementById("wave");
const livesEl = document.getElementById("lives");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlay-title");
const overlayText = document.getElementById("overlay-text");
const actionBtn = document.getElementById("action-btn");

const ALIENS = [
  {
    points: 30,
    color: "#ff5d8f",
    frames: [
      [
        "..1..1..",
        "...11...",
        "..1111..",
        ".11.11..",
        "11111111",
        "1.1111.1",
        "1.1..1.1",
        "...11...",
      ],
      [
        "..1..1..",
        "...11...",
        "..1111..",
        ".11.11..",
        "11111111",
        "1.1111.1",
        ".1.11.1.",
        "11....11",
      ],
    ],
  },
  {
    points: 20,
    color: "#ffd15c",
    frames: [
      [
        ".1.......1.",
        "..1.....1..",
        ".111111111.",
        "11.11111.11",
        "11111111111",
        ".111.1.111.",
        "..1.....1..",
        ".1.......1.",
      ],
      [
        ".1.......1.",
        "..1.....1..",
        ".111111111.",
        "11.11111.11",
        "11111111111",
        ".111.1.111.",
        ".1.1...1.1.",
        "..1.....1..",
      ],
    ],
  },
  {
    points: 10,
    color: "#6dffb0",
    frames: [
      [
        "...111111...",
        "..11111111..",
        ".1111111111.",
        "111.1111.111",
        "111111111111",
        ".1.111111.1.",
        "..1......1..",
        ".1.1....1.1.",
      ],
      [
        "...111111...",
        "..11111111..",
        ".1111111111.",
        "111.1111.111",
        "111111111111",
        "..1.1111.1..",
        ".1.1....1.1.",
        "1.1......1.1",
      ],
    ],
  },
];

const PLAYER_SPRITE = [
  "......1......",
  ".....111.....",
  ".....111.....",
  ".11111111111.",
  "1111111111111",
  "1111.111.1111",
  "1111111111111",
];

const ROW_TYPE = [0, 1, 1, 2, 2];

let mode = "ready";
let score = 0;
let best = 0;
let wave = 1;
let lives = 3;
let animTime = 0;
let waveBreak = 0;
let enemyTimer = 1.2;
let ufoTimer = 8;
let player;
let fleet;
let aliens = [];
let bunkers = [];
let playerBullets = [];
let enemyBullets = [];
let particles = [];
let floaters = [];
let ufo = null;
let stars = [];
let lastTime = 0;
let audioCtx = null;

const keys = new Set();

try {
  best = Number(localStorage.getItem(BEST_KEY) || 0);
} catch (err) {
  best = 0;
}

function bitmapSize(grid) {
  return { w: grid[0].length * SCALE, h: grid.length * SCALE };
}

function makePlayer() {
  const size = bitmapSize(PLAYER_SPRITE);
  return {
    w: size.w,
    h: size.h,
    x: (W - size.w) / 2,
    y: H - size.h - 28,
    speed: 360,
    cool: 0,
    invuln: 0,
  };
}

function makeStars() {
  stars = Array.from({ length: 70 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: Math.random() < 0.85 ? 1 : 2,
    v: 12 + Math.random() * 28,
  }));
}

function makeBunker(x, y) {
  const cols = 16;
  const rows = 12;
  const size = 4;
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === 0 && (c < 2 || c > 13)) continue;
      if (r === 1 && (c < 1 || c > 14)) continue;
      if (r >= 8 && c >= 6 && c <= 9) continue;
      cells.push({ c, r, alive: true });
    }
  }
  return { x, y, size, cells, h: rows * size, w: cols * size };
}

function makeBunkers() {
  const y = H - 150;
  const bunkerW = 16 * 4;
  const side = 72;
  const gap = (W - side * 2 - bunkerW * 4) / 3;
  bunkers = [];
  for (let i = 0; i < 4; i++) {
    bunkers.push(makeBunker(side + i * (bunkerW + gap), y));
  }
}

function fleetSpeed() {
  const alive = aliens.reduce((n, alien) => n + (alien.alive ? 1 : 0), 0);
  const pressure = 1 + (1 - alive / (COLS * ROWS)) * 2.2;
  const base = 72 + Math.min(wave, 12) * 14;
  return base * pressure;
}

function spawnWave() {
  aliens = [];
  for (let row = 0; row < ROWS; row++) {
    const type = ROW_TYPE[row];
    const spec = ALIENS[type];
    const size = bitmapSize(spec.frames[0]);
    for (let col = 0; col < COLS; col++) {
      aliens.push({
        col,
        row,
        type,
        points: spec.points,
        ox: col * CELL_W,
        oy: row * CELL_H,
        w: size.w,
        h: size.h,
        alive: true,
      });
    }
  }
  fleet = {
    x: (W - COLS * CELL_W) / 2,
    y: 56 + Math.min(wave - 1, 5) * 14,
    vx: fleetSpeed(),
  };
  playerBullets = [];
  enemyBullets = [];
  ufo = null;
  enemyTimer = 1.15;
}

function resetWorld() {
  score = 0;
  wave = 1;
  lives = 3;
  animTime = 0;
  waveBreak = 0;
  ufoTimer = 10;
  particles = [];
  floaters = [];
  player = makePlayer();
  makeBunkers();
  spawnWave();
  updateHud();
}

function updateHud() {
  scoreEl.textContent = String(score).padStart(4, "0");
  bestEl.textContent = String(best).padStart(4, "0");
  waveEl.textContent = String(wave);
  livesEl.textContent = String(lives);
}

function showOverlay(title, text, label) {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  actionBtn.textContent = label;
  overlay.hidden = false;
}

function hideOverlay() {
  overlay.hidden = true;
}

function startGame() {
  if (mode === "over") resetWorld();
  mode = "playing";
  hideOverlay();
  unlockAudio();
}

function endGame(reason) {
  if (mode !== "playing") return;
  mode = "over";
  keys.clear();
  if (score > best) {
    best = score;
    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch (err) {
      /* ignore private-mode storage failures */
    }
  }
  updateHud();
  showOverlay("Game Over", `${reason} Final score: ${score}.`, "Play again");
  beep(120, 0.4, "sawtooth", 0.04);
}

function unlockAudio() {
  try {
    audioCtx = audioCtx || new AudioContext();
    if (audioCtx.state === "suspended") audioCtx.resume();
  } catch (err) {
    audioCtx = null;
  }
}

function beep(freq, dur, type = "square", volume = 0.04) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.value = volume;
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + dur);
}

function alienRect(alien) {
  return {
    x: fleet.x + alien.ox + (CELL_W - alien.w) / 2,
    y: fleet.y + alien.oy + (CELL_H - alien.h) / 2,
    w: alien.w,
    h: alien.h,
  };
}

function overlaps(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function burst(x, y, color) {
  for (let i = 0; i < 12; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 160;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.28 + Math.random() * 0.22,
      color,
      size: 2 + Math.random() * 3,
    });
  }
}

function cellRect(bunker, cell) {
  return {
    x: bunker.x + cell.c * bunker.size,
    y: bunker.y + cell.r * bunker.size,
    w: bunker.size,
    h: bunker.size,
  };
}

// A shot chips a small hole. An alien body clears every block it covers.
function damageBunker(bunker, shot, splash) {
  const hitCells = [];
  for (const cell of bunker.cells) {
    if (!cell.alive) continue;
    if (overlaps(shot, cellRect(bunker, cell))) hitCells.push(cell);
  }
  if (!hitCells.length) return false;
  if (!splash) {
    for (const cell of hitCells) cell.alive = false;
    return true;
  }
  const hit = hitCells[0];
  for (const cell of bunker.cells) {
    if (!cell.alive) continue;
    if (Math.abs(cell.c - hit.c) <= 1 && Math.abs(cell.r - hit.r) <= 1) cell.alive = false;
  }
  return true;
}

function formationBounds() {
  let minX = Infinity;
  let maxX = -Infinity;
  let maxBottom = -Infinity;
  for (const alien of aliens) {
    if (!alien.alive) continue;
    const rect = alienRect(alien);
    minX = Math.min(minX, rect.x);
    maxX = Math.max(maxX, rect.x + rect.w);
    maxBottom = Math.max(maxBottom, rect.y + rect.h);
  }
  return { minX, maxX, maxBottom };
}

function updateStars(dt) {
  for (const star of stars) {
    star.y += star.v * dt;
    if (star.y > H) {
      star.y = 0;
      star.x = Math.random() * W;
    }
  }
}

function updatePlayer(dt) {
  let dir = 0;
  if (keys.has("ArrowLeft")) dir -= 1;
  if (keys.has("ArrowRight")) dir += 1;
  player.x += dir * player.speed * dt;
  player.x = Math.max(MARGIN, Math.min(W - player.w - MARGIN, player.x));
  player.cool = Math.max(0, player.cool - dt);
  player.invuln = Math.max(0, player.invuln - dt);

  if (keys.has(" ") && player.cool <= 0 && playerBullets.length < 2) {
    playerBullets.push({
      x: player.x + player.w / 2 - 2,
      y: player.y - 12,
      w: 4,
      h: 12,
      vy: -680,
    });
    player.cool = 0.3;
    beep(820, 0.05);
  }
}

function updateFleet(dt) {
  const dir = Math.sign(fleet.vx) || 1;
  fleet.vx = dir * fleetSpeed();
  fleet.x += fleet.vx * dt;

  // When the formation touches a side, shove it back inside, reverse,
  // and step the whole group down toward the player.
  let bounds = formationBounds();
  if (bounds.minX < MARGIN || bounds.maxX > W - MARGIN) {
    if (bounds.minX < MARGIN) fleet.x += MARGIN - bounds.minX;
    if (bounds.maxX > W - MARGIN) fleet.x -= bounds.maxX - (W - MARGIN);
    fleet.vx *= -1;
    fleet.y += 20 + Math.min(wave, 8);
    bounds = formationBounds();
  }

  if (bounds.maxBottom >= player.y + 4) {
    endGame("The aliens reached your ship.");
  }
}

function updateBullets(dt) {
  for (let i = playerBullets.length - 1; i >= 0; i--) {
    const shot = playerBullets[i];
    shot.y += shot.vy * dt;
    if (shot.y + shot.h < 0) {
      playerBullets.splice(i, 1);
      continue;
    }

    let hit = false;
    if (ufo && overlaps(shot, ufo)) {
      score += ufo.points;
      burst(ufo.x + ufo.w / 2, ufo.y + ufo.h / 2, "#fff1a8");
      floaters.push({ x: ufo.x, y: ufo.y, text: `+${ufo.points}`, life: 0.8 });
      ufo = null;
      beep(520, 0.12, "square", 0.05);
      hit = true;
    }

    if (!hit) {
      for (const bunker of bunkers) {
        if (damageBunker(bunker, shot, true)) {
          hit = true;
          break;
        }
      }
    }

    if (!hit) {
      for (const alien of aliens) {
        if (!alien.alive) continue;
        const rect = alienRect(alien);
        if (!overlaps(shot, rect)) continue;
        alien.alive = false;
        score += alien.points;
        burst(rect.x + rect.w / 2, rect.y + rect.h / 2, ALIENS[alien.type].color);
        floaters.push({ x: rect.x, y: rect.y, text: String(alien.points), life: 0.7 });
        beep(180 + alien.points * 4, 0.07, "square", 0.05);
        hit = true;
        break;
      }
    }

    if (hit) playerBullets.splice(i, 1);
  }

  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const shot = enemyBullets[i];
    shot.y += shot.vy * dt;
    if (shot.y > H) {
      enemyBullets.splice(i, 1);
      continue;
    }

    let hit = false;
    for (const bunker of bunkers) {
      if (damageBunker(bunker, shot, true)) {
        hit = true;
        break;
      }
    }

    const playerBox = { x: player.x, y: player.y, w: player.w, h: player.h };
    if (!hit && player.invuln <= 0 && overlaps(shot, playerBox)) {
      lives -= 1;
      burst(player.x + player.w / 2, player.y + player.h / 2, "#d7fff0");
      beep(90, 0.18, "sawtooth", 0.05);
      hit = true;
      if (lives <= 0) {
        updateHud();
        endGame("Your ship was destroyed.");
      } else {
        player.invuln = 1.6;
        player.x = (W - player.w) / 2;
      }
    }

    if (hit) enemyBullets.splice(i, 1);
  }
}

function chewBunkers() {
  for (const alien of aliens) {
    if (!alien.alive) continue;
    const rect = alienRect(alien);
    for (const bunker of bunkers) {
      if (rect.y + rect.h < bunker.y || rect.y > bunker.y + bunker.h) continue;
      damageBunker(bunker, rect, false);
    }
  }
}

function updateEnemyFire(dt) {
  enemyTimer -= dt;
  if (enemyTimer > 0 || enemyBullets.length >= 3) return;
  const shooters = [];
  for (const alien of aliens) {
    if (!alien.alive) continue;
    const current = shooters[alien.col];
    if (!current || alien.row > current.row) shooters[alien.col] = alien;
  }
  const living = shooters.filter(Boolean);
  if (!living.length) return;
  const alien = living[Math.floor(Math.random() * living.length)];
  const rect = alienRect(alien);
  enemyBullets.push({
    x: rect.x + rect.w / 2 - 2,
    y: rect.y + rect.h - 4,
    w: 4,
    h: 14,
    vy: 200 + Math.min(wave, 10) * 14,
  });
  enemyTimer = Math.max(0.38, 1.25 - wave * 0.06) * (0.7 + Math.random() * 0.6);
}

function updateUfo(dt) {
  ufoTimer -= dt;
  if (!ufo && ufoTimer <= 0) {
    const fromLeft = Math.random() < 0.5;
    const points = [50, 100, 150, 300][Math.floor(Math.random() * 4)];
    ufo = {
      x: fromLeft ? -56 : W + 8,
      y: 36,
      w: 52,
      h: 20,
      vx: fromLeft ? 150 : -150,
      points,
    };
    ufoTimer = 14 + Math.random() * 8;
    beep(340, 0.08, "square", 0.03);
  }
  if (!ufo) return;
  ufo.x += ufo.vx * dt;
  if (ufo.x < -80 || ufo.x > W + 80) ufo = null;
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const floater = floaters[i];
    floater.life -= dt;
    floater.y -= 28 * dt;
    if (floater.life <= 0) floaters.splice(i, 1);
  }
}

function update(dt) {
  animTime += dt;
  updatePlayer(dt);
  updateBullets(dt);
  updateParticles(dt);
  updateUfo(dt);
  if (mode !== "playing") return;

  if (waveBreak > 0) {
    waveBreak -= dt;
    if (waveBreak <= 0) {
      wave += 1;
      spawnWave();
      updateHud();
    }
    return;
  }

  updateFleet(dt);
  if (mode !== "playing") return;
  chewBunkers();
  updateEnemyFire(dt);

  if (aliens.every((alien) => !alien.alive)) {
    waveBreak = 1.15;
    beep(660, 0.08);
    beep(880, 0.12);
  }
  updateHud();
}

function drawBitmap(grid, x, y, color) {
  ctx.fillStyle = color;
  for (let row = 0; row < grid.length; row++) {
    const line = grid[row];
    for (let col = 0; col < line.length; col++) {
      if (line[col] === "1") {
        ctx.fillRect(x + col * SCALE, y + row * SCALE, SCALE, SCALE);
      }
    }
  }
}

function draw() {
  ctx.fillStyle = "#050806";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#d5f5c8";
  for (const star of stars) {
    ctx.globalAlpha = star.r === 1 ? 0.45 : 0.9;
    ctx.fillRect(star.x, star.y, star.r, star.r);
  }
  ctx.globalAlpha = 1;

  for (const bunker of bunkers) {
    ctx.fillStyle = "#3dd68c";
    for (const cell of bunker.cells) {
      if (!cell.alive) continue;
      ctx.fillRect(
        bunker.x + cell.c * bunker.size,
        bunker.y + cell.r * bunker.size,
        bunker.size,
        bunker.size
      );
    }
  }

  const frame = Math.floor(animTime / 0.45) % 2;
  for (const alien of aliens) {
    if (!alien.alive) continue;
    const rect = alienRect(alien);
    const spec = ALIENS[alien.type];
    drawBitmap(spec.frames[frame], rect.x, rect.y, spec.color);
  }

  if (ufo) {
    ctx.fillStyle = "#ff4d6d";
    ctx.beginPath();
    ctx.ellipse(ufo.x + ufo.w / 2, ufo.y + ufo.h / 2, ufo.w / 2, ufo.h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff1a8";
    ctx.fillRect(ufo.x + 10, ufo.y + 7, ufo.w - 20, 6);
  }

  if (player.invuln <= 0 || Math.floor(animTime * 14) % 2 === 0) {
    drawBitmap(PLAYER_SPRITE, player.x, player.y, "#e8fff4");
  }

  ctx.fillStyle = "#f4fff8";
  for (const shot of playerBullets) ctx.fillRect(shot.x, shot.y, shot.w, shot.h);

  ctx.strokeStyle = "#ff4d6d";
  ctx.lineWidth = 2;
  for (const shot of enemyBullets) {
    ctx.beginPath();
    let x = shot.x + 2;
    let y = shot.y;
    ctx.moveTo(x, y);
    for (let i = 0; i < 4; i++) {
      x += i % 2 === 0 ? 3 : -3;
      y += 4;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  for (const particle of particles) {
    ctx.globalAlpha = Math.max(particle.life * 2, 0);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = "#f4fff8";
  ctx.font = "16px Consolas, monospace";
  for (const floater of floaters) ctx.fillText(floater.text, floater.x, floater.y);

  ctx.strokeStyle = "#1d3a28";
  ctx.beginPath();
  ctx.moveTo(MARGIN, H - 16);
  ctx.lineTo(W - MARGIN, H - 16);
  ctx.stroke();

  if (waveBreak > 0 && mode === "playing") {
    ctx.fillStyle = "#c6ff6a";
    ctx.font = "28px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`Wave ${wave + 1}`, W / 2, H / 2);
    ctx.textAlign = "left";
  }
}

function frame(timestamp) {
  if (!lastTime) lastTime = timestamp;
  const dt = Math.min(0.032, (timestamp - lastTime) / 1000);
  lastTime = timestamp;
  updateStars(dt);
  if (mode === "playing") update(dt);
  draw();
  requestAnimationFrame(frame);
}

window.addEventListener("keydown", (event) => {
  const control = ["ArrowLeft", "ArrowRight", " ", "Enter"].includes(event.key);
  if (control) event.preventDefault();
  if ((event.key === " " || event.key === "Enter") && event.repeat) return;
  if ((event.key === " " || event.key === "Enter") && mode !== "playing") {
    startGame();
    return;
  }
  keys.add(event.key);
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key);
});

window.addEventListener("blur", () => keys.clear());

actionBtn.addEventListener("click", startGame);

makeStars();
resetWorld();
showOverlay(
  "Space Invaders",
  "Move with the left and right arrow keys. Press Space to shoot. Destroy the aliens before they reach your ship.",
  "Start"
);
requestAnimationFrame(frame);
