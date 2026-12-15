const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const ui = {
  hud: document.getElementById("hud"),
  riderNameInput: document.getElementById("riderNameInput"),
  riderBadge: document.getElementById("riderBadge"),
  distance: document.getElementById("distance"),
  score: document.getElementById("score"),
  bestScore: document.getElementById("bestScore"),
  lives: document.getElementById("lives"),
  giftCount: document.getElementById("giftCount"),
  giftBalance: document.getElementById("giftBalance"),
  gameOverGiftCount: document.getElementById("gameOverGiftCount"),
  sledGrid: document.getElementById("sledGrid"),
  streak: document.getElementById("streak"),
  streakCard: document.getElementById("streakCard"),
  startScreen: document.getElementById("startScreen"),
  pauseScreen: document.getElementById("pauseScreen"),
  shopScreen: document.getElementById("shopScreen"),
  settingsScreen: document.getElementById("settingsScreen"),
  settingsButton: document.getElementById("settingsButton"),
  soundSettingButton: document.getElementById("soundSettingButton"),
  controlButtons: [...document.querySelectorAll("[data-control-mode]")],
  gameOverScreen: document.getElementById("gameOverScreen"),
  homeButton: document.getElementById("homeButton"),
  finalDistance: document.getElementById("finalDistance"),
  finalScore: document.getElementById("finalScore"),
  touchControls: document.getElementById("touchControls"),
  soundIcon: document.getElementById("soundIcon")
};

const sleds = [
  { id: "classic", name: "Classic", price: 0, board: "#d33d45", accent: "#ffb12b", detail: "Your trusty starter sled" },
  { id: "glacier", name: "Glacier", price: 12, board: "#35b9d1", accent: "#d7fbff", detail: "Cool blue and steady" },
  { id: "comet", name: "Comet", price: 30, board: "#8558dc", accent: "#ffcf48", detail: "A bright streak down the hill" },
  { id: "aurora", name: "Aurora", price: 60, board: "#35a879", accent: "#b5fff0", detail: "Northern lights inspired" }
];

let width = 0;
let height = 0;
let dpr = 1;
let state = "menu";
let lastTime = 0;
let riderName = localStorage.getItem("ahmed-snow-rider-name") || "RIDER";
ui.riderNameInput.value = riderName;
ui.riderBadge.textContent = riderName;
let distance = 0;
let score = 0;
let speed = 420;
let roadScroll = 0;
let shake = 0;
let muted = localStorage.getItem("ahmed-snow-rider-sound") === "off";
let controlMode = localStorage.getItem("ahmed-snow-rider-controls") || "both";
if (!["both", "keyboard", "touch"].includes(controlMode)) controlMode = "both";
let boostTimer = 0;
let combo = 0;
let comboTimer = 0;
let lives = 3;
let hitGrace = 0;
let bestScore = Number(localStorage.getItem("ahmed-snow-rider-best") || 0);
const storedGiftBalance = Number(localStorage.getItem("ahmed-snow-rider-presents") || 0);
let giftBalance = Number.isSafeInteger(storedGiftBalance) && storedGiftBalance >= 0 ? storedGiftBalance : 0;
const ownedSleds = new Set((localStorage.getItem("ahmed-snow-rider-sleds") || "classic").split(","));
ownedSleds.add("classic");
for (const id of ownedSleds) {
  if (!sleds.some((sled) => sled.id === id)) ownedSleds.delete(id);
}
let equippedSledId = localStorage.getItem("ahmed-snow-rider-equipped") || "classic";
if (!ownedSleds.has(equippedSledId)) equippedSledId = "classic";

ui.bestScore.textContent = bestScore.toLocaleString();
syncGiftBalance();

const player = { x: 0, vx: 0, y: 0, jump: 0, vy: 0 };
const keys = { left: false, right: false };
const objects = [];
const particles = [];
const scenery = [];

