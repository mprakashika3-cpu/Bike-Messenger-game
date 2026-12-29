(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("scoreValue");
  const speedEl = document.getElementById("speedValue");
  const timeEl = document.getElementById("timeValue");

  const ROAD_LEFT = 190;
  const ROAD_RIGHT = canvas.width - 190;
  const ROAD_WIDTH = ROAD_RIGHT - ROAD_LEFT;
  const SIDEWALK_WIDTH = 42;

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
    y: canvas.height - 105,
    width: 30,
    height: 56,
    speed: 240,
    minSpeed: 110,
    maxSpeed: 540,
    tilt: 0,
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

  function resetGame() {
    state.running = true;
    state.score = 0;
    state.timeLeft = 60;
    state.roadOffset = 0;
    player.x = canvas.width / 2;
    player.y = canvas.height - 105;
    player.speed = 240;
    player.tilt = 0;
  }

  window.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    keys.add(key);
    if (key === "r") resetGame();
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.key.toLowerCase());
  });

  function update(dt) {
    if (!state.running) return;

    const steerSpeed = 300;
    let moveX = 0;
    if (keys.has("arrowleft") || keys.has("a")) moveX -= 1;
    if (keys.has("arrowright") || keys.has("d")) moveX += 1;

    player.x += moveX * steerSpeed * dt;
    player.tilt += (moveX * 0.14 - player.tilt) * Math.min(1, dt * 12);

    const halfW = player.width / 2 + 10;
    if (player.x < ROAD_LEFT + halfW) player.x = ROAD_LEFT + halfW;
    if (player.x > ROAD_RIGHT - halfW) player.x = ROAD_RIGHT - halfW;

    if (keys.has("arrowup") || keys.has("w")) {
      player.speed = Math.min(player.maxSpeed, player.speed + 260 * dt);
    } else if (keys.has("arrowdown") || keys.has("s") || keys.has(" ")) {
      player.speed = Math.max(player.minSpeed, player.speed - 380 * dt);
    } else {
      const cruise = 240;
      if (player.speed > cruise) {
        player.speed = Math.max(cruise, player.speed - 90 * dt);
      } else if (player.speed < cruise) {
        player.speed = Math.min(cruise, player.speed + 90 * dt);
      }
    }

    state.roadOffset = (state.roadOffset + player.speed * dt) % BLOCK_HEIGHT;
    state.score += Math.floor((player.speed * dt) / 10);
    state.timeLeft = Math.max(0, state.timeLeft - dt);

    if (state.timeLeft <= 0) {
      state.running = false;
    }

    scoreEl.textContent = String(state.score);
    speedEl.textContent = String(Math.round(player.speed / 8));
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
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.tilt);

    // Bike shadow
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.beginPath();
    ctx.ellipse(4, 4, 14, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#1e272e";
    ctx.lineWidth = 2.5;

    // Rear & front wheels
    ctx.fillStyle = "#1e272e";
    ctx.fillRect(-5, -28, 10, 15);
    ctx.fillRect(-5, 13, 10, 15);

    // Bike frame
    ctx.fillStyle = "#00d2d3";
    ctx.fillRect(-5, -18, 10, 36);
    ctx.strokeRect(-5, -18, 10, 36);

    // Handlebars
    ctx.fillStyle = "#f1f2f6";
    ctx.fillRect(-15, -15, 30, 5);
    ctx.strokeRect(-15, -15, 30, 5);

    // Messenger backpack
    ctx.fillStyle = "#ff9f43";
    ctx.fillRect(-10, -2, 20, 16);
    ctx.strokeRect(-10, -2, 20, 16);

    // Rider helmet
    ctx.fillStyle = "#ff4757";
    ctx.beginPath();
    ctx.arc(0, -6, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Helmet visor
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-2, -9, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawOverlay() {
    if (state.running) return;

    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#ffd32a";
    ctx.textAlign = "center";
    ctx.font = "bold 38px system-ui, sans-serif";
    ctx.fillText("SHIFT COMPLETE!", canvas.width / 2, canvas.height / 2 - 20);

    ctx.fillStyle = "#ffffff";
    ctx.font = "600 22px system-ui, sans-serif";
    ctx.fillText(`Final Score: ${state.score}`, canvas.width / 2, canvas.height / 2 + 18);

    ctx.fillStyle = "#a4b0be";
    ctx.font = "16px system-ui, sans-serif";
    ctx.fillText("Press R to start a new run", canvas.width / 2, canvas.height / 2 + 54);
  }

  function render() {
    drawBackgroundAndSidewalks();
    drawRoad();
    drawBuildings();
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
