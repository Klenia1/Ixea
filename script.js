/**
 * Pair Tile Puzzle core notes:
 * 1) Tile data model: { id, type, icon, x, y, z, removed } where x/y/z define position/layer.
 * 2) Level model: levels[] contains board dimensions, slot capacity, and positions[] for layered layout.
 * 3) Blocked-tile detection: a tile is blocked when any non-removed tile on a higher z overlaps
 *    enough area (>= 40% of tile side on both axes) with this tile.
 * 4) Slot logic: tapping a free tile pushes its type to slot[]; as soon as two same types exist,
 *    that pair is removed instantly. Lose only when slot is full after pair-removal check.
 *
 * Hooks for future polish:
 * - playSfx(name): sound effect integration point.
 * - vibrate(pattern): haptic integration point.
 */

const TILE_TYPES = [
  { id: "bamboo", icon: "🎋" },
  { id: "plum", icon: "🌸" },
  { id: "jade", icon: "🟢" },
  { id: "coin", icon: "🪙" },
  { id: "lantern", icon: "🏮" },
  { id: "leaf", icon: "🍃" },
  { id: "moon", icon: "🌙" },
  { id: "wave", icon: "🌊" },
  { id: "cat", icon: "🐱" },
  { id: "crane", icon: "🕊️" },
  { id: "sun", icon: "☀️" },
  { id: "star", icon: "⭐" },
  { id: "fan", icon: "🪭" },
  { id: "tea", icon: "🍵" },
];

const LEVELS = [
  {
    name: "Warmup Garden",
    slotCapacity: 7,
    board: { width: 9, height: 12 },
    positions: [
      [1, 1, 0], [3, 1, 0], [5, 1, 0], [7, 1, 0],
      [0, 3, 0], [2, 3, 0], [4, 3, 0], [6, 3, 0], [8, 3, 0],
      [1, 5, 0], [3, 5, 0], [5, 5, 0], [7, 5, 0],
      [2, 7, 0], [4, 7, 0], [6, 7, 0],
      [3, 9, 0], [5, 9, 0],
      [2, 2, 1], [4, 2, 1], [6, 2, 1],
      [1, 4, 1], [3, 4, 1], [5, 4, 1], [7, 4, 1],
      [2, 6, 1], [4, 6, 1], [6, 6, 1],
      [3, 8, 1], [5, 8, 1],
      [4, 4, 2], [4, 6, 2],
    ],
  },
  {
    name: "Twin Pagodas",
    slotCapacity: 7,
    board: { width: 10, height: 13 },
    positions: [
      [1, 1, 0], [3, 1, 0], [5, 1, 0], [7, 1, 0],
      [0, 3, 0], [2, 3, 0], [4, 3, 0], [6, 3, 0], [8, 3, 0],
      [1, 5, 0], [3, 5, 0], [5, 5, 0], [7, 5, 0],
      [0, 7, 0], [2, 7, 0], [4, 7, 0], [6, 7, 0], [8, 7, 0],
      [1, 9, 0], [3, 9, 0], [5, 9, 0], [7, 9, 0],
      [2, 11, 0], [4, 11, 0], [6, 11, 0],
      [2, 2, 1], [4, 2, 1], [6, 2, 1],
      [1, 4, 1], [3, 4, 1], [5, 4, 1], [7, 4, 1],
      [2, 6, 1], [4, 6, 1], [6, 6, 1],
      [1, 8, 1], [3, 8, 1], [5, 8, 1], [7, 8, 1],
      [3, 10, 1], [5, 10, 1],
      [4, 4, 2], [4, 8, 2], [2, 6, 2], [6, 6, 2],
      [4, 6, 3], [3, 6, 3], [5, 6, 3],
    ],
  },
  {
    name: "Dragon Peak",
    slotCapacity: 8,
    board: { width: 10, height: 14 },
    positions: [
      [0, 2, 0], [2, 2, 0], [4, 2, 0], [6, 2, 0], [8, 2, 0],
      [1, 4, 0], [3, 4, 0], [5, 4, 0], [7, 4, 0],
      [0, 6, 0], [2, 6, 0], [4, 6, 0], [6, 6, 0], [8, 6, 0],
      [1, 8, 0], [3, 8, 0], [5, 8, 0], [7, 8, 0],
      [0, 10, 0], [2, 10, 0], [4, 10, 0], [6, 10, 0], [8, 10, 0],
      [2, 12, 0], [4, 12, 0], [6, 12, 0],
      [1, 3, 1], [3, 3, 1], [5, 3, 1], [7, 3, 1],
      [2, 5, 1], [4, 5, 1], [6, 5, 1],
      [1, 7, 1], [3, 7, 1], [5, 7, 1], [7, 7, 1],
      [2, 9, 1], [4, 9, 1], [6, 9, 1],
      [3, 11, 1], [5, 11, 1],
      [4, 4, 2], [2, 6, 2], [6, 6, 2], [4, 8, 2],
      [3, 6, 3], [5, 6, 3], [4, 6, 4],
    ],
  },
];

