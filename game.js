const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const ui = {
  hud: document.getElementById("hud"),
  distance: document.getElementById("distance"),
  score: document.getElementById("score"),
  startScreen: document.getElementById("startScreen"),
  gameOverScreen: document.getElementById("gameOverScreen"),
  finalDistance: document.getElementById("finalDistance"),
  finalScore: document.getElementById("finalScore"),
  touchControls: document.getElementById("touchControls"),
  soundIcon: document.getElementById("soundIcon")
};

let width = 0;
let height = 0;
let dpr = 1;
let state = "menu";
let lastTime = 0;
let distance = 0;
let score = 0;
let speed = 420;
let roadScroll = 0;
let shake = 0;
let muted = false;

const player = { x: 0, vx: 0, y: 0, jump: 0, vy: 0 };
const keys = { left: false, right: false };
const objects = [];
const particles = [];

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function roadAt(t) {
  return width / 2 + Math.sin(t * 0.0018) * width * 0.035 + Math.sin(t * 0.0051) * width * 0.018;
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
  if (p < 0.16) type = "coin";
  else if (p < 0.31) type = "rock";
  else if (p < 0.39) type = "gate";

  const center = roadAt(roadScroll);
  const spread = trackWidthAt(y) * 0.38;
  const lane = (Math.random() - 0.5) * 2;

  objects.push({
    type,
    y,
    x: center + lane * spread,
    z: 0,
    spin: Math.random() * Math.PI * 2,
    hit: false
  });
}

function resetGame() {
  distance = 0;
  score = 0;
  speed = 420;
  roadScroll = 0;
  shake = 0;
  player.x = 0;
  player.vx = 0;
  player.jump = 0;
  player.vy = 0;
  objects.length = 0;
  particles.length = 0;
  state = "playing";
  ui.startScreen.classList.add("hidden");
  ui.gameOverScreen.classList.add("hidden");
  ui.hud.classList.add("visible");
  ui.touchControls.classList.add("visible");
  lastTime = performance.now();
}

function endGame() {
  if (state !== "playing") return;
  state = "gameover";
  shake = 16;
  ui.finalDistance.textContent = `${Math.floor(distance)} m`;
  ui.finalScore.textContent = Math.floor(score).toLocaleString();
  ui.touchControls.classList.remove("visible");
  setTimeout(() => ui.gameOverScreen.classList.remove("hidden"), 450);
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
  roadScroll += speed * dt;
  distance += speed * dt * 0.018;
  score += speed * dt * 0.016;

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

  if (Math.random() < dt * 14) {
    particles.push({
      x: width / 2 + player.x + (Math.random() - 0.5) * 38,
      y: height * 0.79,
      vx: (Math.random() - 0.5) * 80,
      vy: 80 + Math.random() * 90,
      life: 0.35 + Math.random() * 0.25,
      size: 2 + Math.random() * 4
    });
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
    o.z += dt * speed / 1050;
    o.spin += dt * 2;

    if (o.z > 1.08) {
      objects.splice(i, 1);
      continue;
    }

    if (!o.hit && o.z > 0.82 && o.z < 0.93) {
      const screenX = width / 2 + player.x;
      const dx = o.x - screenX;
      if (Math.abs(dx) < (o.type === "gate" ? 90 : 48)) {
        if (o.type === "coin") {
          o.hit = true;
          score += 250;
          beep(880, 0.08, 0.025);
          objects.splice(i, 1);
        } else if (o.type === "gate") {
          if (player.jump < 72) endGame();
        } else if (player.jump < 35) {
          endGame();
        }
      }
    }
  }

  ui.distance.textContent = Math.floor(distance);
  ui.score.textContent = Math.floor(score).toLocaleString();
}