function seedScenery() {
  scenery.length = 0;
  for (let i = 0; i < 38; i++) {
    scenery.push({
      z: Math.random() * 1.15,
      side: Math.random() < 0.5 ? -1 : 1,
      offset: 0.055 + Math.random() * 0.18,
      kind: Math.random() < 0.78 ? "tree" : "rock"
    });
  }
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function roadCenterAt(z) {
  return width / 2;
}

function trackWidthAt(y) {
  const horizon = height * 0.19;
  const p = Math.max(0, Math.min(1, (y - horizon) / (height - horizon)));
  return width * (0.24 + p * 0.58);
}

function spawnObject() {
  const y = height * 0.24;
  const p = Math.random();
  let type = "tree";
  if (p < 0.15) type = "coin";
  else if (p < 0.27) type = "gift";
  else if (p < 0.32) type = "boost";
  else if (p < 0.43) type = "rock";
  else if (p < 0.49) type = "snowman";
  else if (p < 0.55) type = "gate";
  else if (p < 0.63) type = "hole";

  const lanes = [-0.78, 0, 0.78];
  const lane = lanes[Math.floor(Math.random() * lanes.length)];

  objects.push({
    type,
    y,
    lane,
    z: 0,
    spin: Math.random() * Math.PI * 2,
    hit: false
  });
}

function resetGame() {
  riderName = ui.riderNameInput.value.trim().replace(/[^a-zA-Z0-9 _-]/g, "").slice(0, 12).toUpperCase() || "RIDER";
  localStorage.setItem("ahmed-snow-rider-name", riderName);
  ui.riderBadge.textContent = riderName;
  distance = 0;
  score = 0;
  speed = 420;
  roadScroll = 0;
  shake = 0;
  boostTimer = 0;
  combo = 0;
  comboTimer = 0;
  lives = 3;
  hitGrace = 0;
  player.x = 0;
  player.vx = 0;
  player.jump = 0;
  player.vy = 0;
  objects.length = 0;
  particles.length = 0;
  seedScenery();
  state = "playing";
  ui.startScreen.classList.add("hidden");
  ui.pauseScreen.classList.add("hidden");
  ui.gameOverScreen.classList.add("hidden");
  ui.shopScreen.classList.add("hidden");
  ui.settingsScreen.classList.add("hidden");
  ui.hud.classList.add("visible");
  ui.lives.textContent = "♥ ♥ ♥";
  ui.streakCard.classList.remove("active");
  document.getElementById("pauseButton").classList.add("visible");
  ui.settingsButton.classList.add("visible");
  setTouchControlsVisible(true);
  lastTime = performance.now();
}

function endGame() {
  if (state !== "playing") return;
  state = "gameover";
  shake = 16;
  ui.finalDistance.textContent = `${Math.floor(distance)} m`;
  ui.finalScore.textContent = Math.floor(score).toLocaleString();
  syncGiftBalance();
  if (score > bestScore) {
    bestScore = Math.floor(score);
    localStorage.setItem("ahmed-snow-rider-best", bestScore);
    ui.bestScore.textContent = bestScore.toLocaleString();
  }
  document.getElementById("pauseButton").classList.remove("visible");
  ui.settingsButton.classList.remove("visible");
  ui.touchControls.classList.remove("visible");
  setTimeout(() => ui.gameOverScreen.classList.remove("hidden"), 450);
}

function goHome() {
  state = "menu";
  ui.gameOverScreen.classList.add("hidden");
  ui.pauseScreen.classList.add("hidden");
  ui.shopScreen.classList.add("hidden");
  ui.settingsScreen.classList.add("hidden");
  ui.startScreen.classList.remove("hidden");
  ui.hud.classList.remove("visible");
  document.getElementById("pauseButton").classList.remove("visible");
  ui.settingsButton.classList.remove("visible");
  setTouchControlsVisible(false);
  keys.left = false;
  keys.right = false;
  lastTime = performance.now();
}

function takeHit() {
  if (state !== "playing") return;
  lives = 0;
  shake = 16;
  beep(150, 0.22, 0.05);
  endGame();
}

function syncGiftBalance() {
  ui.giftCount.textContent = giftBalance;
  ui.giftBalance.textContent = giftBalance;
  ui.gameOverGiftCount.textContent = giftBalance;
}

function saveShop() {
  localStorage.setItem("ahmed-snow-rider-presents", String(giftBalance));
  localStorage.setItem("ahmed-snow-rider-sleds", [...ownedSleds].join(","));
  localStorage.setItem("ahmed-snow-rider-equipped", equippedSledId);
  syncGiftBalance();
}

function updateSettingsUI() {
  ui.soundIcon.textContent = muted ? "×" : "♪";
  ui.soundSettingButton.textContent = muted ? "SOUND OFF" : "SOUND ON";
  ui.soundSettingButton.setAttribute("aria-pressed", String(!muted));
  for (const button of ui.controlButtons) {
    const selected = button.dataset.controlMode === controlMode;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  }
}

function setTouchControlsVisible(visible) {
  const enabled = visible && controlMode !== "keyboard";
  ui.touchControls.classList.toggle("visible", enabled);
  ui.touchControls.classList.toggle("force-visible", controlMode === "touch");
}

function setMuted(nextMuted) {
  muted = nextMuted;
  localStorage.setItem("ahmed-snow-rider-sound", muted ? "off" : "on");
  updateSettingsUI();
}

let settingsReturnState = "menu";
function openSettings() {
  settingsReturnState = state;
  state = "settings";
  setTouchControlsVisible(false);
  updateSettingsUI();
  ui.settingsScreen.classList.remove("hidden");
}

function closeSettings() {
  ui.settingsScreen.classList.add("hidden");
  state = settingsReturnState;
  if (state === "playing") {
    lastTime = performance.now();
    setTouchControlsVisible(true);
  }
}

function renderShop() {
  ui.sledGrid.replaceChildren();
  for (const sled of sleds) {
    const card = document.createElement("article");
    card.className = "sled-card";
    if (sled.id === equippedSledId) card.classList.add("equipped");

    const preview = document.createElement("div");
    preview.className = "sled-preview";
    preview.style.setProperty("--sled-color", sled.board);
    preview.style.setProperty("--sled-accent", sled.accent);

    const name = document.createElement("h3");
    name.textContent = sled.name;
    const detail = document.createElement("p");
    detail.textContent = sled.detail;
    const button = document.createElement("button");
    const owned = ownedSleds.has(sled.id);
    if (sled.id === equippedSledId) {
      button.textContent = "EQUIPPED";
      button.disabled = true;
    } else if (owned) {
      button.textContent = "EQUIP";
      button.addEventListener("click", () => {
        equippedSledId = sled.id;
        saveShop();
        renderShop();
      });
    } else if (giftBalance < sled.price) {
      button.textContent = `NEED ${sled.price} PRESENTS`;
      button.disabled = true;
    } else {
      button.textContent = `BUY · ${sled.price} 🎁`;
      button.addEventListener("click", () => {
        if (giftBalance < sled.price || ownedSleds.has(sled.id)) return;
        giftBalance -= sled.price;
        ownedSleds.add(sled.id);
        equippedSledId = sled.id;
        saveShop();
        renderShop();
      });
    }

    card.append(preview, name, detail, button);
    ui.sledGrid.append(card);
  }
}

let shopReturnState = "menu";
function openShop() {
  shopReturnState = state;
  state = "shop";
  renderShop();
  ui.shopScreen.classList.remove("hidden");
}

function closeShop() {
  ui.shopScreen.classList.add("hidden");
  state = shopReturnState;
}

function togglePause() {
  if (state === "playing") {
    state = "paused";
    ui.pauseScreen.classList.remove("hidden");
    setTouchControlsVisible(false);
  } else if (state === "paused") {
    state = "playing";
    ui.pauseScreen.classList.add("hidden");
    setTouchControlsVisible(true);
    lastTime = performance.now();
  }
}

function jump() {
  if (state === "playing" && player.jump <= 1) {
    player.vy = 680;
  }
}

function beep(frequency, duration, volume = 0.03) {
  if (muted) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!beep.ctx) beep.ctx = new AudioCtx();
    const oscillator = beep.ctx.createOscillator();
    const gain = beep.ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, beep.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, beep.ctx.currentTime + duration);
    oscillator.connect(gain).connect(beep.ctx.destination);
    oscillator.start();
    oscillator.stop(beep.ctx.currentTime + duration);
  } catch (_) {}
}

