(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("scoreValue");
  const speedEl = document.getElementById("speedValue");
  const timeEl = document.getElementById("timeValue");

  const ROAD_LEFT = 150;
  const ROAD_RIGHT = canvas.width - 150;
  const ROAD_WIDTH = ROAD_RIGHT - ROAD_LEFT;

  const keys = new Set();

  const state = {
    running: true,
    score: 0,
    timeLeft: 60,
    roadOffset: 0,
    lastTimestamp: 0,
  };

  const player = {
    x: canvas.width / 2,
    y: canvas.height - 110,
    width: 28,
    height: 52,
    vx: 0,
    speed: 220, // pixels per second (scroll speed)
    minSpeed: 100,
    maxSpeed: 520,
  };

  function resetGame() {
    state.running = true;
    state.score = 0;
    state.timeLeft = 60;
    state.roadOffset = 0;
    player.x = canvas.width / 2;
    player.y = canvas.height - 110;
    player.vx = 0;
    player.speed = 220;
  }

  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    keys.add(key);

    if (key === "r") {
      resetGame();
    }
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.key.toLowerCase());
  });

  function update(dt) {
    if (!state.running) return;

    // Horizontal steering
    const steerSpeed = 280;
    let moveX = 0;
    if (keys.has("arrowleft") || keys.has("a")) moveX -= 1;
    if (keys.has("arrowright") || keys.has("d")) moveX += 1;
    player.x += moveX * steerSpeed * dt;

    // Clamp player to road bounds
    const halfW = player.width / 2 + 8;
    if (player.x < ROAD_LEFT + halfW) player.x = ROAD_LEFT + halfW;
    if (player.x > ROAD_RIGHT - halfW) player.x = ROAD_RIGHT - halfW;

    // Acceleration & braking
    if (keys.has("arrowup") || keys.has("w")) {
      player.speed = Math.min(player.maxSpeed, player.speed + 240 * dt);
    } else if (keys.has("arrowdown") || keys.has("s") || keys.has(" ")) {
      player.speed = Math.max(player.minSpeed, player.speed - 360 * dt);
    } else {
      // Gentle coasting toward cruising speed
      const cruise = 220;
      if (player.speed > cruise) {
        player.speed = Math.max(cruise, player.speed - 80 * dt);
      } else if (player.speed < cruise) {
        player.speed = Math.min(cruise, player.speed + 80 * dt);
      }
    }

    // Scroll road & update score/timer
    state.roadOffset = (state.roadOffset + player.speed * dt) % 80;
    state.score += Math.floor((player.speed * dt) / 10);
    state.timeLeft = Math.max(0, state.timeLeft - dt);

    if (state.timeLeft <= 0) {
      state.running = false;
    }

    // Update HUD
    scoreEl.textContent = String(state.score);
    speedEl.textContent = String(Math.round(player.speed / 8));
    timeEl.textContent = String(Math.ceil(state.timeLeft));
  }

  function drawRoad() {
    // Sidewalks / grass
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Asphalt
    ctx.fillStyle = "#334155";
    ctx.fillRect(ROAD_LEFT, 0, ROAD_WIDTH, canvas.height);

    // Road curbs
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(ROAD_LEFT - 6, 0, 6, canvas.height);
    ctx.fillRect(ROAD_RIGHT, 0, 6, canvas.height);

    // Dashed lane dividers
    ctx.fillStyle = "#e2e8f0";
    const laneCount = 3;
    const laneWidth = ROAD_WIDTH / laneCount;
    for (let lane = 1; lane < laneCount; lane++) {
      const x = ROAD_LEFT + lane * laneWidth - 3;
      for (let y = -80 + state.roadOffset; y < canvas.height; y += 80) {
        ctx.fillRect(x, y, 6, 42);
      }
    }
  }

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);

    // Rear & front wheels
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-4, -26, 8, 14);
    ctx.fillRect(-4, 12, 8, 14);

    // Bike frame
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(-5, -18, 10, 36);

    // Handlebars
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(-13, -14, 26, 4);

    // Messenger backpack & rider helmet
    ctx.fillStyle = "#f97316";
    ctx.fillRect(-9, -4, 18, 14);

    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(0, -6, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawOverlay() {
    if (state.running) return;

    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#f8fafc";
    ctx.textAlign = "center";
    ctx.font = "bold 36px system-ui, sans-serif";
    ctx.fillText("SHIFT COMPLETE", canvas.width / 2, canvas.height / 2 - 20);

    ctx.fillStyle = "#38bdf8";
    ctx.font = "600 20px system-ui, sans-serif";
    ctx.fillText(`Final Score: ${state.score}`, canvas.width / 2, canvas.height / 2 + 18);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText("Press R to start a new run", canvas.width / 2, canvas.height / 2 + 52);
  }

  function render() {
    drawRoad();
    drawPlayer();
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
