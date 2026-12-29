window.MM = window.MM || {};

(function () {
  const C = MM.CONFIG;

  function pressureColor(pressure) {
    if (pressure >= C.CRITICAL_PRESSURE) return C.COLORS.hyphaCritical;
    if (pressure >= C.ELEVATED_PRESSURE) return C.COLORS.hyphaElevated;
    return C.COLORS.hyphaCalm;
  }

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 1;
      this.height = 1;
      this.dpr = 1;

      this._initScenery();
    }

    _initScenery() {
      const palette = C.COLORS.bioPalette;

      // Subtle mineral flecks & sediment texture
      this.pebbles = [];
      for (let i = 0; i < 280; i++) {
        this.pebbles.push({
          x: Math.random() * C.WORLD_WIDTH,
          y: C.SURFACE_Y + 12 + Math.random() * (C.WORLD_HEIGHT - C.SURFACE_Y - 24),
          r: 1.2 + Math.random() * 4.2,
          alpha: 0.05 + Math.random() * 0.14,
          color: palette[Math.floor(Math.random() * palette.length)]
        });
      }

      // Dark arched cave chambers in the background
      this.caves = [];
      for (let i = 0; i < 16; i++) {
        const y = C.SURFACE_Y + 140 + (i * 150) + Math.random() * 70;
        const x = 140 + Math.random() * (C.WORLD_WIDTH - 280);
        const rx = 130 + Math.random() * 190;
        const ry = 70 + Math.random() * 95;
        const tint = i % 3 === 0 ? '#113a38' : i % 3 === 1 ? '#12264d' : '#261547';
        this.caves.push({ x, y, rx, ry, tint, glow: palette[i % palette.length] });
      }

      // Hanging stalactites along upper cave rims
      this.stalactites = [];
      for (let i = 0; i < 64; i++) {
        const cave = this.caves[i % this.caves.length];
        const offset = (Math.random() - 0.5) * cave.rx * 1.4;
        this.stalactites.push({
          x: cave.x + offset,
          y: cave.y - cave.ry * (0.62 + Math.random() * 0.25),
          w: 7 + Math.random() * 14,
          h: 22 + Math.random() * 54
        });
      }

      // Hanging fungal roots & tendrils draping from surface and caves
      this.roots = [];
      for (let i = 0; i < 48; i++) {
        const fromSurface = i < 20;
        const startX = fromSurface
          ? 40 + Math.random() * (C.WORLD_WIDTH - 80)
          : this.caves[i % this.caves.length].x + (Math.random() - 0.5) * 260;
        const startY = fromSurface
          ? C.SURFACE_Y
          : this.caves[i % this.caves.length].y - this.caves[i % this.caves.length].ry * 0.72;
        this.roots.push({
          x: startX,
          y: startY,
          len: 75 + Math.random() * (fromSurface ? 210 : 145),
          sway: Math.random() * Math.PI * 2,
          curve: (Math.random() - 0.5) * 65,
          thickness: 2 + Math.random() * 4,
          color: i % 3 === 0 ? '#1b4f48' : i % 3 === 1 ? '#1e3c68' : '#352259',
          tipColor: palette[i % palette.length]
        });
      }

      // Subterranean glass-and-iron pressure pipes with joints & glowing fluid
      this.pipes = [];
      const pipeRuns = [
        [ { x: 60, y: 290 }, { x: 240, y: 290 }, { x: 240, y: 740 }, { x: 110, y: 740 }, { x: 110, y: 1290 }, { x: 290, y: 1290 }, { x: 290, y: 1850 } ],
        [ { x: 1540, y: 340 }, { x: 1320, y: 340 }, { x: 1320, y: 880 }, { x: 1470, y: 880 }, { x: 1470, y: 1460 }, { x: 1280, y: 1460 }, { x: 1280, y: 2140 } ],
        [ { x: 520, y: 920 }, { x: 960, y: 920 }, { x: 960, y: 1220 } ],
        [ { x: 460, y: 1620 }, { x: 1090, y: 1620 }, { x: 1090, y: 1960 } ],
        [ { x: 290, y: 2140 }, { x: 820, y: 2140 }, { x: 820, y: 2450 } ]
      ];
      for (let i = 0; i < pipeRuns.length; i++) {
        this.pipes.push({
          points: pipeRuns[i],
          fluidColor: i % 3 === 0 ? '#3de0b8' : i % 3 === 1 ? '#42b8ff' : '#c678ff',
          speed: 38 + (i % 3) * 14
        });
      }

      // Glowing mushroom clusters (forest floor + cave ledges)
      this.mushrooms = [];
      // Surface fungal forest row
      for (let i = 0; i < 24; i++) {
        const x = 60 + i * 64 + (Math.random() - 0.5) * 28;
        if (Math.abs(x - C.WORLD_WIDTH * 0.5) < 70) continue; // Keep center fruiting crown clear
        this.mushrooms.push({
          x,
          y: C.SURFACE_Y - 2,
          h: 18 + Math.random() * 44,
          capR: 9 + Math.random() * 19,
          lean: (Math.random() - 0.5) * 0.25,
          color: palette[i % palette.length],
          phase: Math.random() * Math.PI * 2,
          isSurface: true
        });
      }
      // Deep cave glowing mushroom groves
      for (let i = 0; i < 58; i++) {
        const cave = this.caves[i % this.caves.length];
        const x = cave.x + (Math.random() - 0.5) * cave.rx * 1.45;
        const y = cave.y + cave.ry * (0.48 + Math.random() * 0.34);
        this.mushrooms.push({
          x: Math.max(46, Math.min(C.WORLD_WIDTH - 46, x)),
          y: Math.min(C.WORLD_HEIGHT - 36, y),
          h: 14 + Math.random() * 34,
          capR: 7 + Math.random() * 16,
          lean: (Math.random() - 0.5) * 0.32,
          color: palette[(i + 1) % palette.length],
          phase: Math.random() * Math.PI * 2,
          isSurface: false
        });
      }
    }

    resize(width, height) {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(1, width);
      this.height = Math.max(1, height);
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    render(sim, camera, hoverWorld, activeTool) {
      const ctx = this.ctx;
      ctx.save();

      ctx.fillStyle = '#050812';
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.translate(this.width * 0.5, this.height * 0.5);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x, -camera.y);

      this._drawSkyAndSurface(ctx, sim);
      this._drawStrata(ctx);
      this._drawCaves(ctx, sim);
      this._drawPipes(ctx, sim);
      this._drawRoots(ctx, sim);
      this._drawMushrooms(ctx, sim);
      this._drawDepthMarkers(ctx);
      this._drawRocks(ctx, sim);
      this._drawDormantSpores(ctx, sim);
      this._drawPockets(ctx, sim);
      this._drawFruitingCrown(ctx, sim);
      this._drawEdges(ctx, sim);
      this._drawPulses(ctx, sim);
      this._drawPressureTanks(ctx, sim);
      this._drawNodes(ctx, sim);
      this._drawHoverPreview(ctx, sim, hoverWorld, activeTool);
      this._drawParticles(ctx, sim);
      this._drawAmbientSpores(ctx, sim);

      ctx.restore();

      this._drawScreenEffects(ctx, sim);
    }

    _drawSkyAndSurface(ctx, sim) {
      const skyGrad = ctx.createLinearGradient(0, -340, 0, C.SURFACE_Y);
      skyGrad.addColorStop(0, C.COLORS.skyTop);
      skyGrad.addColorStop(0.55, '#0b1830');
      skyGrad.addColorStop(1, C.COLORS.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-400, -400, C.WORLD_WIDTH + 800, C.SURFACE_Y + 400);

      // Subtle purple-blue aurora haze behind fungal forest canopy
      const aurora = ctx.createLinearGradient(0, -140, C.WORLD_WIDTH, C.SURFACE_Y);
      aurora.addColorStop(0, 'rgba(61, 224, 184, 0.08)');
      aurora.addColorStop(0.5, 'rgba(66, 134, 255, 0.12)');
      aurora.addColorStop(1, 'rgba(176, 102, 255, 0.11)');
      ctx.fillStyle = aurora;
      ctx.fillRect(-200, -180, C.WORLD_WIDTH + 400, C.SURFACE_Y + 180);

      // Distant cave arch canopy silhouettes
      ctx.fillStyle = 'rgba(7, 20, 28, 0.68)';
      for (let x = -40; x <= C.WORLD_WIDTH + 80; x += 130) {
        const h = 58 + Math.sin(x * 0.025) * 26;
        ctx.beginPath();
        ctx.moveTo(x - 75, C.SURFACE_Y);
        ctx.quadraticCurveTo(x, C.SURFACE_Y - h, x + 75, C.SURFACE_Y);
        ctx.fill();
      }

      // Emergency vent mist plume
      if (sim.ventFlash > 0) {
        const cx = C.WORLD_WIDTH * 0.5;
        const grad = ctx.createRadialGradient(cx, C.SURFACE_Y, 6, cx, C.SURFACE_Y - 56, 140);
        grad.addColorStop(0, `rgba(122, 240, 255, ${0.48 * sim.ventFlash})`);
        grad.addColorStop(0.5, `rgba(182, 128, 255, ${0.22 * sim.ventFlash})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, C.SURFACE_Y - 40, 140, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawStrata(ctx) {
      for (let i = 0; i < C.STRATA.length; i++) {
        const s = C.STRATA[i];
        const grad = ctx.createLinearGradient(0, s.startY, 0, s.endY);
        grad.addColorStop(0, s.top);
        grad.addColorStop(1, s.bottom);
        ctx.fillStyle = grad;
        ctx.fillRect(-400, s.startY, C.WORLD_WIDTH + 800, s.endY - s.startY + 2);

        if (i > 0) {
          ctx.strokeStyle = 'rgba(94, 210, 224, 0.08)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-400, s.startY);
          ctx.lineTo(C.WORLD_WIDTH + 400, s.startY);
          ctx.stroke();

          ctx.fillStyle = 'rgba(130, 214, 224, 0.42)';
          ctx.font = '700 12px "Segoe UI", sans-serif';
          ctx.fillText(s.name.toUpperCase(), 34, s.startY + 22);
        }
      }

      // Mossy bioluminescent surface ledge
      ctx.fillStyle = C.COLORS.surfaceMoss;
      ctx.fillRect(-400, C.SURFACE_Y - 8, C.WORLD_WIDTH + 800, 18);
      ctx.fillStyle = C.COLORS.surfaceHighlight;
      ctx.fillRect(-400, C.SURFACE_Y - 8, C.WORLD_WIDTH + 800, 3);

      // Mineral specks
      for (let i = 0; i < this.pebbles.length; i++) {
        const p = this.pebbles[i];
        ctx.fillStyle = p.color;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // World side walls
      ctx.strokeStyle = 'rgba(76, 205, 196, 0.16)';
      ctx.lineWidth = 2;
      ctx.strokeRect(20, C.SURFACE_Y, C.WORLD_WIDTH - 40, C.WORLD_HEIGHT - C.SURFACE_Y - 20);
    }

    _drawCaves(ctx, sim) {
      // Dark arched cavern hollows with soft bioluminescent mist inside
      for (let i = 0; i < this.caves.length; i++) {
        const c = this.caves[i];
        ctx.save();
        ctx.fillStyle = 'rgba(4, 7, 16, 0.56)';
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        const breath = 0.88 + Math.sin(sim.time * 0.7 + i) * 0.12;
        const mist = ctx.createRadialGradient(c.x, c.y + c.ry * 0.2, 8, c.x, c.y, c.rx * 0.95);
        mist.addColorStop(0, `${c.glow}${Math.round(30 * breath).toString(16).padStart(2, '0')}`);
        mist.addColorStop(0.55, `${c.tint}44`);
        mist.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = mist;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle rim highlight along cave arch ceiling
        ctx.strokeStyle = `${c.glow}22`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
        ctx.restore();
      }

      // Hanging stalactites
      ctx.fillStyle = '#0c1726';
      for (let i = 0; i < this.stalactites.length; i++) {
        const s = this.stalactites[i];
        ctx.beginPath();
        ctx.moveTo(s.x - s.w * 0.5, s.y);
        ctx.lineTo(s.x, s.y + s.h);
        ctx.lineTo(s.x + s.w * 0.5, s.y);
        ctx.closePath();
        ctx.fill();
      }
    }

    _drawPipes(ctx, sim) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (let i = 0; i < this.pipes.length; i++) {
        const pipe = this.pipes[i];
        const pts = pipe.points;
        if (pts.length < 2) continue;

        const tracePath = () => {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let j = 1; j < pts.length; j++) ctx.lineTo(pts[j].x, pts[j].y);
        };

        // Dark outer metallic pipe casing
        ctx.strokeStyle = '#0b1824';
        ctx.lineWidth = 22;
        tracePath();
        ctx.stroke();

        // Teal-blue oxidized iron body
        ctx.strokeStyle = C.COLORS.pipeBody;
        ctx.lineWidth = 17;
        tracePath();
        ctx.stroke();

        // Specular highlight along pipe edge
        ctx.strokeStyle = C.COLORS.pipeHighlight;
        ctx.lineWidth = 4;
        ctx.globalAlpha = 0.45;
        tracePath();
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Glowing glass conduit liquid pulsing inside pipe
        ctx.strokeStyle = pipe.fluidColor;
        ctx.globalAlpha = 0.36;
        ctx.lineWidth = 6;
        tracePath();
        ctx.stroke();

        ctx.setLineDash([16, 26]);
        ctx.lineDashOffset = -sim.time * pipe.speed;
        ctx.globalAlpha = 0.82;
        ctx.lineWidth = 4.5;
        tracePath();
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        // Flanged pipe joints & miniature gauge dials
        for (let j = 0; j < pts.length; j++) {
          const p = pts[j];
          ctx.fillStyle = C.COLORS.pipeBand;
          ctx.strokeStyle = '#6ec8c4';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Tiny glowing manometer window on corner elbows
          ctx.fillStyle = pipe.fluidColor;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    _drawRoots(ctx, sim) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.roots.length; i++) {
        const r = this.roots[i];
        const sway = Math.sin(sim.time * 0.55 + r.sway) * 8;
        const endX = r.x + r.curve + sway;
        const endY = r.y + r.len;

        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.thickness;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.quadraticCurveTo(r.x + r.curve * 0.45, r.y + r.len * 0.52, endX, endY);
        ctx.stroke();

        // Secondary forked rootlet
        ctx.strokeStyle = `${r.tipColor}44`;
        ctx.lineWidth = Math.max(1, r.thickness * 0.48);
        ctx.beginPath();
        ctx.moveTo(r.x + r.curve * 0.35, r.y + r.len * 0.46);
        ctx.lineTo(endX - Math.sign(r.curve || 1) * 18, endY - 14);
        ctx.stroke();

        // Faint bioluminescent root tip dewdrop
        ctx.fillStyle = r.tipColor;
        ctx.globalAlpha = 0.55 + 0.35 * Math.sin(sim.time * 1.8 + r.sway);
        ctx.beginPath();
        ctx.arc(endX, endY, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    _drawMushrooms(ctx, sim) {
      for (let i = 0; i < this.mushrooms.length; i++) {
        const m = this.mushrooms[i];
        const pulse = 0.8 + 0.2 * Math.sin(sim.time * 1.9 + m.phase);
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.lean);

        // Soft bioluminescent aura halo
        const glow = ctx.createRadialGradient(0, -m.h, 2, 0, -m.h, m.capR * 3.1);
        glow.addColorStop(0, `${m.color}${Math.round(78 * pulse).toString(16).padStart(2, '0')}`);
        glow.addColorStop(0.5, `${m.color}22`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, -m.h, m.capR * 3.1, 0, Math.PI * 2);
        ctx.fill();

        // Pale translucent stem
        ctx.fillStyle = '#9ec7cf';
        ctx.globalAlpha = 0.78;
        ctx.beginPath();
        ctx.moveTo(-m.capR * 0.2, 0);
        ctx.quadraticCurveTo(-m.capR * 0.14, -m.h * 0.5, -m.capR * 0.12, -m.h + 2);
        ctx.lineTo(m.capR * 0.12, -m.h + 2);
        ctx.quadraticCurveTo(m.capR * 0.14, -m.h * 0.5, m.capR * 0.2, 0);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;

        // Glowing mushroom cap
        const capGrad = ctx.createRadialGradient(0, -m.h - m.capR * 0.35, 2, 0, -m.h, m.capR);
        capGrad.addColorStop(0, '#eefeff');
        capGrad.addColorStop(0.45, m.color);
        capGrad.addColorStop(1, '#122038');
        ctx.fillStyle = capGrad;
        ctx.beginPath();
        ctx.arc(0, -m.h + 2, m.capR, Math.PI, 0, false);
        ctx.quadraticCurveTo(0, -m.h + 7, -m.capR, -m.h + 2);
        ctx.fill();

        // Glowing underside gills
        ctx.strokeStyle = m.color;
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, -m.h + 2, m.capR * 0.86, 2.2, 0, 0, Math.PI);
        ctx.stroke();
        ctx.globalAlpha = 1;

        ctx.restore();
      }
    }

    _drawDepthMarkers(ctx) {
      ctx.fillStyle = 'rgba(130, 196, 224, 0.34)';
      ctx.font = '600 11px "Segoe UI", sans-serif';
      for (let m = 10; m <= 110; m += 10) {
        const y = C.SURFACE_Y + m * C.PIXELS_PER_METER;
        if (y > C.WORLD_HEIGHT - 40) break;
        ctx.fillText(`${m}m`, C.WORLD_WIDTH - 64, y + 4);
        ctx.strokeStyle = 'rgba(90, 180, 220, 0.045)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(28, y);
        ctx.lineTo(C.WORLD_WIDTH - 72, y);
        ctx.stroke();
      }
    }

    _drawRocks(ctx, sim) {
      for (let i = 0; i < sim.rocks.length; i++) {
        const r = sim.rocks[i];
        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate(r.angle);

        ctx.fillStyle = C.COLORS.rockColor;
        ctx.strokeStyle = 'rgba(110, 175, 225, 0.2)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, r.rx, r.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(120, 210, 255, 0.06)';
        ctx.beginPath();
        ctx.ellipse(-r.rx * 0.16, -r.ry * 0.25, r.rx * 0.55, r.ry * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    _drawDormantSpores(ctx, sim) {
      if (!sim.dormantSpores) return;
      for (let i = 0; i < sim.dormantSpores.length; i++) {
        const ds = sim.dormantSpores[i];
        const isWarn = ds.state === 'warning';
        const isAct = ds.state === 'active';
        const pulse = 0.5 + 0.5 * Math.sin(sim.time * (isWarn ? 10 : isAct ? 6 : 2));

        ctx.save();
        if (isWarn || isAct) {
          ctx.strokeStyle = isAct ? `rgba(255, 77, 128, ${0.55 + pulse * 0.4})` : `rgba(255, 168, 76, ${0.45 + pulse * 0.45})`;
          ctx.lineWidth = isAct ? 3 : 2.2;
          ctx.setLineDash(isAct ? [] : [5, 4]);
          ctx.beginPath();
          ctx.arc(ds.x, ds.y, ds.radius + (isWarn ? 6 + pulse * 6 : 4), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.fillStyle = isAct ? 'rgba(110, 20, 58, 0.85)' : isWarn ? 'rgba(72, 34, 54, 0.8)' : 'rgba(28, 22, 48, 0.72)';
        ctx.strokeStyle = isAct ? '#ff4d80' : isWarn ? '#ffa84c' : '#8a68c8';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(ds.x, ds.y, ds.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isAct ? '#ffd6e4' : isWarn ? '#ffe0b3' : '#bfa8f2';
        ctx.font = '700 8.5px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isAct ? 'BLOCKED' : isWarn ? 'WAKING!' : 'DORMANT', ds.x, ds.y + 3);
        ctx.restore();
      }
    }

    _drawPockets(ctx, sim) {
      for (let i = 0; i < sim.pockets.length; i++) {
        const p = sim.pockets[i];
        const ratio = p.maxAmount > 0 ? p.amount / p.maxAmount : 0;
        const pulse = 1 + Math.sin(sim.time * 2.1 + p.pulsePhase) * 0.06;
        const color = p.type === 'water'
          ? C.COLORS.waterPocket
          : p.type === 'spore'
            ? C.COLORS.sporePocket
            : C.COLORS.nutrientPocket;

        const r = p.radius * pulse * (p.type === 'spore' && p.tapped ? 0.45 : (0.55 + ratio * 0.45));

        const glow = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, r * 2.1);
        glow.addColorStop(0, p.tapped ? 'rgba(61, 224, 184, 0.32)' : `${color}55`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 2.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = ratio <= 0.02 ? 'rgba(30, 42, 58, 0.45)' : `${color}88`;
        ctx.strokeStyle = p.tapped ? '#ffffffbb' : color;
        ctx.lineWidth = p.tapped ? 2.2 : 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(5, r), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (ratio > 0.04) {
          ctx.fillStyle = '#05101a';
          ctx.font = '800 10px "Segoe UI", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.type === 'water' ? 'H₂O' : p.type === 'spore' ? '✦' : 'N', p.x, p.y + 0.5);
          ctx.textAlign = 'start';
          ctx.textBaseline = 'alphabetic';
        }
      }
    }

    _drawFruitingCrown(ctx, sim) {
      const cx = C.WORLD_WIDTH * 0.5;
      const sy = C.SURFACE_Y;
      const glowColor = pressureColor(sim.networkPressure);

      // Rich bioluminescent aura around the central hero mushroom cap
      const aura = ctx.createRadialGradient(cx, sy - 46, 8, cx, sy - 46, 118);
      aura.addColorStop(0, `${glowColor}66`);
      aura.addColorStop(0.55, 'rgba(130, 96, 255, 0.16)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, sy - 46, 118, 0, Math.PI * 2);
      ctx.fill();

      // Stalk
      ctx.fillStyle = '#c2dedb';
      ctx.beginPath();
      ctx.moveTo(cx - 12, sy + 2);
      ctx.quadraticCurveTo(cx - 9, sy - 28, cx - 8, sy - 48);
      ctx.lineTo(cx + 8, sy - 48);
      ctx.quadraticCurveTo(cx + 9, sy - 28, cx + 12, sy + 2);
      ctx.closePath();
      ctx.fill();

      // Hero Mushroom Cap with emerald-to-violet gradient
      const capGrad = ctx.createRadialGradient(cx, sy - 64, 6, cx, sy - 42, 46);
      capGrad.addColorStop(0, '#5ef2d6');
      capGrad.addColorStop(0.55, '#1d5d7a');
      capGrad.addColorStop(1, '#2f1a54');
      ctx.fillStyle = capGrad;
      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(cx, sy - 42, 42, Math.PI, 0, false);
      ctx.quadraticCurveTo(cx, sy - 30, cx - 42, sy - 42);
      ctx.fill();
      ctx.stroke();

      // Bioluminescent cap spots
      ctx.fillStyle = glowColor;
      [
        [-19, -56, 4.5], [2, -67, 5.5], [20, -54, 4], [-5, -49, 3.2]
      ].forEach(([ox, oy, sr]) => {
        ctx.beginPath();
        ctx.arc(cx + ox, sy + oy, sr, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    _drawEdges(ctx, sim) {
      ctx.lineCap = 'round';
      for (let i = 0; i < sim.edges.length; i++) {
        const e = sim.edges[i];
        if (e.ruptured) continue;
        const a = sim.getNodeById(e.a);
        const b = sim.getNodeById(e.b);
        if (!a || !b) continue;

        const avgP = (a.pressure + b.pressure) * 0.5;
        const color = pressureColor(avgP);
        const thickness = 3.2 + Math.min(3.5, avgP / 45);

        ctx.strokeStyle = `${color}42`;
        ctx.lineWidth = thickness + 7;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();

        ctx.strokeStyle = color;
        ctx.lineWidth = thickness;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    _drawPulses(ctx, sim) {
      for (let i = 0; i < sim.pulses.length; i++) {
        const p = sim.pulses[i];
        const x = p.ax + (p.bx - p.ax) * p.t;
        const y = p.ay + (p.by - p.ay) * p.t;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawPressureTanks(ctx, sim) {
      if (!sim.tanks || !sim.tanks.length) return;
      const crownX = C.WORLD_WIDTH * 0.5;
      const crownY = C.SURFACE_Y + 4;

      for (let i = 0; i < sim.tanks.length; i++) {
        const t = sim.tanks[i];
        const p = Math.round(t.pressure);
        const tp = Math.round(t.targetPressure);
        const safe = Math.round(t.safeLimit);
        const overLimit = p >= safe;
        const warning = t.warning || p >= safe - 18;
        const statusText = overLimit ? 'BLOWOUT!' : warning ? 'WARNING' : t.stabilized ? 'STABILIZED' : 'UNSTABLE';
        const statusColor = (overLimit || warning) ? '#ff4d4d' : t.stabilized ? '#3de0b8' : '#57b0ff';

        // Glowing fungal hyphae conduit from manometer crown to pressure tank
        const ctrlX = (crownX + t.x) * 0.5 + (t.x < crownX ? -28 : 28);
        const ctrlY = (crownY + t.y) * 0.5;
        ctx.save();
        ctx.strokeStyle = sim.exactMatchFlash > 0 ? 'rgba(126, 247, 212, 0.55)' : `${statusColor}33`;
        ctx.lineWidth = sim.exactMatchFlash > 0 ? 8 : 5;
        ctx.beginPath();
        ctx.moveTo(crownX, crownY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, t.x, t.y);
        ctx.stroke();

        ctx.strokeStyle = sim.exactMatchFlash > 0 ? '#7ef7d4' : statusColor;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 10]);
        ctx.lineDashOffset = -sim.time * (sim.exactMatchFlash > 0 ? 95 : 24);
        ctx.beginPath();
        ctx.moveTo(crownX, crownY);
        ctx.quadraticCurveTo(ctrlX, ctrlY, t.x, t.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        const shakeAmp = overLimit ? 4.2 : warning ? 1.8 : 0;
        const shakeX = shakeAmp ? (Math.random() - 0.5) * shakeAmp * 2 : 0;
        const shakeY = shakeAmp ? (Math.random() - 0.5) * shakeAmp * 2 : 0;

        const boxW = 92;
        const boxH = 54;
        const ox = t.x < C.WORLD_WIDTH * 0.5 ? -boxW - 14 : 14;
        const oy = -boxH * 0.5;
        const bx = t.x + ox + shakeX;
        const by = t.y + oy + shakeY;

        ctx.save();
        // Connector pipe from hyphae node to tank
        ctx.strokeStyle = statusColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(t.x, t.y);
        ctx.lineTo(ox < 0 ? bx + boxW : bx, t.y);
        ctx.stroke();

        // Tank housing
        ctx.fillStyle = 'rgba(7, 15, 26, 0.9)';
        ctx.strokeStyle = statusColor;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(bx, by, boxW, boxH, 8);
        ctx.fill();
        ctx.stroke();

        // Fill bar along bottom of tank
        const fillRatio = Math.max(0.05, Math.min(1, p / C.MAX_GAUGE_PRESSURE));
        ctx.fillStyle = `${statusColor}44`;
        ctx.fillRect(bx + 2, by + boxH - 6, (boxW - 4) * fillRatio, 4);

        // Tank metrics text
        ctx.fillStyle = '#e6f7f5';
        ctx.font = '700 9.5px "Segoe UI", sans-serif';
        ctx.fillText(`${t.name}: ${p} kPa`, bx + 6, by + 13);

        ctx.fillStyle = '#9ac0d4';
        ctx.font = '600 8.5px "Segoe UI", sans-serif';
        ctx.fillText(`T:${tp}  MAX:${safe}`, bx + 6, by + 26);

        ctx.fillStyle = statusColor;
        ctx.font = '800 8.5px "Segoe UI", sans-serif';
        ctx.fillText(statusText, bx + 6, by + 40);
        ctx.restore();
      }
    }

    _drawNodes(ctx, sim) {
      for (let i = 0; i < sim.nodes.length; i++) {
        const n = sim.nodes[i];
        const color = pressureColor(n.pressure);
        const isSelected = sim.selectedNodeId === n.id;
        const baseR = n.type === 'crown' ? 9.5 : n.type === 'pump' ? 8.5 : n.type === 'valve' ? 8 : 5.5;
        const r = baseR * (0.4 + 0.6 * n.growthAnim);

        if (isSelected) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(n.x, n.y, r + 6, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = `${color}3a`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, r + 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = n.type === 'pump'
          ? '#66a6ff'
          : n.type === 'valve'
            ? (n.valveOpen ? '#3de0b8' : '#264366')
            : color;
        ctx.strokeStyle = '#07121f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (n.type === 'valve' && n.valveOpen) {
          ctx.strokeStyle = 'rgba(138, 240, 255, 0.72)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(n.x, n.y, r + 4 + (sim.time * 10) % 7, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    _drawHoverPreview(ctx, sim, hoverWorld, activeTool) {
      if (!hoverWorld || sim.gameOver) return;

      if (activeTool === 'grow') {
        const check = sim.canGrowAt(hoverWorld.x, hoverWorld.y);
        const nearest = sim.findNearestNode(hoverWorld.x, hoverWorld.y);
        if (!nearest) return;

        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = check.ok ? 'rgba(61, 224, 184, 0.85)' : 'rgba(224, 102, 255, 0.6)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(nearest.x, nearest.y);
        ctx.lineTo(hoverWorld.x, hoverWorld.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = check.ok ? 'rgba(61, 224, 184, 0.45)' : 'rgba(224, 102, 255, 0.35)';
        ctx.beginPath();
        ctx.arc(hoverWorld.x, hoverWorld.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const target = sim.findNearestNode(hoverWorld.x, hoverWorld.y, 44);
        if (target) {
          ctx.strokeStyle = activeTool === 'pump' ? '#66a6ff' : activeTool === 'valve' ? '#3de0b8' : '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(target.x, target.y, 14, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    _drawParticles(ctx, sim) {
      for (let i = 0; i < sim.particles.length; i++) {
        const pt = sim.particles[i];
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * alpha, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    _drawAmbientSpores(ctx, sim) {
      for (let i = 0; i < sim.ambientSpores.length; i++) {
        const s = sim.ambientSpores[i];
        const twinkle = 0.65 + 0.35 * Math.sin(sim.time * 2.2 + s.drift);
        const color = s.color || '#3de0b8';

        if (s.glow) {
          ctx.globalAlpha = s.alpha * 0.28 * twinkle;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size * 3.4, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.globalAlpha = s.alpha * twinkle;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    _drawScreenEffects(ctx, sim) {
      const vGrad = ctx.createRadialGradient(
        this.width * 0.5, this.height * 0.5, Math.min(this.width, this.height) * 0.34,
        this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.74
      );
      vGrad.addColorStop(0, 'rgba(0,0,0,0)');
      vGrad.addColorStop(1, 'rgba(5,4,16,0.56)');
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, this.width, this.height);

      // Violet-magenta edge pulse during critical pressure
      if (sim.networkPressure >= C.CRITICAL_PRESSURE - 4) {
        const pulse = 0.14 + 0.1 * Math.sin(sim.time * 7);
        const rGrad = ctx.createRadialGradient(
          this.width * 0.5, this.height * 0.5, Math.min(this.width, this.height) * 0.32,
          this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.68
        );
        rGrad.addColorStop(0, 'rgba(224,102,255,0)');
        rGrad.addColorStop(1, `rgba(224,102,255,${pulse})`);
        ctx.fillStyle = rGrad;
        ctx.fillRect(0, 0, this.width, this.height);
      }
    }
  }

  MM.Renderer = Renderer;
})();