const gameState = {
  levelIndex: 0,
  tiles: [],
  slot: [],
  moveHistory: [],
  selectedHintId: null,
  pendingLoss: false,
  isBusy: false,
  reviveUsed: false,
};

const ui = {
  board: document.getElementById("board"),
  slotBar: document.getElementById("slotBar"),
  levelNumber: document.getElementById("levelNumber"),
  slotCounter: document.getElementById("slotCounter"),
  statusText: document.getElementById("statusText"),
  overlay: document.getElementById("overlay"),
  popupTitle: document.getElementById("popupTitle"),
  popupText: document.getElementById("popupText"),
  popupActions: document.getElementById("popupActions"),
  shuffleBtn: document.getElementById("shuffleBtn"),
  hintBtn: document.getElementById("hintBtn"),
  undoBtn: document.getElementById("undoBtn"),
};

function init() {
  bindButtons();
  startLevel(0);
}

function bindButtons() {
  ui.shuffleBtn.addEventListener("click", () => {
    if (gameState.isBusy) return;
    shuffleFreeTiles();
  });
  ui.hintBtn.addEventListener("click", showHint);
  ui.undoBtn.addEventListener("click", undoLastMove);
}

function startLevel(index) {
  gameState.levelIndex = index;
  gameState.slot = [];
  gameState.moveHistory = [];
  gameState.pendingLoss = false;
  gameState.isBusy = false;
  gameState.reviveUsed = false;
  clearOverlay();
  buildLevel();
  render();
}

function buildLevel() {
  const level = LEVELS[gameState.levelIndex];
  ui.levelNumber.textContent = String(gameState.levelIndex + 1);

  const tileCount = level.positions.length;
  if (tileCount % 2 !== 0) {
    throw new Error("Level must contain an even number of positions.");
  }

  const pairCount = tileCount / 2;
  const orderedIndexes = level.positions
    .map((pos, idx) => ({ idx, z: pos[2] }))
    .sort((a, b) => b.z - a.z || a.idx - b.idx)
    .map((item) => item.idx);

  // Assign pairs from top layers downward so solvability remains stable.
  const assignedTypes = new Array(tileCount);
  // Shuffle pair identities in pair-sized chunks for variety while preserving pair placement.
  const pairTypes = [];
  for (let i = 0; i < pairCount; i += 1) {
    pairTypes.push(TILE_TYPES[i % TILE_TYPES.length]);
  }
  shuffleArray(pairTypes);
  for (let i = 0; i < pairCount; i += 1) {
    const firstIdx = orderedIndexes[i * 2];
    const secondIdx = orderedIndexes[i * 2 + 1];
    assignedTypes[firstIdx] = pairTypes[i];
    assignedTypes[secondIdx] = pairTypes[i];
  }

  gameState.tiles = level.positions.map(([x, y, z], idx) => {
    const type = assignedTypes[idx];
    return {
      id: `t-${idx}-${Date.now()}`,
      type: type.id,
      icon: type.icon,
      x,
      y,
      z,
      removed: false,
    };
  });
}

function render() {
  renderBoard();
  renderSlot();
  ui.statusText.textContent = LEVELS[gameState.levelIndex].name;
}

