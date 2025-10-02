const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const missesEl = document.getElementById("misses");
const timeEl = document.getElementById("time");
const reactionEl = document.getElementById("reaction");
const bestEl = document.getElementById("best");

const startBtn = document.getElementById("start");
const restartBtn = document.getElementById("restart");
const resultDialog = document.getElementById("result");
const finalScoreEl = document.getElementById("final-score");
const finalMissesEl = document.getElementById("final-misses");
const finalReactionEl = document.getElementById("final-reaction");

const GAME_DURATION = 30_000;
const FIREWORK_COLORS = ["#ff7b00", "#ffe066", "#ff1b6b", "#7bcfff", "#74f2ce", "#ff9de2"];

let running = false;
let fireworks = [];
let sparks = [];
let startTime = 0;
let lastSpawn = 0;
let score = 0;
let misses = 0;
let reactionTimes = [];
let animationId = null;
let bestScore = Number.parseInt(localStorage.getItem("cracker-best") || "0", 10);
bestEl.textContent = bestScore;

const stageRect = () => canvas.getBoundingClientRect();

function resetGame() {
  running = false;
  fireworks = [];
  sparks = [];
  startTime = 0;
  lastSpawn = 0;
  score = 0;
  misses = 0;
  reactionTimes = [];
  updateHud(0);
  cancelAnimationFrame(animationId);
}

function startGame() {
  resetGame();
  running = true;
  startTime = performance.now();
  lastSpawn = startTime;
  animationId = requestAnimationFrame(loop);
}

function endGame() {
  running = false;
  cancelAnimationFrame(animationId);
  finalScoreEl.textContent = score;
  finalMissesEl.textContent = misses;
  finalReactionEl.textContent = formatAverageReaction();
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem("cracker-best", String(bestScore));
    bestEl.textContent = bestScore;
  }
  if (typeof resultDialog.showModal === "function") {
    resultDialog.showModal();
  }
}

function spawnFirework(timestamp) {
  const margin = 40;
  const x = Math.random() * (canvas.width - margin * 2) + margin;
  const y = Math.random() * (canvas.height - margin * 2) + margin;
  const lifetime = 1_600 - Math.min(900, (timestamp - startTime) * 0.3);
  const radius = Math.random() * 22 + 28;
  fireworks.push({
    x,
    y,
    radius,
    born: timestamp,
    lifetime,
    color: FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)],
    pulse: Math.random() * Math.PI * 2,
  });
}

function spawnSparks(firework) {
  const particleCount = 16;
  for (let i = 0; i < particleCount; i += 1) {
    const angle = (Math.PI * 2 * i) / particleCount;
    const speed = 1.5 + Math.random() * 2.2;
    sparks.push({
      x: firework.x,
      y: firework.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 420 + Math.random() * 200,
      age: 0,
      color: firework.color,
    });
  }
}

function handleClick(event) {
  if (!running) return;
  const rect = stageRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = (event.clientX - rect.left) * scaleX;
  const y = (event.clientY - rect.top) * scaleY;

  for (let i = fireworks.length - 1; i >= 0; i -= 1) {
    const fw = fireworks[i];
    const distance = Math.hypot(fw.x - x, fw.y - y);
    if (distance <= fw.radius) {
      fireworks.splice(i, 1);
      const reaction = performance.now() - fw.born;
      reactionTimes.push(reaction);
      score += Math.max(10, Math.round((fw.lifetime - reaction) * 0.1 + 80));
      spawnSparks(fw);
      return;
    }
  }
}

function updateHud(remaining) {
  scoreEl.textContent = score;
  missesEl.textContent = misses;
  timeEl.textContent = (remaining / 1000).toFixed(1);
  reactionEl.textContent = formatAverageReaction();
}

function formatAverageReaction() {
  if (!reactionTimes.length) return "0";
  const average = reactionTimes.reduce((sum, t) => sum + t, 0) / reactionTimes.length;
  return Math.round(average).toLocaleString();
}

function drawBackground() {
  const gradient = ctx.createRadialGradient(
    canvas.width / 2,
    canvas.height * 0.3,
    80,
    canvas.width / 2,
    canvas.height / 2,
    canvas.width * 0.7
  );
  gradient.addColorStop(0, "rgba(24, 44, 89, 0.85)");
  gradient.addColorStop(1, "rgba(6, 9, 20, 1)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
  for (let i = 0; i < 60; i += 1) {
    const size = Math.random() * 2;
    ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height * 0.4, size, size);
  }
}

function drawFireworks(timestamp) {
  ctx.save();
  fireworks.forEach((fw) => {
    const age = timestamp - fw.born;
    const progress = age / fw.lifetime;
    const pulse = Math.sin(fw.pulse + progress * Math.PI * 4) * 6;
    const radius = fw.radius + pulse;
    const alpha = 1 - progress * 0.7;

    const glow = ctx.createRadialGradient(fw.x, fw.y, radius * 0.2, fw.x, fw.y, radius);
    glow.addColorStop(0, "rgba(255, 255, 255, 0.9)");
    glow.addColorStop(0.3, `${fw.color}dd`);
    glow.addColorStop(1, `${fw.color}00`);

    ctx.beginPath();
    ctx.fillStyle = glow;
    ctx.arc(fw.x, fw.y, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 2;
    ctx.arc(fw.x, fw.y, radius * 0.65, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();
}

function drawSparks(delta) {
  for (let i = sparks.length - 1; i >= 0; i -= 1) {
    const spark = sparks[i];
    spark.age += delta;
    if (spark.age >= spark.life) {
      sparks.splice(i, 1);
      continue;
    }
    spark.x += spark.vx * (delta / 16);
    spark.y += spark.vy * (delta / 16);
    spark.vy += 0.012 * delta;

    const lifeRatio = 1 - spark.age / spark.life;
    ctx.fillStyle = `${spark.color}${Math.floor(lifeRatio * 255)
      .toString(16)
      .padStart(2, "0")}`;
    ctx.beginPath();
    ctx.arc(spark.x, spark.y, 3 * lifeRatio + 1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function loop(timestamp) {
  if (!running) return;
  const elapsed = timestamp - startTime;
  const remaining = Math.max(0, GAME_DURATION - elapsed);

  if (timestamp - lastSpawn > Math.max(420, 940 - elapsed * 0.25)) {
    spawnFirework(timestamp);
    lastSpawn = timestamp;
  }

  drawBackground();

  const delta = timestamp - (loop.prevTimestamp || timestamp);
  loop.prevTimestamp = timestamp;

  for (let i = fireworks.length - 1; i >= 0; i -= 1) {
    const fw = fireworks[i];
    if (timestamp - fw.born > fw.lifetime) {
      fireworks.splice(i, 1);
      misses += 1;
      continue;
    }
  }

  drawFireworks(timestamp);
  drawSparks(delta);

  updateHud(remaining);

  if (remaining <= 0) {
    endGame();
    return;
  }

  animationId = requestAnimationFrame(loop);
}

canvas.addEventListener("click", handleClick);
startBtn.addEventListener("click", () => {
  resultDialog.close?.();
  startGame();
});
restartBtn.addEventListener("click", () => {
  resultDialog.close();
  startGame();
});

updateHud(GAME_DURATION);