function update(dt) {
  if (state !== "playing") {
    shake = Math.max(0, shake - dt * 30);
    return;
  }

  speed = Math.min(760, speed + dt * 4.5);
  boostTimer = Math.max(0, boostTimer - dt);
  comboTimer = Math.max(0, comboTimer - dt);
  hitGrace = Math.max(0, hitGrace - dt);
  if (comboTimer === 0) combo = 0;
  const ridingSpeed = speed * (boostTimer > 0 ? 1.42 : 1);
  roadScroll += ridingSpeed * dt;
  distance += ridingSpeed * dt * 0.018;
  score += ridingSpeed * dt * 0.016;

  const steering = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  player.vx += steering * 1500 * dt;
  player.vx *= Math.pow(0.02, dt);
  player.x += player.vx * dt;

  const maxX = width * 0.32;
  if (Math.abs(player.x) > maxX) {
    player.x = Math.sign(player.x) * maxX;
    player.vx *= -0.12;
  }

  if (player.jump > 0 || player.vy > 0) {
    player.jump += player.vy * dt;
    player.vy -= 1450 * dt;
    if (player.jump <= 0) {
      player.jump = 0;
      player.vy = 0;
    }
  }

  if (Math.random() < dt * (boostTimer > 0 ? 24 : 14)) {
    particles.push({
      x: roadCenterAt(1) + player.x + (Math.random() - 0.5) * 38,
      y: height * 0.79,
      vx: (Math.random() - 0.5) * 80,
      vy: 80 + Math.random() * 90,
      life: 0.35 + Math.random() * 0.25,
      size: 2 + Math.random() * 4
    });
  }

  for (const tree of scenery) {
    tree.z += dt * ridingSpeed / 1050 * 0.72;
    if (tree.z > 1.12) tree.z -= 1.12;
  }

  if (objects.length === 0 || objects[objects.length - 1].z > 0.16) spawnObject();

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  for (let i = objects.length - 1; i >= 0; i--) {
    const o = objects[i];
    o.z += dt * ridingSpeed / 1050;
    o.spin += dt * 2;

    if (o.z > 1.08) {
      objects.splice(i, 1);
      continue;
    }

    if (!o.hit && o.z > 0.82 && o.z < 0.93) {
      const screenX = roadCenterAt(1) + player.x;
      const dx = objectX(o) - screenX;
      if (Math.abs(dx) < (o.type === "gate" ? 90 : 48)) {
        if (o.type === "coin") {
          o.hit = true;
          combo = comboTimer > 0 ? combo + 1 : 1;
          comboTimer = 2.4;
          score += 250 * Math.min(combo, 5);
          ui.streak.textContent = `x${Math.min(combo, 5)}`;
          ui.streakCard.classList.add("active");
          beep(880, 0.08, 0.025);
          objects.splice(i, 1);
        } else if (o.type === "boost") {
          boostTimer = 3.5;
          score += 100;
          beep(620, 0.18, 0.035);
          objects.splice(i, 1);
        } else if (o.type === "gift") {
          giftBalance += 1;
          score += 75;
          saveShop();
          beep(740, 0.12, 0.035);
          objects.splice(i, 1);
        } else if (o.type === "gate" || o.type === "hole") {
          if (player.jump < 72) {
            takeHit();
            objects.splice(i, 1);
          }
        } else if (player.jump < 35) {
          takeHit();
          objects.splice(i, 1);
        }
      }
    }
  }

  ui.distance.textContent = Math.floor(distance);
  ui.score.textContent = Math.floor(score).toLocaleString();
}

