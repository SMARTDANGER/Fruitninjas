/**
 * Multitouch blade trails.
 *
 * Uses Pointer Events so every finger gets its own independent trail (each
 * touch arrives with a unique pointerId). Trails are drawn on a 2D canvas
 * overlay above the WebGL scene. The game queries `consumeSegments()` each
 * frame to test fruit against the swipe motion.
 */
export class BladeManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.trails = new Map(); // pointerId -> { points: [{x,y,t}], }
    this.segments = []; // swipe segments produced this frame
    this.enabled = false;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    this.resize();
    window.addEventListener("resize", () => this.resize());

    canvas.addEventListener("pointerdown", this.onDown.bind(this));
    canvas.addEventListener("pointermove", this.onMove.bind(this));
    canvas.addEventListener("pointerup", this.onUp.bind(this));
    canvas.addEventListener("pointercancel", this.onUp.bind(this));
    canvas.addEventListener("pointerleave", this.onUp.bind(this));
    // Block the browser's default touch gestures (scroll/zoom).
    canvas.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
    canvas.addEventListener("touchmove", (e) => e.preventDefault(), { passive: false });
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = window.innerWidth * this.dpr;
    this.canvas.height = window.innerHeight * this.dpr;
    this.canvas.style.width = window.innerWidth + "px";
    this.canvas.style.height = window.innerHeight + "px";
  }

  onDown(e) {
    if (!this.enabled) return;
    this.canvas.setPointerCapture?.(e.pointerId);
    this.trails.set(e.pointerId, { points: [{ x: e.clientX, y: e.clientY, t: performance.now() }] });
  }

  onMove(e) {
    if (!this.enabled) return;
    const trail = this.trails.get(e.pointerId);
    if (!trail) return;
    // coalesced events give smoother, denser trails on fast swipes
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    const now = performance.now();
    for (const ev of events) {
      const prev = trail.points[trail.points.length - 1];
      const x = ev.clientX;
      const y = ev.clientY;
      if (prev) {
        const dx = x - prev.x;
        const dy = y - prev.y;
        const dist = Math.hypot(dx, dy);
        // emit a slice segment if there was real motion
        if (dist > 4) {
          this.segments.push({ x1: prev.x, y1: prev.y, x2: x, y2: y, speed: dist });
        }
      }
      trail.points.push({ x, y, t: now });
    }
    // keep trails short
    while (trail.points.length > 22) trail.points.shift();
  }

  onUp(e) {
    this.trails.delete(e.pointerId);
  }

  /** Returns and clears the swipe segments accumulated since last call. */
  consumeSegments() {
    const s = this.segments;
    this.segments = [];
    return s;
  }

  get activeCount() {
    return this.trails.size;
  }

  /** Draw glowing blade ribbons; also ages out stale trail points. */
  render() {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    if (!this.enabled) return;

    const now = performance.now();
    for (const [, trail] of this.trails) {
      // drop points older than ~110ms so the blade reads as a quick streak
      while (trail.points.length && now - trail.points[0].t > 120) trail.points.shift();
      const pts = trail.points;
      if (pts.length < 2) continue;

      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // outer glow
      ctx.strokeStyle = "rgba(120, 200, 255, 0.28)";
      ctx.shadowColor = "rgba(120, 200, 255, 0.9)";
      ctx.shadowBlur = 22;
      this.strokeTrail(pts, 22);
      ctx.shadowBlur = 0;

      // core white blade, tapering toward the tail
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const t = i / pts.length; // tail -> head
        ctx.strokeStyle = `rgba(255,255,255,${0.15 + t * 0.85})`;
        ctx.lineWidth = 2 + t * 9;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
  }

  strokeTrail(pts, width) {
    const ctx = this.ctx;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
  }
}
