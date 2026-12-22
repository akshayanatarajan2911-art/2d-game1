import { SoundEngine } from "./audio.js";

export class Game {
  constructor(canvas, ctx) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.width = canvas.width;
    this.height = canvas.height;

    this.time = 0;
    this.mouse = { x: this.width / 2, y: this.height / 2, down: false };
    this.keys = new Set();
    this.player = {
      x: this.width / 2,
      y: 445,
      speed: 190,
      moving: false,
      sneaking: false,
      facing: 1,
    };
    this.motes = [];
    this.plants = [];
    this.ripples = [];
    this.sections = this.defineSections();
    this.currentSectionId = "atrium";
    this.transitionCooldown = 0;
    this.adjustCooldown = 0;
    this.noiseLevel = 0;
    this.contaminationTimer = 0;
    this.sporeDrift = "Calm";
    this.level = 1;
    this.state = "start";
    this.sound = new SoundEngine();
    this.footstepTimer = 0;
  }

  defineSections() {
    return {
      grotto: {
        name: "Fern Grotto",
        skyTop: "#0e221d",
        skyMid: "#183a30",
        palette: ["#74c69d", "#95d5b2", "#b8e0d2"],
        fernRatio: 0.75,
        waterStation: { x: 260, y: 425, label: "Mossy Fountain" },
        waterClock: { x: 185, y: 395, level: 0.85, cycleDuration: 24, label: "Grotto Clepsydra" },
        contamination: { x: 355, y: 410, radius: 48, label: "Spore Miasma" },
        sentry: {
          x: 480, y: 380, speed: 55, alert: false, detectionRadius: 95, facingY: 1,
          route: [{ x: 480, y: 380 }, { x: 480, y: 500 }, { x: 380, y: 445 }, { x: 480, y: 445 }],
          waypointIndex: 1,
        },
        vessels: [
          { x: 120, y: 465, shape: "amphora", level: 0.25, target: 0.75, label: "Fern Amphora" },
          { x: 315, y: 475, shape: "flask", level: 0.5, target: 0.5, label: "Moss Flask" },
        ],
        gates: [
          { x: 920, y: 445, side: "right", target: "atrium", spawnX: 75, label: "To Sunlit Atrium", requiredVessel: "Fern Amphora" },
        ],
      },
      atrium: {
        name: "Sunlit Atrium",
        skyTop: "#142b23",
        skyMid: "#234a3c",
        palette: ["#f28482", "#f6bd60", "#e5989b", "#b8e0d2"],
        fernRatio: 0.35,
        waterStation: { x: 480, y: 400, label: "Central Water Basin" },
        waterClock: { x: 555, y: 395, level: 1.0, cycleDuration: 30, label: "Atrium Clepsydra" },
        contamination: { x: 615, y: 455, radius: 46, label: "Pollen Haze" },
        sentry: {
          x: 480, y: 380, speed: 60, alert: false, detectionRadius: 95, facingY: 1,
          route: [{ x: 480, y: 380 }, { x: 480, y: 505 }, { x: 560, y: 445 }, { x: 400, y: 445 }],
          waypointIndex: 1,
        },
        vessels: [
          { x: 410, y: 475, shape: "chalice", level: 0.0, target: 0.5, label: "Sunlit Chalice" },
          { x: 550, y: 475, shape: "amphora", level: 0.75, target: 0.25, label: "Atrium Amphora" },
        ],
        gates: [
          { x: 40, y: 445, side: "left", target: "grotto", spawnX: 885, label: "To Fern Grotto", requiredVessel: "Sunlit Chalice" },
          { x: 920, y: 445, side: "right", target: "pavilion", spawnX: 75, label: "To Orchid Pavilion", requiredVessel: "Atrium Amphora" },
        ],
      },
      pavilion: {
        name: "Orchid Pavilion",
        skyTop: "#1f2a1d",
        skyMid: "#364a2e",
        palette: ["#cdb4db", "#ffafcc", "#f6bd60", "#ffcad4"],
        fernRatio: 0.2,
        waterStation: { x: 690, y: 425, label: "Orchid Mist Station" },
        waterClock: { x: 775, y: 395, level: 0.7, cycleDuration: 20, label: "Pavilion Clepsydra" },
        contamination: { x: 330, y: 455, radius: 50, label: "Toxic Mist" },
        sentry: {
          x: 480, y: 500, speed: 65, alert: false, detectionRadius: 95, facingY: -1,
          route: [{ x: 480, y: 500 }, { x: 480, y: 380 }, { x: 580, y: 445 }, { x: 480, y: 445 }],
          waypointIndex: 1,
        },
        vessels: [
          { x: 645, y: 475, shape: "flask", level: 0.25, target: 1.0, label: "Orchid Flask" },
          { x: 835, y: 465, shape: "chalice", level: 0.5, target: 0.75, label: "Golden Chalice" },
        ],
        gates: [
          { x: 40, y: 445, side: "left", target: "atrium", spawnX: 885, label: "To Sunlit Atrium", requiredVessel: "Orchid Flask" },
        ],
      },
    };
  }

  init() {
    this.bindEvents();
    this.spawnMotes(36);
    this.createBotanicals();
    this.bindOverlayButtons();
    this.showOverlay(
      "Botanical Glass Conservatory",
      "Calibrate the water vessels, time the gates, and sneak (Shift) past the sentries.",
      "Enter Conservatory",
      false
    );
  }

  bindOverlayButtons() {
    const primary = document.getElementById("btn-primary");
    const secondary = document.getElementById("btn-secondary");
    if (primary) {
      primary.addEventListener("click", () => {
        this.sound.unlock();
        if (this.state === "start" || this.state === "paused") {
          this.state = "playing";
          this.hideOverlay();
        } else {
          this.restart();
        }
      });
    }
    if (secondary) {
      secondary.addEventListener("click", () => {
        this.sound.unlock();
        this.restart();
      });
    }
  }

  showOverlay(title, message, primaryText, showRestart) {
    const overlay = document.getElementById("screen-overlay");
    const titleEl = document.getElementById("overlay-title");
    const msgEl = document.getElementById("overlay-message");
    const primary = document.getElementById("btn-primary");
    const secondary = document.getElementById("btn-secondary");
    if (!overlay) return;
    if (titleEl) titleEl.textContent = title;
    if (msgEl) msgEl.textContent = message;
    if (primary) primary.textContent = primaryText;
    if (secondary) secondary.classList.toggle("hidden", !showRestart);
    overlay.classList.remove("hidden");
  }

  hideOverlay() {
    const overlay = document.getElementById("screen-overlay");
    if (overlay) overlay.classList.add("hidden");
  }

  restart() {
    this.level = 1;
    this.time = 0;
    this.noiseLevel = 0;
    this.contaminationTimer = 0;
    this.transitionCooldown = 0;
    this.adjustCooldown = 0;
    this.sections = this.defineSections();
    this.currentSectionId = "atrium";
    this.player.x = this.width / 2;
    this.player.y = 445;
    this.createBotanicals();
    this.state = "playing";
    this.hideOverlay();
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
      this.sound.unlock();
      this.mouse.down = true;
      this.noiseLevel = Math.min(100, this.noiseLevel + 20);
      this.ripples.push({ x: this.mouse.x, y: this.mouse.y, r: 4, alpha: 0.7 });
    });

    window.addEventListener("mouseup", () => {
      this.mouse.down = false;
    });

    window.addEventListener("keydown", (e) => {
      this.sound.unlock();
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
      }
      const key = e.key.toLowerCase();
      this.keys.add(key);
      if (key === "escape" || key === "p") {
        if (this.state === "playing") {
          this.state = "paused";
          this.showOverlay("Paused", "Take a breath in the glasshouse.", "Resume", true);
        } else if (this.state === "paused") {
          this.state = "playing";
          this.hideOverlay();
        }
        return;
      }
      if (this.state !== "playing") return;
      if (key === "e" || key === " ") {
        this.interact(0.25);
      } else if (key === "q" || key === "r") {
        this.interact(-0.25);
      }
    });

    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
  }

  spawnMotes(count) {
    const sporeColors = [
      "114, 239, 221", // bioluminescent cyan
      "184, 224, 210", // soft mint
      "232, 215, 145", // warm pollen gold
    ];
    for (let i = 0; i < count; i++) {
      this.motes.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r: 1.8 + Math.random() * 2.6,
        vx: (Math.random() - 0.5) * 14,
        vy: -4 - Math.random() * 9,
        alpha: 0.3 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        pulseSpeed: 1.2 + Math.random() * 1.8,
        color: sporeColors[Math.floor(Math.random() * sporeColors.length)],
      });
    }
  }

  createBotanicals() {
    this.plants = [];
    const section = this.sections[this.currentSectionId];
    const palette = section.palette;
    // Left and right garden beds flanking the water channels & central walkway
    const beds = [
      { xMin: 55, xMax: 255, yBase: 365 },
      { xMin: 705, xMax: 905, yBase: 365 },
    ];

    for (const bed of beds) {
      for (let x = bed.xMin; x <= bed.xMax; x += 28) {
        const y = bed.yBase + (Math.random() * 95);
        const type = Math.random() > section.fernRatio ? "flower" : "fern";
        this.plants.push({
          x: x + (Math.random() - 0.5) * 12,
          y,
          height: 28 + Math.random() * 44,
          swayOffset: Math.random() * Math.PI * 2,
          type,
          petalColor: palette[Math.floor(Math.random() * palette.length)],
          leafColor: type === "fern" ? "#2d6a4f" : "#40916c",
          petals: 5 + Math.floor(Math.random() * 3),
        });
      }
    }

    // Sort by y for natural depth layering
    this.plants.sort((a, b) => a.y - b.y);
  }

  update(dt) {
    if (this.state !== "playing") return;
    this.time += dt;
    if (this.transitionCooldown > 0) this.transitionCooldown -= dt;
    if (this.adjustCooldown > 0) this.adjustCooldown = Math.max(0, this.adjustCooldown - dt);
    this.noiseLevel = Math.max(0, this.noiseLevel - 18 * dt);
    if (this.contaminationTimer > 0) {
      this.contaminationTimer = Math.max(0, this.contaminationTimer - dt);
    }
    this.updateNoiseMeter();
    this.updateSporeDrift();
    this.updatePuzzleProgress();
    this.updateTimerAndContaminationHud();
    this.updatePlayer(dt);
    this.updateContamination();
    this.updateSentry(dt);
    this.updateWaterClocks(dt);
    this.updateGateTimers(dt);
    this.checkGatesAndStations();

    const driftMult = this.sporeDrift === "Dense" ? 2.2 : this.sporeDrift === "Swirling" ? 1.4 : 1.0;
    for (const m of this.motes) {
      m.x += m.vx * driftMult * dt + Math.sin(this.time + m.y * 0.02) * 6 * driftMult * dt;
      m.y += m.vy * dt;

      if (m.y < -10) {
        m.y = this.height + 10;
        m.x = Math.random() * this.width;
      }
      if (m.x < -10) m.x = this.width + 10;
      if (m.x > this.width + 10) m.x = -10;
    }

    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += 45 * dt;
      rp.alpha -= 0.9 * dt;
      if (rp.alpha <= 0) this.ripples.splice(i, 1);
    }
  }

  isSectionSolved(section) {
    return section.vessels.every((v) => this.isVesselCalibrated(v));
  }

  updatePuzzleProgress() {
    const sections = Object.values(this.sections);
    const solved = sections.filter((s) => this.isSectionSolved(s)).length;
    const dayStat = document.getElementById("stat-day");
    if (dayStat) {
      dayStat.textContent = `Lv.${this.level} • Puzzles: ${solved}/${sections.length}`;
    }

    if (solved === sections.length && this.level < 3) {
      this.advanceLevel();
    } else if (solved === sections.length && this.level === 3) {
      this.state = "victory";
      const mins = String(Math.floor(this.time / 60)).padStart(2, "0");
      const secs = String(Math.floor(this.time % 60)).padStart(2, "0");
      this.showOverlay(
        "Conservatory Restored!",
        `All 3 levels completed in ${mins}:${secs}. The Glasshouse is in harmony.`,
        "Play Again",
        false
      );
    }
  }

  advanceLevel() {
    this.level += 1;
    this.sections = this.defineSections();
    const speedMult = this.level === 2 ? 1.25 : 1.45;
    const detectBonus = this.level === 2 ? 10 : 20;

    for (const s of Object.values(this.sections)) {
      s.sentry.speed *= speedMult;
      s.sentry.detectionRadius += detectBonus;
      if (s.contamination) {
        s.contamination.x = this.level === 2 ? 480 : 410;
        s.contamination.radius += this.level === 2 ? 6 : 12;
      }
      for (const v of s.vessels) {
        v.level = this.level === 2 ? 0.0 : 0.25;
        v.target = v.target === 1.0 ? 0.5 : Math.min(1.0, v.target + 0.25);
      }
    }

    this.currentSectionId = "atrium";
    this.player.x = this.width / 2;
    this.player.y = 445;
    this.createBotanicals();
  }

  updateTimerAndContaminationHud() {
    const timerEl = document.getElementById("stat-timer");
    if (timerEl) {
      const mins = String(Math.floor(this.time / 60)).padStart(2, "0");
      const secs = String(Math.floor(this.time % 60)).padStart(2, "0");
      timerEl.textContent = `⏱ ${mins}:${secs}`;
    }

    const contamEl = document.getElementById("stat-contamination");
    if (contamEl) {
      if (this.contaminationTimer > 0) {
        contamEl.textContent = `☣ ${Math.ceil(this.contaminationTimer)}s`;
        contamEl.style.color = "#c77dff";
      } else {
        contamEl.textContent = "☣ Clear";
        contamEl.style.color = "";
      }
    }
  }

  updateSporeDrift() {
    const cycle = Math.floor(this.time / 12) % 3;
    this.sporeDrift = cycle === 0 ? "Calm" : cycle === 1 ? "Swirling" : "Dense";
    const sunStat = document.getElementById("stat-sunlight");
    if (sunStat) {
      sunStat.textContent = `✦ Spores: ${this.sporeDrift}`;
    }
  }

  updateNoiseMeter() {
    const fill = document.getElementById("noise-bar-fill");
    if (!fill) return;
    fill.style.width = `${Math.round(this.noiseLevel)}%`;
    fill.style.backgroundColor =
      this.noiseLevel >= 65 ? "#ff4d6d" : this.noiseLevel >= 35 ? "#e8c574" : "#72efdd";
  }

  updatePlayer(dt) {
    let dx = 0;
    let dy = 0;

    if (this.keys.has("arrowleft") || this.keys.has("a")) dx -= 1;
    if (this.keys.has("arrowright") || this.keys.has("d")) dx += 1;
    if (this.keys.has("arrowup") || this.keys.has("w")) dy -= 1;
    if (this.keys.has("arrowdown") || this.keys.has("s")) dy += 1;

    this.player.moving = dx !== 0 || dy !== 0;
    this.player.sneaking = this.keys.has("shift");

    if (this.player.moving) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;

      if (dx !== 0) this.player.facing = dx > 0 ? 1 : -1;

      const moveSpeed = this.player.sneaking ? this.player.speed * 0.55 : this.player.speed;
      this.player.x += dx * moveSpeed * dt;
      this.player.y += dy * moveSpeed * dt;

      // Keep player within the conservatory floor bounds
      this.player.x = Math.max(24, Math.min(this.width - 24, this.player.x));
      this.player.y = Math.max(360, Math.min(this.height - 20, this.player.y));
      this.resolveCollisions();
      const moveNoise = this.player.sneaking ? 2 : 12;
      this.noiseLevel = Math.min(100, this.noiseLevel + moveNoise * dt);

      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.sound.playFootstep(this.player.sneaking);
        this.footstepTimer = this.player.sneaking ? 0.5 : 0.34;
      }
    }
  }

  resolveCollisions() {
    const section = this.sections[this.currentSectionId];
    const obstacles = [
      { x: section.waterClock.x, y: section.waterClock.y, r: 20 },
      { x: section.waterStation.x, y: section.waterStation.y, r: 26 },
      ...section.vessels.map((v) => ({ x: v.x, y: v.y, r: 16 })),
      ...section.gates
        .filter((g) => !this.isGateOpen(g, section))
        .map((g) => ({ x: g.x, y: g.y, r: 22 })),
    ];

    const playerRadius = 11;
    for (const obs of obstacles) {
      const dx = this.player.x - obs.x;
      const dy = this.player.y - obs.y;
      const dist = Math.hypot(dx, dy);
      const minDist = playerRadius + obs.r;
      if (dist < minDist && dist > 0.001) {
        const push = minDist - dist;
        this.player.x += (dx / dist) * push;
        this.player.y += (dy / dist) * push;
      }
    }
  }

  updateContamination() {
    const c = this.sections[this.currentSectionId].contamination;
    if (c && Math.hypot(this.player.x - c.x, this.player.y - c.y) <= c.radius) {
      this.contaminationTimer = 4.0;
    }
  }

  updateSentry(dt) {
    const s = this.sections[this.currentSectionId].sentry;
    const playerDist = Math.hypot(this.player.x - s.x, this.player.y - s.y);
    const inDetectionZone = playerDist <= s.detectionRadius;

    if (this.noiseLevel >= 65 || (inDetectionZone && this.noiseLevel > 25)) {
      if (!s.alert) this.sound.playAlert();
      s.alert = true;
    } else if (this.noiseLevel < 35 && !inDetectionZone) {
      s.alert = false;
    }

    if (s.alert) {
      const dx = this.player.x - s.x;
      const dy = this.player.y - s.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 22) {
        this.state = "gameover";
        this.showOverlay(
          "Caught by Sentry!",
          `You were spotted in ${this.sections[this.currentSectionId].name} on Level ${this.level}.`,
          "Try Again",
          false
        );
        return;
      }
      if (dist > 32) {
        s.x += (dx / dist) * (s.speed * 1.35) * dt;
        s.y += (dy / dist) * (s.speed * 1.35) * dt;
        s.facingY = dy >= 0 ? 1 : -1;
      }
    } else {
      // Follow waypoint patrol route
      const target = s.route[s.waypointIndex];
      const dx = target.x - s.x;
      const dy = target.y - s.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 6) {
        s.waypointIndex = (s.waypointIndex + 1) % s.route.length;
      } else {
        s.x += (dx / dist) * s.speed * dt;
        s.y += (dy / dist) * s.speed * dt;
        if (Math.abs(dy) > 0.1) s.facingY = dy >= 0 ? 1 : -1;
      }
    }
  }

  updateWaterClocks(dt) {
    for (const section of Object.values(this.sections)) {
      const wc = section.waterClock;
      wc.level -= dt / wc.cycleDuration;
      if (wc.level <= 0) {
        wc.level = 1.0; // Auto-cycles when empty, or can be refilled early
      }
    }

    const currentWc = this.sections[this.currentSectionId].waterClock;
    const waterStat = document.getElementById("stat-water");
    if (waterStat) {
      waterStat.textContent = `💧 ${Math.round(currentWc.level * 100)}%`;
    }
  }

  updateGateTimers(dt) {
    for (const section of Object.values(this.sections)) {
      for (const gate of section.gates) {
        const vessel = section.vessels.find((v) => v.label === gate.requiredVessel);
        const calibrated = vessel ? this.isVesselCalibrated(vessel) : true;

        if (calibrated) {
          const baseTime = this.level === 1 ? 15.0 : this.level === 2 ? 11.0 : 8.0;
          if (gate.openTimer === undefined) gate.openTimer = baseTime;
          const drainRate = this.sporeDrift === "Dense" ? 2.0 : 1.0;
          gate.openTimer -= dt * drainRate;
          if (gate.openTimer <= 0) {
            gate.openTimer = undefined;
            if (vessel) {
              vessel.level = Math.max(0, Math.round((vessel.level - 0.25) * 100) / 100);
            }
          }
        } else {
          gate.openTimer = undefined;
        }
      }
    }
  }

  interact(delta = 0.25) {
    if (this.adjustCooldown > 0 || this.contaminationTimer > 0) return;
    const section = this.sections[this.currentSectionId];
    const wc = section.waterClock;
    const interactNoise = this.keys.has("shift") ? 8 : 35;
    const stepScale = this.sporeDrift === "Dense" ? 0.5 : this.sporeDrift === "Swirling" ? 0.8 : 1.0;
    const cooldown = this.sporeDrift === "Dense" ? 0.65 : 0.45;

    if (delta > 0 && Math.hypot(this.player.x - wc.x, this.player.y - wc.y) < 55) {
      wc.level = 1.0;
      this.adjustCooldown = cooldown;
      this.noiseLevel = Math.min(100, this.noiseLevel + interactNoise);
      this.sound.playWater(true);
      this.ripples.push({ x: wc.x, y: wc.y - 20, r: 6, alpha: 0.9 });
      return;
    }

    for (const v of section.vessels) {
      if (Math.hypot(this.player.x - v.x, this.player.y - v.y) < 48) {
        const actualDelta = delta * stepScale;
        v.level = Math.max(0, Math.min(1, Math.round((v.level + actualDelta) * 100) / 100));
        this.adjustCooldown = cooldown;
        this.noiseLevel = Math.min(100, this.noiseLevel + interactNoise);
        this.sound.playWater(delta > 0);
        this.ripples.push({ x: v.x, y: v.y - 14, r: 5, alpha: 0.85 });
        return;
      }
    }
  }

  checkGatesAndStations() {
    const section = this.sections[this.currentSectionId];
    const statusEl = document.getElementById("status-text");

    if (this.contaminationTimer > 0) {
      if (statusEl) {
        statusEl.textContent = `Contaminated! Visibility & interaction impaired (${Math.ceil(this.contaminationTimer)}s)`;
      }
      return;
    }

    // Check gate transitions (only if matching vessel is calibrated)
    if (this.transitionCooldown <= 0) {
      for (const gate of section.gates) {
        const dist = Math.hypot(this.player.x - gate.x, this.player.y - gate.y);
        if (dist < 28 && this.isGateOpen(gate, section)) {
          this.currentSectionId = gate.target;
          this.player.x = gate.spawnX;
          this.transitionCooldown = 0.6;
          this.createBotanicals();
          if (statusEl) statusEl.textContent = `Entered ${this.sections[this.currentSectionId].name}.`;
          return;
        }
      }
    }

    // Update status text for nearby water-clock, vessel, water station, or gate
    const wc = section.waterClock;
    if (Math.hypot(this.player.x - wc.x, this.player.y - wc.y) < 55) {
      if (statusEl) {
        statusEl.textContent = `${wc.label}: ${Math.round(wc.level * 100)}% — Press E or Space to refill`;
      }
      return;
    }

    for (const v of section.vessels) {
      if (Math.hypot(this.player.x - v.x, this.player.y - v.y) < 48) {
        const calibrated = Math.abs(v.level - v.target) < 0.05 ? " ✓ Calibrated" : "";
        if (statusEl) {
          statusEl.textContent = `${v.label}: ${Math.round(v.level * 100)}% (Target ${Math.round(v.target * 100)}%)${calibrated} — E: Fill, Q: Drain`;
        }
        return;
      }
    }

    const ws = section.waterStation;
    if (Math.hypot(this.player.x - ws.x, this.player.y - ws.y) < 48) {
      if (statusEl) statusEl.textContent = `${section.name} — Near ${ws.label}`;
      return;
    }

    for (const gate of section.gates) {
      if (Math.hypot(this.player.x - gate.x, this.player.y - gate.y) < 70) {
        const open = this.isGateOpen(gate, section);
        if (statusEl) {
          statusEl.textContent = open
            ? `${section.name} — Gate Open: ${gate.label}`
            : `${section.name} — Gate Locked: Calibrate ${gate.requiredVessel}`;
        }
        return;
      }
    }

    const sections = Object.values(this.sections);
    if (this.level === 3 && sections.every((s) => this.isSectionSolved(s))) {
      if (statusEl) {
        statusEl.textContent = "All 3 Conservatory Levels Mastered! The Glasshouse is in complete harmony.";
      }
      return;
    }

    if (statusEl) statusEl.textContent = `${section.name} — Walk with WASD / Arrow keys (Hold Shift to sneak).`;
  }

  render() {
    this.renderBackdrop();
    this.renderGlassWalls();
    this.renderWalkwayAndWater();
    this.renderContaminationZone();
    this.renderGatesAndStations();
    this.renderWaterClock();
    this.renderVessels();
    this.renderPlantsAndFlowers();
    this.renderSentry();
    this.renderPlayer();
    this.renderMotes();
    this.renderContaminationOverlay();
    this.renderCursor();
  }

  renderBackdrop() {
    const { ctx, width, height } = this;
    const section = this.sections[this.currentSectionId];
    const sky = ctx.createLinearGradient(0, 0, 0, height);
    sky.addColorStop(0, section.skyTop);
    sky.addColorStop(0.55, section.skyMid);
    sky.addColorStop(1, "#102019");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Soft diagonal sunbeams streaming through the glass roof
    ctx.save();
    const beamPulse = 0.12 + 0.04 * Math.sin(this.time * 0.8);
    const beamGrad = ctx.createLinearGradient(180, 0, 520, height);
    beamGrad.addColorStop(0, `rgba(255, 240, 190, ${beamPulse})`);
    beamGrad.addColorStop(1, "rgba(255, 240, 190, 0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(160, 0);
    ctx.lineTo(340, 0);
    ctx.lineTo(640, height);
    ctx.lineTo(380, height);
    ctx.closePath();
    ctx.fill();

    // Secondary soft sunbeam
    ctx.beginPath();
    ctx.moveTo(520, 0);
    ctx.lineTo(640, 0);
    ctx.lineTo(880, height);
    ctx.lineTo(710, height);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  renderGlassWalls() {
    const { ctx, width, height } = this;
    const horizonY = 330;
    const archCount = 5;
    const archWidth = width / archCount;

    // Translucent glass panes + diagonal glass reflections
    ctx.fillStyle = "rgba(180, 230, 210, 0.05)";
    ctx.fillRect(0, 0, width, horizonY);

    ctx.save();
    ctx.fillStyle = "rgba(220, 250, 240, 0.05)";
    for (let gx = 40; gx < width; gx += 190) {
      ctx.beginPath();
      ctx.moveTo(gx, 20);
      ctx.lineTo(gx + 36, 20);
      ctx.lineTo(gx - 24, horizonY);
      ctx.lineTo(gx - 60, horizonY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Ironwork arches & vertical mullions
    ctx.strokeStyle = "rgba(185, 225, 200, 0.28)";
    ctx.lineWidth = 3;
    for (let i = 0; i < archCount; i++) {
      const x = i * archWidth;
      ctx.beginPath();
      ctx.moveTo(x, horizonY);
      ctx.lineTo(x, 110);
      ctx.arc(x + archWidth / 2, 110, archWidth / 2, Math.PI, 0, false);
      ctx.lineTo(x + archWidth, horizonY);
      ctx.stroke();

      // Horizontal glazing bars
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "rgba(185, 225, 200, 0.15)";
      for (const barY of [165, 225, 285]) {
        ctx.beginPath();
        ctx.moveTo(x, barY);
        ctx.lineTo(x + archWidth, barY);
        ctx.stroke();
      }
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(185, 225, 200, 0.28)";
    }

    // Low brick/stone conservatory knee-wall
    ctx.fillStyle = "#24332c";
    ctx.fillRect(0, horizonY, width, 24);
    ctx.fillStyle = "#354a40";
    ctx.fillRect(0, horizonY, width, 4);
  }

  renderWalkwayAndWater() {
    const { ctx, width, height } = this;
    const topY = 354;

    // Garden soil beds on left and right
    ctx.fillStyle = "#231914";
    ctx.fillRect(0, topY, width, height - topY);

    // Left & Right Water Channels (perspective)
    const drawChannel = (topLeft, topRight, botLeft, botRight) => {
      const waterGrad = ctx.createLinearGradient(0, topY, 0, height);
      waterGrad.addColorStop(0, "#1d4e5f");
      waterGrad.addColorStop(1, "#123440");
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      ctx.moveTo(topLeft, topY);
      ctx.lineTo(topRight, topY);
      ctx.lineTo(botRight, height);
      ctx.lineTo(botLeft, height);
      ctx.closePath();
      ctx.fill();

      // Subtle animated water shimmer & caustic sparkles
      ctx.strokeStyle = "rgba(170, 230, 245, 0.25)";
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const t = ((i / 6) + (this.time * 0.08)) % 1;
        const y = topY + t * (height - topY);
        const lx = topLeft + (botLeft - topLeft) * t;
        const rx = topRight + (botRight - topRight) * t;
        const wave = Math.sin(this.time * 2.2 + i) * 4;
        ctx.beginPath();
        ctx.moveTo(lx + 6 + wave, y);
        ctx.lineTo(rx - 6 + wave, y);
        ctx.stroke();
      }
    };

    drawChannel(320, 385, 210, 310);
    drawChannel(575, 640, 650, 750);

    // Central Stone Walkway (perspective)
    const pathGrad = ctx.createLinearGradient(0, topY, 0, height);
    pathGrad.addColorStop(0, "#6c757d");
    pathGrad.addColorStop(1, "#495057");
    ctx.fillStyle = pathGrad;
    ctx.beginPath();
    ctx.moveTo(395, topY);
    ctx.lineTo(565, topY);
    ctx.lineTo(640, height);
    ctx.lineTo(320, height);
    ctx.closePath();
    ctx.fill();

    // Stone paving joints
    ctx.strokeStyle = "rgba(30, 35, 38, 0.45)";
    ctx.lineWidth = 1.5;
    for (let row = 1; row <= 6; row++) {
      const t = row / 7;
      const y = topY + t * (height - topY);
      const lx = 395 + (320 - 395) * t;
      const rx = 565 + (640 - 565) * t;
      ctx.beginPath();
      ctx.moveTo(lx, y);
      ctx.lineTo(rx, y);
      ctx.stroke();
    }

    // Horizontal cross-pathway connecting gates & water stations
    ctx.fillStyle = "rgba(95, 105, 112, 0.65)";
    ctx.fillRect(0, 430, width, 34);
  }

  renderGatesAndStations() {
    const { ctx } = this;
    const section = this.sections[this.currentSectionId];

    // Water Station (stone basin with glowing water)
    const ws = section.waterStation;
    ctx.fillStyle = "#5c676d";
    ctx.beginPath();
    ctx.ellipse(ws.x, ws.y, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2b7a91";
    ctx.beginPath();
    ctx.ellipse(ws.x, ws.y - 2, 20, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gateways to connected greenhouse sections
    for (const gate of section.gates) {
      const open = this.isGateOpen(gate, section);
      ctx.strokeStyle = open ? "#72efdd" : "#8a6d3b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(gate.x, gate.y - 18, 18, Math.PI, 0, false);
      ctx.lineTo(gate.x + 18, gate.y + 8);
      ctx.moveTo(gate.x - 18, gate.y - 18);
      ctx.lineTo(gate.x - 18, gate.y + 8);
      ctx.stroke();

      if (open) {
        ctx.fillStyle = "rgba(114, 239, 221, 0.25)";
        ctx.beginPath();
        ctx.arc(gate.x, gate.y - 10, 14, 0, Math.PI * 2);
        ctx.fill();

        if (gate.openTimer !== undefined) {
          ctx.font = "600 11px 'Segoe UI', sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#72efdd";
          ctx.fillText(`${Math.ceil(gate.openTimer)}s`, gate.x, gate.y - 42);
        }
      } else {
        // Locked iron bars
        ctx.lineWidth = 2;
        for (const bx of [-7, 0, 7]) {
          ctx.beginPath();
          ctx.moveTo(gate.x + bx, gate.y - 26);
          ctx.lineTo(gate.x + bx, gate.y + 8);
          ctx.stroke();
        }
      }
    }
  }

  renderWaterClock() {
    const { ctx, time } = this;
    const wc = this.sections[this.currentSectionId].waterClock;
    const x = wc.x;
    const y = wc.y;
    const glassH = 44;
    const glassW = 20;

    // Brass pedestal
    ctx.fillStyle = "#8a6d3b";
    ctx.fillRect(x - 14, y - 4, 28, 8);

    // Glass vessel
    ctx.fillStyle = "rgba(180, 235, 245, 0.15)";
    ctx.strokeStyle = "#d9b36c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x - glassW / 2, y - glassH - 4, glassW, glassH, 4);
    ctx.fill();
    ctx.stroke();

    // Glowing water level inside the vessel
    const fillH = Math.max(2, (glassH - 4) * wc.level);
    const waterGrad = ctx.createLinearGradient(0, y - fillH - 6, 0, y - 6);
    waterGrad.addColorStop(0, "#72efdd");
    waterGrad.addColorStop(1, "#2b7a91");
    ctx.fillStyle = waterGrad;
    ctx.fillRect(x - glassW / 2 + 2, y - fillH - 6, glassW - 4, fillH);

    // Rotating arcane timing dial above the clock
    const dialY = y - glassH - 16;
    ctx.strokeStyle = "#e8c574";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, dialY, 9, 0, Math.PI * 2);
    ctx.stroke();

    const handAngle = -Math.PI / 2 + (1 - wc.level) * Math.PI * 2 + Math.sin(time * 2) * 0.03;
    ctx.beginPath();
    ctx.moveTo(x, dialY);
    ctx.lineTo(x + Math.cos(handAngle) * 7, dialY + Math.sin(handAngle) * 7);
    ctx.stroke();
  }

  isVesselCalibrated(vessel) {
    return Math.abs(vessel.level - vessel.target) <= 0.01;
  }

  isGateOpen(gate, section) {
    if (!gate.requiredVessel) return true;
    const vessel = section.vessels.find((v) => v.label === gate.requiredVessel);
    return vessel ? this.isVesselCalibrated(vessel) : true;
  }

  renderVessels() {
    const { ctx } = this;
    const vessels = this.sections[this.currentSectionId].vessels;

    for (const v of vessels) {
      const calibrated = this.isVesselCalibrated(v);
      const w = v.shape === "chalice" ? 22 : v.shape === "flask" ? 20 : 18;
      const h = 30;

      // Vessel shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
      ctx.beginPath();
      ctx.ellipse(v.x, v.y + 3, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Vessel body
      ctx.fillStyle = "rgba(195, 235, 240, 0.16)";
      ctx.strokeStyle = calibrated ? "#72efdd" : "#d9b36c";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(v.x - w / 2, v.y - h, w, h, v.shape === "flask" ? 8 : 4);
      ctx.fill();
      ctx.stroke();

      // Graduation tick marks (25%, 50%, 75%)
      ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
      ctx.lineWidth = 1;
      for (const frac of [0.25, 0.5, 0.75]) {
        const ty = v.y - 2 - (h - 4) * frac;
        ctx.beginPath();
        ctx.moveTo(v.x - w / 2 + 1, ty);
        ctx.lineTo(v.x - w / 2 + 5, ty);
        ctx.stroke();
      }

      // Water fill inside vessel
      if (v.level > 0) {
        const fillH = Math.max(2, (h - 4) * v.level);
        ctx.fillStyle = calibrated ? "rgba(114, 239, 221, 0.8)" : "rgba(64, 164, 200, 0.75)";
        ctx.fillRect(v.x - w / 2 + 2, v.y - fillH - 2, w - 4, fillH);
      }

      // Target calibration mark
      const targetY = v.y - 2 - (h - 4) * v.target;
      ctx.strokeStyle = "#e8c574";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(v.x - w / 2 - 4, targetY);
      ctx.lineTo(v.x + w / 2 + 4, targetY);
      ctx.stroke();

      // Visual indicator above vessel (percentage + ✓ or ▲/▼)
      ctx.font = "600 10px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      const pct = `${Math.round(v.level * 100)}%`;
      const indicator = calibrated ? "✓" : v.level < v.target ? "▲" : "▼";
      ctx.fillStyle = calibrated ? "#72efdd" : "#e8c574";
      ctx.fillText(`${pct} ${indicator}`, v.x, v.y - h - 6);

      // Adjustment cooldown bar when player is near and adjusting
      if (this.adjustCooldown > 0 && Math.hypot(this.player.x - v.x, this.player.y - v.y) < 48) {
        const barW = 24;
        const frac = this.adjustCooldown / 0.45;
        ctx.fillStyle = "rgba(232, 197, 116, 0.85)";
        ctx.fillRect(v.x - barW / 2, v.y + 8, barW * frac, 3);
      }
    }
  }

  renderPlantsAndFlowers() {
    const { ctx } = this;

    for (const p of this.plants) {
      const gust = Math.sin(this.time * 0.7) * 2.5;
      const sway = Math.sin(this.time * 1.6 + p.swayOffset) * 4.5 + gust;
      const topX = p.x + sway;
      const topY = p.y - p.height;

      // Stem
      ctx.strokeStyle = p.leafColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.quadraticCurveTo(p.x + sway * 0.4, p.y - p.height * 0.5, topX, topY);
      ctx.stroke();

      // Leaves
      ctx.fillStyle = p.leafColor;
      ctx.beginPath();
      ctx.ellipse(p.x - 6 + sway * 0.3, p.y - p.height * 0.45, 7, 3.5, -0.5, 0, Math.PI * 2);
      ctx.ellipse(p.x + 6 + sway * 0.3, p.y - p.height * 0.55, 7, 3.5, 0.5, 0, Math.PI * 2);
      ctx.fill();

      if (p.type === "flower") {
        // Petals
        ctx.fillStyle = p.petalColor;
        for (let i = 0; i < p.petals; i++) {
          const angle = (i / p.petals) * Math.PI * 2 + this.time * 0.15;
          const px = topX + Math.cos(angle) * 6;
          const py = topY + Math.sin(angle) * 6;
          ctx.beginPath();
          ctx.arc(px, py, 4.2, 0, Math.PI * 2);
          ctx.fill();
        }
        // Flower center
        ctx.fillStyle = "#f4d35e";
        ctx.beginPath();
        ctx.arc(topX, topY, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  renderSentry() {
    const { ctx, time } = this;
    const s = this.sections[this.currentSectionId].sentry;
    const stride = Math.sin(time * (s.alert ? 12 : 8));
    const bob = Math.abs(stride) * 2.5;
    const x = s.x;
    const y = s.y - bob;

    // Detection zone on the floor
    ctx.fillStyle = s.alert ? "rgba(255, 77, 109, 0.16)" : "rgba(114, 239, 221, 0.08)";
    ctx.strokeStyle = s.alert ? "rgba(255, 77, 109, 0.45)" : "rgba(114, 239, 221, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 4, s.detectionRadius, s.detectionRadius * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 4, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated walking legs
    ctx.strokeStyle = "#2b2d42";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 4);
    ctx.lineTo(x - 4, y + 3 + stride * 3);
    ctx.moveTo(x + 4, y - 4);
    ctx.lineTo(x + 4, y + 3 - stride * 3);
    ctx.stroke();

    // Brass/slate sentry cloak
    ctx.fillStyle = s.alert ? "#9e2a2b" : "#4a5759";
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 24, 20, 22, 5);
    ctx.fill();

    // Hooded head
    ctx.fillStyle = "#2b2d42";
    ctx.beginPath();
    ctx.arc(x, y - 30, 8, 0, Math.PI * 2);
    ctx.fill();

    // Glowing visor
    ctx.fillStyle = s.alert ? "#ff4d6d" : "#72efdd";
    ctx.fillRect(x - 4, y - 31 + s.facingY * 1.5, 8, 2.5);

    // Alert indicator when noise is excessive
    if (s.alert) {
      ctx.font = "bold 14px 'Segoe UI', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#ff4d6d";
      ctx.fillText("!", x, y - 44);
    }
  }

  renderPlayer() {
    const { ctx, player, time } = this;
    const bob = player.moving ? Math.abs(Math.sin(time * (player.sneaking ? 6 : 10))) * (player.sneaking ? 1.5 : 3) : 0;
    const crouch = player.sneaking ? 3 : 0;
    const x = player.x;
    const y = player.y - bob + crouch;

    // Ground shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 4, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Coat / body
    ctx.fillStyle = "#3a6b54";
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 24, 20, 22, 6);
    ctx.fill();

    // Head
    ctx.fillStyle = "#f2d3b3";
    ctx.beginPath();
    ctx.arc(x, y - 30, 8, 0, Math.PI * 2);
    ctx.fill();

    // Botanist straw hat
    ctx.fillStyle = "#d9b36c";
    ctx.beginPath();
    ctx.ellipse(x, y - 35, 14, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, y - 36, 7.5, Math.PI, 0);
    ctx.fill();
  }

  renderMotes() {
    const { ctx, time } = this;
    for (const m of this.motes) {
      const pulse = 0.65 + 0.35 * Math.sin(time * m.pulseSpeed + m.phase);
      const a = m.alpha * pulse;

      // Soft outer bioluminescent glow
      const glow = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 3.5);
      glow.addColorStop(0, `rgba(${m.color}, ${a})`);
      glow.addColorStop(1, `rgba(${m.color}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Bright spore core
      ctx.fillStyle = `rgba(255, 255, 255, ${a * 0.9})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const rp of this.ripples) {
      ctx.strokeStyle = `rgba(170, 230, 245, ${rp.alpha})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  renderContaminationZone() {
    const { ctx, time } = this;
    const c = this.sections[this.currentSectionId].contamination;
    if (!c) return;

    const pulse = 0.85 + 0.15 * Math.sin(time * 2.5);
    const grad = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, c.radius * pulse);
    grad.addColorStop(0, "rgba(157, 78, 221, 0.45)");
    grad.addColorStop(0.65, "rgba(123, 44, 191, 0.22)");
    grad.addColorStop(1, "rgba(123, 44, 191, 0)");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, c.radius * pulse, c.radius * 0.55 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  renderContaminationOverlay() {
    if (this.contaminationTimer <= 0) return;
    const { ctx, width, height } = this;
    const alpha = Math.min(0.55, (this.contaminationTimer / 4.0) * 0.55);
    const vignette = ctx.createRadialGradient(
      width / 2, height / 2, width * 0.18,
      width / 2, height / 2, width * 0.65
    );
    vignette.addColorStop(0, `rgba(90, 24, 154, ${alpha * 0.25})`);
    vignette.addColorStop(1, `rgba(36, 0, 70, ${alpha})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }

  renderCursor() {
    const { ctx } = this;
    ctx.strokeStyle = this.mouse.down
      ? "rgba(232, 197, 116, 0.9)"
      : "rgba(168, 218, 181, 0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(this.mouse.x, this.mouse.y, this.mouse.down ? 10 : 14, 0, Math.PI * 2);
    ctx.stroke();
  }
}