function drawSky() {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#42c5ed");
  gradient.addColorStop(0.4, "#f5b5d8");
  gradient.addColorStop(0.68, "#ffe4a8");
  gradient.addColorStop(1, "#eefbff");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "rgba(255,255,255,.76)";
  ctx.beginPath();
  ctx.arc(width * 0.78, height * 0.12, Math.max(30, width * 0.045), 0, Math.PI * 2);
  ctx.fill();

  drawMountainLayer(height * 0.35, 0.4, 0.78, ["#6886dd", "#e67cac", "#f3a84f", "#43bda9"]);
  drawMountainLayer(height * 0.48, 0.29, 0.94, ["#7656d5", "#f06e9e", "#36adbd", "#e7814e"]);

  ctx.fillStyle = "rgba(255,255,255,.75)";
  for (let i = 0; i < 12; i++) {
    const x = ((i * 137 + 40) % (width + 100)) - 50;
    const y = 20 + (i * 53) % Math.max(100, height * 0.28);
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMountainLayer(baseY, size, alpha, colors) {
  const spacing = width * 0.34;
  const count = Math.ceil(width / spacing) + 2;
  for (let i = -1; i < count; i++) {
    const index = ((i % colors.length) + colors.length) % colors.length;
    const x = i * spacing;
    const mountainWidth = width * size * (0.82 + (index % 3) * 0.13);
    const heightOffset = (index % 2) * height * 0.025;
    drawMountain(x, baseY - heightOffset, mountainWidth, alpha, colors[index]);
  }
}

function drawMountain(x, baseY, mountainWidth, alpha, color) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x - mountainWidth * 0.5, baseY);
  ctx.lineTo(x, baseY - mountainWidth * 0.58);
  ctx.lineTo(x + mountainWidth * 0.5, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#eef8fa";
  ctx.beginPath();
  ctx.moveTo(x - mountainWidth * 0.09, baseY - mountainWidth * 0.43);
  ctx.lineTo(x, baseY - mountainWidth * 0.58);
  ctx.lineTo(x + mountainWidth * 0.12, baseY - mountainWidth * 0.42);
  ctx.lineTo(x + mountainWidth * 0.04, baseY - mountainWidth * 0.35);
  ctx.lineTo(x - mountainWidth * 0.02, baseY - mountainWidth * 0.46);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawHole(o) {
  const { y, p } = project(o.z);
  const scale = 0.12 + p * 0.9;
  ctx.save();
  ctx.translate(o.x, y + 2 * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(36, 82, 110, .25)";
  ctx.beginPath();
  ctx.ellipse(0, 3, 48, 23, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#173553";
  ctx.beginPath();
  ctx.ellipse(0, 0, 44, 20, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#b5efff";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, -2, 48, 23, -0.06, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.strokeStyle = "#76bad5";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-30, -10);
  ctx.lineTo(-42, -20);
  ctx.moveTo(29, -11);
  ctx.lineTo(42, -21);
  ctx.moveTo(0, -18);
  ctx.lineTo(3, -28);
  ctx.stroke();
  ctx.fillStyle = "#ffda73";
  ctx.font = "900 13px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("JUMP!", 0, -34);
  ctx.restore();
}

function project(z) {
  const horizon = height * 0.19;
  const p = z * z;
  const y = horizon + p * (height - horizon);
  return { y, p };
}

function objectX(o) {
  const y = project(o.z).y;
  return roadCenterAt(o.z) + o.lane * trackWidthAt(y) * 0.38;
}

function drawRoad() {
  ctx.beginPath();
  for (let i = 0; i <= 32; i++) {
    const z = i / 32;
    const y = project(z).y;
    const x = roadCenterAt(z) - trackWidthAt(y) / 2;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = 32; i >= 0; i--) {
    const z = i / 32;
    const y = project(z).y;
    ctx.lineTo(roadCenterAt(z) + trackWidthAt(y) / 2, y);
  }
  ctx.closePath();
  ctx.fillStyle = "#edf7f7";
  ctx.fill();

  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const z = i / 32;
      const y = project(z).y;
      const x = roadCenterAt(z) + side * trackWidthAt(y) / 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = side < 0 ? "rgba(111,184,207,.7)" : "rgba(255,255,255,.9)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  const markerColors = ["#ff6485", "#ffcb45", "#38c9ad", "#8174ed"];
  for (let i = 0; i < 17; i++) {
    const z = ((i / 17 + roadScroll * 0.00016) % 1);
    const y = project(z).y;
    const radius = 1.5 + z * 5;
    for (const side of [-1, 1]) {
      ctx.fillStyle = markerColors[(i + (side > 0 ? 2 : 0)) % markerColors.length];
      ctx.beginPath();
      ctx.arc(roadCenterAt(z) + side * (trackWidthAt(y) / 2 - radius), y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const laneOffset of [-0.22, 0.22]) {
    ctx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const z = i / 32;
      const y = project(z).y;
      const x = roadCenterAt(z) + trackWidthAt(y) * laneOffset;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "rgba(104,160,181,.18)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(115,170,190,.11)";
  for (let i = 0; i < 34; i++) {
    const z = ((i / 34 + roadScroll * 0.00014) % 1);
    const { y, p } = project(z);
    const offset = (i % 2 ? 1 : -1) * trackWidthAt(y) * (0.29 + (i % 3) * 0.08);
    ctx.beginPath();
    ctx.ellipse(roadCenterAt(z) + offset, y, 1 + p * 5, 1 + p * 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScenery() {
  for (const item of [...scenery].sort((a, b) => a.z - b.z)) {
    const { y } = project(item.z);
    const outside = trackWidthAt(y) / 2 + item.offset * width;
    const x = roadCenterAt(item.z) + item.side * outside;
    if (item.kind === "tree") drawTree({ x, z: item.z });
    else drawRock({ x, z: item.z });
  }
}

function drawTree(o) {
  const { y, p } = project(o.z);
  const scale = 0.16 + p * 1.9;
  const x = o.x;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#8a5a3d";
  ctx.fillRect(-5, -52, 10, 52);
  ctx.fillStyle = "#2d7182";
  ctx.beginPath();
  ctx.moveTo(0, -125);
  ctx.lineTo(-42, -25);
  ctx.lineTo(42, -25);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#63a0ad";
  ctx.beginPath();
  ctx.moveTo(0, -100);
  ctx.lineTo(-34, -18);
  ctx.lineTo(34, -18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRock(o) {
  const { y, p } = project(o.z);
  const scale = 0.2 + p * 1.55;
  ctx.save();
  ctx.translate(o.x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "#78929c";
  ctx.beginPath();
  ctx.moveTo(-28, 0);
  ctx.lineTo(-24, -27);
  ctx.lineTo(-5, -42);
  ctx.lineTo(24, -31);
  ctx.lineTo(31, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#edf5f5";
  ctx.beginPath();
  ctx.moveTo(-24,-27);
  ctx.lineTo(-5,-42);
  ctx.lineTo(7,-34);
  ctx.lineTo(-8,-22);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSnowman(o) {
  const { y, p } = project(o.z);
  const scale = 0.12 + p * 0.9;
  ctx.save();
  ctx.translate(o.x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = "rgba(45, 80, 110, .2)";
  ctx.beginPath();
  ctx.ellipse(0, 2, 27, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fffdf3";
  ctx.beginPath();
  ctx.arc(0, -16, 20, 0, Math.PI * 2);
  ctx.arc(0, -47, 14, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#ffb648";
  ctx.beginPath();
  ctx.moveTo(0, -46);
  ctx.lineTo(17, -42);
  ctx.lineTo(0, -39);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#334c71";
  ctx.beginPath();
  ctx.arc(-5, -51, 2, 0, Math.PI * 2);
  ctx.arc(5, -51, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ed6683";
  ctx.fillRect(-15, -33, 30, 7);
  ctx.fillStyle = "#47c6ba";
  ctx.fillRect(-5, -33, 8, 19);
  ctx.fillStyle = "#ed6683";
  ctx.beginPath();
  ctx.arc(0, -25, 2, 0, Math.PI * 2);
  ctx.arc(0, -15, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#9d704c";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-14, -25);
  ctx.lineTo(-29, -33);
  ctx.moveTo(14, -25);
  ctx.lineTo(29, -33);
  ctx.stroke();
  ctx.restore();
}

function drawGate(o) {
  const { y, p } = project(o.z);
  const scale = 0.12 + p * 0.85;
  ctx.save();
  ctx.translate(o.x, y);
  ctx.scale(scale, scale);
  ctx.strokeStyle = "#de5d48";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-55, 0);
  ctx.lineTo(-55, -78);
  ctx.moveTo(55, 0);
  ctx.lineTo(55, -78);
  ctx.moveTo(-55, -78);
  ctx.lineTo(55, -78);
  ctx.stroke();
  ctx.fillStyle = "#fff5b0";
  ctx.font = "900 20px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("JUMP", 0, -87);
  ctx.restore();
}

function drawCoin(o) {
  const { y, p } = project(o.z);
  const scale = 0.12 + p * 0.9;
  ctx.save();
  ctx.translate(o.x, y - 35 * scale);
  ctx.scale(scale, scale);
  const squash = 0.25 + Math.abs(Math.cos(o.spin)) * 0.75;
  ctx.scale(squash, 1);
  ctx.fillStyle = "#ffc83d";
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#fff09a";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();
}

function drawBoost(o) {
  const { y, p } = project(o.z);
  const scale = 0.12 + p * 0.9;
  ctx.save();
  ctx.translate(o.x, y - 35 * scale);
  ctx.rotate(o.spin);
  ctx.scale(scale, scale);
  ctx.shadowColor = "#65ddff";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#59d9f4";
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    const radius = i % 2 === 0 ? 24 : 7;
    const x = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(x, py);
    else ctx.lineTo(x, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGift(o) {
  const { y, p } = project(o.z);
  const scale = 0.12 + p * 0.86;
  ctx.save();
  const bob = Math.sin(o.spin * 1.7) * 3;
  ctx.translate(o.x, y - 28 * scale + bob);
  ctx.rotate(Math.sin(o.spin) * 0.06);
  ctx.scale(scale, scale);

  ctx.fillStyle = "rgba(25, 65, 94, .22)";
  ctx.beginPath();
  ctx.ellipse(0, 23, 24, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  const boxGradient = ctx.createLinearGradient(-18, -12, 20, 19);
  boxGradient.addColorStop(0, "#ff6d8b");
  boxGradient.addColorStop(0.55, "#f33e75");
  boxGradient.addColorStop(1, "#c72770");
  ctx.shadowColor = "rgba(36, 76, 100, .3)";
  ctx.shadowBlur = 11;
  ctx.fillStyle = boxGradient;
  ctx.beginPath();
  ctx.moveTo(-20, -12);
  ctx.lineTo(20, -12);
  ctx.lineTo(18, 19);
  ctx.quadraticCurveTo(0, 24, -18, 19);
  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 0;
  const ribbonGradient = ctx.createLinearGradient(-5, 0, 5, 0);
  ribbonGradient.addColorStop(0, "#ffe17b");
  ribbonGradient.addColorStop(0.5, "#fff5b4");
  ribbonGradient.addColorStop(1, "#ffbf3e");
  ctx.fillStyle = ribbonGradient;
  ctx.fillRect(-4, -12, 8, 32);
  ctx.fillRect(-20, -1, 40, 7);

  const lidGradient = ctx.createLinearGradient(0, -22, 0, -10);
  lidGradient.addColorStop(0, "#ffd75f");
  lidGradient.addColorStop(1, "#ff9f45");
  ctx.fillStyle = lidGradient;
  ctx.beginPath();
  ctx.roundRect(-24, -20, 48, 10, 4);
  ctx.fill();
  ctx.fillStyle = "#fff0a0";
  ctx.fillRect(-4, -20, 8, 10);

  ctx.fillStyle = "#ffca54";
  ctx.strokeStyle = "#fff0a0";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-3, -20);
  ctx.bezierCurveTo(-22, -36, -22, -18, -5, -16);
  ctx.bezierCurveTo(-2, -16, -2, -19, -3, -20);
  ctx.moveTo(3, -20);
  ctx.bezierCurveTo(22, -36, 22, -18, 5, -16);
  ctx.bezierCurveTo(2, -16, 2, -19, 3, -20);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -19, 4, 0, Math.PI * 2);
  ctx.fillStyle = "#ffeb91";
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,.72)";
  ctx.beginPath();
  ctx.arc(-12, -6, 2, 0, Math.PI * 2);
  ctx.arc(13, 12, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawObjects() {
  const sorted = [...objects].sort((a, b) => a.z - b.z);
  for (const o of sorted) {
    o.x = objectX(o);
    if (o.type === "tree") drawTree(o);
    else if (o.type === "rock") drawRock(o);
    else if (o.type === "snowman") drawSnowman(o);
    else if (o.type === "gate") drawGate(o);
    else if (o.type === "hole") drawHole(o);
    else if (o.type === "boost") drawBoost(o);
    else if (o.type === "gift") drawGift(o);
    else drawCoin(o);
  }
}

function drawPlayer() {
  const baseY = height * 0.79 - player.jump;
  const x = roadCenterAt(1) + player.x;
  const sled = sleds.find((item) => item.id === equippedSledId) || sleds[0];
  ctx.save();
  if (hitGrace > 0 && Math.floor(hitGrace * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.translate(x, baseY);

  ctx.fillStyle = "rgba(44,112,139,.16)";
  ctx.beginPath();
  ctx.ellipse(0, 55 - player.jump * 0.15, 54 - player.jump * 0.08, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(player.vx * 0.00045);
  ctx.fillStyle = sled.board;
  ctx.beginPath();
  ctx.moveTo(-52, 34);
  ctx.quadraticCurveTo(-35, 54, 0, 54);
  ctx.quadraticCurveTo(42, 54, 54, 34);
  ctx.lineTo(32, 24);
  ctx.quadraticCurveTo(0, 34, -32, 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = sled.accent;
  ctx.fillRect(-38, 30, 76, 8);

  ctx.fillStyle = "#ffb12b";
  ctx.beginPath();
  ctx.moveTo(-18, 10);
  ctx.lineTo(18, 10);
  ctx.lineTo(12, -16);
  ctx.lineTo(-12, -16);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#31526d";
  ctx.beginPath();
  ctx.arc(0, -28, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f5fafb";
  ctx.beginPath();
  ctx.arc(0, -31, 14, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffcf48";
  ctx.fillRect(-17, -30, 34, 5);
  ctx.restore();
}

function drawParticles() {
  ctx.fillStyle = "#ffffff";
  for (const p of particles) {
    ctx.globalAlpha = Math.min(1, p.life * 3);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function draw() {
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  drawSky();
  drawScenery();
  drawRoad();
  drawObjects();
  drawParticles();
  drawPlayer();
  ctx.restore();
}

function loop(time) {
  const dt = Math.min(0.032, (time - lastTime) / 1000 || 0);
  lastTime = time;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("resize", resize);
window.addEventListener("keydown", (event) => {
  if (controlMode !== "touch" && (event.key === "ArrowLeft" || event.key.toLowerCase() === "a")) keys.left = true;
  if (controlMode !== "touch" && (event.key === "ArrowRight" || event.key.toLowerCase() === "d")) keys.right = true;
  if (event.key.toLowerCase() === "p" && (state === "playing" || state === "paused")) {
    togglePause();
    return;
  }
  if (controlMode !== "touch" && (event.code === "Space" || event.key === "ArrowUp")) {
    event.preventDefault();
    jump();
  }
  if (controlMode !== "touch" && (event.key === "Enter" || event.code === "Space") && (state === "menu" || state === "gameover")) resetGame();
});
window.addEventListener("keyup", (event) => {
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") keys.left = false;
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") keys.right = false;
});

function bindHold(button, key) {
  const on = (event) => {
    event.preventDefault();
    if (controlMode !== "keyboard") keys[key] = true;
  };
  const off = (event) => { event.preventDefault(); keys[key] = false; };
  button.addEventListener("pointerdown", on);
  button.addEventListener("pointerup", off);
  button.addEventListener("pointerleave", off);
  button.addEventListener("pointercancel", off);
}

bindHold(document.getElementById("leftButton"), "left");
bindHold(document.getElementById("rightButton"), "right");
document.getElementById("jumpButton").addEventListener("pointerdown", (event) => {
  event.preventDefault();
  if (controlMode !== "keyboard") jump();
});

document.getElementById("startButton").addEventListener("click", resetGame);
document.getElementById("restartButton").addEventListener("click", resetGame);
ui.homeButton.addEventListener("click", goHome);
document.getElementById("pauseButton").addEventListener("click", togglePause);
document.getElementById("resumeButton").addEventListener("click", togglePause);
document.getElementById("openShopButton").addEventListener("click", openShop);
document.getElementById("gameOverShopButton").addEventListener("click", openShop);
document.getElementById("closeShopButton").addEventListener("click", closeShop);
document.getElementById("openSettingsButton").addEventListener("click", openSettings);
document.getElementById("gameOverSettingsButton").addEventListener("click", openSettings);
document.getElementById("closeSettingsButton").addEventListener("click", closeSettings);
ui.settingsButton.addEventListener("click", openSettings);
ui.soundSettingButton.addEventListener("click", () => setMuted(!muted));
for (const button of ui.controlButtons) {
  button.addEventListener("click", () => {
    controlMode = button.dataset.controlMode;
    localStorage.setItem("ahmed-snow-rider-controls", controlMode);
    updateSettingsUI();
    if (state === "playing") setTouchControlsVisible(true);
  });
}
document.getElementById("soundButton").addEventListener("click", () => {
  setMuted(!muted);
});

resize();
seedScenery();
renderShop();
updateSettingsUI();
requestAnimationFrame(loop);
