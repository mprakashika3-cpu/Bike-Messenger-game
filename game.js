(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const levelEl = document.getElementById("levelValue");
  const missionEl = document.getElementById("missionValue");
  const bagEl = document.getElementById("bagValue");
  const deliveriesEl = document.getElementById("deliveriesValue");
  const healthEl = document.getElementById("healthValue");
  const scoreEl = document.getElementById("scoreValue");
  const timeEl = document.getElementById("timeValue");
  const startMenuEl = document.getElementById("startMenu");
  const playBtn = document.getElementById("playBtn");
  const instructionsBtn = document.getElementById("instructionsBtn");
  const instructionsPanel = document.getElementById("instructionsPanel");
  const levelCompleteMenuEl = document.getElementById("levelCompleteMenu");
  const levelCompleteTitleEl = document.getElementById("levelCompleteTitle");
  const levelCompleteStatsEl = document.getElementById("levelCompleteStats");
  const nextLevelBtn = document.getElementById("nextLevelBtn");
  const gameOverMenuEl = document.getElementById("gameOverMenu");
  const gameOverTitleEl = document.getElementById("gameOverTitle");
  const gameOverStatsEl = document.getElementById("gameOverStats");
  const restartBtn = document.getElementById("restartBtn");
  const gameOverMenuBtn = document.getElementById("gameOverMenuBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const pauseMenuEl = document.getElementById("pauseMenu");
  const continueBtn = document.getElementById("continueBtn");
  const pauseRestartBtn = document.getElementById("pauseRestartBtn");
  const pauseMenuBtn = document.getElementById("pauseMenuBtn");
  const victoryMenuEl = document.getElementById("victoryMenu");
  const victoryStatsEl = document.getElementById("victoryStats");
  const playAgainBtn = document.getElementById("playAgainBtn");
  const victoryMenuBtn = document.getElementById("victoryMenuBtn");
  const muteBtn = document.getElementById("muteBtn");

  const ROAD_LEFT = 190;
  const ROAD_RIGHT = canvas.width - 190;
  const ROAD_WIDTH = ROAD_RIGHT - ROAD_LEFT;
  const SIDEWALK_WIDTH = 42;

  const keys = new Set();

  const MISSION_DESTINATIONS = [
    "Downtown Plaza",
    "Harbor Pier",
    "Tech District",
    "Central Station",
    "Market Square",
  ];

  const state = {
    started: false,
    running: false,
    score: 0,
    deliveries: 0,
    collisions: 0,
    level: 1,
    mission: {
      delivered: 0,
      target: 3,
      destination: MISSION_DESTINATIONS[0],
    },
    timeLeft: 60,
    roadOffset: 0,
    trafficTimer: 0,
    obstacleTimer: 0,
    packageTimer: 0,
    destinationTimer: 0,
    routeTimer: 0,
    switchTimer: 0,
    boostTimer: 0,
    flashTimer: 0,
    shakeTimer: 0,
    lastTimestamp: 0,
  };

  const player = {
    x: canvas.width / 2,
    y: canvas.height - 95,
    width: 34,
    height: 62,
    vx: 0,
    vy: 0,
    speed: 240,
    minSpeed: 110,
    maxSpeed: 540,
    tilt: 0,
    health: 100,
    invulnTimer: 0,
    carrying: 0,
    maxCapacity: 2,
  };

  const BUILDING_COLORS = [
    { wall: "#ff6b6b", roof: "#ee5253", trim: "#ffd166" },
    { wall: "#4ecdc4", roof: "#2bbbad", trim: "#f7fff7" },
    { wall: "#ffd166", roof: "#f4a261", trim: "#fff3b0" },
    { wall: "#a29bfe", roof: "#6c5ce7", trim: "#dfe6e9" },
    { wall: "#74b9ff", roof: "#0984e3", trim: "#dff9fb" },
  ];

  // Pre-generate repeating left & right city blocks
  const leftBuildings = [];
  const rightBuildings = [];
  const BLOCK_HEIGHT = 720;

  function initCityBlocks() {
    leftBuildings.length = 0;
    rightBuildings.length = 0;

    for (let y = 0; y < BLOCK_HEIGHT; y += 144) {
      const lc = BUILDING_COLORS[(y / 144) % BUILDING_COLORS.length];
      leftBuildings.push({
        y,
        w: 118 + ((y * 7) % 24),
        h: 124,
        palette: lc,
        hasAwning: (y / 144) % 2 === 0,
      });

      const rc = BUILDING_COLORS[((y / 144) + 2) % BUILDING_COLORS.length];
      rightBuildings.push({
        y,
        w: 118 + ((y * 11) % 24),
        h: 124,
        palette: rc,
        hasAwning: (y / 144) % 2 === 1,
      });
    }
  }

  initCityBlocks();

  const traffic = [];
  const VEHICLE_TYPES = [
    { type: "car", w: 36, h: 64, minSpd: 120, maxSpd: 190, colors: ["#ff4757", "#1e90ff", "#2ed573", "#a29bfe"] },
    { type: "taxi", w: 36, h: 64, minSpd: 150, maxSpd: 210, colors: ["#ffd32a"] },
    { type: "van", w: 40, h: 76, minSpd: 105, maxSpd: 160, colors: ["#dfe4ea", "#48dbfb"] },
    { type: "bus", w: 44, h: 112, minSpd: 85, maxSpd: 130, colors: ["#ff9f43", "#ff6b6b"] },
  ];

  function spawnTraffic() {
    const laneCount = 4;
    const laneWidth = ROAD_WIDTH / laneCount;
    const candidateLanes = [0, 1, 2, 3].sort(() => Math.random() - 0.5);

    for (const lane of candidateLanes) {
      const laneX = ROAD_LEFT + lane * laneWidth + laneWidth / 2;

      // Ensure no vehicle is too close in this lane
      const laneBlocked = traffic.some((v) => v.lane === lane && v.y < 140);
      if (laneBlocked) continue;

      // Ensure we never block all 4 lanes in the same vertical band
      const nearbyLanes = new Set(
        traffic.filter((v) => v.y < 160 && v.y > -160).map((v) => v.lane)
      );
      if (nearbyLanes.size >= 3) return;

      const spec = VEHICLE_TYPES[Math.floor(Math.random() * VEHICLE_TYPES.length)];
      const color = spec.colors[Math.floor(Math.random() * spec.colors.length)];
      const speed = spec.minSpd + Math.random() * (spec.maxSpd - spec.minSpd);

      const canChangeLane = spec.type === "car" || spec.type === "taxi";
      traffic.push({
        lane,
        x: laneX,
        targetX: laneX,
        w: spec.w,
        h: spec.h,
        type: spec.type,
        color,
        speed,
        canChangeLane,
        laneTimer: 1.4 + Math.random() * 1.6,
        signalDir: 0,
      });
      return;
    }
  }

  const obstacles = [];
  const OBSTACLE_TYPES = [
    { type: "cone", w: 24, h: 24 },
    { type: "pothole", w: 38, h: 28 },
    { type: "roadblock", w: 54, h: 24 },
    { type: "parked", w: 38, h: 66 },
  ];

  function spawnObstacle() {
    const laneCount = 4;
    const laneWidth = ROAD_WIDTH / laneCount;
    const candidateLanes = [0, 1, 2, 3].sort(() => Math.random() - 0.5);

    for (const lane of candidateLanes) {
      const spec = OBSTACLE_TYPES[Math.floor(Math.random() * OBSTACLE_TYPES.length)];
      // Keep parked vehicles on outer lanes
      if (spec.type === "parked" && lane !== 0 && lane !== 3) continue;

      const laneX = ROAD_LEFT + lane * laneWidth + laneWidth / 2;

      // Avoid overlapping traffic or other obstacles in the same lane
      const laneBusy =
        obstacles.some((o) => o.lane === lane && o.y < 150) ||
        traffic.some((v) => v.lane === lane && v.y < 150);
      if (laneBusy) continue;

      // Ensure at least one lane remains completely open in this vertical band
      const occupiedLanes = new Set([
        ...obstacles.filter((o) => o.y < 160 && o.y > -160).map((o) => o.lane),
        ...traffic.filter((v) => v.y < 160 && v.y > -160).map((v) => v.lane),
      ]);
      if (occupiedLanes.size >= 3) return;

      obstacles.push({
        lane,
        x: laneX,
        y: -spec.h - 20,
        w: spec.w,
        h: spec.h,
        type: spec.type,
      });
      return;
    }
  }

  const packages = [];
  const destinations = [];
  const routes = [];
  const switches = [];
  const effects = [];
  const particles = [];
  let audioCtx = null;
  let musicTimer = null;
  let musicStep = 0;
  const audioState = { muted: false };

  function getAudioCtx() {
    if (audioState.muted) return null;
    try {
      if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return null;
        audioCtx = new AudioContext();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playTone(freq, duration, type = "triangle", volume = 0.12, delay = 0) {
    const ctxAudio = getAudioCtx();
    if (!ctxAudio) return;
    const now = ctxAudio.currentTime + delay;
    const osc = ctxAudio.createOscillator();
    const gain = ctxAudio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctxAudio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  function playButtonSound() {
    playTone(660, 0.07, "sine", 0.1);
  }

  function playPickupSound() {
    playTone(523.25, 0.09, "triangle", 0.14, 0);
    playTone(659.25, 0.09, "triangle", 0.14, 0.07);
    playTone(783.99, 0.14, "triangle", 0.14, 0.14);
  }

  function playDeliverySound() {
    playTone(523.25, 0.08, "triangle", 0.14, 0);
    playTone(659.25, 0.08, "triangle", 0.14, 0.07);
    playTone(783.99, 0.08, "triangle", 0.14, 0.14);
    playTone(1046.5, 0.22, "triangle", 0.16, 0.21);
  }

  function playCollisionSound() {
    playTone(140, 0.18, "sawtooth", 0.16, 0);
    playTone(95, 0.22, "sawtooth", 0.14, 0.06);
  }

  function playSwitchSound() {
    playTone(440, 0.08, "square", 0.08, 0);
    playTone(880, 0.12, "square", 0.08, 0.07);
  }

  function playWinSound() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      playTone(f, 0.18, "triangle", 0.15, idx * 0.1);
    });
  }

  function playLoseSound() {
    [392, 349.23, 311.13, 261.63].forEach((f, idx) => {
      playTone(f, 0.2, "sawtooth", 0.11, idx * 0.12);
    });
  }

  function startMusic() {
    if (musicTimer) return;
    const bassNotes = [130.81, 130.81, 155.56, 174.61, 130.81, 130.81, 196.0, 174.61];
    musicTimer = setInterval(() => {
      if (!state.started || !state.running || audioState.muted) return;
      const note = bassNotes[musicStep % bassNotes.length];
      playTone(note, 0.18, "sine", 0.045, 0);
      musicStep += 1;
    }, 260);
  }

  muteBtn.addEventListener("click", () => {
    audioState.muted = !audioState.muted;
    muteBtn.textContent = audioState.muted ? "🔇 MUTED" : "🔊 ON";
    if (!audioState.muted) playButtonSound();
  });

  function spawnPackage() {
    const laneCount = 4;
    const laneWidth = ROAD_WIDTH / laneCount;
    const lane = Math.floor(Math.random() * laneCount);
    const laneX = ROAD_LEFT + lane * laneWidth + laneWidth / 2;

    const busy =
      obstacles.some((o) => o.lane === lane && o.y < 140) ||
      traffic.some((v) => v.lane === lane && v.y < 140) ||
      packages.some((p) => p.lane === lane && p.y < 140);
    if (busy) return;

    packages.push({
      lane,
      x: laneX,
      y: -30,
      w: 28,
      h: 28,
      pulse: Math.random() * Math.PI * 2,
    });
  }

  function spawnDestination() {
    const isLeft = Math.random() < 0.5;
    const x = isLeft ? ROAD_LEFT + 34 : ROAD_RIGHT - 34;
    destinations.push({
      x,
      y: -60,
      w: 52,
      h: 72,
      delivered: false,
    });
  }

  function spawnRouteChoice() {
    const laneCount = 4;
    const laneWidth = ROAD_WIDTH / laneCount;
    const fastLane = Math.floor(Math.random() * laneCount);
    const slowLane = (fastLane + 1 + Math.floor(Math.random() * 2)) % laneCount;

    routes.push({
      lane: fastLane,
      x: ROAD_LEFT + fastLane * laneWidth + laneWidth / 2,
      y: -50,
      w: laneWidth - 16,
      h: 44,
      kind: "fast",
      triggered: false,
    });

    routes.push({
      lane: slowLane,
      x: ROAD_LEFT + slowLane * laneWidth + laneWidth / 2,
      y: -50,
      w: laneWidth - 16,
      h: 44,
      kind: "slow",
      triggered: false,
    });
  }

  function spawnRoadSwitch() {
    const laneCount = 4;
    const laneWidth = ROAD_WIDTH / laneCount;
    const switchLane = Math.floor(Math.random() * laneCount);
    const barrierLane = (switchLane + 1) % laneCount;

    switches.push({
      lane: switchLane,
      x: ROAD_LEFT + switchLane * laneWidth + laneWidth / 2,
      y: -40,
      w: 36,
      h: 36,
      barrierLane,
      barrierX: ROAD_LEFT + barrierLane * laneWidth + laneWidth / 2,
      barrierY: -150,
      barrierW: laneWidth - 14,
      barrierH: 22,
      active: false,
    });
  }

  function spawnCollectEffect(x, y, text = "+150") {
    effects.push({ x, y, text, life: 0.75, maxLife: 0.75 });
  }

  function spawnParticles(x, y, color, count = 10) {
    for (let i = 0; i < count && particles.length < 60; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 60 + Math.random() * 120;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 3 + Math.random() * 3,
        color,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
      });
    }
  }

  function assignMission(level) {
    state.mission.delivered = 0;
    state.mission.target = 2 + level;
    state.mission.destination =
      MISSION_DESTINATIONS[(level - 1) % MISSION_DESTINATIONS.length];
  }

  function triggerGameOver(reason) {
    state.running = false;
    playLoseSound();
    gameOverTitleEl.textContent = reason;
    gameOverStatsEl.textContent = `Final Score: ${state.score}  |  Completed Deliveries: ${state.deliveries}`;
    gameOverMenuEl.classList.remove("hidden");
  }

  function resetLevel(level) {
    state.running = true;
    state.collisions = 0;
    state.level = level;
    state.timeLeft = 60;
    state.roadOffset = 0;
    state.trafficTimer = 0;
    state.obstacleTimer = 0;
    state.packageTimer = 0;
    state.destinationTimer = 0;
    state.routeTimer = 0;
    state.switchTimer = 0;
    state.boostTimer = 0;
    state.flashTimer = 0;
    state.shakeTimer = 0;
    traffic.length = 0;
    obstacles.length = 0;
    packages.length = 0;
    destinations.length = 0;
    routes.length = 0;
    switches.length = 0;
    effects.length = 0;
    particles.length = 0;
    player.x = canvas.width / 2;
    player.y = canvas.height - 95;
    player.vx = 0;
    player.vy = 0;
    player.speed = 240;
    player.tilt = 0;
    player.health = 100;
    player.invulnTimer = 0;
    player.carrying = 0;
    assignMission(level);
    levelCompleteMenuEl.classList.add("hidden");
    gameOverMenuEl.classList.add("hidden");
    pauseMenuEl.classList.add("hidden");
    victoryMenuEl.classList.add("hidden");
  }

  function resetGame() {
    state.score = 0;
    state.deliveries = 0;
    resetLevel(1);
  }

  function goToMainMenu() {
    playButtonSound();
    state.started = false;
    state.running = false;
    levelCompleteMenuEl.classList.add("hidden");
    gameOverMenuEl.classList.add("hidden");
    pauseMenuEl.classList.add("hidden");
    victoryMenuEl.classList.add("hidden");
    startMenuEl.classList.remove("hidden");
  }

  function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
    return (
      Math.abs(ax - bx) * 2 < aw + bw &&
      Math.abs(ay - by) * 2 < ah + bh
    );
  }

  function applyCollisionDamage(amount) {
    if (player.invulnTimer > 0) return;
    state.collisions += 1;
    player.health = Math.max(0, player.health - amount);
    state.score = Math.max(0, state.score - 50);
    player.invulnTimer = 1.2;
    player.speed = Math.max(player.minSpeed, player.speed * 0.65);
    state.flashTimer = 0.25;
    state.shakeTimer = 0.25;
    spawnCollectEffect(player.x, player.y - 20, "-50");
    spawnParticles(player.x, player.y, "#ff4757", 12);
    playCollisionSound();

    if (player.health <= 0) {
      if (player.carrying > 0) {
        state.score = Math.max(0, state.score - player.carrying * 100);
      }
      triggerGameOver("DELIVERY FAILED!");
    }
  }

  function startGame() {
    playButtonSound();
    startMusic();
    state.started = true;
    startMenuEl.classList.add("hidden");
    levelCompleteMenuEl.classList.add("hidden");
    resetGame();
  }

  nextLevelBtn.addEventListener("click", () => {
    playButtonSound();
    state.level += 1;
    state.collisions = 0;
    state.timeLeft = Math.min(99, state.timeLeft + (state.level >= 2 ? 15 : 20));
    assignMission(state.level);
    levelCompleteMenuEl.classList.add("hidden");
    state.running = true;
  });

  restartBtn.addEventListener("click", () => {
    playButtonSound();
    resetLevel(state.level);
  });

  gameOverMenuBtn.addEventListener("click", goToMainMenu);

  pauseBtn.addEventListener("click", () => {
    if (!state.started || !state.running) return;
    playButtonSound();
    state.running = false;
    pauseMenuEl.classList.remove("hidden");
  });

  continueBtn.addEventListener("click", () => {
    playButtonSound();
    pauseMenuEl.classList.add("hidden");
    state.running = true;
  });

  pauseRestartBtn.addEventListener("click", () => {
    playButtonSound();
    resetLevel(state.level);
  });

  pauseMenuBtn.addEventListener("click", goToMainMenu);

  playAgainBtn.addEventListener("click", () => {
    playButtonSound();
    resetGame();
  });

  victoryMenuBtn.addEventListener("click", goToMainMenu);

  playBtn.addEventListener("click", startGame);
  instructionsBtn.addEventListener("click", () => {
    playButtonSound();
    instructionsPanel.classList.toggle("hidden");
  });

  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      e.preventDefault();
    }
    keys.add(key);
    if (key === "r" && state.started) resetGame();
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.key.toLowerCase());
  });

  function update(dt) {
    if (!state.started) {
      // Animate city road background behind the start menu
      state.roadOffset = (state.roadOffset + 160 * dt) % BLOCK_HEIGHT;
      return;
    }
    if (!state.running) return;

    // Smooth horizontal steering with acceleration & damping
    let moveX = 0;
    if (keys.has("arrowleft") || keys.has("a")) moveX -= 1;
    if (keys.has("arrowright") || keys.has("d")) moveX += 1;

    const targetVx = moveX * 320;
    player.vx += (targetVx - player.vx) * Math.min(1, dt * 14);
    player.x += player.vx * dt;
    player.tilt += ((player.vx / 320) * 0.16 - player.tilt) * Math.min(1, dt * 12);

    const halfW = player.width / 2 + 10;
    if (player.x < ROAD_LEFT + halfW) {
      player.x = ROAD_LEFT + halfW;
      player.vx = 0;
    }
    if (player.x > ROAD_RIGHT - halfW) {
      player.x = ROAD_RIGHT - halfW;
      player.vx = 0;
    }

    // Smooth acceleration, braking & slight forward/backlean
    let targetVy = 0;
    if (keys.has("arrowup") || keys.has("w")) {
      player.speed = Math.min(player.maxSpeed, player.speed + 260 * dt);
      targetVy = -45;
    } else if (keys.has("arrowdown") || keys.has("s") || keys.has(" ")) {
      player.speed = Math.max(player.minSpeed, player.speed - 380 * dt);
      targetVy = 35;
    } else {
      const cruise = state.boostTimer > 0 ? 380 : 240;
      if (player.speed > cruise) {
        player.speed = Math.max(cruise, player.speed - 90 * dt);
      } else if (player.speed < cruise) {
        player.speed = Math.min(cruise, player.speed + 140 * dt);
      }
    }

    const baseY = canvas.height - 95;
    player.vy += ((baseY + targetVy - player.y) * 6 - player.vy) * Math.min(1, dt * 10);
    player.y += player.vy * dt;

    // Clamp player vertically within playable road area
    const minY = 70;
    const maxY = canvas.height - 45;
    if (player.y < minY) {
      player.y = minY;
      player.vy = 0;
    }
    if (player.y > maxY) {
      player.y = maxY;
      player.vy = 0;
    }

    state.roadOffset = (state.roadOffset + player.speed * dt) % BLOCK_HEIGHT;
    state.score += Math.floor((player.speed * dt) / 10);
    state.timeLeft = Math.max(0, state.timeLeft - dt);

    // Spawn & move traffic smoothly (pressure scales with level)
    const trafficInterval = Math.max(0.45, 0.9 - (state.level - 1) * 0.08);
    state.trafficTimer += dt;
    if (state.trafficTimer >= trafficInterval) {
      state.trafficTimer = 0;
      spawnTraffic();
    }

    const laneWidth = ROAD_WIDTH / 4;
    for (let i = traffic.length - 1; i >= 0; i--) {
      const v = traffic[i];
      v.y += (player.speed - v.speed) * dt;

      if (v.canChangeLane && state.level > 1 && v.y > 40 && v.y < canvas.height - 140) {
        v.laneTimer -= dt;
        if (v.laneTimer <= 0.4 && v.signalDir === 0) {
          const dir = Math.random() < 0.5 ? -1 : 1;
          const nextLane = v.lane + dir;
          if (nextLane >= 0 && nextLane < 4) {
            const clear = !traffic.some(
              (other) => other !== v && other.lane === nextLane && Math.abs(other.y - v.y) < 110
            );
            if (clear) v.signalDir = dir;
          }
        }
        if (v.laneTimer <= 0 && v.signalDir !== 0) {
          v.lane += v.signalDir;
          v.targetX = ROAD_LEFT + v.lane * laneWidth + laneWidth / 2;
          v.signalDir = 0;
          v.laneTimer = 2.2 + Math.random() * 1.5;
        }
      }

      v.x += (v.targetX - v.x) * Math.min(1, dt * 6);

      if (v.y > canvas.height + 160 || v.y < -260) {
        traffic.splice(i, 1);
      }
    }

    // Spawn & scroll stationary road obstacles (gentler in Level 1, denser in Level 2+)
    const obstacleInterval = state.level === 1 ? 2.2 : Math.max(0.95, 1.35 - (state.level - 2) * 0.15);
    state.obstacleTimer += dt;
    if (state.obstacleTimer >= obstacleInterval) {
      state.obstacleTimer = 0;
      spawnObstacle();
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.y += player.speed * dt;
      if (o.y > canvas.height + 120) {
        obstacles.splice(i, 1);
      }
    }

    // Spawn & scroll collectible delivery packages
    state.packageTimer += dt;
    if (state.packageTimer >= 1.8) {
      state.packageTimer = 0;
      spawnPackage();
    }

    for (let i = packages.length - 1; i >= 0; i--) {
      const p = packages[i];
      p.y += player.speed * dt;
      p.pulse += dt * 5;

      if (rectsOverlap(player.x, player.y, player.width, player.height, p.x, p.y, p.w, p.h)) {
        if (player.carrying >= player.maxCapacity) {
          spawnCollectEffect(p.x, p.y, "BAG FULL!");
        } else {
          player.carrying += 1;
          state.score += 100;
          spawnCollectEffect(p.x, p.y, "PICKED UP +100");
          spawnParticles(p.x, p.y, "#ffd32a", 10);
          playPickupSound();
          packages.splice(i, 1);
        }
        continue;
      }

      if (p.y > canvas.height + 80) {
        packages.splice(i, 1);
      }
    }

    // Spawn & scroll delivery destinations
    state.destinationTimer += dt;
    if (state.destinationTimer >= 3.2) {
      state.destinationTimer = 0;
      spawnDestination();
    }

    for (let i = destinations.length - 1; i >= 0; i--) {
      const d = destinations[i];
      d.y += player.speed * dt;

      if (!d.delivered && player.carrying > 0 && rectsOverlap(player.x, player.y, player.width, player.height, d.x, d.y, d.w, d.h)) {
        d.delivered = true;
        player.carrying -= 1;
        state.deliveries += 1;
        state.mission.delivered += 1;
        state.score += 300;
        spawnCollectEffect(d.x, d.y, "DELIVERED! +300");
        spawnParticles(d.x, d.y, "#2ed573", 14);
        playDeliverySound();

        if (state.mission.delivered >= state.mission.target) {
          state.score += 500;
          state.running = false;
          playWinSound();
          const accuracy = Math.max(0, Math.round(100 - state.collisions * 12));

          if (state.level >= 2) {
            victoryStatsEl.textContent = `Total Score: ${state.score}  |  Accuracy: ${accuracy}%  |  Levels: 2/2  |  Deliveries: ${state.deliveries}`;
            victoryMenuEl.classList.remove("hidden");
          } else {
            levelCompleteTitleEl.textContent = `LEVEL ${state.level} COMPLETE!`;
            levelCompleteStatsEl.textContent = `Final Score: ${state.score}  |  Delivery Accuracy: ${accuracy}%`;
            nextLevelBtn.textContent = `PROCEED TO LEVEL ${state.level + 1}`;
            levelCompleteMenuEl.classList.remove("hidden");
          }
        }
      }

      if (d.y > canvas.height + 100) {
        destinations.splice(i, 1);
      }
    }

    // Spawn & scroll route choices (more frequent in Level 2+)
    const routeInterval = state.level >= 2 ? 3.2 : 4.5;
    state.routeTimer += dt;
    if (state.routeTimer >= routeInterval) {
      state.routeTimer = 0;
      spawnRouteChoice();
    }

    if (state.boostTimer > 0) {
      state.boostTimer = Math.max(0, state.boostTimer - dt);
    }

    for (let i = routes.length - 1; i >= 0; i--) {
      const r = routes[i];
      r.y += player.speed * dt;

      if (!r.triggered && rectsOverlap(player.x, player.y, player.width, player.height, r.x, r.y, r.w, r.h)) {
        r.triggered = true;
        if (r.kind === "fast") {
          state.boostTimer = 2.5;
          player.speed = Math.min(player.maxSpeed, player.speed + 120);
          state.score += 75;
          if (state.level >= 2) {
            state.timeLeft = Math.min(99, state.timeLeft + 2);
          }
          spawnCollectEffect(r.x, r.y, state.level >= 2 ? "EXPRESS +75 +2s" : "EXPRESS +75");
          playSwitchSound();
        } else {
          player.speed = Math.max(player.minSpeed, player.speed - 70);
          spawnCollectEffect(r.x, r.y, "SLOW ROUTE");
        }
      }

      if (r.y > canvas.height + 80) {
        routes.splice(i, 1);
      }
    }

    // Level 2+ interactive road switches & movable barriers
    if (state.level >= 2) {
      state.switchTimer += dt;
      if (state.switchTimer >= 5.0) {
        state.switchTimer = 0;
        spawnRoadSwitch();
      }
    }

    for (let i = switches.length - 1; i >= 0; i--) {
      const s = switches[i];
      s.y += player.speed * dt;
      s.barrierY += player.speed * dt;

      if (!s.active && rectsOverlap(player.x, player.y, player.width, player.height, s.x, s.y, s.w, s.h)) {
        s.active = true;
        state.score += 100;
        state.boostTimer = 2.0;
        state.timeLeft = Math.min(99, state.timeLeft + 3);
        spawnCollectEffect(s.x, s.y, "ALT PATH +100 +3s");
        playSwitchSound();
      }

      if (!s.active && player.invulnTimer <= 0 && rectsOverlap(player.x, player.y, player.width - 8, player.height - 10, s.barrierX, s.barrierY, s.barrierW, s.barrierH)) {
        applyCollisionDamage(20);
      }

      if (s.barrierY > canvas.height + 100) {
        switches.splice(i, 1);
      }
    }

    for (let i = effects.length - 1; i >= 0; i--) {
      const ef = effects[i];
      ef.y -= 55 * dt;
      ef.life -= dt;
      if (ef.life <= 0) {
        effects.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        particles.splice(i, 1);
      }
    }

    if (state.timeLeft <= 0) {
      if (player.carrying > 0) {
        state.score = Math.max(0, state.score - player.carrying * 100);
      }
      triggerGameOver("TIME'S UP!");
    }

    // Cooldowns & collision detection
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (state.flashTimer > 0) state.flashTimer = Math.max(0, state.flashTimer - dt);
    if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);

    if (player.invulnTimer <= 0) {
      const pw = player.width - 8;
      const ph = player.height - 10;

      for (const v of traffic) {
        if (rectsOverlap(player.x, player.y, pw, ph, v.x, v.y, v.w - 6, v.h - 6)) {
          applyCollisionDamage(25);
          break;
        }
      }

      if (player.invulnTimer <= 0) {
        for (const o of obstacles) {
          if (rectsOverlap(player.x, player.y, pw, ph, o.x, o.y, o.w - 6, o.h - 6)) {
            const dmg = o.type === "cone" || o.type === "pothole" ? 15 : 25;
            applyCollisionDamage(dmg);
            break;
          }
        }
      }
    }

    levelEl.textContent = String(state.level);
    missionEl.textContent = `${state.mission.delivered}/${state.mission.target} → ${state.mission.destination}`;
    bagEl.textContent = `${player.carrying}/${player.maxCapacity}`;
    deliveriesEl.textContent = String(state.deliveries);
    healthEl.textContent = String(player.health);
    scoreEl.textContent = String(state.score);
    timeEl.textContent = String(Math.ceil(state.timeLeft));
  }

  function drawBackgroundAndSidewalks() {
    // Vibrant cartoon grass/plaza backdrop behind buildings
    const bgGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    bgGrad.addColorStop(0, "#7bed9f");
    bgGrad.addColorStop(1, "#2ed573");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Sidewalks
    ctx.fillStyle = "#dfe4ea";
    ctx.fillRect(ROAD_LEFT - SIDEWALK_WIDTH, 0, SIDEWALK_WIDTH, canvas.height);
    ctx.fillRect(ROAD_RIGHT, 0, SIDEWALK_WIDTH, canvas.height);

    // Sidewalk tile lines
    ctx.strokeStyle = "#a4b0be";
    ctx.lineWidth = 2;
    const tileStep = 48;
    const tileOffset = state.roadOffset % tileStep;
    for (let y = -tileStep + tileOffset; y < canvas.height; y += tileStep) {
      ctx.beginPath();
      ctx.moveTo(ROAD_LEFT - SIDEWALK_WIDTH, y);
      ctx.lineTo(ROAD_LEFT, y);
      ctx.moveTo(ROAD_RIGHT, y);
      ctx.lineTo(ROAD_RIGHT + SIDEWALK_WIDTH, y);
      ctx.stroke();
    }

    // Cartoon trees along the sidewalk
    const treeStep = 180;
    const treeOffset = state.roadOffset % treeStep;
    for (let y = -treeStep + treeOffset; y < canvas.height + 40; y += treeStep) {
      drawCartoonTree(ROAD_LEFT - 21, y);
      drawCartoonTree(ROAD_RIGHT + 21, y + 90);
    }
  }

  function drawCartoonTree(x, y) {
    // Shadow
    ctx.fillStyle = "rgba(15, 23, 42, 0.18)";
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 5, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Canopy
    ctx.fillStyle = "#20bf6b";
    ctx.strokeStyle = "#1e272e";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Highlight
    ctx.fillStyle = "#26de81";
    ctx.beginPath();
    ctx.arc(x - 4, y - 4, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRoad() {
    // Asphalt
    ctx.fillStyle = "#2f3542";
    ctx.fillRect(ROAD_LEFT, 0, ROAD_WIDTH, canvas.height);

    // Subtle road shoulder strips
    ctx.fillStyle = "#57606f";
    ctx.fillRect(ROAD_LEFT, 0, 10, canvas.height);
    ctx.fillRect(ROAD_RIGHT - 10, 0, 10, canvas.height);

    // Cartoon alternating red/white curbs
    const curbH = 36;
    const curbOffset = state.roadOffset % (curbH * 2);
    for (let y = -curbH * 2 + curbOffset; y < canvas.height; y += curbH * 2) {
      ctx.fillStyle = "#ff4757";
      ctx.fillRect(ROAD_LEFT - 7, y, 7, curbH);
      ctx.fillRect(ROAD_RIGHT, y, 7, curbH);

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(ROAD_LEFT - 7, y + curbH, 7, curbH);
      ctx.fillRect(ROAD_RIGHT, y + curbH, 7, curbH);
    }

    // Curb outlines
    ctx.strokeStyle = "#1e272e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ROAD_LEFT - 7, 0);
    ctx.lineTo(ROAD_LEFT - 7, canvas.height);
    ctx.moveTo(ROAD_RIGHT + 7, 0);
    ctx.lineTo(ROAD_RIGHT + 7, canvas.height);
    ctx.stroke();

    // 4 Traffic lanes (3 dashed dividers)
    const laneCount = 4;
    const laneWidth = ROAD_WIDTH / laneCount;
    const dashStep = 72;
    const dashOffset = state.roadOffset % dashStep;

    for (let lane = 1; lane < laneCount; lane++) {
      const x = ROAD_LEFT + lane * laneWidth;
      ctx.fillStyle = lane === 2 ? "#ffd32a" : "#f1f2f6";
      for (let y = -dashStep + dashOffset; y < canvas.height; y += dashStep) {
        ctx.fillRect(x - 3, y, 6, 36);
      }
    }

    // Periodic crosswalk stripes
    const crosswalkStep = 360;
    const crosswalkOffset = state.roadOffset % crosswalkStep;
    ctx.fillStyle = "rgba(241, 242, 246, 0.35)";
    for (let y = -crosswalkStep + crosswalkOffset; y < canvas.height; y += crosswalkStep) {
      for (let cx = ROAD_LEFT + 22; cx < ROAD_RIGHT - 22; cx += 34) {
        ctx.fillRect(cx, y, 18, 28);
      }
    }
  }

  function drawBuilding(x, y, w, h, palette, hasAwning, isLeft) {
    // Drop shadow
    ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
    ctx.fillRect(x + 6, y + 6, w, h);

    // Main building body
    ctx.fillStyle = palette.wall;
    ctx.strokeStyle = "#1e272e";
    ctx.lineWidth = 3;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    // Rooftop inset
    ctx.fillStyle = palette.roof;
    ctx.fillRect(x + 10, y + 10, w - 20, h - 20);
    ctx.strokeRect(x + 10, y + 10, w - 20, h - 20);

    // Cartoon windows
    ctx.fillStyle = "#dff9fb";
    const cols = 3;
    const rows = 2;
    const winW = 16;
    const winH = 12;
    const gapX = (w - 32 - cols * winW) / (cols - 1);
    const gapY = (h - 36 - rows * winH) / (rows - 1);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = x + 16 + c * (winW + gapX);
        const wy = y + 18 + r * (winH + gapY);
        ctx.fillRect(wx, wy, winW, winH);
        ctx.strokeRect(wx, wy, winW, winH);
      }
    }

    // Optional storefront awning facing the sidewalk
    if (hasAwning) {
      ctx.fillStyle = palette.trim;
      const awX = isLeft ? x + w - 4 : x - 8;
      ctx.fillRect(awX, y + 24, 12, h - 48);
      ctx.strokeRect(awX, y + 24, 12, h - 48);
    }
  }

  function drawBuildings() {
    for (const b of leftBuildings) {
      const y = ((b.y + state.roadOffset) % BLOCK_HEIGHT) - 144;
      drawBuilding(ROAD_LEFT - SIDEWALK_WIDTH - b.w - 8, y, b.w, b.h, b.palette, b.hasAwning, true);
    }

    for (const b of rightBuildings) {
      const y = ((b.y + state.roadOffset) % BLOCK_HEIGHT) - 144;
      drawBuilding(ROAD_RIGHT + SIDEWALK_WIDTH + 8, y, b.w, b.h, b.palette, b.hasAwning, false);
    }
  }

  function drawPlayer() {
    // Blink during invulnerability frames
    if (player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0) {
      return;
    }

    const rideBob = Math.sin(performance.now() * 0.025) * (player.speed > 320 ? 1.6 : 0.8);

    ctx.save();
    ctx.translate(player.x, player.y + rideBob);
    ctx.rotate(player.tilt);

    // Exhaust puffs when riding fast or boosting
    if (player.speed > 260) {
      const puffAlpha = Math.min(0.45, (player.speed - 260) / 400);
      ctx.fillStyle = state.boostTimer > 0 ? `rgba(46, 213, 115, ${puffAlpha})` : `rgba(226, 232, 240, ${puffAlpha})`;
      const puffY = 32 + (Math.sin(performance.now() * 0.04) * 4);
      ctx.beginPath();
      ctx.arc(-4, puffY, 4, 0, Math.PI * 2);
      ctx.arc(3, puffY + 6, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle visibility glow + drop shadow on asphalt
    ctx.fillStyle = "rgba(0, 210, 211, 0.18)";
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 38, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
    ctx.beginPath();
    ctx.ellipse(5, 6, 15, 30, 0, 0, Math.PI * 2);
    ctx.fill();

    // Headlight beam
    const beamGrad = ctx.createLinearGradient(0, -28, 0, -78);
    beamGrad.addColorStop(0, "rgba(255, 243, 176, 0.45)");
    beamGrad.addColorStop(1, "rgba(255, 243, 176, 0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(-6, -28);
    ctx.lineTo(6, -28);
    ctx.lineTo(22, -78);
    ctx.lineTo(-22, -78);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#1e272e";
    ctx.lineWidth = 2.5;

    // Rear & front tires
    ctx.fillStyle = "#1e272e";
    ctx.fillRect(-6, -30, 12, 16);
    ctx.fillRect(-6, 14, 12, 16);

    // Delivery motorcycle body
    ctx.fillStyle = "#00d2d3";
    ctx.fillRect(-7, -20, 14, 38);
    ctx.strokeRect(-7, -20, 14, 38);

    // Front fairing & headlight
    ctx.fillStyle = "#ffd32a";
    ctx.fillRect(-5, -24, 10, 8);
    ctx.strokeRect(-5, -24, 10, 8);

    // Handlebars
    ctx.fillStyle = "#f1f2f6";
    ctx.fillRect(-16, -15, 32, 5);
    ctx.strokeRect(-16, -15, 32, 5);

    // Insulated delivery box on rear rack
    ctx.fillStyle = "#ff6b6b";
    ctx.fillRect(-11, 2, 22, 18);
    ctx.strokeRect(-11, 2, 22, 18);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(-5, 7, 10, 6);

    // Visual carried packages indicator on rear rack
    if (player.carrying > 0) {
      ctx.fillStyle = "#ffd32a";
      ctx.fillRect(-8, 4, 7, 7);
      ctx.strokeRect(-8, 4, 7, 7);
      if (player.carrying > 1) {
        ctx.fillRect(1, 4, 7, 7);
        ctx.strokeRect(1, 4, 7, 7);
      }
    }

    // Rider jacket & shoulders
    ctx.fillStyle = "#ff9f43";
    ctx.fillRect(-11, -10, 22, 12);
    ctx.strokeRect(-11, -10, 22, 12);

    // Rider helmet
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(0, -8, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Helmet visor
    ctx.fillStyle = "#1e272e";
    ctx.beginPath();
    ctx.arc(0, -11, 5.5, Math.PI, 0);
    ctx.fill();

    ctx.restore();
  }

  function drawOverlay() {
    if (
      !state.started ||
      state.running ||
      !levelCompleteMenuEl.classList.contains("hidden") ||
      !pauseMenuEl.classList.contains("hidden") ||
      !gameOverMenuEl.classList.contains("hidden") ||
      !victoryMenuEl.classList.contains("hidden")
    ) {
      return;
    }

    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = player.health <= 0 ? "#ff4757" : "#ffd32a";
    ctx.textAlign = "center";
    ctx.font = "bold 38px system-ui, sans-serif";
    ctx.fillText(
      player.health <= 0 ? "DELIVERY FAILED!" : "SHIFT COMPLETE!",
      canvas.width / 2,
      canvas.height / 2 - 20
    );

    ctx.fillStyle = "#ffffff";
    ctx.font = "600 22px system-ui, sans-serif";
    ctx.fillText(`Final Score: ${state.score}`, canvas.width / 2, canvas.height / 2 + 18);

    ctx.fillStyle = "#a4b0be";
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText("Press R to start a new run", canvas.width / 2, canvas.height / 2 + 54);
  }

  function drawSpeedLines() {
    if (player.speed < 300) return;
    const intensity = (player.speed - 300) / (player.maxSpeed - 300);
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.15 + intensity * 0.25})`;
    ctx.lineWidth = 2;
    const step = 90;
    const offset = (state.roadOffset * 1.6) % step;
    for (let y = -step + offset; y < canvas.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(ROAD_LEFT + 14, y);
      ctx.lineTo(ROAD_LEFT + 14, y + 26);
      ctx.moveTo(ROAD_RIGHT - 14, y + 40);
      ctx.lineTo(ROAD_RIGHT - 14, y + 66);
      ctx.stroke();
    }
  }

  function drawTraffic() {
    for (const v of traffic) {
      ctx.save();
      ctx.translate(v.x, v.y);

      // Shadow
      ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
      ctx.fillRect(-v.w / 2 + 4, -v.h / 2 + 5, v.w, v.h);

      // Vehicle body
      ctx.fillStyle = v.color;
      ctx.strokeStyle = "#1e272e";
      ctx.lineWidth = 2.5;
      ctx.fillRect(-v.w / 2, -v.h / 2, v.w, v.h);
      ctx.strokeRect(-v.w / 2, -v.h / 2, v.w, v.h);

      // Windshield
      ctx.fillStyle = "#dff9fb";
      ctx.fillRect(-v.w / 2 + 5, -v.h / 2 + 10, v.w - 10, 14);
      ctx.strokeRect(-v.w / 2 + 5, -v.h / 2 + 10, v.w - 10, 14);

      if (v.type === "taxi") {
        ctx.fillStyle = "#1e272e";
        ctx.fillRect(-8, -4, 16, 8);
      } else if (v.type === "bus") {
        // Bus roof vents
        ctx.fillStyle = "#f1f2f6";
        ctx.fillRect(-10, -14, 20, 14);
        ctx.strokeRect(-10, -14, 20, 14);
        ctx.fillRect(-10, 16, 20, 14);
        ctx.strokeRect(-10, 16, 20, 14);
      }

      // Tail lights
      ctx.fillStyle = "#ff4757";
      ctx.fillRect(-v.w / 2 + 4, v.h / 2 - 5, 8, 4);
      ctx.fillRect(v.w / 2 - 12, v.h / 2 - 5, 8, 4);

      // Turn signal indicator before lane change
      if (v.signalDir !== 0 && Math.floor(performance.now() / 120) % 2 === 0) {
        ctx.fillStyle = "#ffa502";
        const sx = v.signalDir < 0 ? -v.w / 2 - 2 : v.w / 2 - 4;
        ctx.fillRect(sx, v.h / 2 - 10, 6, 6);
      }

      ctx.restore();
    }
  }

  function drawObstacles() {
    for (const o of obstacles) {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.strokeStyle = "#1e272e";
      ctx.lineWidth = 2.5;

      if (o.type === "cone") {
        ctx.fillStyle = "#ff6b6b";
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.lineTo(11, 10);
        ctx.lineTo(-11, 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-5, -2, 10, 4);
      } else if (o.type === "pothole") {
        ctx.fillStyle = "#1e272e";
        ctx.beginPath();
        ctx.ellipse(0, 0, o.w / 2, o.h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#57606f";
        ctx.stroke();
      } else if (o.type === "roadblock") {
        ctx.fillStyle = "#ffd32a";
        ctx.fillRect(-o.w / 2, -o.h / 2, o.w, o.h);
        ctx.strokeRect(-o.w / 2, -o.h / 2, o.w, o.h);

        ctx.fillStyle = "#1e272e";
        for (let sx = -o.w / 2 + 6; sx < o.w / 2 - 6; sx += 16) {
          ctx.fillRect(sx, -o.h / 2 + 2, 8, o.h - 4);
        }
      } else if (o.type === "parked") {
        ctx.fillStyle = "#57606f";
        ctx.fillRect(-o.w / 2, -o.h / 2, o.w, o.h);
        ctx.strokeRect(-o.w / 2, -o.h / 2, o.w, o.h);

        ctx.fillStyle = "#a4b0be";
        ctx.fillRect(-o.w / 2 + 5, -o.h / 2 + 10, o.w - 10, 14);
        ctx.strokeRect(-o.w / 2 + 5, -o.h / 2 + 10, o.w - 10, 14);
      }

      ctx.restore();
    }
  }

  function drawPackages() {
    for (const p of packages) {
      const scale = 1 + Math.sin(p.pulse) * 0.08;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(scale, scale);

      // Glow ring
      ctx.fillStyle = "rgba(255, 211, 42, 0.28)";
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();

      // Package box
      ctx.fillStyle = "#ff9f43";
      ctx.strokeStyle = "#1e272e";
      ctx.lineWidth = 2.5;
      ctx.fillRect(-13, -13, 26, 26);
      ctx.strokeRect(-13, -13, 26, 26);

      // Tape stripe
      ctx.fillStyle = "#ffd32a";
      ctx.fillRect(-4, -13, 8, 26);
      ctx.strokeRect(-4, -13, 8, 26);

      ctx.restore();
    }
  }

  function drawRoutes() {
    for (const r of routes) {
      ctx.save();
      ctx.translate(r.x, r.y);

      const isFast = r.kind === "fast";
      ctx.fillStyle = isFast ? "rgba(46, 213, 115, 0.32)" : "rgba(255, 165, 2, 0.28)";
      ctx.strokeStyle = isFast ? "#2ed573" : "#ffa502";
      ctx.lineWidth = 2.5;
      ctx.fillRect(-r.w / 2, -r.h / 2, r.w, r.h);
      ctx.strokeRect(-r.w / 2, -r.h / 2, r.w, r.h);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(isFast ? "EXPRESS ▲▲" : "SLOW ZONE", 0, 4);

      ctx.restore();
    }
  }

  function drawSwitches() {
    for (const s of switches) {
      // Switch pad
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.fillStyle = s.active ? "#2ed573" : "#00d2d3";
      ctx.strokeStyle = "#1e272e";
      ctx.lineWidth = 2.5;
      ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
      ctx.strokeRect(-s.w / 2, -s.h / 2, s.w, s.h);

      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(s.active ? "OPEN" : "SWITCH", 0, 4);
      ctx.restore();

      // Paired movable barrier / traffic gate
      ctx.save();
      ctx.translate(s.barrierX, s.barrierY);
      ctx.fillStyle = s.active ? "rgba(46, 213, 115, 0.22)" : "#ff4757";
      ctx.strokeStyle = s.active ? "#2ed573" : "#1e272e";
      ctx.lineWidth = 2.5;
      ctx.fillRect(-s.barrierW / 2, -s.barrierH / 2, s.barrierW, s.barrierH);
      ctx.strokeRect(-s.barrierW / 2, -s.barrierH / 2, s.barrierW, s.barrierH);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(s.active ? "ALT PATH" : "GATE CLOSED", 0, 4);
      ctx.restore();
    }
  }

  function drawDestinations() {
    for (const d of destinations) {
      ctx.save();
      ctx.translate(d.x, d.y);

      ctx.fillStyle = d.delivered
        ? "rgba(46, 213, 115, 0.2)"
        : "rgba(46, 213, 115, 0.35)";
      ctx.strokeStyle = d.delivered ? "#7bed9f" : "#2ed573";
      ctx.lineWidth = 3;
      ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
      ctx.strokeRect(-d.w / 2, -d.h / 2, d.w, d.h);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(d.delivered ? "DONE" : "DROP", 0, -4);
      ctx.fillText(d.delivered ? "✓" : "ZONE", 0, 12);

      ctx.restore();
    }
  }

  function drawParticles() {
    for (const pt of particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = "#1e272e";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEffects() {
    for (const ef of effects) {
      const alpha = Math.max(0, ef.life / ef.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "bold 20px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "#1e272e";
      ctx.lineWidth = 4;
      ctx.strokeText(ef.text, ef.x, ef.y);
      ctx.fillStyle = "#2ed573";
      ctx.fillText(ef.text, ef.x, ef.y);
      ctx.restore();
    }
  }

  function drawEnvironmentEffect() {
    if (state.level < 2) return;

    // Night / dusk rush-hour tint
    ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle animated rain streaks
    ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
    ctx.lineWidth = 1.5;
    const t = performance.now() * 0.35;
    for (let i = 0; i < 28; i++) {
      const rx = ((i * 97 + t * 0.4) % canvas.width);
      const ry = ((i * 61 + t * 1.6) % canvas.height);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 14);
      ctx.stroke();
    }
  }

  function drawGuideBanner() {
    if (!state.started || !state.running || state.level !== 1) return;

    let msg = "STEP 1: Steer with Arrow Keys / WASD & collect an orange PACKAGE";
    if (player.carrying > 0) {
      msg = "STEP 2: Ride into a green DROP ZONE on the road edge to deliver!";
    } else if (state.mission.delivered > 0) {
      msg = "NICE! Use green EXPRESS lanes for boosts & dodge traffic!";
    }

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    const bw = 560;
    const bx = (canvas.width - bw) / 2;
    ctx.fillRect(bx, 12, bw, 32);
    ctx.strokeRect(bx, 12, bw, 32);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(msg, canvas.width / 2, 33);
    ctx.restore();
  }

  function render() {
    ctx.save();
    if (state.shakeTimer > 0) {
      const mag = (state.shakeTimer / 0.25) * 6;
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    drawBackgroundAndSidewalks();
    drawRoad();
    drawRoutes();
    drawSwitches();
    drawDestinations();
    drawSpeedLines();
    drawObstacles();
    drawPackages();
    drawTraffic();
    drawBuildings();
    drawPlayer();
    drawEnvironmentEffect();
    drawParticles();
    drawEffects();
    drawGuideBanner();

    if (state.flashTimer > 0) {
      ctx.fillStyle = `rgba(255, 71, 87, ${(state.flashTimer / 0.25) * 0.35})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.restore();

    drawOverlay();
  }

  function loop(timestamp) {
    if (!state.lastTimestamp) state.lastTimestamp = timestamp;
    const dt = Math.min(0.05, (timestamp - state.lastTimestamp) / 1000);
    state.lastTimestamp = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
