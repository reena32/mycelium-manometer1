window.MM = window.MM || {};

(function () {
  const C = MM.CONFIG;

  class ManometerRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.displayLeft = 0.5;
      this.displayRight = 0.5;
      this.onAdjust = null;
      this._dragging = false;
      this._setupHiDPI();
      this._bindControls();
    }

    _bindControls() {
      if (!this.canvas) return;
      const updateFromPointer = (e) => {
        if (!this.onAdjust) return;
        const rect = this.canvas.getBoundingClientRect();
        const relY = (e.clientY - rect.top) / rect.height;
        const relX = (e.clientX - rect.left) / rect.width;
        // Map vertical position inside tube (0.22..0.78) to normalized height 0.88..0.12
        const clamped = Math.max(0.12, Math.min(0.88, 1 - (relY - 0.18) / 0.64));
        const isLeftArm = relX < 0.5;
        this.onAdjust(clamped, isLeftArm);
      };

      this.canvas.addEventListener('pointerdown', (e) => {
        this._dragging = true;
        this.canvas.setPointerCapture(e.pointerId);
        updateFromPointer(e);
      });

      this.canvas.addEventListener('pointermove', (e) => {
        if (this._dragging) updateFromPointer(e);
      });

      const stop = (e) => {
        if (this._dragging) {
          this._dragging = false;
          try { this.canvas.releasePointerCapture(e.pointerId); } catch (err) {}
          if (this.onCommitMove) this.onCommitMove();
        }
      };
      this.canvas.addEventListener('pointerup', stop);
      this.canvas.addEventListener('pointercancel', stop);

      this.canvas.addEventListener('wheel', (e) => {
        e.preventDefault();
        if (this.onStep) this.onStep(e.deltaY < 0 ? 4 : -4);
      }, { passive: false });
    }

    _setupHiDPI() {
      if (!this.canvas || !this.ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = 172;
      const h = 192;
      this.w = w;
      this.h = h;
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    render(sim) {
      if (!this.ctx) return;
      const ctx = this.ctx;
      const w = this.w;
      const h = this.h;

      ctx.clearRect(0, 0, w, h);

      // Compute normalized liquid column heights (0 = bottom, 1 = top)
      const p = Math.max(0, Math.min(C.MAX_GAUGE_PRESSURE, sim.networkPressure));
      const tp = Math.max(0, Math.min(C.MAX_GAUGE_PRESSURE, sim.targetPressure || 55));
      const diffRatio = (p - tp) / C.MAX_GAUGE_PRESSURE; // -1..+1

      const targetLeft = Math.max(0.12, Math.min(0.88, 0.5 - diffRatio * 0.65));
      const targetRight = Math.max(0.12, Math.min(0.88, 0.5 + diffRatio * 0.65));

      // Smoothly interpolate column heights
      this.displayLeft += (targetLeft - this.displayLeft) * 0.14;
      this.displayRight += (targetRight - this.displayRight) * 0.14;

      const leftX = 52;
      const rightX = 120;
      const tubeTop = 44;
      const tubeBottom = 142;
      const bendRadius = (rightX - leftX) / 2; // 34
      const centerX = (leftX + rightX) / 2;

      // 1. Connected Inlet & Outlet Pipes at top of both arms
      this._drawConnectedPipe(ctx, 10, tubeTop, leftX, 20, '#3de0b8', sim.time);
      this._drawConnectedPipe(ctx, rightX, tubeTop, w - 10, 20, '#c97cff', sim.time);

      // 2. Outer glass U-tube casing
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(130, 210, 235, 0.28)';
      ctx.lineWidth = 22;
      this._traceUTube(ctx, leftX, rightX, tubeTop, tubeBottom, bendRadius, centerX);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(7, 16, 28, 0.92)';
      ctx.lineWidth = 17;
      this._traceUTube(ctx, leftX, rightX, tubeTop, tubeBottom, bendRadius, centerX);
      ctx.stroke();

      // 3. Liquid columns inside U-tube
      const colSpan = tubeBottom - tubeTop;
      const leftY = tubeBottom - this.displayLeft * colSpan;
      const rightY = tubeBottom - this.displayRight * colSpan;

      const liqColor = p >= C.CRITICAL_PRESSURE
        ? '#e066ff'
        : p >= C.ELEVATED_PRESSURE
          ? '#57b0ff'
          : '#3de0b8';

      const grad = ctx.createLinearGradient(leftX, tubeTop, rightX, tubeBottom + bendRadius);
      grad.addColorStop(0, '#3de0b8');
      grad.addColorStop(0.5, '#42b8ff');
      grad.addColorStop(1, liqColor);

      ctx.strokeStyle = grad;
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.moveTo(leftX, leftY);
      ctx.lineTo(leftX, tubeBottom);
      ctx.arc(centerX, tubeBottom, bendRadius, Math.PI, 0, true);
      ctx.lineTo(rightX, rightY);
      ctx.stroke();

      // Specular glass highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(leftX - 5, tubeTop + 4);
      ctx.lineTo(leftX - 5, tubeBottom - 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(rightX - 5, tubeTop + 4);
      ctx.lineTo(rightX - 5, tubeBottom - 2);
      ctx.stroke();

      // 4. Target Alignment Markers (center 0.50 level)
      const targetY = tubeBottom - 0.5 * colSpan;
      const aligned = Math.abs(p - tp) <= 4;
      const markerColor = aligned ? '#7ef7d4' : '#c97cff';

      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = markerColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(leftX - 18, targetY);
      ctx.lineTo(rightX + 18, targetY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Left & right triangular alignment pointers
      ctx.fillStyle = markerColor;
      ctx.beginPath();
      ctx.moveTo(leftX - 20, targetY);
      ctx.lineTo(leftX - 13, targetY - 4);
      ctx.lineTo(leftX - 13, targetY + 4);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(rightX + 20, targetY);
      ctx.lineTo(rightX + 13, targetY - 4);
      ctx.lineTo(rightX + 13, targetY + 4);
      ctx.closePath();
      ctx.fill();

      // Hydrostatic pressure calculation from column height difference (Δh = h_right - h_left)
      const deltaH = this.displayRight - this.displayLeft;
      const calculatedP = Math.max(0, Math.min(C.MAX_GAUGE_PRESSURE, tp + (deltaH / 1.3) * C.MAX_GAUGE_PRESSURE));
      const diffFromTarget = Math.round(calculatedP - tp);
      const aligned = Math.abs(diffFromTarget) <= 2;

      // 5. Meniscus caps & digital readout
      ctx.fillStyle = '#e8ffff';
      ctx.fillRect(leftX - 6, leftY - 1.5, 12, 3);
      ctx.fillRect(rightX - 6, rightY - 1.5, 12, 3);

      ctx.fillStyle = '#e6f7f5';
      ctx.font = '800 13px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(calculatedP)} kPa`, centerX, 24);

      const cmpText = aligned
        ? `MATCH (${Math.round(tp)} kPa)`
        : `${diffFromTarget > 0 ? '+' : ''}${diffFromTarget} vs ${Math.round(tp)} kPa`;
      ctx.fillStyle = aligned ? '#7ef7d4' : diffFromTarget > 0 ? '#e066ff' : '#57b0ff';
      ctx.font = '700 9.5px "Segoe UI", sans-serif';
      ctx.fillText(cmpText, centerX, h - 8);

      // 6. Exact-match success pulse ring animation
      if (sim.exactMatchFlash > 0) {
        const progress = 1 - sim.exactMatchFlash;
        const ringR = 14 + progress * 44;
        ctx.strokeStyle = `rgba(126, 247, 212, ${sim.exactMatchFlash * 0.85})`;
        ctx.lineWidth = 3 * sim.exactMatchFlash;
        ctx.beginPath();
        ctx.arc(centerX, targetY, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }

    _traceUTube(ctx, leftX, rightX, top, bottom, r, cx) {
      ctx.beginPath();
      ctx.moveTo(leftX, top);
      ctx.lineTo(leftX, bottom);
      ctx.arc(cx, bottom, r, Math.PI, 0, true);
      ctx.lineTo(rightX, top);
    }

    _drawConnectedPipe(ctx, x1, y, x2, elbowY, color, time) {
      const isLeft = x1 < x2;
      const jointX = isLeft ? x2 : x1;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Metallic pipe
      ctx.strokeStyle = '#1e3545';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(isLeft ? x1 : x2, elbowY);
      ctx.lineTo(jointX, elbowY);
      ctx.lineTo(jointX, y);
      ctx.stroke();

      // Animated fluid pulse inside connected pipe
      ctx.strokeStyle = color;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([7, 9]);
      ctx.lineDashOffset = -time * 28;
      ctx.beginPath();
      ctx.moveTo(isLeft ? x1 : x2, elbowY);
      ctx.lineTo(jointX, elbowY);
      ctx.lineTo(jointX, y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Flanged collar at tube connection
      ctx.fillStyle = '#2b5f63';
      ctx.strokeStyle = '#6ec8c4';
      ctx.lineWidth = 1.4;
      ctx.fillRect(jointX - 11, y - 4, 22, 8);
      ctx.strokeRect(jointX - 11, y - 4, 22, 8);
      ctx.restore();
    }
  }

  MM.ManometerRenderer = ManometerRenderer;
})();
