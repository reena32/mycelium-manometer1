(function () {
  const C = MM.CONFIG;

  const stage = document.getElementById('stage');
  const canvas = document.getElementById('game-canvas');

  const sound = new MM.SoundEngine();
  const renderer = new MM.Renderer(canvas);

  const LEVELS = MM.LEVELS || [];
  let unlockedLevel = 1;
  try {
    const saved = parseInt(localStorage.getItem('mm_unlocked_level'), 10);
    if (saved >= 1 && saved <= LEVELS.length) unlockedLevel = saved;
  } catch (e) {}

  let selectedLevelId = LEVELS.length ? LEVELS[0].id : 1;
  let mode = 'title'; // title | levels | howto | exit | playing | paused | victory | gameover
  let activeTool = 'grow';
  let simSpeed = 1;
  let lastTime = performance.now();

  function getSelectedLevel() {
    return LEVELS.find((l) => l.id === selectedLevelId) || LEVELS[0];
  }

  function startSelectedLevel() {
    sound.unlock();
    const lvl = getSelectedLevel();
    sim.reset(lvl);
    camera.x = C.WORLD_WIDTH * 0.5;
    camera.y = (lvl && lvl.cameraY) || C.SURFACE_Y + 170;
    camera.zoom = 1.0;
    mode = 'playing';
    ui.setScreen('playing');
    lastTime = performance.now();
    if (lvl) {
      if (lvl.id === 1) {
        ui.showToast('Tutorial: Drag U-tube or press ↑/↓ to match 55 kPa and stabilize Tank α!');
      } else {
        ui.showToast(`${lvl.name} — Reach ${lvl.targetDepth} m depth!`);
      }
    }
  }

  const camera = {
    x: C.WORLD_WIDTH * 0.5,
    y: C.SURFACE_Y + 170,
    zoom: 1.0,
    minZoom: 0.55,
    maxZoom: 1.7
  };

  let hoverWorld = null;
  let isPanning = false;
  let panStart = { x: 0, y: 0, camX: 0, camY: 0 };
  const keys = new Set();

  const ui = new MM.UIController({
    onStart: function () {
      startSelectedLevel();
    },
    onOpenLevels: function () {
      sound.unlock();
      mode = 'levels';
      ui.renderLevels(LEVELS, selectedLevelId, unlockedLevel);
      ui.setScreen('levels');
    },
    onOpenHowTo: function () {
      sound.unlock();
      mode = 'howto';
      ui.setScreen('howto');
    },
    onSelectLevel: function (levelId) {
      if (levelId > unlockedLevel) {
        sound.play('deny');
        ui.showToast(`Complete Level ${levelId - 1} to unlock!`);
        return;
      }
      sound.unlock();
      sound.play('tap');
      selectedLevelId = levelId;
      ui.renderLevels(LEVELS, selectedLevelId, unlockedLevel);
    },
    onReturnMenu: function () {
      sound.unlock();
      mode = 'title';
      ui.setScreen('title');
    },
    onExit: function () {
      sound.unlock();
      mode = 'exit';
      ui.setScreen('exit');
      try { window.close(); } catch (err) {}
    },
    onNextLevel: function () {
      const idx = LEVELS.findIndex((l) => l.id === selectedLevelId);
      const next = LEVELS[(idx + 1) % LEVELS.length];
      if (next) {
        selectedLevelId = next.id;
        ui.renderLevels(LEVELS, selectedLevelId);
      }
      startSelectedLevel();
    },
    onTogglePause: function () {
      if (mode === 'playing') {
        mode = 'paused';
        ui.setScreen('paused');
      } else if (mode === 'paused') {
        mode = 'playing';
        ui.setScreen('playing');
        lastTime = performance.now();
      }
    },
    onReset: function () {
      startSelectedLevel();
    },
    onToggleSpeed: function () {
      simSpeed = simSpeed === 1 ? 2 : 1;
      ui.setSpeedLabel(simSpeed);
    },
    onToggleMute: function () {
      sound.unlock();
      const muted = sound.toggleMute();
      ui.setMuteLabel(muted);
    },
    onVentAll: function () {
      sound.unlock();
      if (mode === 'playing') sim.ventAllPressure();
    },
    onSelectTool: function (tool) {
      activeTool = tool;
      ui.setActiveTool(tool);
      if (tool !== 'inspect') {
        sim.selectedNodeId = null;
      }
    },
    onCloseInspector: function () {
      sim.selectedNodeId = null;
    },
    onButtonClick: function () {
      sound.unlock();
      sound.play('click');
    },
    onAdjustPressure: function (normHeight, isLeftArm) {
      if (mode !== 'playing') return;
      const tp = sim.targetPressure || 55;
      const diffRatio = isLeftArm ? (0.5 - normHeight) / 0.65 : (normHeight - 0.5) / 0.65;
      const nextP = Math.max(12, Math.min(C.MAX_GAUGE_PRESSURE, tp + diffRatio * C.MAX_GAUGE_PRESSURE));
      sim.networkPressure = nextP;
      sim.nodes.forEach((n) => { n.pressure = nextP; });
    },
    onStepPressure: function (delta) {
      if (mode !== 'playing' || sim.remainingMoves <= 0) return;
      const nextP = Math.max(12, Math.min(C.MAX_GAUGE_PRESSURE, sim.networkPressure + delta));
      if (nextP !== sim.networkPressure) {
        sim.networkPressure = nextP;
        sim.nodes.forEach((n) => { n.pressure = nextP; });
        sim.consumeMove();
      }
    },
    onCommitManometerMove: function () {
      if (mode === 'playing') sim.consumeMove();
    }
  });

  const sim = new MM.Simulation(function (eventName, message) {
    if (eventName === 'victory') {
      sound.play('spore');
      const idx = LEVELS.findIndex((l) => l.id === selectedLevelId);
      if (selectedLevelId >= unlockedLevel && unlockedLevel < LEVELS.length) {
        unlockedLevel = selectedLevelId + 1;
        try { localStorage.setItem('mm_unlocked_level', String(unlockedLevel)); } catch (e) {}
      }
      mode = 'victory';
      ui.updateVictory(sim, idx < LEVELS.length - 1);
      ui.setScreen('victory');
      return;
    }
    sound.play(eventName);
    if (message && eventName !== 'gameover') {
      ui.showToast(message);
    }
    if (eventName === 'gameover') {
      mode = 'gameover';
      ui.updateGameOver(sim);
      ui.setScreen('gameover');
    }
  });

  // Coordinate conversions
  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - renderer.width * 0.5) / camera.zoom + camera.x,
      y: (sy - renderer.height * 0.5) / camera.zoom + camera.y
    };
  }

  function clampCamera() {
    camera.x = Math.max(80, Math.min(C.WORLD_WIDTH - 80, camera.x));
    camera.y = Math.max(C.SURFACE_Y - 80, Math.min(C.WORLD_HEIGHT - 120, camera.y));
  }

  // Responsive canvas sizing via ResizeObserver
  function handleResize() {
    const rect = stage.getBoundingClientRect();
    renderer.resize(rect.width, rect.height);
  }
  handleResize();

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(handleResize).observe(stage);
  } else {
    window.addEventListener('resize', handleResize);
  }

  // Pointer & wheel interactions
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'playing') return;
    sound.unlock();

    // Right button or middle button pans the viewport
    if (e.button === 1 || e.button === 2 || e.shiftKey) {
      isPanning = true;
      panStart = { x: e.clientX, y: e.clientY, camX: camera.x, camY: camera.y };
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    const world = screenToWorld(e.clientX, e.clientY);
    if (activeTool === 'grow') {
      sim.tryGrow(world.x, world.y);
    } else if (activeTool === 'pump') {
      sim.tryPlacePump(world.x, world.y);
    } else if (activeTool === 'valve') {
      sim.tryPlaceOrToggleValve(world.x, world.y);
    } else if (activeTool === 'inspect') {
      const node = sim.findNearestNode(world.x, world.y, 44);
      sim.selectedNodeId = node ? node.id : null;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (isPanning) {
      const dx = (e.clientX - panStart.x) / camera.zoom;
      const dy = (e.clientY - panStart.y) / camera.zoom;
      camera.x = panStart.camX - dx;
      camera.y = panStart.camY - dy;
      clampCamera();
      return;
    }
    hoverWorld = screenToWorld(e.clientX, e.clientY);
  });

  function stopPanning(e) {
    if (isPanning) {
      isPanning = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) {}
    }
  }
  canvas.addEventListener('pointerup', stopPanning);
  canvas.addEventListener('pointercancel', stopPanning);
  canvas.addEventListener('pointerleave', () => { hoverWorld = null; });

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.91 : 1.09;
    camera.zoom = Math.max(camera.minZoom, Math.min(camera.maxZoom, camera.zoom * factor));
  }, { passive: false });

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys.add(k);

    if (k === 'arrowup' && mode === 'playing' && !e.repeat) {
      sim.consumeMove();
    } else if (k === 'arrowdown' && mode === 'playing' && !e.repeat) {
      sim.consumeMove();
    } else if (k === 'p' && (mode === 'playing' || mode === 'paused')) {
      mode = mode === 'playing' ? 'paused' : 'playing';
      ui.setScreen(mode);
      lastTime = performance.now();
    } else if (k === 'm') {
      sound.unlock();
      ui.setMuteLabel(sound.toggleMute());
    } else if (k === 'v' && mode === 'playing') {
      sound.unlock();
      sim.ventAllPressure();
    } else if (k === '1') {
      activeTool = 'grow';
      ui.setActiveTool('grow');
    } else if (k === '2') {
      activeTool = 'pump';
      ui.setActiveTool('pump');
    } else if (k === '3') {
      activeTool = 'valve';
      ui.setActiveTool('valve');
    } else if (k === '4') {
      activeTool = 'inspect';
      ui.setActiveTool('inspect');
    }
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
  });

  // Main fixed-clamped animation loop
  function frame(now) {
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    if (mode === 'playing') {
      // Smooth keyboard camera pan (WASD) + liquid column adjustment (ArrowUp/ArrowDown)
      const panSpeed = 420 / camera.zoom;
      if (keys.has('w')) camera.y -= panSpeed * rawDt;
      if (keys.has('s')) camera.y += panSpeed * rawDt;
      if (keys.has('arrowleft') || keys.has('a')) camera.x -= panSpeed * rawDt;
      if (keys.has('arrowright') || keys.has('d')) camera.x += panSpeed * rawDt;
      clampCamera();

      if (keys.has('arrowup')) {
        sim.networkPressure = Math.max(12, Math.min(C.MAX_GAUGE_PRESSURE, sim.networkPressure + 42 * rawDt));
      }
      if (keys.has('arrowdown')) {
        sim.networkPressure = Math.max(12, Math.min(C.MAX_GAUGE_PRESSURE, sim.networkPressure - 42 * rawDt));
      }

      sim.update(rawDt * simSpeed);
      ui.updateHUD(sim, camera.y);
    } else if (mode === 'title' || mode === 'levels' || mode === 'howto' || mode === 'exit') {
      // Gentle living fungal forest animation behind the menu screens
      sim.time += rawDt * 0.65;
      for (let i = 0; i < sim.ambientSpores.length; i++) {
        const s = sim.ambientSpores[i];
        s.y += s.speedY * rawDt * 0.5;
        if (s.y < 10) s.y = C.WORLD_HEIGHT - 10;
      }
    }

    renderer.render(sim, camera, mode === 'playing' ? hoverWorld : null, activeTool);
    requestAnimationFrame(frame);
  }

  ui.setScreen('title');
  ui.setActiveTool('grow');
  requestAnimationFrame(frame);
})();
