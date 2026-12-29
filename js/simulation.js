window.MM = window.MM || {};

(function () {
  const C = MM.CONFIG;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  class Simulation {
    constructor(onEvent) {
      this.onEvent = onEvent || function () {};
      this.reset();
    }

    reset(levelConfig) {
      this.level = levelConfig || (MM.LEVELS && MM.LEVELS[0]) || {
        id: 1, name: 'Emerald Canopy', targetDepth: 22, startNutrients: C.START_NUTRIENTS, pressureOffset: 0, rockCount: 22
      };

      this.nodes = [];
      this.edges = [];
      this.tanks = [];
      this.dormantSpores = [];
      this.pockets = [];
      this.rocks = [];
      this.pulses = [];
      this.particles = [];
      this.ambientSpores = [];

      this.nutrients = this.level.startNutrients != null ? this.level.startNutrients : C.START_NUTRIENTS;
      this.water = C.START_WATER;
      this.spores = 0;
      this.score = 0;
      this.maxMoves = this.level.maxMoves != null ? this.level.maxMoves : 30;
      this.remainingMoves = this.maxMoves;
      this.timeLimit = this.level.timeLimit != null ? this.level.timeLimit : 120;
      this.remainingTime = this.timeLimit;
      this.exactMatches = 0;
      this.ruptureCount = 0;
      this.targetPressure = this.level.targetPressure != null ? this.level.targetPressure : 60;
      this.progress = 0;
      this.integrity = 100;
      this.networkPressure = Math.max(18, C.START_PRESSURE + (this.level.pressureOffset || 0));
      this.maxDepthMeters = 0;
      this.time = 0;
      this.ruptureCooldown = 0;
      this.exactMatchCooldown = 0;
      this.exactMatchFlash = 0;
      this.ventFlash = 0;
      this.selectedNodeId = null;
      this.gameOver = false;
      this.victory = false;
      this.gameOverReason = '';

      this._nextNodeId = 1;
      this._generateWorld();
      this._createInitialNetwork();
      this._seedAmbientSpores();
    }

    _generateWorld() {
      // Water pockets, nutrient detritus, and deep spore geodes
      const totalDepth = C.WORLD_HEIGHT - C.SURFACE_Y;
      for (let i = 0; i < 42; i++) {
        const y = C.SURFACE_Y + 75 + Math.random() * (totalDepth - 140);
        const x = 95 + Math.random() * (C.WORLD_WIDTH - 190);
        const depthRatio = (y - C.SURFACE_Y) / totalDepth;

        let type = 'nutrient';
        const r = Math.random();
        if (r < 0.42) type = 'water';
        else if (r > 0.80 - depthRatio * 0.12) type = 'spore';

        const radius = type === 'water'
          ? 24 + Math.random() * 20
          : type === 'nutrient'
            ? 20 + Math.random() * 18
            : 16 + Math.random() * 14;

        this.pockets.push({
          id: i + 1,
          x,
          y,
          radius,
          type,
          amount: type === 'spore' ? 1 : (type === 'water' ? 85 + depthRatio * 60 : 28 + depthRatio * 34),
          maxAmount: type === 'spore' ? 1 : (type === 'water' ? 85 + depthRatio * 60 : 28 + depthRatio * 34),
          tapped: false,
          pulsePhase: Math.random() * Math.PI * 2
        });
      }

      // Guarantee a friendly nutrient & water pocket right beneath the start root
      this.pockets.push(
        { id: 9001, x: C.WORLD_WIDTH / 2 - 115, y: C.SURFACE_Y + 135, radius: 26, type: 'water', amount: 110, maxAmount: 110, tapped: false, pulsePhase: 0 },
        { id: 9002, x: C.WORLD_WIDTH / 2 + 120, y: C.SURFACE_Y + 145, radius: 26, type: 'nutrient', amount: 42, maxAmount: 42, tapped: false, pulsePhase: 1.4 }
      );

      // Dense subterranean boulders / shale barriers
      const rockTotal = (this.level && this.level.rockCount) || 22;
      for (let i = 0; i < rockTotal; i++) {
        const y = C.SURFACE_Y + 210 + Math.random() * (totalDepth - 320);
        const x = 110 + Math.random() * (C.WORLD_WIDTH - 220);
        // Keep central shaft clear near the surface
        if (y < C.SURFACE_Y + 320 && Math.abs(x - C.WORLD_WIDTH / 2) < 160) continue;

        const rx = 28 + Math.random() * 34;
        const ry = 18 + Math.random() * 20;
        this.rocks.push({
          x,
          y,
          rx,
          ry,
          angle: (Math.random() - 0.5) * 0.45
        });
      }

      // Dormant spore dead-ends along subterranean pathways (disabled in Level 1 tutorial)
      const allowSpores = !this.level || this.level.hasDormantSpores !== false;
      const cycleScale = (this.level && this.level.sporeCycleScale) || 1.0;
      if (allowSpores) {
        for (let i = 0; i < 8; i++) {
          const y = C.SURFACE_Y + 230 + i * 240 + (Math.random() - 0.5) * 60;
          const x = 180 + Math.random() * (C.WORLD_WIDTH - 360);
          this.dormantSpores.push({
            x,
            y: Math.min(C.WORLD_HEIGHT - 80, y),
            radius: 26 + Math.random() * 8,
            cycle: (14 + Math.random() * 6) * cycleScale,
            timer: Math.random() * 10 * cycleScale,
            activeDuration: 5.5,
            state: 'dormant' // dormant | warning | active
          });
        }
      }
    }

    _createInitialNetwork() {
      const cx = C.WORLD_WIDTH / 2;
      const root = this._addNode(cx, C.SURFACE_Y + 4, 'crown', C.START_PRESSURE);
      const mid = this._addNode(cx, C.SURFACE_Y + 68, 'node', C.START_PRESSURE + 2);
      const left = this._addNode(cx - 56, C.SURFACE_Y + 106, 'node', C.START_PRESSURE + 4);
      const right = this._addNode(cx + 56, C.SURFACE_Y + 106, 'node', C.START_PRESSURE + 4);

      this._addEdge(root, mid);
      this._addEdge(mid, left);
      this._addEdge(mid, right);

      // Interconnected underground pressure tanks linked to the hyphae network
      const baseTP = (this.level && this.level.targetPressure) || 55;
      const tankSpecs = [
        { name: 'Tank α', node: left,  offset: 0 },
        { name: 'Tank β', node: right, offset: 8 },
        { name: 'Tank γ', node: mid,   offset: -6 }
      ];
      const maxTanks = (this.level && this.level.tankCount) ? this.level.tankCount : tankSpecs.length;
      for (let i = 0; i < Math.min(maxTanks, tankSpecs.length); i++) {
        const spec = tankSpecs[i];
        this.tanks.push({
          id: i + 1,
          name: spec.name,
          nodeId: spec.node.id,
          x: spec.node.x,
          y: spec.node.y,
          pressure: spec.node.pressure,
          targetPressure: Math.max(24, Math.min(130, baseTP + spec.offset)),
          safeLimit: C.CRITICAL_PRESSURE,
          stabilized: false
        });
      }
    }

    _seedAmbientSpores() {
      const palette = C.COLORS.bioPalette;
      for (let i = 0; i < 115; i++) {
        this.ambientSpores.push({
          x: Math.random() * C.WORLD_WIDTH,
          y: Math.random() * C.WORLD_HEIGHT,
          size: 1.1 + Math.random() * 2.8,
          speedY: -5 - Math.random() * 12,
          drift: Math.random() * Math.PI * 2,
          alpha: 0.22 + Math.random() * 0.55,
          color: palette[Math.floor(Math.random() * palette.length)],
          glow: Math.random() > 0.45
        });
      }
    }

    _addNode(x, y, type, pressure) {
      const node = {
        id: this._nextNodeId++,
        x,
        y,
        type: type || 'node', // crown | node | pump | valve
        pressure: pressure != null ? pressure : this.networkPressure,
        stress: 0,
        growthAnim: 0,
        valveOpen: type === 'valve',
        pocketId: null,
        pulsePhase: Math.random() * Math.PI * 2
      };
      this.nodes.push(node);
      return node;
    }

    _addEdge(a, b) {
      const edge = {
        a: a.id,
        b: b.id,
        length: dist(a.x, a.y, b.x, b.y),
        stress: 0,
        ruptured: false
      };
      this.edges.push(edge);
      return edge;
    }

    getNodeById(id) {
      return this.nodes.find((n) => n.id === id) || null;
    }

    getEdgeCount(nodeId) {
      let count = 0;
      for (let i = 0; i < this.edges.length; i++) {
        const e = this.edges[i];
        if (!e.ruptured && (e.a === nodeId || e.b === nodeId)) count++;
      }
      return count;
    }

    getStratumAtY(y) {
      for (let i = 0; i < C.STRATA.length; i++) {
        const s = C.STRATA[i];
        if (y >= s.startY && y <= s.endY) return s;
      }
      return y < C.SURFACE_Y ? C.STRATA[0] : C.STRATA[C.STRATA.length - 1];
    }

    getDepthMeters(y) {
      return Math.max(0, (y - C.SURFACE_Y) / C.PIXELS_PER_METER);
    }

    findNearestNode(x, y, maxDist) {
      let best = null;
      let bestD = maxDist != null ? maxDist : Infinity;
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        const d = dist(n.x, n.y, x, y);
        if (d < bestD) {
          bestD = d;
          best = n;
        }
      }
      return best;
    }

    isInsideRock(x, y) {
      for (let i = 0; i < this.rocks.length; i++) {
        const r = this.rocks[i];
        const dx = x - r.x;
        const dy = y - r.y;
        const cos = Math.cos(-r.angle);
        const sin = Math.sin(-r.angle);
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;
        if ((lx * lx) / (r.rx * r.rx) + (ly * ly) / (r.ry * r.ry) <= 1.05) {
          return true;
        }
      }
      return false;
    }

    canGrowAt(targetX, targetY) {
      if (this.gameOver) return { ok: false, reason: 'Colony collapsed' };
      const tx = clamp(targetX, 36, C.WORLD_WIDTH - 36);
      const ty = clamp(targetY, C.SURFACE_Y + 24, C.WORLD_HEIGHT - 36);

      const parent = this.findNearestNode(tx, ty);
      if (!parent) return { ok: false, reason: 'No parent node' };

      const d = dist(parent.x, parent.y, tx, ty);
      if (d < C.MIN_NODE_SPACING) {
        return { ok: false, reason: 'Too close to existing junction' };
      }
      if (d > C.MAX_GROW_DISTANCE) {
        return { ok: false, reason: 'Out of reach — grow closer first' };
      }
      if (this.isInsideRock(tx, ty)) {
        return { ok: false, reason: 'Blocked by dense shale rock' };
      }
      for (let i = 0; i < this.dormantSpores.length; i++) {
        const ds = this.dormantSpores[i];
        if (ds.state === 'active' && dist(tx, ty, ds.x, ds.y) <= ds.radius + 10) {
          return { ok: false, reason: 'Blocked by active spore dead-end!' };
        }
      }
      if (this.remainingMoves <= 0) {
        return { ok: false, reason: 'No moves remaining!' };
      }
      if (this.nutrients < C.COST_GROW) {
        return { ok: false, reason: `Need ${C.COST_GROW} nutrients to grow` };
      }

      return { ok: true, parent, x: tx, y: ty, cost: C.COST_GROW };
    }

    consumeMove() {
      if (this.gameOver || this.victory) return false;
      if (this.remainingMoves <= 0) return false;
      this.remainingMoves = Math.max(0, this.remainingMoves - 1);
      if (this.remainingMoves <= 0 && !this.victory) {
        this.gameOver = true;
        this.gameOverReason = 'You ran out of moves before reaching the target depth.';
        this.onEvent('gameover', this.gameOverReason);
      }
      return true;
    }

    tryGrow(targetX, targetY) {
      const check = this.canGrowAt(targetX, targetY);
      if (!check.ok) {
        this.onEvent('deny', check.reason);
        return false;
      }

      this.nutrients -= check.cost;
      this.remainingMoves = Math.max(0, this.remainingMoves - 1);
      this.score += 25;
      const newNode = this._addNode(check.x, check.y, 'node', check.parent.pressure * 0.94);
      this._addEdge(check.parent, newNode);

      // Slight pressure relief when extending new hyphal volume
      check.parent.pressure = Math.max(12, check.parent.pressure - 3.5);

      const depthM = this.getDepthMeters(newNode.y);
      if (depthM > this.maxDepthMeters) {
        this.score += Math.round((depthM - this.maxDepthMeters) * 12);
        this.maxDepthMeters = depthM;
      }

      if (this.level && this.level.targetDepth) {
        this.progress = Math.min(100, (this.maxDepthMeters / this.level.targetDepth) * 100);
      }

      const allTanksStable = !this.level || !this.level.requireAllTanksStabilized
        ? true
        : this.tanks.every((t) => t.stabilized);

      if (!this.victory && this.level && this.level.targetDepth && this.maxDepthMeters >= this.level.targetDepth && allTanksStable) {
        this.victory = true;
        const moveBonus = this.remainingMoves * 25;
        const cleanBonus = this.ruptureCount === 0 ? 150 : 0;
        this.score += 250 + moveBonus + cleanBonus;
        this._spawnBurst(newNode.x, newNode.y, '#c685ff', 22);
        this.onEvent('victory', `${this.level.name} complete! Reached ${this.level.targetDepth} m`);
      }

      // Obstacle avoidance bonus: growing safely near a rock or dormant spore without hitting it
      const nearHazard = this.rocks.some((r) => dist(newNode.x, newNode.y, r.x, r.y) < r.rx + 36)
        || this.dormantSpores.some((ds) => dist(newNode.x, newNode.y, ds.x, ds.y) < ds.radius + 36);
      if (nearHazard) {
        this.score += 35;
      }

      // Check pocket discovery
      for (let i = 0; i < this.pockets.length; i++) {
        const p = this.pockets[i];
        if (!p.tapped && dist(newNode.x, newNode.y, p.x, p.y) <= p.radius + 22) {
          p.tapped = true;
          newNode.pocketId = p.id;
          if (p.type === 'spore') {
            this.spores += 1;
            this.nutrients += 12;
            this.score += 120;
            p.amount = 0;
            this.onEvent('spore', 'Spore geode harvested! +1 Spore, +12 Nutrients');
          } else if (p.type === 'water') {
            this.water = Math.min(100, this.water + 16);
            this.score += 65;
            this.onEvent('tap', 'Tapped water pocket — hydration rising');
          } else {
            this.nutrients += 10;
            this.score += 70;
            this.onEvent('tap', 'Tapped nutrient vein — +10 Nutrients');
          }
          this._spawnBurst(p.x, p.y, p.type === 'water' ? '#3eb8ff' : p.type === 'spore' ? '#c685ff' : '#38e8a8', 14);
        }
      }

      if (!this.victory && this.remainingMoves <= 0) {
        this.gameOver = true;
        this.gameOverReason = 'You ran out of moves before reaching the target depth.';
        this.onEvent('gameover', this.gameOverReason);
      }

      this._spawnBurst(newNode.x, newNode.y, '#39d2c0', 7);
      this.onEvent('grow', null);
      return true;
    }

    tryPlacePump(targetX, targetY) {
      if (this.gameOver) return false;
      const node = this.findNearestNode(targetX, targetY, 44);
      if (!node || node.type === 'crown') {
        this.onEvent('deny', 'Click an existing junction to install a pump bulb');
        return false;
      }
      if (node.type === 'pump') {
        this.onEvent('deny', 'Pump bulb already installed here');
        return false;
      }
      if (this.nutrients < C.COST_PUMP) {
        this.onEvent('deny', `Need ${C.COST_PUMP} nutrients for a pump bulb`);
        return false;
      }
      if (this.remainingMoves <= 0) {
        this.onEvent('deny', 'No moves remaining!');
        return false;
      }
      this.nutrients -= C.COST_PUMP;
      this.remainingMoves = Math.max(0, this.remainingMoves - 1);
      this.score += 40;
      node.type = 'pump';
      node.valveOpen = false;
      this._spawnBurst(node.x, node.y, '#66a6ff', 12);
      this.onEvent('pump', 'Pump bulb active — boosts nutrient draw & pressure');
      return true;
    }

    tryPlaceOrToggleValve(targetX, targetY) {
      if (this.gameOver) return false;
      const node = this.findNearestNode(targetX, targetY, 44);
      if (!node || node.type === 'crown') {
        this.onEvent('deny', 'Click an existing junction to place/toggle a valve');
        return false;
      }
      if (node.type === 'valve') {
        node.valveOpen = !node.valveOpen;
        this.onEvent('valve', node.valveOpen ? 'Valve opened — venting pressure' : 'Valve closed — sealing pressure');
        return true;
      }
      if (this.nutrients < C.COST_VALVE) {
        this.onEvent('deny', `Need ${C.COST_VALVE} nutrients for a relief valve`);
        return false;
      }
      if (this.remainingMoves <= 0) {
        this.onEvent('deny', 'No moves remaining!');
        return false;
      }
      this.nutrients -= C.COST_VALVE;
      this.remainingMoves = Math.max(0, this.remainingMoves - 1);
      this.score += 35;
      node.type = 'valve';
      node.valveOpen = true;
      this._spawnBurst(node.x, node.y, '#4eb8ff', 10);
      this.onEvent('valve', 'Relief valve installed and open');
      return true;
    }

    ventAllPressure() {
      if (this.gameOver) return false;
      let dropped = 0;
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        const prev = n.pressure;
        n.pressure = Math.max(18, n.pressure - 28);
        dropped += prev - n.pressure;
      }
      this.water = Math.max(5, this.water - 7);
      this.ventFlash = 1.0;
      this._spawnBurst(C.WORLD_WIDTH / 2, C.SURFACE_Y + 4, '#bfefff', 18);
      if (dropped > 2) {
        this.onEvent('vent', 'Emergency vent released excess turgor pressure');
      }
      return true;
    }

    _spawnBurst(x, y, color, count) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 22 + Math.random() * 68;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.55 + Math.random() * 0.45,
          maxLife: 0.85,
          size: 2 + Math.random() * 3,
          color
        });
      }
    }

    update(dt) {
      if (this.gameOver) return;
      this.time += dt;
      this.remainingTime = Math.max(0, this.remainingTime - dt);
      if (this.remainingTime <= 0 && !this.victory) {
        this.gameOver = true;
        this.gameOverReason = 'Time expired before the fungal network was stabilized.';
        this.onEvent('gameover', this.gameOverReason);
        return;
      }
      if (this.ruptureCooldown > 0) this.ruptureCooldown -= dt;
      if (this.exactMatchCooldown > 0) this.exactMatchCooldown -= dt;
      if (this.exactMatchFlash > 0) this.exactMatchFlash = Math.max(0, this.exactMatchFlash - dt * 1.4);
      if (this.ventFlash > 0) this.ventFlash = Math.max(0, this.ventFlash - dt * 2.2);

      // Base ambient pressure growth increases slowly with depth and water
      const activePumps = this.nodes.filter((n) => n.type === 'pump').length;
      const openValves = this.nodes.filter((n) => n.type === 'valve' && n.valveOpen).length;
      const waterDrain = (0.38 + this.nodes.length * 0.04 + openValves * 0.45) * dt;
      let waterGain = 0;

      // Update tapped pockets
      for (let i = 0; i < this.pockets.length; i++) {
        const p = this.pockets[i];
        if (!p.tapped || p.amount <= 0) continue;

        if (p.type === 'water') {
          const take = Math.min(p.amount, 2.2 * dt * (1 + activePumps * 0.12));
          p.amount -= take;
          waterGain += take * 1.45;
        } else if (p.type === 'nutrient') {
          const take = Math.min(p.amount, 1.55 * dt * (1 + activePumps * 0.25));
          p.amount -= take;
          this.nutrients += take;
        }
      }

      this.water = clamp(this.water + waterGain - waterDrain, 0, 100);
      // Small baseline passive nutrient synthesis so player can never hard-lock early
      this.nutrients += (0.28 + activePumps * 0.35) * dt;

      // Pressure simulation across nodes
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        n.growthAnim = Math.min(1, n.growthAnim + dt * 3.8);
        const stratum = this.getStratumAtY(n.y);
        const offset = (this.level && this.level.pressureOffset) || 0;
        const targetAmbient = 26 + stratum.pressureMod + offset + (this.water / 100) * 28 + Math.sin(this.time * 0.9 + n.pulsePhase) * 3.5;
        let delta = (targetAmbient - n.pressure) * 0.26 * dt;

        // Pumping builds turgor pressure
        if (n.type === 'pump') delta += 7.5 * dt;
        // Tapped water pockets push hydrostatic pressure upward
        if (n.pocketId) {
          const pk = this.pockets.find((p) => p.id === n.pocketId);
          if (pk && pk.type === 'water' && pk.amount > 0) delta += 8.2 * dt;
        }
        // Open valves bleed pressure cleanly
        if (n.type === 'valve' && n.valveOpen) delta -= 26.0 * dt;

        n.pressure = clamp(n.pressure + delta, 8, C.MAX_GAUGE_PRESSURE);
      }

      // Equalize pressure along connected hyphal edges
      for (let i = 0; i < this.edges.length; i++) {
        const e = this.edges[i];
        if (e.ruptured) continue;
        const a = this.getNodeById(e.a);
        const b = this.getNodeById(e.b);
        if (!a || !b) continue;

        const diff = a.pressure - b.pressure;
        const flow = diff * 0.95 * dt;
        a.pressure -= flow;
        b.pressure += flow;

        const avgP = (a.pressure + b.pressure) * 0.5;
        e.stress = clamp((avgP - C.SAFE_PRESSURE) / (C.RUPTURE_PRESSURE - C.SAFE_PRESSURE), 0, 1);

        // Emit occasional animated flow pulse
        if (Math.random() < (0.35 + Math.abs(diff) * 0.03) * dt && this.pulses.length < 90) {
          const forward = diff >= 0;
          this.pulses.push({
            ax: forward ? a.x : b.x,
            ay: forward ? a.y : b.y,
            bx: forward ? b.x : a.x,
            by: forward ? b.y : a.y,
            t: 0,
            speed: 0.55 + Math.min(1.2, Math.abs(diff) * 0.04),
            color: avgP > C.ELEVATED_PRESSURE ? '#f2b84b' : '#4ee8d7'
          });
        }
      }

      // Exact-match detection: stabilize connected pressure tank & refund +1 move
      if (Math.abs(this.networkPressure - this.targetPressure) <= 2) {
        this.score += 6 * dt;
        if (this.exactMatchCooldown <= 0) {
          this.exactMatchCooldown = 5.0;
          this.exactMatchFlash = 1.0;
          this.exactMatches += 1;
          this.remainingMoves = Math.min(this.maxMoves, this.remainingMoves + 1);
          this.integrity = Math.min(100, this.integrity + 6);
          this.score += 150;
          for (let i = 0; i < this.nodes.length; i++) {
            this.nodes[i].pressure += (this.targetPressure - this.nodes[i].pressure) * 0.65;
          }
          // Surge glowing energy pulses through all connected hyphae & tanks
          const crownX = C.WORLD_WIDTH * 0.5;
          const crownY = C.SURFACE_Y + 4;
          for (let i = 0; i < this.tanks.length; i++) {
            const t = this.tanks[i];
            for (let k = 0; k < 3; k++) {
              this.pulses.push({
                ax: crownX,
                ay: crownY,
                bx: t.x,
                by: t.y,
                t: -k * 0.14,
                speed: 1.45,
                color: '#7ef7d4'
              });
            }
          }
          for (let i = 0; i < this.edges.length; i++) {
            const e = this.edges[i];
            if (e.ruptured) continue;
            const a = this.getNodeById(e.a);
            const b = this.getNodeById(e.b);
            if (a && b) {
              this.pulses.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, t: 0, speed: 1.6, color: '#a6fff0' });
            }
          }
          this._spawnBurst(C.WORLD_WIDTH * 0.5, C.SURFACE_Y + 4, '#7ef7d4', 18);
          this.onEvent('spore', 'Exact Match! Tank stabilized (+1 Move)');
        }
      } else if (Math.abs(this.networkPressure - this.targetPressure) <= 12) {
        this.score += 6 * dt;
      }

      if (this.level && this.level.targetDepth) {
        this.progress = Math.min(100, (this.maxDepthMeters / this.level.targetDepth) * 100);
      }

      // Sync interconnected pressure tanks with their linked hyphae nodes
      for (let i = 0; i < this.tanks.length; i++) {
        const t = this.tanks[i];
        const node = this.getNodeById(t.nodeId);
        if (node) {
          t.pressure = node.pressure;
          t.stabilized = Math.abs(t.pressure - t.targetPressure) <= 4;
          if (t.stabilized) this.score += 8 * dt;
          t.warning = t.pressure >= t.safeLimit - 18;

          // Pressure leakage particle effect when tank is in warning/danger state
          if (t.warning && Math.random() < 0.35) {
            this.particles.push({
              x: t.x + (Math.random() - 0.5) * 18,
              y: t.y - 12,
              vx: (Math.random() - 0.5) * 38,
              vy: -24 - Math.random() * 44,
              life: 0.45,
              maxLife: 0.45,
              size: 2.2 + Math.random() * 2,
              color: t.pressure >= t.safeLimit ? '#ff4d4d' : '#ff884d'
            });
          }

          // Critical blowout -> immediate Game Over
          if (t.pressure >= C.RUPTURE_PRESSURE) {
            this._spawnBurst(t.x, t.y, '#ff4d4d', 28);
            this.gameOver = true;
            this.gameOverReason = `${t.name} suffered a critical pressure blowout (${Math.round(t.pressure)} kPa)!`;
            this.onEvent('gameover', this.gameOverReason);
            return;
          }
        }
      }

      // Update dormant spore dead-ends (dormant -> warning -> active penalty)
      for (let i = 0; i < this.dormantSpores.length; i++) {
        const ds = this.dormantSpores[i];
        ds.timer += dt;
        if (ds.state === 'dormant' && ds.timer >= ds.cycle - 3.0) {
          ds.state = 'warning';
        } else if (ds.state === 'warning' && ds.timer >= ds.cycle) {
          ds.state = 'active';
          ds.timer = 0;
          this.integrity = Math.max(0, this.integrity - 4);
          this.networkPressure = Math.min(C.MAX_GAUGE_PRESSURE, this.networkPressure + 8);
          this._spawnBurst(ds.x, ds.y, '#ff5b99', 16);
          this.onEvent('rupture', 'Dormant spore activated! Pathway blocked (-4% Integrity)');
        } else if (ds.state === 'active' && ds.timer >= ds.activeDuration) {
          ds.state = 'dormant';
          ds.timer = 0;
        }
      }

      if (this.level && this.level.dynamicPressure) {
        const baseTP = this.level.targetPressure || 112;
        this.targetPressure = baseTP + Math.sin(this.time * 0.35) * 10;
      }

      // Compute aggregate network pressure & stress damage
      let sumP = 0;
      let maxP = 0;
      for (let i = 0; i < this.nodes.length; i++) {
        const p = this.nodes[i].pressure;
        sumP += p;
        if (p > maxP) maxP = p;
      }
      this.networkPressure = this.nodes.length ? sumP / this.nodes.length : 0;

      if (maxP > C.CRITICAL_PRESSURE || this.networkPressure > C.ELEVATED_PRESSURE + 12) {
        this.integrity = Math.max(0, this.integrity - 4.2 * dt);
        if (this.ruptureCooldown <= 0 && maxP > C.RUPTURE_PRESSURE - 4) {
          this.ruptureCooldown = 3.2;
          const hottest = this.nodes.reduce((acc, n) => (n.pressure > acc.pressure ? n : acc), this.nodes[0]);
          this._spawnBurst(hottest.x, hottest.y, '#e066ff', 20);
          hottest.pressure = Math.max(40, hottest.pressure - 34);
          this.integrity = Math.max(0, this.integrity - 9);
          this.ruptureCount += 1;
          this.onEvent('rupture', 'Overpressure surge! Integrity damaged — vent pressure!');
        }
      } else if (this.networkPressure < C.ELEVATED_PRESSURE && this.water > 18) {
        this.integrity = Math.min(100, this.integrity + 1.1 * dt);
      }

      // Check dehydration
      if (this.water <= 0) {
        this.integrity = Math.max(0, this.integrity - 3.5 * dt);
      }

      if (this.integrity <= 0) {
        this.gameOver = true;
        this.gameOverReason = this.water <= 0
          ? 'The fungal network desiccated without access to subterranean water.'
          : 'Sustained turgor overpressure ruptured the main mycelium trunk.';
        this.onEvent('gameover', this.gameOverReason);
      }

      // Update pulses
      for (let i = this.pulses.length - 1; i >= 0; i--) {
        const p = this.pulses[i];
        p.t += p.speed * dt;
        if (p.t >= 1) this.pulses.splice(i, 1);
      }

      // Update burst particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        if (pt.life <= 0) this.particles.splice(i, 1);
      }

      // Update ambient floating spores
      for (let i = 0; i < this.ambientSpores.length; i++) {
        const s = this.ambientSpores[i];
        s.y += s.speedY * dt;
        s.x += Math.sin(this.time * 0.6 + s.drift) * 6 * dt;
        if (s.y < 10) {
          s.y = C.WORLD_HEIGHT - 10;
          s.x = Math.random() * C.WORLD_WIDTH;
        }
      }
    }
  }

  MM.Simulation = Simulation;
})();
