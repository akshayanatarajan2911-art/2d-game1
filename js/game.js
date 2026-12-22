export class Game {
  constructor(canvas, ctx) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.width = canvas.width;
    this.height = canvas.height;

    this.time = 0;
    this.mouse = { x: this.width / 2, y: this.height / 2, down: false };
    this.motes = [];
  }

  init() {
    this.bindEvents();
    this.spawnMotes(28);
  }

  bindEvents() {
    this.canvas.addEventListener("mousemove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.width / rect.width;
      const scaleY = this.height / rect.height;
      this.mouse.x = (e.clientX - rect.left) * scaleX;
      this.mouse.y = (e.clientY - rect.top) * scaleY;
    });

    this.canvas.addEventListener("mousedown", () => {
      this.mouse.down = true;
    });

    window.addEventListener("mouseup", () => {
      this.mouse.down = false;
    });
  }

  spawnMotes(count) {
    for (let i = 0; i < count; i++) {
      this.motes.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: 1.2 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 14,
        vy: -6 - Math.random() * 12,
        alpha: 0.25 + Math.random() * 0.55,
      });
    }
  }

  update(dt) {
    this.time += dt;

    for (const m of this.motes) {
      m.x += m.vx * dt + Math.sin(this.time + m.y * 0.02) * 6 * dt;
      m.y += m.vy * dt;

      if (m.y < -10) {
        m.y = this.height + 10;
        m.x = Math.random() * this.width;
      }
      if (m.x < -10) m.x = this.width + 10;
      if (m.x > this.width + 10) m.x = -10;
    }
  }

  render() {
    const { ctx, width, height } = this;

    // Sky / glasshouse backdrop
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, "#19332a");
    sky.addColorStop(0.65, "#234739");
    sky.addColorStop(1, "#13261e");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Conservatory glass arches
    ctx.strokeStyle = "rgba(190, 235, 205, 0.16)";
    ctx.lineWidth = 3;
    const archCount = 4;
    const archWidth = width / archCount;
    for (let i = 0; i < archCount; i++) {
      const x = i * archWidth;
      ctx.beginPath();
      ctx.moveTo(x, height - 110);
      ctx.lineTo(x, 120);
      ctx.arc(x + archWidth / 2, 120, archWidth / 2, Math.PI, 0, false);
      ctx.lineTo(x + archWidth, height - 110);
      ctx.stroke();
    }

    // Wooden conservatory bench / floor
    ctx.fillStyle = "#2b1e16";
    ctx.fillRect(0, height - 110, width, 110);
    ctx.fillStyle = "#3d2a1e";
    ctx.fillRect(0, height - 110, width, 10);

    // Floating sunlit pollen motes
    for (const m of this.motes) {
      ctx.fillStyle = `rgba(232, 215, 145, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle cursor reticle
    ctx.strokeStyle = this.mouse.down
      ? "rgba(232, 197, 116, 0.9)"
      : "rgba(168, 218, 181, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(this.mouse.x, this.mouse.y, this.mouse.down ? 10 : 14, 0, Math.PI * 2);
    ctx.stroke();
  }
}