function renderBoard() {
  const level = LEVELS[gameState.levelIndex];
  const cellW = 100 / (level.board.width + 1);
  const cellH = 100 / (level.board.height + 1);

  ui.board.innerHTML = "";

  gameState.tiles
    .filter((tile) => !tile.removed)
    .sort((a, b) => a.z - b.z)
    .forEach((tile) => {
      const btn = document.createElement("button");
      btn.className = "tile";
      btn.dataset.id = tile.id;
      btn.textContent = tile.icon;
      btn.style.left = `${tile.x * cellW}%`;
      btn.style.top = `${tile.y * cellH}%`;
      btn.style.zIndex = String(tile.z * 10 + 1);
      const blocked = isTileBlocked(tile.id);
      btn.classList.add(blocked ? "blocked" : "free");
      btn.setAttribute("aria-label", blocked ? `${tile.type} blocked` : `${tile.type} free`);
      btn.addEventListener("click", () => onTileTap(tile.id, btn));
      ui.board.appendChild(btn);
    });
}

function renderSlot() {
  const capacity = LEVELS[gameState.levelIndex].slotCapacity;
  ui.slotCounter.textContent = `${gameState.slot.length} / ${capacity}`;
  ui.slotBar.innerHTML = "";

  gameState.slot.forEach((entry) => {
    const node = document.createElement("div");
    node.className = "slot-tile";
    node.dataset.slotId = entry.slotId;
    node.textContent = entry.icon;
    ui.slotBar.appendChild(node);
  });
}

function onTileTap(tileId, tileNode) {
  if (gameState.isBusy) return;
  const tile = gameState.tiles.find((t) => t.id === tileId && !t.removed);
  if (!tile || isTileBlocked(tileId)) return;

  tileNode.classList.add("pressed");
  gameState.isBusy = true;

  // Hook: playSfx("tile_pick");
  // Hook: navigator.vibrate?.(10);
  animateTileToSlot(tileNode).then(() => {
    tile.removed = true;
    gameState.moveHistory.push({
      action: "pick",
      tileId: tile.id,
      fromSlot: null,
      levelIndex: gameState.levelIndex,
    });

    gameState.slot.push({
      slotId: `${tile.id}-slot-${performance.now()}`,
      tileId: tile.id,
      type: tile.type,
      icon: tile.icon,
    });

    clearHintStyle();
    render();
    resolvePairMatches();
    finalizeTurn();
    gameState.isBusy = false;
  });
}

function animateTileToSlot(tileNode) {
  const source = tileNode.getBoundingClientRect();
  const target = ui.slotBar.getBoundingClientRect();

  const ghost = tileNode.cloneNode(true);
  ghost.style.position = "fixed";
  ghost.style.left = `${source.left}px`;
  ghost.style.top = `${source.top}px`;
  ghost.style.margin = "0";
  ghost.style.zIndex = "9999";
  ghost.style.pointerEvents = "none";
  document.body.appendChild(ghost);

  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      const tx = target.left + 10 - source.left;
      const ty = target.top + 8 - source.top;
      ghost.style.transition = "transform 220ms ease, opacity 220ms ease";
      ghost.style.transform = `translate(${tx}px, ${ty}px) scale(0.82)`;
      ghost.style.opacity = "0.7";
    });

    setTimeout(() => {
      ghost.remove();
      resolve();
    }, 240);
  });
}

function resolvePairMatches() {
  const seenByType = new Map();
  const matchedSlotIds = [];

  gameState.slot.forEach((entry) => {
    if (!seenByType.has(entry.type)) {
      seenByType.set(entry.type, [entry]);
      return;
    }
    const list = seenByType.get(entry.type);
    if (list.length === 1) {
      list.push(entry);
      matchedSlotIds.push(list[0].slotId, list[1].slotId);
      seenByType.set(entry.type, []);
    }
  });

  if (!matchedSlotIds.length) return;

  matchedSlotIds.forEach((slotId) => {
    const node = ui.slotBar.querySelector(`[data-slot-id="${slotId}"]`);
    if (node) node.classList.add("matched");
  });

  // Hook: playSfx("pair_match");

  gameState.slot = gameState.slot.filter((entry) => !matchedSlotIds.includes(entry.slotId));
  gameState.moveHistory.push({ action: "pair_remove", slotIds: matchedSlotIds });
  renderSlot();
}

function finalizeTurn() {
  if (isBoardCleared()) {
    showWinPopup();
    return;
  }

  const capacity = LEVELS[gameState.levelIndex].slotCapacity;
  if (gameState.slot.length >= capacity) {
    showLosePopup();
  }
}

