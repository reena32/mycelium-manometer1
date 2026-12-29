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
        overlayPause: document.getElementById('overlay-pause'),
        overlayGameOver: document.getElementById('overlay-gameover'),
        depthBadge: document.getElementById('depth-badge'),
        water: document.getElementById('metric-water'),
        nutrients: document.getElementById('metric-nutrients'),
        spores: document.getElementById('metric-spores'),
        integrity: document.getElementById('metric-integrity'),
        needle: document.getElementById('manometer-needle'),
        readout: document.getElementById('manometer-readout'),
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
        gameOverReason: document.getElementById('gameover-reason'),
        toolButtons: Array.from(document.querySelectorAll('.tool-btn'))
      };

      this._bindEvents();
    }

    _bindEvents() {
      document.getElementById('btn-start').addEventListener('click', () => this.cb.onStart && this.cb.onStart());
      document.getElementById('btn-resume').addEventListener('click', () => this.cb.onTogglePause && this.cb.onTogglePause());
      document.getElementById('btn-restart-pause').addEventListener('click', () => this.cb.onReset && this.cb.onReset());
      document.getElementById('btn-restart-over').addEventListener('click', () => this.cb.onReset && this.cb.onReset());
      document.getElementById('btn-reset').addEventListener('click', () => this.cb.onReset && this.cb.onReset());
      document.getElementById('btn-pause').addEventListener('click', () => this.cb.onTogglePause && this.cb.onTogglePause());
      document.getElementById('btn-speed').addEventListener('click', () => this.cb.onToggleSpeed && this.cb.onToggleSpeed());
      document.getElementById('btn-mute').addEventListener('click', () => this.cb.onToggleMute && this.cb.onToggleMute());
      document.getElementById('btn-vent-all').addEventListener('click', () => this.cb.onVentAll && this.cb.onVentAll());
      document.getElementById('inspector-close').addEventListener('click', () => this.cb.onCloseInspector && this.cb.onCloseInspector());

      this.el.toolButtons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const tool = btn.getAttribute('data-tool');
          if (this.cb.onSelectTool) this.cb.onSelectTool(tool);
        });
      });
    }

    setScreen(mode) {
      const playing = mode === 'playing' || mode === 'paused';
      this.el.hudTop.classList.toggle('hidden', !playing);
      this.el.hudBottom.classList.toggle('hidden', !playing);
      this.el.manometerPanel.classList.toggle('hidden', !playing);

      this.el.overlayTitle.classList.toggle('hidden', mode !== 'title');
      this.el.overlayPause.classList.toggle('hidden', mode !== 'paused');
      this.el.overlayGameOver.classList.toggle('hidden', mode !== 'gameover');

      if (mode !== 'playing') {
        this.el.inspector.classList.add('hidden');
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

    updateGameOver(sim) {
      this.el.gameOverReason.textContent = sim.gameOverReason;
      this.el.statDepth.textContent = `${sim.maxDepthMeters.toFixed(1)} m`;
      this.el.statNodes.textContent = String(sim.nodes.length);
      this.el.statSpores.textContent = String(sim.spores);
    }

    updateHUD(sim, cameraY) {
      this.el.depthBadge.textContent = `${sim.maxDepthMeters.toFixed(1)} m`;
      this.el.water.textContent = `${Math.round(sim.water)}%`;
      this.el.nutrients.textContent = String(Math.floor(sim.nutrients));
      this.el.spores.textContent = String(sim.spores);
      this.el.integrity.textContent = `${Math.round(sim.integrity)}%`;

      // Analog manometer needle sweeps -120deg (0 kPa) to +120deg (160 kPa)
      const p = Math.max(0, Math.min(C.MAX_GAUGE_PRESSURE, sim.networkPressure));
      const angle = -120 + (p / C.MAX_GAUGE_PRESSURE) * 240;
      this.el.needle.setAttribute('transform', `rotate(${angle.toFixed(1)} 70 70)`);
      this.el.readout.textContent = String(Math.round(p));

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

      // Update node inspector if a node is selected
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
