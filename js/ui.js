window.MM = window.MM || {};

(function () {
  const C = MM.CONFIG;

  class UIController {
    constructor(callbacks) {
      this.cb = callbacks || {};
      this.toastTimer = null;

      this.el = {
        hudTop: document.getElementById('hud-top'),
        hudBottom: document.getElementById('hud-bottom'),
        manometerPanel: document.getElementById('manometer-panel'),
        overlayTitle: document.getElementById('overlay-title'),
        overlayLevels: document.getElementById('overlay-levels'),
        overlayHowTo: document.getElementById('overlay-howto'),
        overlayExit: document.getElementById('overlay-exit'),
        overlayPause: document.getElementById('overlay-pause'),
        overlayVictory: document.getElementById('overlay-victory'),
        overlayGameOver: document.getElementById('overlay-gameover'),
        selectedLevelPill: document.getElementById('selected-level-pill'),
        levelGrid: document.getElementById('level-grid'),
        menuSoundIcon: document.getElementById('menu-sound-icon'),
        menuSoundLabel: document.getElementById('menu-sound-label'),
        hudLevel: document.getElementById('hud-level'),
        depthBadge: document.getElementById('depth-badge'),
        moves: document.getElementById('metric-moves'),
        time: document.getElementById('metric-time'),
        score: document.getElementById('metric-score'),
        tankPressure: document.getElementById('metric-tank-pressure'),
        targetPressure: document.getElementById('metric-target-pressure'),
        progressText: document.getElementById('metric-progress-text'),
        progressFill: document.getElementById('metric-progress-fill'),
        water: document.getElementById('metric-water'),
        nutrients: document.getElementById('metric-nutrients'),
        spores: document.getElementById('metric-spores'),
        integrity: document.getElementById('metric-integrity'),
        manometerCanvas: document.getElementById('manometer-canvas'),
        gaugeTargetLabel: document.getElementById('gauge-target-label'),
        statusPill: document.getElementById('pressure-status'),
        strataLabel: document.getElementById('strata-label'),
        inspector: document.getElementById('node-inspector'),
        inspName: document.getElementById('inspector-name'),
        inspPressure: document.getElementById('insp-pressure'),
        inspDepth: document.getElementById('insp-depth'),
        inspType: document.getElementById('insp-type'),
        inspEdges: document.getElementById('insp-edges'),
        toast: document.getElementById('toast'),
        btnSpeed: document.getElementById('btn-speed'),
        btnPause: document.getElementById('btn-pause'),
        btnMute: document.getElementById('btn-mute'),
        statDepth: document.getElementById('stat-depth'),
        statNodes: document.getElementById('stat-nodes'),
        statSpores: document.getElementById('stat-spores'),
        vicTitle: document.getElementById('victory-title'),
        vicSubtitle: document.getElementById('victory-subtitle'),
        vicDepth: document.getElementById('vic-depth'),
        vicNodes: document.getElementById('vic-nodes'),
        vicSpores: document.getElementById('vic-spores'),
        btnNextLevel: document.getElementById('btn-next-level'),
        gameOverReason: document.getElementById('gameover-reason'),
        toolButtons: Array.from(document.querySelectorAll('.tool-btn'))
      };

      this._bindEvents();
      this.manometer = MM.ManometerRenderer ? new MM.ManometerRenderer(this.el.manometerCanvas) : null;
      if (this.manometer) {
        this.manometer.onAdjust = (normHeight, isLeftArm) => {
          if (this.cb.onAdjustPressure) this.cb.onAdjustPressure(normHeight, isLeftArm);
        };
        this.manometer.onStep = (delta) => {
          if (this.cb.onStepPressure) this.cb.onStepPressure(delta);
        };
        this.manometer.onCommitMove = () => {
          if (this.cb.onCommitManometerMove) this.cb.onCommitManometerMove();
        };
      }
      this.renderLevels(MM.LEVELS || [], 1);
    }

    _bindEvents() {
      const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (el && fn) el.addEventListener('click', () => {
          if (this.cb.onButtonClick) this.cb.onButtonClick();
          fn();
        });
      };

      // Main Menu
      bind('btn-start', () => this.cb.onStart && this.cb.onStart());
      bind('btn-levels', () => this.cb.onOpenLevels && this.cb.onOpenLevels());
      bind('btn-howto', () => this.cb.onOpenHowTo && this.cb.onOpenHowTo());
      bind('btn-menu-sound', () => this.cb.onToggleMute && this.cb.onToggleMute());
      bind('btn-exit', () => this.cb.onExit && this.cb.onExit());

      // Level Selection Modal
      bind('btn-levels-back', () => this.cb.onReturnMenu && this.cb.onReturnMenu());
      bind('btn-levels-play', () => this.cb.onStart && this.cb.onStart());

      // How to Play Modal
      bind('btn-howto-back', () => this.cb.onReturnMenu && this.cb.onReturnMenu());
      bind('btn-howto-start', () => this.cb.onStart && this.cb.onStart());

      // Exit Modal
      bind('btn-exit-return', () => this.cb.onReturnMenu && this.cb.onReturnMenu());

      // Pause / Victory / Game Over
      bind('btn-resume', () => this.cb.onTogglePause && this.cb.onTogglePause());
      bind('btn-restart-pause', () => this.cb.onReset && this.cb.onReset());
      bind('btn-menu-pause', () => this.cb.onReturnMenu && this.cb.onReturnMenu());
      bind('btn-next-level', () => this.cb.onNextLevel && this.cb.onNextLevel());
      bind('btn-vic-menu', () => this.cb.onReturnMenu && this.cb.onReturnMenu());
      bind('btn-restart-over', () => this.cb.onReset && this.cb.onReset());
      bind('btn-over-menu', () => this.cb.onReturnMenu && this.cb.onReturnMenu());

      // In-game HUD
      bind('btn-reset', () => this.cb.onReset && this.cb.onReset());
      bind('btn-pause', () => this.cb.onTogglePause && this.cb.onTogglePause());
      bind('btn-speed', () => this.cb.onToggleSpeed && this.cb.onToggleSpeed());
      bind('btn-mute', () => this.cb.onToggleMute && this.cb.onToggleMute());
      bind('btn-vent-all', () => this.cb.onVentAll && this.cb.onVentAll());
      bind('inspector-close', () => this.cb.onCloseInspector && this.cb.onCloseInspector());

      this.el.toolButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const tool = btn.getAttribute('data-tool');
          if (this.cb.onSelectTool) this.cb.onSelectTool(tool);
        });
      });
    }

    renderLevels(levels, selectedId, unlockedLevel) {
      if (!this.el.levelGrid) return;
      const maxUnlocked = unlockedLevel || 1;
      this.el.levelGrid.innerHTML = '';

      levels.forEach((lvl) => {
        const locked = lvl.id > maxUnlocked;
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'level-card' + (lvl.id === selectedId ? ' selected' : '') + (locked ? ' locked' : '');
        card.style.setProperty('--lvl-accent', lvl.accent);
        card.innerHTML = `
          <div class="level-top">
            <span class="level-name">${lvl.id}. ${lvl.name}</span>
            <span class="level-diff">${locked ? '🔒 Locked' : lvl.difficulty}</span>
          </div>
          <div class="level-meta">${lvl.stratum} · Goal ${lvl.targetDepth} m</div>
          <p class="level-desc">${lvl.description}</p>
        `;
        card.addEventListener('click', () => {
          if (this.cb.onSelectLevel) this.cb.onSelectLevel(lvl.id);
        });
        this.el.levelGrid.appendChild(card);
      });

      const current = levels.find((l) => l.id === selectedId) || levels[0];
      if (current && this.el.selectedLevelPill) {
        this.el.selectedLevelPill.innerHTML = `Selected: <strong>${current.id}. ${current.name}</strong> · Goal ${current.targetDepth} m`;
      }
    }

    setScreen(mode) {
      const playing = mode === 'playing' || mode === 'paused';
      this.el.hudTop.classList.toggle('hidden', !playing);
      this.el.hudBottom.classList.toggle('hidden', !playing);
      this.el.manometerPanel.classList.toggle('hidden', !playing);

      this.el.overlayTitle.classList.toggle('hidden', mode !== 'title');
      this.el.overlayLevels.classList.toggle('hidden', mode !== 'levels');
      this.el.overlayHowTo.classList.toggle('hidden', mode !== 'howto');
      this.el.overlayExit.classList.toggle('hidden', mode !== 'exit');
      this.el.overlayPause.classList.toggle('hidden', mode !== 'paused');
      this.el.overlayVictory.classList.toggle('hidden', mode !== 'victory');
      this.el.overlayGameOver.classList.toggle('hidden', mode !== 'gameover');

      if (mode !== 'playing') {
        this.el.inspector.classList.add('hidden');
      }
      if (this.el.btnPause) {
        this.el.btnPause.textContent = mode === 'paused' ? '▶ Resume' : '❚❚ Pause';
      }
    }

    setActiveTool(tool) {
      this.el.toolButtons.forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-tool') === tool);
      });
    }

    setSpeedLabel(speed) {
      this.el.btnSpeed.textContent = `${speed}×`;
    }

    setMuteLabel(muted) {
      this.el.btnMute.textContent = muted ? '✕' : '♪';
      this.el.btnMute.style.opacity = muted ? '0.55' : '1';
      if (this.el.menuSoundIcon) this.el.menuSoundIcon.textContent = muted ? '✕' : '♪';
      if (this.el.menuSoundLabel) this.el.menuSoundLabel.textContent = muted ? 'Sound: Off' : 'Sound: On';
    }

    showToast(message) {
      if (!message) return;
      this.el.toast.textContent = message;
      this.el.toast.classList.remove('hidden');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.el.toast.classList.add('hidden');
      }, 2400);
    }

    updateVictory(sim, hasNextLevel) {
      const lvl = sim.level;
      this.el.vicTitle.textContent = lvl ? `${lvl.name} Complete!` : 'Level Complete!';
      this.el.vicSubtitle.textContent = lvl
        ? `Target depth of ${lvl.targetDepth} m achieved while keeping the fungal colony alive.`
        : 'Your mycelium colony reached the target depth.';
      this.el.vicDepth.textContent = `${sim.maxDepthMeters.toFixed(1)} m`;
      this.el.vicNodes.textContent = String(sim.nodes.length);
      this.el.vicSpores.textContent = String(sim.spores);
      if (this.el.btnNextLevel) {
        this.el.btnNextLevel.textContent = hasNextLevel ? 'Next Level' : 'Replay Abyss';
      }
    }

    updateGameOver(sim) {
      this.el.gameOverReason.textContent = sim.gameOverReason;
      this.el.statDepth.textContent = `${sim.maxDepthMeters.toFixed(1)} m`;
      this.el.statNodes.textContent = String(sim.nodes.length);
      this.el.statSpores.textContent = String(sim.spores);
    }

    updateHUD(sim, cameraY) {
      const lvl = sim.level;
      if (this.el.hudLevel && lvl) {
        this.el.hudLevel.textContent = `LVL ${lvl.id} · ${lvl.name}`;
      }
      const goal = lvl && lvl.targetDepth ? ` / ${lvl.targetDepth}m` : '';
      this.el.depthBadge.textContent = `${sim.maxDepthMeters.toFixed(1)}m${goal}`;

      if (this.el.moves) {
        this.el.moves.textContent = String(sim.remainingMoves);
        this.el.moves.classList.toggle('low', sim.remainingMoves <= 5);
      }
      if (this.el.time) {
        const secs = Math.ceil(sim.remainingTime || 0);
        const mins = Math.floor(secs / 60);
        const rem = String(secs % 60).padStart(2, '0');
        this.el.time.textContent = `${mins}:${rem}`;
        this.el.time.classList.toggle('low', secs <= 15);
      }
      if (this.el.score) {
        this.el.score.textContent = String(Math.floor(sim.score));
      }

      const p = Math.max(0, Math.min(C.MAX_GAUGE_PRESSURE, sim.networkPressure));
      const tp = Math.max(0, Math.min(C.MAX_GAUGE_PRESSURE, sim.targetPressure || 55));
      const diffP = Math.round(p - tp);
      if (this.el.tankPressure) this.el.tankPressure.textContent = `${Math.round(p)} kPa`;
      if (this.el.targetPressure) this.el.targetPressure.textContent = `${Math.round(tp)} kPa`;
      if (this.el.gaugeTargetLabel) {
        this.el.gaugeTargetLabel.textContent = Math.abs(diffP) <= 2
          ? `✓ Match (${Math.round(tp)} kPa)`
          : `ΔP: ${diffP > 0 ? '+' : ''}${diffP} kPa vs ${Math.round(tp)}`;
      }

      const pct = Math.max(0, Math.min(100, Math.round(sim.progress || 0)));
      if (this.el.progressText) this.el.progressText.textContent = `${pct}%`;
      if (this.el.progressFill) this.el.progressFill.style.width = `${pct}%`;

      this.el.water.textContent = `${Math.round(sim.water)}%`;
      this.el.nutrients.textContent = String(Math.floor(sim.nutrients));
      this.el.spores.textContent = String(sim.spores);
      this.el.integrity.textContent = `${Math.round(sim.integrity)}%`;

      if (this.manometer) {
        this.manometer.render(sim);
      }

      const pill = this.el.statusPill;
      pill.classList.remove('status-calm', 'status-elevated', 'status-critical');
      if (p >= C.CRITICAL_PRESSURE) {
        pill.textContent = 'CRITICAL';
        pill.classList.add('status-critical');
      } else if (p >= C.ELEVATED_PRESSURE) {
        pill.textContent = 'ELEVATED';
        pill.classList.add('status-elevated');
      } else {
        pill.textContent = 'OPTIMAL';
        pill.classList.add('status-calm');
      }

      const stratum = sim.getStratumAtY(cameraY);
      this.el.strataLabel.textContent = stratum.name;

      if (sim.selectedNodeId != null) {
        const node = sim.getNodeById(sim.selectedNodeId);
        if (node) {
          this.el.inspector.classList.remove('hidden');
          const typeLabel = node.type === 'crown' ? 'Fruiting Crown'
            : node.type === 'pump' ? 'Pump Bulb'
              : node.type === 'valve' ? (node.valveOpen ? 'Open Valve' : 'Sealed Valve')
                : 'Hyphal Junction';
          this.el.inspName.textContent = `${typeLabel} #${node.id}`;
          this.el.inspPressure.textContent = `${Math.round(node.pressure)} kPa`;
          this.el.inspDepth.textContent = `${sim.getDepthMeters(node.y).toFixed(1)} m`;
          this.el.inspType.textContent = node.type.toUpperCase();
          this.el.inspEdges.textContent = String(sim.getEdgeCount(node.id));
        } else {
          this.el.inspector.classList.add('hidden');
        }
      } else {
        this.el.inspector.classList.add('hidden');
      }
    }
  }

  MM.UIController = UIController;
})();