function showWinPopup() {
  showPopup("You Win!", "Board cleared successfully.", [
    {
      label: "Next Level",
      onClick: () => {
        const next = (gameState.levelIndex + 1) % LEVELS.length;
        startLevel(next);
      },
    },
    {
      label: "Restart",
      onClick: () => startLevel(gameState.levelIndex),
    },
  ]);
}

function showLosePopup() {
  showPopup("Slot Bar Full", "No more room. Choose revive or restart.", [
    {
      label: gameState.reviveUsed ? "Revive Used" : "Revive",
      disabled: gameState.reviveUsed,
      onClick: () => reviveFromLoss(),
    },
    {
      label: "Restart",
      onClick: () => startLevel(gameState.levelIndex),
    },
  ]);
}

function reviveFromLoss() {
  if (gameState.reviveUsed || gameState.slot.length < 2) return;
  gameState.reviveUsed = true;
  gameState.slot.splice(0, 2);
  clearOverlay();
  renderSlot();
  ui.statusText.textContent = "Revived! Keep matching.";
}

function showPopup(title, text, actions) {
  ui.popupTitle.textContent = title;
  ui.popupText.textContent = text;
  ui.popupActions.innerHTML = "";

  actions.forEach((action) => {
    const button = document.createElement("button");
    button.textContent = action.label;
    button.disabled = Boolean(action.disabled);
    button.addEventListener("click", action.onClick);
    ui.popupActions.appendChild(button);
  });

  ui.overlay.classList.remove("hidden");
}

function clearOverlay() {
  ui.overlay.classList.add("hidden");
}

function isBoardCleared() {
  return gameState.tiles.every((tile) => tile.removed);
}

function isTileBlocked(tileId) {
  const tile = gameState.tiles.find((t) => t.id === tileId);
  if (!tile || tile.removed) return true;

  return gameState.tiles.some((other) => {
    if (other.removed || other.z <= tile.z || other.id === tile.id) return false;
    const dx = Math.abs(other.x - tile.x);
    const dy = Math.abs(other.y - tile.y);
    return dx <= 1 && dy <= 1;
  });
}

function showHint() {
  if (gameState.isBusy) return;
  clearHintStyle();
  const freeTiles = gameState.tiles.filter((tile) => !tile.removed && !isTileBlocked(tile.id));
  if (!freeTiles.length) return;

  const grouped = new Map();
  freeTiles.forEach((tile) => {
    const arr = grouped.get(tile.type) ?? [];
    arr.push(tile);
    grouped.set(tile.type, arr);
  });

  let target = freeTiles[0];
  for (const tiles of grouped.values()) {
    if (tiles.length >= 2) {
      target = tiles[0];
      break;
    }
  }

  const node = ui.board.querySelector(`[data-id="${target.id}"]`);
  if (node) {
    node.classList.add("hint");
    gameState.selectedHintId = target.id;
  }
}

function clearHintStyle() {
  if (!gameState.selectedHintId) return;
  const prev = ui.board.querySelector(`[data-id="${gameState.selectedHintId}"]`);
  if (prev) prev.classList.remove("hint");
  gameState.selectedHintId = null;
}

function undoLastMove() {
  if (gameState.isBusy || !gameState.moveHistory.length) return;

  const lastPick = [...gameState.moveHistory].reverse().find((m) => m.action === "pick");
  if (!lastPick) return;

  const slotItem = [...gameState.slot].reverse().find((s) => s.tileId === lastPick.tileId);
  if (!slotItem) return;

  gameState.slot = gameState.slot.filter((s) => s.slotId !== slotItem.slotId);
  const tile = gameState.tiles.find((t) => t.id === lastPick.tileId);
  if (tile) tile.removed = false;

  gameState.moveHistory.push({ action: "undo", tileId: lastPick.tileId });
  clearOverlay();
  render();
}

function shuffleFreeTiles() {
  const free = gameState.tiles.filter((tile) => !tile.removed && !isTileBlocked(tile.id));
  if (free.length < 2) return;

  const types = free.map((tile) => ({ type: tile.type, icon: tile.icon }));
  shuffleArray(types);

  free.forEach((tile, idx) => {
    tile.type = types[idx].type;
    tile.icon = types[idx].icon;
  });

  gameState.moveHistory.push({ action: "shuffle" });
  renderBoard();
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

init();