function drawSky() {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#70bfe4");
  gradient.addColorStop(0.44, "#d9f4fb");
  gradient.addColorStop(1, "#eef9fc");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "rgba(255,255,255,.76)";
  ctx.beginPath();
  ctx.arc(width * 0.78, height * 0.12, Math.max(30, width * 0.045), 0, Math.PI * 2);
  ctx.fill();

  drawMountain(width * 0.08, height * 0.31, width * 0.38, 0.75);
  drawMountain(width * 0.62, height * 0.34, width * 0.48, 0.62);

  ctx.fillStyle = "rgba(255,255,255,.75)";
  for (let i = 0; i < 12; i++) {
    const x = ((i * 137 + 40) % (width + 100)) - 50;
    const y = 20 + (i * 53) % Math.max(100, height * 0.28);
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawMountain(x, baseY, mountainWidth, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#90c3d7";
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

function project(z) {
  const horizon = height * 0.19;
  const p = z * z;
  const y = horizon + p * (height - horizon);
  return { y, p };
}

function drawRoad() {
  const horizon = height * 0.19;
  ctx.beginPath();
  ctx.moveTo(width / 2 - trackWidthAt(horizon) / 2, horizon);
  ctx.lineTo(width / 2 + trackWidthAt(horizon) / 2, horizon);
  ctx.lineTo(width / 2 + trackWidthAt(height) / 2, height);
  ctx.lineTo(width / 2 - trackWidthAt(height) / 2, height);
  ctx.closePath();
  ctx.fillStyle = "#edf7f7";
  ctx.fill();

  ctx.strokeStyle = "rgba(113,181,205,.22)";
  ctx.lineWidth = 2;
  for (let z = 0; z < 1.05; z += 0.05) {
    const { y } = project((z + (roadScroll * 0.0004) % 0.05));
    ctx.beginPath();
    ctx.moveTo(width / 2 - trackWidthAt(y) / 2, y);
    ctx.lineTo(width / 2 + trackWidthAt(y) / 2, y);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(94,151,173,.12)";
  for (let i = 0; i < 20; i++) {
    const z = ((i / 20 + roadScroll * 0.00014) % 1);
    const { y, p } = project(z);
    const center = roadAt(roadScroll + z * 600);
    const offset = (i % 2 ? 1 : -1) * trackWidthAt(y) * (0.42 + (i % 3) * 0.08);
    ctx.beginPath();
    ctx.arc(center + offset, y, 1 + p * 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(o) {
  const { y, p } = project(o.z);
  const scale = 0.1 + p * 1.15;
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
  const scale = 0.12 + p * 0.9;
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

function drawObjects() {
  const sorted = [...objects].sort((a, b) => a.z - b.z);
  for (const o of sorted) {
    if (o.type === "tree") drawTree(o);
    else if (o.type === "rock") drawRock(o);
    else if (o.type === "gate") drawGate(o);
    else drawCoin(o);
  }
}

function drawPlayer() {
  const baseY = height * 0.79 - player.jump;
  const x = width / 2 + player.x;
  ctx.save();
  ctx.translate(x, baseY);

  ctx.fillStyle = "rgba(44,112,139,.16)";
  ctx.beginPath();
  ctx.ellipse(0, 55 - player.jump * 0.15, 54 - player.jump * 0.08, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(player.vx * 0.00045);
  ctx.fillStyle = "#d33d45";
  ctx.beginPath();
  ctx.moveTo(-52, 34);
  ctx.quadraticCurveTo(-35, 54, 0, 54);
  ctx.quadraticCurveTo(42, 54, 54, 34);
  ctx.lineTo(32, 24);
  ctx.quadraticCurveTo(0, 34, -32, 24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f0fbfc";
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
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") keys.left = true;
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") keys.right = true;
  if (event.code === "Space" || event.key === "ArrowUp") {
    event.preventDefault();
    jump();
  }
  if ((event.key === "Enter" || event.code === "Space") && state !== "playing") resetGame();
});
window.addEventListener("keyup", (event) => {
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") keys.left = false;
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") keys.right = false;
});

function bindHold(button, key) {
  const on = (event) => { event.preventDefault(); keys[key] = true; };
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
  jump();
});

document.getElementById("startButton").addEventListener("click", resetGame);
document.getElementById("restartButton").addEventListener("click", resetGame);
document.getElementById("soundButton").addEventListener("click", () => {
  muted = !muted;
  ui.soundIcon.textContent = muted ? "×" : "♪";
});

resize();
requestAnimationFrame(loop);
