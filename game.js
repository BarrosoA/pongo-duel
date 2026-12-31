(() => {
  "use strict";

  const CANVAS_W = 960;
  const CANVAS_H = 600;
  const ARENA = {
    x: 56,
    y: 52,
    w: CANVAS_W - 112,
    h: CANVAS_H - 104,
  };
  ARENA.right = ARENA.x + ARENA.w;
  ARENA.bottom = ARENA.y + ARENA.h;
  ARENA.cx = ARENA.x + ARENA.w * 0.5;
  ARENA.cy = ARENA.y + ARENA.h * 0.5;

  const MAX_HEARTS = 3;
  const SAMURAI_RADIUS = 19;
  const BULLET_RADIUS = 8;

  const MOVE_SPEED = 248;
  const DASH_SPEED = 690;
  const DASH_DURATION = 0.145;
  const DASH_COOLDOWN = 1.6;

  const SLASH_DURATION = 0.19;
  const SLASH_ACTIVE_END = 0.165;
  const SLASH_COOLDOWN = 0.72;
  const SLASH_RADIUS = 78;
  const SLASH_HALF_ARC = (62 * Math.PI) / 180;
  // dash-slash upgrades: wider forward arc, longer reach, slightly longer active window
  const DASH_SLASH_GRACE = 0.26;
  const SLASH_DASH_DURATION = 0.24;
  const SLASH_DASH_RADIUS_BONUS = 24;
  const SLASH_DASH_HALF_ARC = (86 * Math.PI) / 180;
  const DASH_SLASH_SPEED_BONUS = 55;

  const HIT_INVULN = 1.2;
  const REFLECT_BASE_SPEED = 470;
  const REFLECT_SPEED_STEP = 58;
  const REFLECT_MAX_SPEED = 780;
  const BASE_BULLET_SPEED_SCALE = 1.25; // old 1.25x is now default 1.0x

  const INPUT_BUFFER_TIME = 0.12;
  const ULT_MAX_CHARGE = 10;
  const BULLET_DEFLECT_COOLDOWN = 0.08;
  const BULLET_CLASH_WINDOW = 0.14;
  const STORM_CHARGE_DURATION = 1.15;
  const STORM_SPEED_BONUS = 120;
  const POWERUP_RADIUS = 16;
  const POWERUP_LIFETIME = 11.5;
  const POWERUP_MAX_ACTIVE = 2;
  const BUFF_SPEED_DURATION = 6.0;
  const BUFF_DASH_DURATION = 6.5;
  const BUFF_SLASH_DURATION = 6.5;
  const BUFF_SPEED_MULT = 1.38;
  const BUFF_DASH_CD_MULT = 0.5;
  const BUFF_SLASH_CD_MULT = 0.55;
  const BUFF_SLASH_RADIUS_BONUS = 18;
  const POWERUP_TYPES = ["heart", "speed", "dash", "slash"];
  const FIXED_DT = 1 / 240;
  const MAX_SUBSTEPS = 12;
  const TRAIL_STEP_SQ = 8 * 8;
  const MAX_PARTICLES = 150;
  const TRAIL_CAP_NEUTRAL = 7;
  const TRAIL_CAP_REFLECTED = 12;

  const DIFFICULTIES = {
    easy: {
      moveScale: 0.74,
      reactionDelay: 0.21,
      deflectChance: 0.58,
      dashChance: 0.35,
      seekNeutral: 0.35,
      decisionInterval: 0.22,
      mistakeCooldown: 0.3,
    },
    normal: {
      moveScale: 0.9,
      reactionDelay: 0.11,
      deflectChance: 0.82,
      dashChance: 0.62,
      seekNeutral: 0.65,
      decisionInterval: 0.13,
      mistakeCooldown: 0.16,
    },
    hard: {
      moveScale: 1.0,
      reactionDelay: 0.055,
      deflectChance: 0.94,
      dashChance: 0.84,
      seekNeutral: 0.9,
      decisionInterval: 0.075,
      mistakeCooldown: 0.07,
    },
  };

  // 8 selectable samurai visual styles (crest: "diamond" | "horns" | "crescent")
  const SAMURAI_STYLES = [
    {
      id: "crimson",
      name: "CRIMSON",
      crestShape: "horns",
      palette: {
        haori: "#9d2520",
        trim: "#f06a58",
        hat: "#3c322d",
        hatRim: "#1c1613",
        scarf: "#d63b30",
        slashCore: "#ffe5db",
        slashEdge: "#cf382e",
        crest: "#e4b242",
        trailDim: "rgba(232, 68, 56, 0.3)",
        trailBright: "rgba(232, 68, 56, 0.78)",
        glow: "rgba(239, 99, 81, 0.44)",
        core: "#ffe4dc",
        stroke: "#a8241d",
        dot: "#f05848",
        spark: "#ffb088",
      },
    },
    {
      id: "azure",
      name: "BLUE",
      crestShape: "diamond",
      palette: {
        haori: "#1f4f7e",
        trim: "#67b6f2",
        hat: "#c8a96e",
        hatRim: "#6c522c",
        scarf: "#3e97de",
        slashCore: "#d7f0ff",
        slashEdge: "#2b82d1",
        crest: "#67b6f2",
        trailDim: "rgba(54, 152, 232, 0.3)",
        trailBright: "rgba(54, 152, 232, 0.76)",
        glow: "rgba(79, 163, 227, 0.42)",
        core: "#dff3ff",
        stroke: "#1b65a6",
        dot: "#49a6f0",
        spark: "#8cd3ff",
      },
    },
    {
      id: "jade",
      name: "JADE",
      crestShape: "diamond",
      palette: {
        haori: "#1f6e52",
        trim: "#5ce0ad",
        hat: "#b8aa83",
        hatRim: "#3d5446",
        scarf: "#28b882",
        slashCore: "#dcffef",
        slashEdge: "#1c9c6c",
        crest: "#6bf0bd",
        trailDim: "rgba(40, 184, 130, 0.3)",
        trailBright: "rgba(40, 184, 130, 0.76)",
        glow: "rgba(92, 224, 173, 0.42)",
        core: "#e0fff3",
        stroke: "#166b4c",
        dot: "#38d99c",
        spark: "#96f7d2",
      },
    },
    {
      id: "amber",
      name: "AMBER",
      crestShape: "horns",
      palette: {
        haori: "#9c6313",
        trim: "#f5c24e",
        hat: "#4e3927",
        hatRim: "#261a10",
        scarf: "#e09d24",
        slashCore: "#fff5d6",
        slashEdge: "#cc8310",
        crest: "#ffe07d",
        trailDim: "rgba(224, 157, 36, 0.3)",
        trailBright: "rgba(224, 157, 36, 0.78)",
        glow: "rgba(245, 194, 78, 0.44)",
        core: "#fff6d9",
        stroke: "#945a0c",
        dot: "#f7bc3b",
        spark: "#ffe08a",
      },
    },
    {
      id: "obsidian",
      name: "OBSIDIAN",
      crestShape: "horns",
      palette: {
        haori: "#23262e",
        trim: "#cbd5e1",
        hat: "#12141a",
        hatRim: "#2b303a",
        scarf: "#d93d4a",
        slashCore: "#ffe6e8",
        slashEdge: "#d93d4a",
        crest: "#f2505d",
        trailDim: "rgba(180, 196, 218, 0.28)",
        trailBright: "rgba(226, 232, 240, 0.8)",
        glow: "rgba(220, 230, 245, 0.38)",
        core: "#f8fafc",
        stroke: "#334155",
        dot: "#f2505d",
        spark: "#e2e8f0",
      },
    },
    {
      id: "sakura",
      name: "SAKURA",
      crestShape: "crescent",
      palette: {
        haori: "#9c4460",
        trim: "#ff9ebb",
        hat: "#e3d4c2",
        hatRim: "#855262",
        scarf: "#f27ca0",
        slashCore: "#fff0f5",
        slashEdge: "#e05a84",
        crest: "#ffc7da",
        trailDim: "rgba(242, 124, 160, 0.3)",
        trailBright: "rgba(255, 158, 187, 0.78)",
        glow: "rgba(255, 168, 196, 0.44)",
        core: "#fff0f5",
        stroke: "#ad395d",
        dot: "#ff7aa3",
        spark: "#ffc2d6",
      },
    },
    {
      id: "violet",
      name: "VIOLET",
      crestShape: "crescent",
      palette: {
        haori: "#4c2c7a",
        trim: "#c299ff",
        hat: "#2a2038",
        hatRim: "#130c1c",
        scarf: "#915ce6",
        slashCore: "#f2e8ff",
        slashEdge: "#7c42d9",
        crest: "#e3ccff",
        trailDim: "rgba(155, 102, 235, 0.3)",
        trailBright: "rgba(194, 153, 255, 0.78)",
        glow: "rgba(176, 128, 255, 0.44)",
        core: "#f3eaff",
        stroke: "#5b2da3",
        dot: "#b37aff",
        spark: "#dcc4ff",
      },
    },
    {
      id: "ivory",
      name: "IVORY",
      crestShape: "diamond",
      palette: {
        haori: "#ded6c5",
        trim: "#e64e45",
        hat: "#f2ebd9",
        hatRim: "#73634f",
        scarf: "#c93830",
        slashCore: "#ffffff",
        slashEdge: "#d6a64c",
        crest: "#c93830",
        trailDim: "rgba(235, 224, 198, 0.3)",
        trailBright: "rgba(255, 248, 230, 0.82)",
        glow: "rgba(255, 242, 210, 0.42)",
        core: "#fffdf7",
        stroke: "#a33129",
        dot: "#e64e45",
        spark: "#fff3d1",
      },
    },
  ];
  const STYLE_MAP = new Map(SAMURAI_STYLES.map((s) => [s.id, s]));

  // up to 4 playable / ai samurai slots with non-overlapping keyboard bindings
  const SLOT_DEFS = [
    {
      id: "p1",
      label: "P1",
      defaultStyle: "crimson",
      defaultRole: "human",
      defaultTeam: "A",
      keyLabel: "Arrows · Z / X / C",
      slashKey: "Z",
      dashKey: "X",
      ultKey: "C",
      bindings: {
        up: ["ArrowUp"],
        down: ["ArrowDown"],
        left: ["ArrowLeft"],
        right: ["ArrowRight"],
        slash: ["KeyZ"],
        dash: ["KeyX"],
        ult: ["KeyC"],
      },
    },
    {
      id: "p2",
      label: "P2",
      defaultStyle: "azure",
      defaultRole: "ai",
      defaultTeam: "B",
      keyLabel: "WASD · F / G / H",
      slashKey: "F",
      dashKey: "G",
      ultKey: "H",
      bindings: {
        up: ["KeyW"],
        down: ["KeyS"],
        left: ["KeyA"],
        right: ["KeyD"],
        slash: ["KeyF"],
        dash: ["KeyG"],
        ult: ["KeyH"],
      },
    },
    {
      id: "p3",
      label: "P3",
      defaultStyle: "jade",
      defaultRole: "off",
      defaultTeam: "A",
      keyLabel: "IJKL · U / O / Y",
      slashKey: "U",
      dashKey: "O",
      ultKey: "Y",
      bindings: {
        up: ["KeyI"],
        down: ["KeyK"],
        left: ["KeyJ"],
        right: ["KeyL"],
        slash: ["KeyU"],
        dash: ["KeyO"],
        ult: ["KeyY"],
      },
    },
    {
      id: "p4",
      label: "P4",
      defaultStyle: "amber",
      defaultRole: "off",
      defaultTeam: "B",
      keyLabel: "Num8456 · 1 / 2 / 3",
      slashKey: "1",
      dashKey: "2",
      ultKey: "3",
      bindings: {
        up: ["Numpad8"],
        down: ["Numpad5"],
        left: ["Numpad4"],
        right: ["Numpad6"],
        slash: ["Numpad1", "Numpad0"],
        dash: ["Numpad2", "NumpadEnter"],
        ult: ["Numpad3"],
      },
    },
  ];

  // perimeter stone lantern launch ports
  const LANTERNS = [
    { x: ARENA.x + ARENA.w * 0.24, y: ARENA.y - 20, nx: 0, ny: 1 },
    { x: ARENA.x + ARENA.w * 0.5, y: ARENA.y - 20, nx: 0, ny: 1 },
    { x: ARENA.x + ARENA.w * 0.76, y: ARENA.y - 20, nx: 0, ny: 1 },
    { x: ARENA.x + ARENA.w * 0.24, y: ARENA.bottom + 20, nx: 0, ny: -1 },
    { x: ARENA.x + ARENA.w * 0.5, y: ARENA.bottom + 20, nx: 0, ny: -1 },
    { x: ARENA.x + ARENA.w * 0.76, y: ARENA.bottom + 20, nx: 0, ny: -1 },
    { x: ARENA.x - 20, y: ARENA.y + ARENA.h * 0.3, nx: 1, ny: 0 },
    { x: ARENA.x - 20, y: ARENA.y + ARENA.h * 0.7, nx: 1, ny: 0 },
    { x: ARENA.right + 20, y: ARENA.y + ARENA.h * 0.3, nx: -1, ny: 0 },
    { x: ARENA.right + 20, y: ARENA.y + ARENA.h * 0.7, nx: -1, ny: 0 },
  ];

  // shared directional perimeter emitter housing oriented toward arena
  function drawEmitterPort(c, l, opts = {}) {
    const body = opts.body || "#4f4a44";
    const bodyHi = opts.bodyHi || "rgba(255,255,255,0.14)";
    const stroke = opts.stroke || "#1d1815";
    const core = opts.core || "#ffd97d";
    const coreInner = opts.coreInner || "#fff8de";
    const glow = opts.glow || null;
    const glowR = opts.glowR || 20;
    const angle = Math.atan2(l.ny, l.nx);

    c.save();
    c.translate(l.x, l.y);
    c.rotate(angle);

    if (glow) {
      const g = c.createRadialGradient(5, 0, 1, 5, 0, glowR);
      g.addColorStop(0, glow);
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(5, 0, glowR, 0, Math.PI * 2);
      c.fill();
    }

    // soft shadow grounding emitter onto frame rim
    c.fillStyle = "rgba(0,0,0,0.34)";
    c.beginPath();
    c.roundRect(-10, -10.5, 25, 23, opts.square ? 2 : 5);
    c.fill();

    // main beveled housing
    c.fillStyle = body;
    c.strokeStyle = stroke;
    c.lineWidth = 2;
    c.beginPath();
    if (opts.square) {
      c.rect(-10, -11, 18, 22);
    } else {
      c.moveTo(-10, -8);
      c.lineTo(-6, -11.5);
      c.lineTo(5, -11.5);
      c.lineTo(8, -7);
      c.lineTo(8, 7);
      c.lineTo(5, 11.5);
      c.lineTo(-6, 11.5);
      c.lineTo(-10, 8);
      c.closePath();
    }
    c.fill();
    c.stroke();

    // subtle back-plate highlight bevel
    c.strokeStyle = bodyHi;
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(-7, -8.5);
    c.lineTo(-7, 8.5);
    c.stroke();

    // forward tapered nozzle pointing straight into the arena
    c.fillStyle = stroke;
    c.beginPath();
    c.moveTo(6, -7.2);
    c.lineTo(13.5, -5.2);
    c.lineTo(13.5, 5.2);
    c.lineTo(6, 7.2);
    c.closePath();
    c.fill();

    c.fillStyle = body;
    c.beginPath();
    c.moveTo(6, -5.5);
    c.lineTo(11.8, -4.0);
    c.lineTo(11.8, 4.0);
    c.lineTo(6, 5.5);
    c.closePath();
    c.fill();

    // recessed dark bore slit and bright inner core
    c.fillStyle = "#120f0d";
    c.fillRect(8.5, -3.5, 4.2, 7.0);
    c.fillStyle = core;
    c.fillRect(6.5, -3.0, 3.6, 6.0);
    c.fillStyle = coreInner;
    c.fillRect(8.2, -1.6, 2.0, 3.2);

    // crisp bracket notches on top/bottom housing edges
    c.fillStyle = core;
    c.globalAlpha = 0.72;
    c.fillRect(-1.5, -9.2, 3, 2.1);
    c.fillRect(-1.5, 7.1, 3, 2.1);
    c.restore();
  }

  // web audio synthesizer with cached buffers, limiter bus, and short dojo reverb
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.volume = 0.55;
      this.musicVolume = 0.55;
      this.musicStopped = true;
      this.musicDucked = false;
      this.master = null;
      this.dry = null;
      this.wet = null;
      this.noiseWhite = null;
      this.noiseSoft = null;
      this.lastChargeAt = 0;
      this.lastClashAt = 0;
      this.lastFireAt = 0;
      this.bgMusic = typeof document !== "undefined" ? document.getElementById("bgMusic") : null;
    }

    _syncBgMusic(ducked = this.musicDucked, stopped = this.musicStopped) {
      this.musicDucked = Boolean(ducked);
      this.musicStopped = Boolean(stopped);
      if (!this.bgMusic) return;
      const targetVol = this.muted ? 0 : this.volume * this.musicVolume * (this.musicDucked ? 0.42 : 1.0);
      if (typeof this.bgMusic.volume === "number" || "volume" in this.bgMusic) {
        this.bgMusic.volume = Math.max(0, Math.min(1, targetVol));
      }
      if (this.muted || this.musicVolume <= 0.001 || this.musicStopped) {
        this.bgMusic.pause?.();
        if (this.musicStopped && "currentTime" in this.bgMusic) {
          this.bgMusic.currentTime = 0;
        }
      } else if (typeof this.bgMusic.play === "function") {
        const res = this.bgMusic.play();
        if (res && typeof res.catch === "function") res.catch(() => {});
      }
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.12;

      const master = ctx.createGain();
      master.gain.value = this.volume;
      master.connect(comp).connect(ctx.destination);
      this.master = master;

      const dry = ctx.createGain();
      dry.gain.value = 1.0;
      dry.connect(master);
      this.dry = dry;

      const reverb = ctx.createConvolver();
      reverb.buffer = this._buildImpulse(0.55, 2.8);
      const revFilter = ctx.createBiquadFilter();
      revFilter.type = "lowpass";
      revFilter.frequency.value = 3400;
      const wet = ctx.createGain();
      wet.gain.value = 0.24;
      wet.connect(reverb).connect(revFilter).connect(master);
      this.wet = wet;

      // pre-generate shared noise buffers once (zero gc churn per sfx)
      this.noiseWhite = this._buildNoise(0.5, false);
      this.noiseSoft = this._buildNoise(0.45, true);
      this._syncBgMusic();
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.master && this.ctx) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues?.(now);
        this.master.gain.setTargetAtTime?.(this.muted ? 0 : this.volume, now, 0.04);
      }
      this._syncBgMusic();
      return this.muted;
    }

    setVolume(level) {
      const parsed = Number(level);
      this.volume = Number.isFinite(parsed) ? clamp(parsed, 0, 1) : 0.9;
      if (this.master && this.ctx && !this.muted) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues?.(now);
        this.master.gain.setTargetAtTime?.(this.volume, now, 0.03);
      }
      this._syncBgMusic();
      return this.volume;
    }

    setMusicVolume(level) {
      const parsed = Number(level);
      this.musicVolume = Number.isFinite(parsed) ? clamp(parsed, 0, 1) : 0.35;
      this._syncBgMusic();
      return this.musicVolume;
    }

    countdownTick(finalGo = false) {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(finalGo ? 1920 : 1240, now);
      osc.frequency.exponentialRampToValueAtTime(finalGo ? 880 : 680, now + 0.05);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = finalGo ? 1750 : 1300;
      bp.Q.value = 3.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(finalGo ? 0.24 : 0.16, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(bp).connect(g);
      this._route(g, 0.9, 0.45);
      osc.start(now);
      osc.stop(now + 0.095);
    }

    _ready() {
      return !this.muted && this.ctx && this.master && this.ctx.state !== "closed";
    }

    _buildNoise(duration, soft) {
      const sr = this.ctx.sampleRate;
      const len = Math.max(1, Math.floor(sr * duration));
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let prev = 0;
      for (let i = 0; i < len; i += 1) {
        const w = Math.random() * 2 - 1;
        if (soft) {
          prev = prev * 0.65 + w * 0.35;
          data[i] = prev * 1.4;
        } else {
          data[i] = w;
        }
      }
      return buf;
    }

    _buildImpulse(duration, decay) {
      const sr = this.ctx.sampleRate;
      const len = Math.max(1, Math.floor(sr * duration));
      const buf = this.ctx.createBuffer(2, len, sr);
      for (let ch = 0; ch < 2; ch += 1) {
        const data = buf.getChannelData(ch);
        for (let i = 0; i < len; i += 1) {
          const env = Math.pow(1 - i / len, decay);
          data[i] = (Math.random() * 2 - 1) * env;
        }
      }
      return buf;
    }

    _route(node, dryAmt = 1, wetAmt = 0) {
      if (dryAmt > 0) {
        const d = this.ctx.createGain();
        d.gain.value = dryAmt;
        node.connect(d).connect(this.dry);
      }
      if (wetAmt > 0) {
        const w = this.ctx.createGain();
        w.gain.value = wetAmt;
        node.connect(w).connect(this.wet);
      }
    }

    slash() {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const jitter = 0.92 + Math.random() * 0.16;

      const src = ctx.createBufferSource();
      src.buffer = this.noiseWhite;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1850 * jitter, now);
      bp.frequency.exponentialRampToValueAtTime(480 * jitter, now + 0.11);
      bp.Q.value = 1.5;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.016);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(bp).connect(gain);
      this._route(gain, 1.0, 0.18);
      src.start(now, Math.random() * 0.15, 0.13);

      const ring = ctx.createOscillator();
      ring.type = "sine";
      ring.frequency.setValueAtTime(2850 * jitter, now);
      ring.frequency.exponentialRampToValueAtTime(1700 * jitter, now + 0.075);
      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.001, now);
      rGain.gain.linearRampToValueAtTime(0.018, now + 0.012);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      ring.connect(rGain);
      this._route(rGain, 0.9, 0.25);
      ring.start(now);
      ring.stop(now + 0.09);
    }

    dash() {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const src = ctx.createBufferSource();
      src.buffer = this.noiseSoft;
      const lp = ctx.createBiquadFilter();
      lp.type = "bandpass";
      lp.frequency.setValueAtTime(1150, now);
      lp.frequency.exponentialRampToValueAtTime(260, now + 0.14);
      lp.Q.value = 0.8;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.21, now + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      src.connect(lp).connect(gain);
      this._route(gain, 1.0, 0.16);
      src.start(now, Math.random() * 0.12, 0.16);

      const sub = ctx.createOscillator();
      sub.type = "sine";
      sub.frequency.setValueAtTime(150, now);
      sub.frequency.exponentialRampToValueAtTime(52, now + 0.08);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.001, now);
      sGain.gain.linearRampToValueAtTime(0.11, now + 0.006);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      sub.connect(sGain);
      this._route(sGain, 1.0, 0.08);
      sub.start(now);
      sub.stop(now + 0.1);
    }

    deflect(rally) {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const steps = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
      const semi = steps[Math.min(Math.max(0, rally - 1), steps.length - 1)];
      const baseFreq = 698.46 * Math.pow(2, semi / 12);

      const ratios = [1, 2.41, 3.87];
      const amps = [0.16, 0.10, 0.045];
      const decays = [0.34, 0.24, 0.16];
      const out = ctx.createGain();
      out.gain.value = 1.0;
      // gentle headphone de-harsh EQ shelf keeping exact steel katana character
      const shelf = ctx.createBiquadFilter();
      shelf.type = "highshelf";
      shelf.frequency.value = 3600;
      shelf.gain.value = -6.0;
      out.connect(shelf);
      this._route(shelf, 0.95, 0.6);

      for (let i = 0; i < ratios.length; i += 1) {
        const osc = ctx.createOscillator();
        osc.type = i === 0 ? "triangle" : "sine";
        const f = baseFreq * ratios[i];
        osc.frequency.setValueAtTime(f * 1.025, now);
        osc.frequency.exponentialRampToValueAtTime(f, now + 0.042);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(amps[i], now + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, now + decays[i]);
        osc.connect(g).connect(out);
        osc.start(now);
        osc.stop(now + decays[i] + 0.02);
      }

      const click = ctx.createBufferSource();
      click.buffer = this.noiseWhite;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 2200;
      bp.Q.value = 1.4;
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.001, now);
      cGain.gain.linearRampToValueAtTime(0.085, now + 0.005);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
      click.connect(bp).connect(cGain).connect(out);
      click.start(now, Math.random() * 0.1, 0.045);
    }

    clash() {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (now - this.lastClashAt < 0.06) return;
      this.lastClashAt = now;

      const out = ctx.createGain();
      this._route(out, 0.9, 0.38);

      [0, 0.028].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        osc.type = "square";
        const f = idx === 0 ? 1920 : 1480;
        osc.frequency.setValueAtTime(f, now + offset);
        osc.frequency.exponentialRampToValueAtTime(f * 0.56, now + offset + 0.08);
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 2100;
        bp.Q.value = 3.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.09, now + offset + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.095);
        osc.connect(bp).connect(g).connect(out);
        osc.start(now + offset);
        osc.stop(now + offset + 0.11);
      });
    }

    charge() {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (now - this.lastChargeAt < 0.18) return;
      this.lastChargeAt = now;

      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.16);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      this._route(gain, 0.7, 0.35);
      osc.start(now);
      osc.stop(now + 0.19);
    }

    fire() {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      if (now - this.lastFireAt < 0.05) return;
      this.lastFireAt = now;

      const osc = ctx.createOscillator();
      osc.type = "sine";
      const jitter = 0.92 + Math.random() * 0.16;
      osc.frequency.setValueAtTime(240 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(76 * jitter, now + 0.11);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.15, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      this._route(gain, 0.95, 0.25);
      osc.start(now);
      osc.stop(now + 0.14);

      const pop = ctx.createBufferSource();
      pop.buffer = this.noiseSoft;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 640 * jitter;
      bp.Q.value = 2.2;
      const pGain = ctx.createGain();
      pGain.gain.setValueAtTime(0.001, now);
      pGain.gain.linearRampToValueAtTime(0.09, now + 0.004);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      pop.connect(bp).connect(pGain);
      this._route(pGain, 0.9, 0.2);
      pop.start(now, Math.random() * 0.12, 0.07);
    }

    hit() {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = ctx.createGain();
      this._route(out, 1.0, 0.52);

      const body = ctx.createOscillator();
      body.type = "sine";
      body.frequency.setValueAtTime(165, now);
      body.frequency.exponentialRampToValueAtTime(42, now + 0.36);
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.001, now);
      bGain.gain.linearRampToValueAtTime(0.36, now + 0.008);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      body.connect(bGain).connect(out);
      body.start(now);
      body.stop(now + 0.44);

      const skin = ctx.createOscillator();
      skin.type = "triangle";
      skin.frequency.setValueAtTime(248, now);
      skin.frequency.exponentialRampToValueAtTime(98, now + 0.16);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.001, now);
      sGain.gain.linearRampToValueAtTime(0.14, now + 0.006);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      skin.connect(sGain).connect(out);
      skin.start(now);
      skin.stop(now + 0.19);

      const crack = ctx.createBufferSource();
      crack.buffer = this.noiseWhite;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1750, now);
      lp.frequency.exponentialRampToValueAtTime(420, now + 0.095);
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.001, now);
      cGain.gain.linearRampToValueAtTime(0.15, now + 0.004);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      crack.connect(lp).connect(cGain).connect(out);
      crack.start(now, Math.random() * 0.1, 0.11);

      // crisp energy blade slice whip layered on top of taiko body for clear hit vs deflect separation
      const zap = ctx.createOscillator();
      zap.type = "sawtooth";
      zap.frequency.setValueAtTime(1180, now);
      zap.frequency.exponentialRampToValueAtTime(260, now + 0.12);
      const zFilter = ctx.createBiquadFilter();
      zFilter.type = "bandpass";
      zFilter.frequency.setValueAtTime(1600, now);
      zFilter.frequency.exponentialRampToValueAtTime(480, now + 0.12);
      zFilter.Q.value = 1.4;
      const zGain = ctx.createGain();
      zGain.gain.setValueAtTime(0.001, now);
      zGain.gain.linearRampToValueAtTime(0.14, now + 0.004);
      zGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      zap.connect(zFilter).connect(zGain).connect(out);
      zap.start(now);
      zap.stop(now + 0.15);

      const bite = ctx.createOscillator();
      bite.type = "sine";
      bite.frequency.setValueAtTime(1920, now);
      bite.frequency.exponentialRampToValueAtTime(640, now + 0.09);
      const btGain = ctx.createGain();
      btGain.gain.setValueAtTime(0.001, now);
      btGain.gain.linearRampToValueAtTime(0.09, now + 0.003);
      btGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      bite.connect(btGain).connect(out);
      bite.start(now);
      bite.stop(now + 0.12);
    }

    roundStart() {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      [0, 0.13].forEach((offset) => {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(1680, now + offset);
        osc.frequency.exponentialRampToValueAtTime(920, now + offset + 0.035);
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 1700;
        bp.Q.value = 4.0;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.18, now + offset + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);
        osc.connect(bp).connect(g);
        this._route(g, 0.9, 0.45);
        osc.start(now + offset);
        osc.stop(now + offset + 0.07);
      });
    }

    koGong() {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // loud double wooden hyoshigi clack right at the final KO blow
      [0, 0.13].forEach((offset, idx) => {
        const t = now + offset;
        const clack = ctx.createOscillator();
        clack.type = "triangle";
        clack.frequency.setValueAtTime(idx === 0 ? 1580 : 1860, t);
        clack.frequency.exponentialRampToValueAtTime(740, t + 0.048);
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = 1620;
        bp.Q.value = 4.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.32, t + 0.003);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
        clack.connect(bp).connect(g);
        this._route(g, 0.96, 0.52);
        clack.start(t);
        clack.stop(t + 0.095);
      });

      // massive deep bronze temple gong boom with metallic shimmer wash
      const gt = now + 0.19;
      const gongOut = ctx.createGain();
      this._route(gongOut, 1.0, 0.88);
      const gongPartials = [
        { mult: 1.0, amp: 0.42, decay: 2.75 },
        { mult: 1.47, amp: 0.19, decay: 1.95 },
        { mult: 2.38, amp: 0.12, decay: 1.35 },
        { mult: 3.16, amp: 0.068, decay: 0.92 },
      ];
      gongPartials.forEach((p) => {
        const osc = ctx.createOscillator();
        osc.type = p.mult === 1.0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(82 * p.mult, gt);
        osc.frequency.exponentialRampToValueAtTime(80 * p.mult, gt + p.decay);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, gt);
        g.gain.linearRampToValueAtTime(p.amp, gt + 0.022);
        g.gain.exponentialRampToValueAtTime(0.001, gt + p.decay);
        osc.connect(g).connect(gongOut);
        osc.start(gt);
        osc.stop(gt + p.decay + 0.06);
      });

      if (this.noiseWhite) {
        const wash = ctx.createBufferSource();
        wash.buffer = this.noiseWhite;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(760, gt);
        bp.frequency.exponentialRampToValueAtTime(190, gt + 1.55);
        bp.Q.value = 1.25;
        const wg = ctx.createGain();
        wg.gain.setValueAtTime(0.001, gt);
        wg.gain.linearRampToValueAtTime(0.18, gt + 0.032);
        wg.gain.exponentialRampToValueAtTime(0.001, gt + 1.6);
        wash.connect(bp).connect(wg).connect(gongOut);
        wash.start(gt);
        wash.stop(gt + 1.65);
      }
    }

    victory() {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      // crisp wooden hyoshigi accent + temple bell chime + pentatonic koto flourish
      const clack = ctx.createOscillator();
      clack.type = "triangle";
      clack.frequency.setValueAtTime(1780, now);
      clack.frequency.exponentialRampToValueAtTime(820, now + 0.042);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1680;
      bp.Q.value = 4.5;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.001, now);
      cg.gain.linearRampToValueAtTime(0.28, now + 0.003);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.072);
      clack.connect(bp).connect(cg);
      this._route(cg, 0.94, 0.45);
      clack.start(now);
      clack.stop(now + 0.08);

      const notes = [293.66, 392.0, 440.0, 587.33, 783.99];
      const bellOut = ctx.createGain();
      this._route(bellOut, 0.9, 0.76);
      notes.forEach((freq, i) => {
        const t = now + 0.08 + i * 0.095;
        const osc1 = ctx.createOscillator();
        osc1.type = "triangle";
        osc1.frequency.setValueAtTime(freq, t);
        const osc2 = ctx.createOscillator();
        osc2.type = "sine";
        osc2.frequency.setValueAtTime(freq * 2, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.16, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
        osc1.connect(g);
        osc2.connect(g);
        g.connect(bellOut);
        osc1.start(t);
        osc2.start(t);
        osc1.stop(t + 1.0);
        osc2.stop(t + 1.0);
      });

      if (this.noiseWhite) {
        const shimmer = ctx.createBufferSource();
        shimmer.buffer = this.noiseWhite;
        const hp = ctx.createBiquadFilter();
        hp.type = "bandpass";
        hp.frequency.setValueAtTime(2200, now + 0.08);
        hp.frequency.exponentialRampToValueAtTime(640, now + 0.65);
        hp.Q.value = 1.6;
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.001, now + 0.08);
        sg.gain.linearRampToValueAtTime(0.06, now + 0.11);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
        shimmer.connect(hp).connect(sg).connect(bellOut);
        shimmer.start(now + 0.08);
        shimmer.stop(now + 0.74);
      }
    }

    pickup(type) {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const freqs = type === "heart" ? [523.25, 659.25, 783.99] : [440, 659.25, 880];
      const out = ctx.createGain();
      this._route(out, 0.9, 0.42);
      freqs.forEach((f, idx) => {
        const t = now + idx * 0.045;
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.12, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    }

    ultimate() {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = ctx.createGain();
      this._route(out, 0.95, 0.78);

      // deep gong sub drop
      const sub = ctx.createOscillator();
      sub.type = "sine";
      sub.frequency.setValueAtTime(140, now);
      sub.frequency.exponentialRampToValueAtTime(36, now + 0.62);
      const sGain = ctx.createGain();
      sGain.gain.setValueAtTime(0.001, now);
      sGain.gain.linearRampToValueAtTime(0.32, now + 0.012);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
      sub.connect(sGain).connect(out);
      sub.start(now);
      sub.stop(now + 0.7);

      // sharp metallic blade unsheathe sweep
      const src = ctx.createBufferSource();
      src.buffer = this.noiseWhite;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(900, now);
      bp.frequency.exponentialRampToValueAtTime(4200, now + 0.22);
      bp.Q.value = 3.2;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.18, now + 0.02);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      src.connect(bp).connect(nGain).connect(out);
      src.start(now, 0, 0.3);

      // soaring metallic chord
      [587.33, 880.0, 1174.66].forEach((f) => {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f * 0.98, now);
        osc.frequency.exponentialRampToValueAtTime(f, now + 0.06);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.09, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
        osc.connect(g).connect(out);
        osc.start(now);
        osc.stop(now + 0.68);
      });
    }

    ultCharge() {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = ctx.createGain();
      this._route(out, 0.92, 0.72);

      // dramatic low swelling rumble
      const bass = ctx.createOscillator();
      bass.type = "triangle";
      bass.frequency.setValueAtTime(68, now);
      bass.frequency.exponentialRampToValueAtTime(118, now + 1.05);
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.001, now);
      bGain.gain.linearRampToValueAtTime(0.2, now + 0.55);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 1.16);
      bass.connect(bGain).connect(out);
      bass.start(now);
      bass.stop(now + 1.2);

      // rising energy turbine / aura swell over full 1.15s freeze
      const rise = ctx.createOscillator();
      rise.type = "sawtooth";
      rise.frequency.setValueAtTime(150, now);
      rise.frequency.exponentialRampToValueAtTime(980, now + 1.08);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(420, now);
      lp.frequency.exponentialRampToValueAtTime(3600, now + 1.08);
      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.001, now);
      rGain.gain.linearRampToValueAtTime(0.11, now + 0.85);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      rise.connect(lp).connect(rGain).connect(out);
      rise.start(now);
      rise.stop(now + 1.18);

      // steel draw glint ticks during lock-on
      [0.05, 0.34, 0.62, 0.88].forEach((offset, idx) => {
        const ping = ctx.createOscillator();
        ping.type = "sine";
        ping.frequency.setValueAtTime(1120 + idx * 240, now + offset);
        ping.frequency.exponentialRampToValueAtTime(1560 + idx * 280, now + offset + 0.14);
        const pGain = ctx.createGain();
        pGain.gain.setValueAtTime(0.001, now + offset);
        pGain.gain.linearRampToValueAtTime(0.075, now + offset + 0.015);
        pGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.22);
        ping.connect(pGain).connect(out);
        ping.start(now + offset);
        ping.stop(now + offset + 0.24);
      });
    }

    burst() {
      if (!this._ready()) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;
      const out = ctx.createGain();
      this._route(out, 1.0, 0.65);

      const boom = ctx.createOscillator();
      boom.type = "sine";
      boom.frequency.setValueAtTime(195, now);
      boom.frequency.exponentialRampToValueAtTime(34, now + 0.42);
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.001, now);
      bGain.gain.linearRampToValueAtTime(0.36, now + 0.006);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      boom.connect(bGain).connect(out);
      boom.start(now);
      boom.stop(now + 0.48);

      const blast = ctx.createBufferSource();
      blast.buffer = this.noiseWhite;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(3200, now);
      lp.frequency.exponentialRampToValueAtTime(280, now + 0.34);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.28, now + 0.004);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      blast.connect(lp).connect(nGain).connect(out);
      blast.start(now, 0, 0.38);

      const ring = ctx.createOscillator();
      ring.type = "triangle";
      ring.frequency.setValueAtTime(1520, now);
      ring.frequency.exponentialRampToValueAtTime(540, now + 0.22);
      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.001, now);
      rGain.gain.linearRampToValueAtTime(0.14, now + 0.003);
      rGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      ring.connect(rGain).connect(out);
      ring.start(now);
      ring.stop(now + 0.25);
    }
  }

  // geometry helpers
  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function normalizeAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function distSqPointToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return (px - x1) * (px - x1) + (py - y1) * (py - y1);
    const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    const cx = x1 + t * dx;
    const cy = y1 + t * dy;
    return (px - cx) * (px - cx) + (py - cy) * (py - cy);
  }

  function getSlashRadius(fighter) {
    return (
      SLASH_RADIUS +
      (fighter.slashBuffTimer > 0 ? BUFF_SLASH_RADIUS_BONUS : 0) +
      (fighter.isDashSlash ? SLASH_DASH_RADIUS_BONUS : 0)
    );
  }

  function getSlashHalfArc(fighter) {
    return fighter.isDashSlash ? SLASH_DASH_HALF_ARC : SLASH_HALF_ARC;
  }

  function getSlashDuration(fighter) {
    return fighter.isDashSlash ? SLASH_DASH_DURATION : SLASH_DURATION;
  }

  function isPointInSlashAt(px, py, fx, fy, fighter, radiusPad = 0) {
    const dx = px - fx;
    const dy = py - fy;
    const dSq = dx * dx + dy * dy;
    const outerR = getSlashRadius(fighter) + radiusPad;
    if (dSq > outerR * outerR) return false;
    // require target strictly inside forward slash cone (no behind-the-back deflect)
    const angleToPt = Math.atan2(dy, dx);
    const diff = Math.abs(normalizeAngle(angleToPt - fighter.slashAngle));
    return diff <= getSlashHalfArc(fighter);
  }

  function isPointInSlash(px, py, fighter, radiusPad = 0) {
    return isPointInSlashAt(px, py, fighter.x, fighter.y, fighter, radiusPad);
  }

  function segmentHitsSlash(x1, y1, x2, y2, fighter, radiusPad) {
    // sweep both bullet and dashing fighter motion so fast diagonal crosses never skip
    const fx1 = fighter.prevX;
    const fy1 = fighter.prevY;
    const fx2 = fighter.x;
    const fy2 = fighter.y;
    const steps = fighter.dashTimer > 0 || fighter.isDashSlash ? 6 : 4;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const bx = x1 + (x2 - x1) * t;
      const by = y1 + (y2 - y1) * t;
      const fx = fx1 + (fx2 - fx1) * t;
      const fy = fy1 + (fy2 - fy1) * t;
      if (isPointInSlashAt(bx, by, fx, fy, fighter, radiusPad)) {
        return true;
      }
    }
    return false;
  }

  function buildHeartSvg(filled) {
    return `<svg class="heart-svg ${filled ? "" : "is-lost"}" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
        fill="${filled ? "#e04138" : "none"}"
        stroke="${filled ? "#e04138" : "rgba(242, 232, 213, 0.34)"}"
        stroke-width="${filled ? "1.1" : "1.9"}"/>
      ${filled ? '<path d="M7.2 6.8c-1.1.3-1.9 1.2-2.1 2.2" stroke="rgba(255,220,214,0.7)" stroke-width="1.5" stroke-linecap="round" fill="none"/>' : ""}
    </svg>`;
  }

  // saved original arena backdrop (legacy map)
  function createLegacyBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    const woodGrad = c.createLinearGradient(0, 0, 0, CANVAS_H);
    woodGrad.addColorStop(0, "#4c3628");
    woodGrad.addColorStop(0.5, "#3e2c20");
    woodGrad.addColorStop(1, "#33241b");
    c.fillStyle = woodGrad;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    c.strokeStyle = "rgba(18, 11, 8, 0.34)";
    c.lineWidth = 1.5;
    for (let y = 16; y < CANVAS_H; y += 20) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(CANVAS_W, y);
      c.stroke();
    }

    const floorGrad = c.createRadialGradient(
      ARENA.cx,
      ARENA.cy,
      40,
      ARENA.cx,
      ARENA.cy,
      ARENA.w * 0.62
    );
    floorGrad.addColorStop(0, "#ece1ca");
    floorGrad.addColorStop(0.7, "#dfd1b4");
    floorGrad.addColorStop(1, "#c8b795");
    c.fillStyle = floorGrad;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    const tileW = 70;
    const tileH = 62;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let gx = ARENA.x; gx < ARENA.right; gx += tileW) {
      for (let gy = ARENA.y; gy < ARENA.bottom; gy += tileH) {
        const w = Math.min(tileW, ARENA.right - gx);
        const h = Math.min(tileH, ARENA.bottom - gy);
        const shade = (rand() - 0.5) * 0.045;
        c.fillStyle = shade > 0 ? `rgba(255,250,235,${shade})` : `rgba(85,66,44,${-shade})`;
        c.fillRect(gx + 1, gy + 1, w - 2, h - 2);
      }
    }

    c.strokeStyle = "rgba(86, 68, 48, 0.16)";
    c.lineWidth = 1;
    for (let gx = ARENA.x + tileW; gx < ARENA.right; gx += tileW) {
      c.beginPath();
      c.moveTo(gx, ARENA.y);
      c.lineTo(gx, ARENA.bottom);
      c.stroke();
    }
    for (let gy = ARENA.y + tileH; gy < ARENA.bottom; gy += tileH) {
      c.beginPath();
      c.moveTo(ARENA.x, gy);
      c.lineTo(ARENA.right, gy);
      c.stroke();
    }

    for (let i = 0; i < 650; i += 1) {
      const px = ARENA.x + rand() * ARENA.w;
      const py = ARENA.y + rand() * ARENA.h;
      const r = 0.6 + rand() * 1.4;
      c.fillStyle = rand() > 0.5 ? "rgba(75,58,42,0.06)" : "rgba(255,250,238,0.08)";
      c.beginPath();
      c.arc(px, py, r, 0, Math.PI * 2);
      c.fill();
    }

    c.save();
    c.strokeStyle = "rgba(62, 48, 36, 0.15)";
    c.lineWidth = 8;
    c.lineCap = "round";
    c.beginPath();
    c.arc(ARENA.cx, ARENA.cy, 92, 0.25, Math.PI * 2 - 0.18);
    c.stroke();
    c.restore();

    const insetShadow = 14;
    const topGrad = c.createLinearGradient(0, ARENA.y, 0, ARENA.y + insetShadow);
    topGrad.addColorStop(0, "rgba(28,18,12,0.28)");
    topGrad.addColorStop(1, "rgba(28,18,12,0)");
    c.fillStyle = topGrad;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, insetShadow);

    const botGrad = c.createLinearGradient(0, ARENA.bottom, 0, ARENA.bottom - insetShadow);
    botGrad.addColorStop(0, "rgba(28,18,12,0.25)");
    botGrad.addColorStop(1, "rgba(28,18,12,0)");
    c.fillStyle = botGrad;
    c.fillRect(ARENA.x, ARENA.bottom - insetShadow, ARENA.w, insetShadow);

    const leftGrad = c.createLinearGradient(ARENA.x, 0, ARENA.x + insetShadow, 0);
    leftGrad.addColorStop(0, "rgba(28,18,12,0.25)");
    leftGrad.addColorStop(1, "rgba(28,18,12,0)");
    c.fillStyle = leftGrad;
    c.fillRect(ARENA.x, ARENA.y, insetShadow, ARENA.h);

    const rightGrad = c.createLinearGradient(ARENA.right, 0, ARENA.right - insetShadow, 0);
    rightGrad.addColorStop(0, "rgba(28,18,12,0.25)");
    rightGrad.addColorStop(1, "rgba(28,18,12,0)");
    c.fillStyle = rightGrad;
    c.fillRect(ARENA.right - insetShadow, ARENA.y, insetShadow, ARENA.h);

    c.strokeStyle = "#2b1d15";
    c.lineWidth = 4;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.strokeStyle = "rgba(217, 155, 38, 0.35)";
    c.lineWidth = 1;
    c.strokeRect(ARENA.x - 4, ARENA.y - 4, ARENA.w + 8, ARENA.h + 8);

    const corners = [
      [ARENA.x, ARENA.y],
      [ARENA.right, ARENA.y],
      [ARENA.x, ARENA.bottom],
      [ARENA.right, ARENA.bottom],
    ];
    corners.forEach(([cx, cy]) => {
      c.fillStyle = "#251912";
      c.fillRect(cx - 12, cy - 12, 24, 24);
      c.fillStyle = "#7a5b3e";
      c.fillRect(cx - 8, cy - 8, 16, 16);
      c.fillStyle = "#d99b26";
      c.fillRect(cx - 3, cy - 3, 6, 6);
    });

    LANTERNS.forEach((l) => {
      drawEmitterPort(c, l, {
        body: "#5b554e",
        stroke: "#241d18",
        core: "#e8a84b",
        coreInner: "#fff3cc",
      });
    });

    return off;
  }

  // upgraded golden-hour shrine courtyard with koi moat, chamfered stone, lacquer posts, toro lanterns, and outer sakura boughs
  function createCourtyardBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // outer sunken garden water moat
    const waterGrad = c.createRadialGradient(ARENA.cx, ARENA.cy, 220, ARENA.cx, ARENA.cy, 620);
    waterGrad.addColorStop(0, "#1c4047");
    waterGrad.addColorStop(0.55, "#153038");
    waterGrad.addColorStop(1, "#0d1f25");
    c.fillStyle = waterGrad;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // soft stepping ripples around outer water band
    c.strokeStyle = "rgba(165, 220, 224, 0.08)";
    c.lineWidth = 1.4;
    for (let i = 0; i < 26; i += 1) {
      const rx = rand() * CANVAS_W;
      const ry = rand() * CANVAS_H;
      if (rx > ARENA.x - 10 && rx < ARENA.right + 10 && ry > ARENA.y - 10 && ry < ARENA.bottom + 10) continue;
      c.beginPath();
      c.ellipse(rx, ry, 18 + rand() * 24, 5 + rand() * 5, 0, 0, Math.PI * 2);
      c.stroke();
    }

    // dark cedar engawa framing beams along very outer edge
    c.fillStyle = "#2d1f18";
    c.fillRect(0, 0, CANVAS_W, 14);
    c.fillRect(0, CANVAS_H - 14, CANVAS_W, 14);
    c.fillRect(0, 0, 14, CANVAS_H);
    c.fillRect(CANVAS_W - 14, 0, 14, CANVAS_H);

    // subtle vermilion lacquer trim on outer railing
    c.strokeStyle = "rgba(155, 45, 36, 0.55)";
    c.lineWidth = 2;
    c.strokeRect(14, 14, CANVAS_W - 28, CANVAS_H - 28);

    // raised stone courtyard drop shadow onto moat
    c.fillStyle = "rgba(4, 12, 14, 0.58)";
    c.fillRect(ARENA.x - 5, ARENA.y + 4, ARENA.w + 18, ARENA.h + 12);

    // stone curb foundation collar
    c.fillStyle = "#4b4641";
    c.fillRect(ARENA.x - 8, ARENA.y - 8, ARENA.w + 16, ARENA.h + 16);
    c.strokeStyle = "#211d1a";
    c.lineWidth = 2;
    c.strokeRect(ARENA.x - 8, ARENA.y - 8, ARENA.w + 16, ARENA.h + 16);

    // sunlit warm limestone courtyard floor (calm muted contrast for sharp entity readability)
    const floorGrad = c.createRadialGradient(
      ARENA.cx - 80,
      ARENA.cy - 60,
      40,
      ARENA.cx,
      ARENA.cy,
      ARENA.w * 0.68
    );
    floorGrad.addColorStop(0, "#f2e8d4");
    floorGrad.addColorStop(0.55, "#e3d6bc");
    floorGrad.addColorStop(1, "#c8b99e");
    c.fillStyle = floorGrad;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // interlocking chamfered flagstone tiles with faint mossy mortar
    const tileW = 70.66;
    const tileH = 62;
    for (let row = 0; row < 8; row += 1) {
      const stagger = row % 2 === 1 ? tileW * 0.5 : 0;
      for (let col = -1; col < 13; col += 1) {
        const tx = ARENA.x + col * tileW + stagger;
        const ty = ARENA.y + row * tileH;
        const x1 = Math.max(ARENA.x, tx);
        const y1 = Math.max(ARENA.y, ty);
        const x2 = Math.min(ARENA.right, tx + tileW);
        const y2 = Math.min(ARENA.bottom, ty + tileH);
        const w = x2 - x1;
        const h = y2 - y1;
        if (w <= 2 || h <= 2) continue;

        const tint = (rand() - 0.5) * 0.05;
        c.fillStyle = tint > 0 ? `rgba(255,250,235,${tint})` : `rgba(82,70,54,${-tint})`;
        c.fillRect(x1 + 1.5, y1 + 1.5, w - 3, h - 3);

        // soft sunlit top-left bevel
        c.strokeStyle = "rgba(255, 250, 238, 0.2)";
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x1 + 1.5, y2 - 1.5);
        c.lineTo(x1 + 1.5, y1 + 1.5);
        c.lineTo(x2 - 1.5, y1 + 1.5);
        c.stroke();

        // soft mortar line
        c.strokeStyle = "rgba(74, 64, 50, 0.16)";
        c.strokeRect(x1, y1, w, h);

        // occasional tiny moss fleck strictly along outer seams
        if (rand() < 0.28 && (row === 0 || row === 7 || col <= 0 || col >= 11)) {
          c.fillStyle = "rgba(86, 118, 68, 0.26)";
          c.beginPath();
          c.ellipse(x1 + rand() * Math.min(18, w), y1 + (rand() > 0.5 ? 2 : h - 2), 5 + rand() * 5, 2.2, 0, 0, Math.PI * 2);
          c.fill();
        }
      }
    }

    // fine stone texture grain
    for (let i = 0; i < 900; i += 1) {
      const px = ARENA.x + rand() * ARENA.w;
      const py = ARENA.y + rand() * ARENA.h;
      const r = 0.6 + rand() * 1.5;
      c.fillStyle = rand() > 0.45 ? "rgba(78,64,48,0.055)" : "rgba(255,252,242,0.09)";
      c.beginPath();
      c.arc(px, py, r, 0, Math.PI * 2);
      c.fill();
    }

    // center sacred crest ring (delicate painted ink + gold inlay)
    c.save();
    c.translate(ARENA.cx, ARENA.cy);
    c.strokeStyle = "rgba(138, 42, 34, 0.16)";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 118, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = "rgba(62, 48, 36, 0.14)";
    c.lineWidth = 9;
    c.lineCap = "round";
    c.beginPath();
    c.arc(0, 0, 90, 0.28, Math.PI * 2 - 0.2);
    c.stroke();

    c.strokeStyle = "rgba(196, 146, 48, 0.22)";
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(0, 0, 62, 0, Math.PI * 2);
    c.stroke();

    // 4 subtle cardinal stone compass petals
    c.fillStyle = "rgba(138, 42, 34, 0.12)";
    for (let i = 0; i < 4; i += 1) {
      c.save();
      c.rotate((i * Math.PI) / 2);
      c.beginPath();
      c.moveTo(0, -112);
      c.lineTo(8, -94);
      c.lineTo(0, -80);
      c.lineTo(-8, -94);
      c.closePath();
      c.fill();
      c.restore();
    }
    c.restore();

    // gentle inner cardinal tatami border stripe
    c.strokeStyle = "rgba(110, 40, 32, 0.22)";
    c.lineWidth = 2;
    c.strokeRect(ARENA.x + 12, ARENA.y + 12, ARENA.w - 24, ARENA.h - 24);

    // diagonal warm golden-hour sunlight shafts (very soft so entities pop)
    c.save();
    c.beginPath();
    c.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.clip();
    const shaftPositions = [180, 420, 670];
    shaftPositions.forEach((sx) => {
      const grad = c.createLinearGradient(sx, ARENA.y, sx + 160, ARENA.bottom);
      grad.addColorStop(0, "rgba(255, 240, 196, 0.11)");
      grad.addColorStop(0.5, "rgba(255, 232, 175, 0.05)");
      grad.addColorStop(1, "rgba(255, 230, 170, 0)");
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(sx, ARENA.y);
      c.lineTo(sx + 105, ARENA.y);
      c.lineTo(sx + 285, ARENA.bottom);
      c.lineTo(sx + 165, ARENA.bottom);
      c.closePath();
      c.fill();
    });
    c.restore();

    // perimeter inset edge shadow
    const sh = 14;
    const tG = c.createLinearGradient(0, ARENA.y, 0, ARENA.y + sh);
    tG.addColorStop(0, "rgba(28, 20, 14, 0.22)");
    tG.addColorStop(1, "rgba(28, 20, 14, 0)");
    c.fillStyle = tG;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, sh);

    const bG = c.createLinearGradient(0, ARENA.bottom, 0, ARENA.bottom - sh);
    bG.addColorStop(0, "rgba(28, 20, 14, 0.22)");
    bG.addColorStop(1, "rgba(28, 20, 14, 0)");
    c.fillStyle = bG;
    c.fillRect(ARENA.x, ARENA.bottom - sh, ARENA.w, sh);

    const lG = c.createLinearGradient(ARENA.x, 0, ARENA.x + sh, 0);
    lG.addColorStop(0, "rgba(28, 20, 14, 0.22)");
    lG.addColorStop(1, "rgba(28, 20, 14, 0)");
    c.fillStyle = lG;
    c.fillRect(ARENA.x, ARENA.y, sh, ARENA.h);

    const rG = c.createLinearGradient(ARENA.right, 0, ARENA.right - sh, 0);
    rG.addColorStop(0, "rgba(28, 20, 14, 0.22)");
    rG.addColorStop(1, "rgba(28, 20, 14, 0)");
    c.fillStyle = rG;
    c.fillRect(ARENA.right - sh, ARENA.y, sh, ARENA.h);

    // crisp carved stone + bronze rim border
    c.strokeStyle = "#2b1f18";
    c.lineWidth = 4;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.strokeStyle = "rgba(222, 166, 56, 0.48)";
    c.lineWidth = 1.4;
    c.strokeRect(ARENA.x - 4, ARENA.y - 4, ARENA.w + 8, ARENA.h + 8);

    // decorative outer sakura blossoms strictly outside the play corners
    const boughs = [
      [34, 34],
      [CANVAS_W - 34, 34],
      [34, CANVAS_H - 34],
      [CANVAS_W - 34, CANVAS_H - 34],
    ];
    boughs.forEach(([bx, by]) => {
      c.save();
      for (let i = 0; i < 6; i += 1) {
        const ox = bx + (rand() - 0.5) * 38;
        const oy = by + (rand() - 0.5) * 28;
        const r = 6 + rand() * 7;
        c.fillStyle = rand() > 0.35 ? "rgba(244, 178, 192, 0.72)" : "rgba(214, 118, 138, 0.65)";
        c.beginPath();
        c.arc(ox, oy, r, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    });

    // lacquered vermilion corner pillars with gold finials
    const corners = [
      [ARENA.x, ARENA.y],
      [ARENA.right, ARENA.y],
      [ARENA.x, ARENA.bottom],
      [ARENA.right, ARENA.bottom],
    ];
    corners.forEach(([cx, cy]) => {
      c.fillStyle = "rgba(10, 6, 4, 0.45)";
      c.fillRect(cx - 11, cy - 10, 26, 26);

      c.fillStyle = "#2b1613";
      c.fillRect(cx - 14, cy - 14, 28, 28);
      c.fillStyle = "#9c2822";
      c.fillRect(cx - 10, cy - 10, 20, 20);
      c.strokeStyle = "#e0ad42";
      c.lineWidth = 1.6;
      c.strokeRect(cx - 7, cy - 7, 14, 14);
      c.fillStyle = "#f2c65e";
      c.beginPath();
      c.arc(cx, cy, 4, 0, Math.PI * 2);
      c.fill();
    });

    // ornate stone toro lanterns with warm glowing paper core
    LANTERNS.forEach((l) => {
      c.save();
      c.translate(l.x, l.y);
      const glow = c.createRadialGradient(0, 0, 2, 0, 0, 22);
      glow.addColorStop(0, "rgba(255, 204, 96, 0.36)");
      glow.addColorStop(1, "rgba(255, 190, 72, 0)");
      c.fillStyle = glow;
      c.beginPath();
      c.arc(0, 0, 22, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = "rgba(0,0,0,0.38)";
      c.beginPath();
      c.arc(2, 3, 13, 0, Math.PI * 2);
      c.fill();

      // octagonal roof cap
      c.fillStyle = "#5c5750";
      c.strokeStyle = "#221e1a";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 12, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // inner warm aperture pointing into arena
      c.fillStyle = "#e6b450";
      c.beginPath();
      c.arc(l.nx * 3.5, l.ny * 3.5, 4.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#2e241d";
      c.beginPath();
      c.arc(l.nx * 4.5, l.ny * 4.5, 2.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });

    return off;
  }

  // dark atmospheric moonlit obsidian shrine arena
  function createMoonlitBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    let seed = 9001;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // midnight river moat encircling the raised shrine
    const waterGrad = c.createRadialGradient(ARENA.cx, ARENA.cy, 200, ARENA.cx, ARENA.cy, 620);
    waterGrad.addColorStop(0, "#122130");
    waterGrad.addColorStop(0.55, "#0b1520");
    waterGrad.addColorStop(1, "#05090f");
    c.fillStyle = waterGrad;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // faint moonlight water ripples outside the arena rim
    c.strokeStyle = "rgba(155, 195, 230, 0.08)";
    c.lineWidth = 1.2;
    for (let i = 0; i < 32; i += 1) {
      const rx = rand() * CANVAS_W;
      const ry = rand() * CANVAS_H;
      if (rx > ARENA.x - 10 && rx < ARENA.right + 10 && ry > ARENA.y - 10 && ry < ARENA.bottom + 10) continue;
      c.beginPath();
      c.ellipse(rx, ry, 20 + rand() * 26, 4 + rand() * 4, 0, 0, Math.PI * 2);
      c.stroke();
    }

    // charred cedar (shou sugi ban) outer frame + dark crimson lacquer rail
    c.fillStyle = "#141114";
    c.fillRect(0, 0, CANVAS_W, 14);
    c.fillRect(0, CANVAS_H - 14, CANVAS_W, 14);
    c.fillRect(0, 0, 14, CANVAS_H);
    c.fillRect(CANVAS_W - 14, 0, 14, CANVAS_H);

    c.strokeStyle = "rgba(180, 56, 48, 0.45)";
    c.lineWidth = 2;
    c.strokeRect(14, 14, CANVAS_W - 28, CANVAS_H - 28);

    // deep drop shadow cast by stone platform onto midnight water
    c.fillStyle = "rgba(2, 5, 9, 0.72)";
    c.fillRect(ARENA.x - 5, ARENA.y + 5, ARENA.w + 18, ARENA.h + 14);

    // dark basalt stone foundation curb
    c.fillStyle = "#2b303a";
    c.fillRect(ARENA.x - 8, ARENA.y - 8, ARENA.w + 16, ARENA.h + 16);
    c.strokeStyle = "#0b0e14";
    c.lineWidth = 2;
    c.strokeRect(ARENA.x - 8, ARENA.y - 8, ARENA.w + 16, ARENA.h + 16);

    // dark wet slate courtyard floor (high contrast for neon-crisp samurais, slashes & bullets)
    const floorGrad = c.createRadialGradient(
      ARENA.cx - 90,
      ARENA.cy - 70,
      30,
      ARENA.cx,
      ARENA.cy,
      ARENA.w * 0.68
    );
    floorGrad.addColorStop(0, "#2d3544");
    floorGrad.addColorStop(0.55, "#1f2633");
    floorGrad.addColorStop(1, "#141922");
    c.fillStyle = floorGrad;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // staggered dark slate flagstones with crisp silver-blue moonlit bevels
    const tileW = 70.66;
    const tileH = 62;
    for (let row = 0; row < 8; row += 1) {
      const stagger = row % 2 === 1 ? tileW * 0.5 : 0;
      for (let col = -1; col < 13; col += 1) {
        const tx = ARENA.x + col * tileW + stagger;
        const ty = ARENA.y + row * tileH;
        const x1 = Math.max(ARENA.x, tx);
        const y1 = Math.max(ARENA.y, ty);
        const x2 = Math.min(ARENA.right, tx + tileW);
        const y2 = Math.min(ARENA.bottom, ty + tileH);
        const w = x2 - x1;
        const h = y2 - y1;
        if (w <= 2 || h <= 2) continue;

        const tint = (rand() - 0.5) * 0.055;
        c.fillStyle = tint > 0 ? `rgba(170,198,236,${tint})` : `rgba(8,10,16,${-tint * 2.2})`;
        c.fillRect(x1 + 1.5, y1 + 1.5, w - 3, h - 3);

        // faint silver moonlight bevel on top-left edges
        c.strokeStyle = "rgba(180, 206, 240, 0.09)";
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x1 + 1.5, y2 - 1.5);
        c.lineTo(x1 + 1.5, y1 + 1.5);
        c.lineTo(x2 - 1.5, y1 + 1.5);
        c.stroke();

        c.strokeStyle = "rgba(6, 9, 14, 0.45)";
        c.strokeRect(x1, y1, w, h);
      }
    }

    // fine basalt mineral grain
    for (let i = 0; i < 950; i += 1) {
      const px = ARENA.x + rand() * ARENA.w;
      const py = ARENA.y + rand() * ARENA.h;
      const r = 0.6 + rand() * 1.4;
      c.fillStyle = rand() > 0.5 ? "rgba(185,208,240,0.045)" : "rgba(4,6,10,0.14)";
      c.beginPath();
      c.arc(px, py, r, 0, Math.PI * 2);
      c.fill();
    }

    // inlaid gold + crimson sacred enso ring centered in the dark slate
    c.save();
    c.translate(ARENA.cx, ARENA.cy);
    c.strokeStyle = "rgba(217, 168, 66, 0.14)";
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, 0, 120, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = "rgba(196, 66, 56, 0.2)";
    c.lineWidth = 9;
    c.lineCap = "round";
    c.beginPath();
    c.arc(0, 0, 90, 0.28, Math.PI * 2 - 0.2);
    c.stroke();

    c.strokeStyle = "rgba(235, 194, 102, 0.28)";
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(0, 0, 62, 0, Math.PI * 2);
    c.stroke();

    // 4 cardinal inlaid brass diamond crests
    c.fillStyle = "rgba(224, 174, 68, 0.22)";
    for (let i = 0; i < 4; i += 1) {
      c.save();
      c.rotate((i * Math.PI) / 2);
      c.beginPath();
      c.moveTo(0, -112);
      c.lineTo(8, -94);
      c.lineTo(0, -80);
      c.lineTo(-8, -94);
      c.closePath();
      c.fill();
      c.restore();
    }
    c.restore();

    // subtle inner gold-crimson dueling boundary
    c.strokeStyle = "rgba(214, 162, 62, 0.22)";
    c.lineWidth = 1.6;
    c.strokeRect(ARENA.x + 12, ARENA.y + 12, ARENA.w - 24, ARENA.h - 24);

    // diagonal pale silver moonlight shafts sweeping across slate
    c.save();
    c.beginPath();
    c.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.clip();
    [160, 410, 670].forEach((sx) => {
      const grad = c.createLinearGradient(sx, ARENA.y, sx + 170, ARENA.bottom);
      grad.addColorStop(0, "rgba(185, 215, 255, 0.085)");
      grad.addColorStop(0.5, "rgba(170, 200, 245, 0.035)");
      grad.addColorStop(1, "rgba(155, 190, 240, 0)");
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(sx, ARENA.y);
      c.lineTo(sx + 100, ARENA.y);
      c.lineTo(sx + 290, ARENA.bottom);
      c.lineTo(sx + 170, ARENA.bottom);
      c.closePath();
      c.fill();
    });
    c.restore();

    // warm lantern light pools washing onto the dark stone perimeter
    LANTERNS.forEach((l) => {
      const pool = c.createRadialGradient(l.x + l.nx * 24, l.y + l.ny * 24, 4, l.x + l.nx * 24, l.y + l.ny * 24, 72);
      pool.addColorStop(0, "rgba(255, 168, 62, 0.24)");
      pool.addColorStop(0.5, "rgba(225, 112, 42, 0.08)");
      pool.addColorStop(1, "rgba(220, 96, 36, 0)");
      c.fillStyle = pool;
      c.beginPath();
      c.arc(l.x + l.nx * 24, l.y + l.ny * 24, 72, 0, Math.PI * 2);
      c.fill();
    });

    // subtle inset vignette inside arena rim
    const sh = 18;
    const tG = c.createLinearGradient(0, ARENA.y, 0, ARENA.y + sh);
    tG.addColorStop(0, "rgba(4, 6, 12, 0.5)");
    tG.addColorStop(1, "rgba(4, 6, 12, 0)");
    c.fillStyle = tG;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, sh);

    const bG = c.createLinearGradient(0, ARENA.bottom, 0, ARENA.bottom - sh);
    bG.addColorStop(0, "rgba(4, 6, 12, 0.5)");
    bG.addColorStop(1, "rgba(4, 6, 12, 0)");
    c.fillStyle = bG;
    c.fillRect(ARENA.x, ARENA.bottom - sh, ARENA.w, sh);

    const lG = c.createLinearGradient(ARENA.x, 0, ARENA.x + sh, 0);
    lG.addColorStop(0, "rgba(4, 6, 12, 0.5)");
    lG.addColorStop(1, "rgba(4, 6, 12, 0)");
    c.fillStyle = lG;
    c.fillRect(ARENA.x, ARENA.y, sh, ARENA.h);

    const rG = c.createLinearGradient(ARENA.right, 0, ARENA.right - sh, 0);
    rG.addColorStop(0, "rgba(4, 6, 12, 0.5)");
    rG.addColorStop(1, "rgba(4, 6, 12, 0)");
    c.fillStyle = rG;
    c.fillRect(ARENA.right - sh, ARENA.y, sh, ARENA.h);

    // crisp dark iron + antique gold rim
    c.strokeStyle = "#0b0e14";
    c.lineWidth = 4;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.strokeStyle = "rgba(232, 180, 74, 0.52)";
    c.lineWidth = 1.4;
    c.strokeRect(ARENA.x - 4, ARENA.y - 4, ARENA.w + 8, ARENA.h + 8);

    // silhouetted midnight blossoms strictly in outer corners
    const boughs = [
      [32, 32],
      [CANVAS_W - 32, 32],
      [32, CANVAS_H - 32],
      [CANVAS_W - 32, CANVAS_H - 32],
    ];
    boughs.forEach(([bx, by]) => {
      for (let i = 0; i < 6; i += 1) {
        const ox = bx + (rand() - 0.5) * 36;
        const oy = by + (rand() - 0.5) * 26;
        const r = 6 + rand() * 7;
        c.fillStyle = rand() > 0.45 ? "rgba(186, 62, 76, 0.42)" : "rgba(128, 152, 198, 0.28)";
        c.beginPath();
        c.arc(ox, oy, r, 0, Math.PI * 2);
        c.fill();
      }
    });

    // dark crimson lacquered corner pillars with bright brass finials
    const corners = [
      [ARENA.x, ARENA.y],
      [ARENA.right, ARENA.y],
      [ARENA.x, ARENA.bottom],
      [ARENA.right, ARENA.bottom],
    ];
    corners.forEach(([cx, cy]) => {
      c.fillStyle = "rgba(0, 0, 0, 0.65)";
      c.fillRect(cx - 12, cy - 10, 28, 28);
      c.fillStyle = "#190c0c";
      c.fillRect(cx - 14, cy - 14, 28, 28);
      c.fillStyle = "#7d1c1a";
      c.fillRect(cx - 10, cy - 10, 20, 20);
      c.strokeStyle = "#f0be52";
      c.lineWidth = 1.6;
      c.strokeRect(cx - 7, cy - 7, 14, 14);
      c.fillStyle = "#ffd97a";
      c.beginPath();
      c.arc(cx, cy, 4, 0, Math.PI * 2);
      c.fill();
    });

    // glowing amber stone emitter ports popping against midnight stone
    LANTERNS.forEach((l) => {
      drawEmitterPort(c, l, {
        body: "#363b45",
        stroke: "#0e1218",
        core: "#ffca5c",
        coreInner: "#fff6cf",
        glow: "rgba(255, 196, 86, 0.44)",
        glowR: 25,
      });
    });

    return off;
  }

  // dynamic obstacle pool config for maps with stone pillars (max 2 active, relocate over time)
  const MAX_DYNAMIC_OBSTACLES = 2;
  const OBSTACLE_LIFETIME_MIN = 6.5;
  const OBSTACLE_LIFETIME_MAX = 9.5;
  const OBSTACLE_SPAWN_TELEGRAPH = 0.9;
  const BAMBOO_PILLARS = [
    { x: ARENA.cx - 155, y: ARENA.cy - 82, r: 22 },
    { x: ARENA.cx + 155, y: ARENA.cy - 82, r: 22 },
    { x: ARENA.cx - 155, y: ARENA.cy + 82, r: 22 },
    { x: ARENA.cx + 155, y: ARENA.cy + 82, r: 22 },
  ];

  // new dark-emerald bamboo sanctuary arena with 4 tactical stone pillar obstacles
  function createBambooBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    let seed = 31415;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // misty deep emerald bamboo forest backdrop
    const forestGrad = c.createRadialGradient(ARENA.cx, ARENA.cy, 200, ARENA.cx, ARENA.cy, 620);
    forestGrad.addColorStop(0, "#1d3a2f");
    forestGrad.addColorStop(0.55, "#11251e");
    forestGrad.addColorStop(1, "#07100d");
    c.fillStyle = forestGrad;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // vertical silhouetted bamboo stalks strictly framing the outer perimeter
    for (let i = 0; i < 48; i += 1) {
      const bx = i < 24 ? rand() * (ARENA.x - 10) : ARENA.right + 10 + rand() * (CANVAS_W - ARENA.right - 10);
      const bw = 4 + rand() * 7;
      c.fillStyle = rand() > 0.45 ? "rgba(28, 64, 48, 0.55)" : "rgba(12, 30, 23, 0.7)";
      c.fillRect(bx, 0, bw, CANVAS_H);
      // bamboo joints
      c.fillStyle = "rgba(165, 220, 178, 0.14)";
      for (let y = 20 + rand() * 35; y < CANVAS_H; y += 52 + rand() * 24) {
        c.fillRect(bx - 1, y, bw + 2, 2);
      }
    }

    // top & bottom horizontal garden mist bands
    c.fillStyle = "rgba(14, 34, 26, 0.42)";
    c.fillRect(0, 0, CANVAS_W, ARENA.y);
    c.fillRect(0, ARENA.bottom, CANVAS_W, CANVAS_H - ARENA.bottom);

    // raised temple stone drop shadow
    c.fillStyle = "rgba(2, 8, 6, 0.7)";
    c.fillRect(ARENA.x - 5, ARENA.y + 5, ARENA.w + 18, ARENA.h + 14);

    // mossy stone curb foundation
    c.fillStyle = "#2b3832";
    c.fillRect(ARENA.x - 8, ARENA.y - 8, ARENA.w + 16, ARENA.h + 16);
    c.strokeStyle = "#0b1411";
    c.lineWidth = 2;
    c.strokeRect(ARENA.x - 8, ARENA.y - 8, ARENA.w + 16, ARENA.h + 16);

    // dark mossy slate temple terrace floor (crisp readability for samurais & neon bullets)
    const floorGrad = c.createRadialGradient(
      ARENA.cx - 60,
      ARENA.cy - 40,
      36,
      ARENA.cx,
      ARENA.cy,
      ARENA.w * 0.68
    );
    floorGrad.addColorStop(0, "#33423b");
    floorGrad.addColorStop(0.55, "#23302b");
    floorGrad.addColorStop(1, "#16201c");
    c.fillStyle = floorGrad;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // staggered mossy slate flagstones with subtle warm bevels
    const tileW = 70.66;
    const tileH = 62;
    for (let row = 0; row < 8; row += 1) {
      const stagger = row % 2 === 1 ? tileW * 0.5 : 0;
      for (let col = -1; col < 13; col += 1) {
        const tx = ARENA.x + col * tileW + stagger;
        const ty = ARENA.y + row * tileH;
        const x1 = Math.max(ARENA.x, tx);
        const y1 = Math.max(ARENA.y, ty);
        const x2 = Math.min(ARENA.right, tx + tileW);
        const y2 = Math.min(ARENA.bottom, ty + tileH);
        const w = x2 - x1;
        const h = y2 - y1;
        if (w <= 2 || h <= 2) continue;

        const tint = (rand() - 0.5) * 0.06;
        c.fillStyle = tint > 0 ? `rgba(182, 224, 194, ${tint})` : `rgba(8, 16, 12, ${-tint * 2.0})`;
        c.fillRect(x1 + 1.5, y1 + 1.5, w - 3, h - 3);

        c.strokeStyle = "rgba(190, 228, 196, 0.08)";
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(x1 + 1.5, y2 - 1.5);
        c.lineTo(x1 + 1.5, y1 + 1.5);
        c.lineTo(x2 - 1.5, y1 + 1.5);
        c.stroke();

        c.strokeStyle = "rgba(7, 14, 11, 0.45)";
        c.strokeRect(x1, y1, w, h);

        // soft emerald moss tufts near perimeter joints
        if (rand() < 0.34 && (row === 0 || row === 7 || col <= 0 || col >= 11)) {
          c.fillStyle = "rgba(92, 162, 108, 0.24)";
          c.beginPath();
          c.ellipse(x1 + rand() * Math.min(18, w), y1 + (rand() > 0.5 ? 2 : h - 2), 6 + rand() * 5, 2.4, 0, 0, Math.PI * 2);
          c.fill();
        }
      }
    }

    // fine weathered stone grain
    for (let i = 0; i < 950; i += 1) {
      const px = ARENA.x + rand() * ARENA.w;
      const py = ARENA.y + rand() * ARENA.h;
      const r = 0.6 + rand() * 1.4;
      c.fillStyle = rand() > 0.5 ? "rgba(198, 232, 206, 0.045)" : "rgba(5, 11, 8, 0.14)";
      c.beginPath();
      c.arc(px, py, r, 0, Math.PI * 2);
      c.fill();
    }

    // sacred jade-and-gold temple floor ring linking the 4 stone pillars
    c.save();
    c.translate(ARENA.cx, ARENA.cy);
    c.strokeStyle = "rgba(116, 198, 148, 0.16)";
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, 0, 122, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = "rgba(218, 178, 86, 0.18)";
    c.lineWidth = 8;
    c.lineCap = "round";
    c.beginPath();
    c.arc(0, 0, 86, 0.3, Math.PI * 2 - 0.22);
    c.stroke();

    // faint stone connecting paths toward the 4 pillars
    c.strokeStyle = "rgba(140, 210, 162, 0.12)";
    c.lineWidth = 2;
    c.setLineDash([7, 7]);
    BAMBOO_PILLARS.forEach((p) => {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(p.x - ARENA.cx, p.y - ARENA.cy);
      c.stroke();
    });
    c.setLineDash([]);
    c.restore();

    // soft diagonal dappled forest sunlight rays
    c.save();
    c.beginPath();
    c.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.clip();
    [150, 420, 685].forEach((sx) => {
      const grad = c.createLinearGradient(sx, ARENA.y, sx + 160, ARENA.bottom);
      grad.addColorStop(0, "rgba(214, 248, 198, 0.085)");
      grad.addColorStop(0.5, "rgba(182, 232, 180, 0.035)");
      grad.addColorStop(1, "rgba(160, 218, 168, 0)");
      c.fillStyle = grad;
      c.beginPath();
      c.moveTo(sx, ARENA.y);
      c.lineTo(sx + 92, ARENA.y);
      c.lineTo(sx + 275, ARENA.bottom);
      c.lineTo(sx + 160, ARENA.bottom);
      c.closePath();
      c.fill();
    });
    c.restore();

    // warm green-gold lantern wash around emitter ports
    LANTERNS.forEach((l) => {
      const pool = c.createRadialGradient(l.x + l.nx * 24, l.y + l.ny * 24, 4, l.x + l.nx * 24, l.y + l.ny * 24, 68);
      pool.addColorStop(0, "rgba(232, 214, 118, 0.22)");
      pool.addColorStop(0.55, "rgba(128, 196, 128, 0.08)");
      pool.addColorStop(1, "rgba(100, 180, 110, 0)");
      c.fillStyle = pool;
      c.beginPath();
      c.arc(l.x + l.nx * 24, l.y + l.ny * 24, 68, 0, Math.PI * 2);
      c.fill();
    });

    // crisp carved dark stone + antique bronze rim
    c.strokeStyle = "#0b1411";
    c.lineWidth = 4;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.strokeStyle = "rgba(168, 218, 142, 0.36)";
    c.lineWidth = 1.4;
    c.strokeRect(ARENA.x - 4, ARENA.y - 4, ARENA.w + 8, ARENA.h + 8);

    // emerald-lacquered corner posts with bronze caps
    const corners = [
      [ARENA.x, ARENA.y],
      [ARENA.right, ARENA.y],
      [ARENA.x, ARENA.bottom],
      [ARENA.right, ARENA.bottom],
    ];
    corners.forEach(([cx, cy]) => {
      c.fillStyle = "rgba(0,0,0,0.62)";
      c.fillRect(cx - 12, cy - 10, 28, 28);
      c.fillStyle = "#0f2018";
      c.fillRect(cx - 14, cy - 14, 28, 28);
      c.fillStyle = "#225c42";
      c.fillRect(cx - 10, cy - 10, 20, 20);
      c.strokeStyle = "#d9b95c";
      c.lineWidth = 1.6;
      c.strokeRect(cx - 7, cy - 7, 14, 14);
      c.fillStyle = "#f2db8a";
      c.beginPath();
      c.arc(cx, cy, 4, 0, Math.PI * 2);
      c.fill();
    });

    // glowing jade-gold sanctuary stone emitters
    LANTERNS.forEach((l) => {
      drawEmitterPort(c, l, {
        body: "#36443d",
        stroke: "#0d1612",
        core: "#f5dc78",
        coreInner: "#fffbe0",
        glow: "rgba(242, 224, 128, 0.42)",
        glowR: 23,
      });
    });

    return off;
  }

  // exact measured lantern emitter coordinates for painted assets/sanctuary.jpg (2000x1250 -> 960x600)
  const SANCTUARY_BOUNDS = { x: 88, y: 78, right: 872, bottom: 522 };
  const SANCTUARY_LANTERNS = [
    { x: 265.6, y: 65.8, nx: 0, ny: 1 },
    { x: 479.8, y: 66.0, nx: 0, ny: 1 },
    { x: 693.6, y: 66.2, nx: 0, ny: 1 },
    { x: 265.6, y: 533.8, nx: 0, ny: -1 },
    { x: 479.6, y: 534.0, nx: 0, ny: -1 },
    { x: 693.6, y: 533.8, nx: 0, ny: -1 },
    { x: 75.4, y: 210.6, nx: 1, ny: 0 },
    { x: 75.4, y: 392.8, nx: 1, ny: 0 },
    { x: 884.4, y: 210.4, nx: -1, ny: 0 },
    { x: 884.4, y: 392.6, nx: -1, ny: 0 },
  ];

  let sanctuaryImg = null;
  let sushiImg = null;
  let onsenImg = null;
  if (typeof Image !== "undefined") {
    sanctuaryImg = new Image();
    sanctuaryImg.src = "assets/sanctuary.jpg";
    sushiImg = new Image();
    sushiImg.src = "assets/sushi.jpg";
    onsenImg = new Image();
    onsenImg.src = "assets/onsen.jpg";
  }

  // measured coordinates for 1920x1200 -> 960x600 quirky maps
  const SUSHI_BOUNDS = { x: 152, y: 78, right: 808, bottom: 518 };
  const SUSHI_LANTERNS = [
    { x: 288, y: 44, nx: 0, ny: 1 },
    { x: 480, y: 44, nx: 0, ny: 1 },
    { x: 672, y: 44, nx: 0, ny: 1 },
    { x: 288, y: 542, nx: 0, ny: -1 },
    { x: 480, y: 542, nx: 0, ny: -1 },
    { x: 672, y: 542, nx: 0, ny: -1 },
    { x: 132, y: 214, nx: 1, ny: 0 },
    { x: 132, y: 382, nx: 1, ny: 0 },
    { x: 828, y: 214, nx: -1, ny: 0 },
    { x: 828, y: 382, nx: -1, ny: 0 },
  ];

  const ONSEN_BOUNDS = { x: 124, y: 120, right: 836, bottom: 480 };
  const ONSEN_LANTERNS = [
    { x: 259, y: 66, nx: 0, ny: 1 },
    { x: 480, y: 66, nx: 0, ny: 1 },
    { x: 701, y: 66, nx: 0, ny: 1 },
    { x: 259, y: 534, nx: 0, ny: -1 },
    { x: 480, y: 534, nx: 0, ny: -1 },
    { x: 701, y: 534, nx: 0, ny: -1 },
    { x: 68, y: 209, nx: 1, ny: 0 },
    { x: 68, y: 384, nx: 1, ny: 0 },
    { x: 892, y: 209, nx: -1, ny: 0 },
    { x: 892, y: 384, nx: -1, ny: 0 },
  ];

  // goofy hand-coded ms-paint cardboard shipping box dojo with sharpie doodles and crooked tape
  function createCardboardBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    let seed = 1234;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    c.fillStyle = "#525b63";
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);
    c.strokeStyle = "rgba(255,255,255,0.06)";
    c.lineWidth = 2;
    for (let x = 0; x < CANVAS_W; x += 28) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x - 16, CANVAS_H);
      c.stroke();
    }

    const bx = ARENA.x - 10;
    const by = ARENA.y - 10;
    const bw = ARENA.w + 20;
    const bh = ARENA.h + 20;
    c.fillStyle = "rgba(0,0,0,0.28)";
    c.fillRect(bx + 7, by + 8, bw, bh);

    const kraftGrad = c.createLinearGradient(bx, by, bx + bw, by + bh);
    kraftGrad.addColorStop(0, "#d1ab7b");
    kraftGrad.addColorStop(0.5, "#c29866");
    kraftGrad.addColorStop(1, "#ad8250");
    c.fillStyle = kraftGrad;
    c.fillRect(bx, by, bw, bh);

    c.fillStyle = "rgba(92, 60, 28, 0.065)";
    for (let x = bx + 4; x < bx + bw; x += 8) {
      c.fillRect(x, by, 3, bh);
    }

    c.strokeStyle = "rgba(85, 55, 25, 0.25)";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(ARENA.cx, by);
    c.lineTo(ARENA.cx + 3, by + bh);
    c.stroke();

    c.fillStyle = "rgba(244, 232, 190, 0.34)";
    c.fillRect(ARENA.cx - 18, by - 4, 36, bh + 8);

    const wobblyRect = (x, y, w, h, lw) => {
      c.lineWidth = lw;
      c.lineCap = "round";
      c.lineJoin = "round";
      c.beginPath();
      const segs = 14;
      for (let i = 0; i <= segs; i += 1) {
        const px = x + (w * i) / segs;
        const py = y + (rand() - 0.5) * 4;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      for (let i = 0; i <= segs; i += 1) {
        c.lineTo(x + w + (rand() - 0.5) * 4, y + (h * i) / segs);
      }
      for (let i = segs; i >= 0; i -= 1) {
        c.lineTo(x + (w * i) / segs, y + h + (rand() - 0.5) * 4);
      }
      for (let i = segs; i >= 0; i -= 1) {
        c.lineTo(x + (rand() - 0.5) * 4, y + (h * i) / segs);
      }
      c.closePath();
      c.stroke();
    };

    c.strokeStyle = "#1d1a18";
    wobblyRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h, 5);
    c.strokeStyle = "rgba(29, 26, 24, 0.45)";
    wobblyRect(ARENA.x + 8, ARENA.y + 8, ARENA.w - 16, ARENA.h - 16, 2);

    c.strokeStyle = "rgba(28, 24, 22, 0.36)";
    c.lineWidth = 6;
    c.beginPath();
    for (let i = 0; i <= 40; i += 1) {
      const a = (i / 40) * Math.PI * 2;
      const rr = 88 + Math.sin(a * 5) * 5 + (rand() - 0.5) * 4;
      const px = ARENA.cx + Math.cos(a) * rr;
      const py = ARENA.cy + Math.sin(a) * rr;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.stroke();

    c.save();
    c.font = '900 18px "Comic Sans MS", "Segoe Print", cursive';
    c.fillStyle = "rgba(30, 22, 18, 0.35)";
    c.translate(ARENA.x + 28, ARENA.y + 34);
    c.rotate(-0.08);
    c.fillText("DOJO (totally real)", 0, 0);
    c.restore();

    c.save();
    c.font = '800 13px "Comic Sans MS", "Segoe Print", cursive';
    c.fillStyle = "rgba(180, 42, 32, 0.42)";
    c.translate(ARENA.right - 150, ARENA.bottom - 20);
    c.rotate(0.06);
    c.fillText("NO RUNNING!!", 0, 0);
    c.restore();

    const tapeCorners = [
      [ARENA.x, ARENA.y, -0.68],
      [ARENA.right, ARENA.y, 0.72],
      [ARENA.x, ARENA.bottom, 0.65],
      [ARENA.right, ARENA.bottom, -0.7],
    ];
    tapeCorners.forEach(([tx, ty, rot]) => {
      c.save();
      c.translate(tx, ty);
      c.rotate(rot);
      c.fillStyle = "rgba(238, 222, 172, 0.85)";
      c.strokeStyle = "rgba(110, 92, 58, 0.45)";
      c.lineWidth = 1.5;
      c.fillRect(-36, -13, 72, 26);
      c.strokeRect(-36, -13, 72, 26);
      c.restore();
    });

    LANTERNS.forEach((l) => {
      c.save();
      c.translate(l.x, l.y);
      c.fillStyle = "#f2942c";
      c.strokeStyle = "#1d1a18";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(0, 0, 10.5, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#fff1ba";
      c.beginPath();
      c.arc(-2.5, -2.5, 3, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });

    return off;
  }

  // new map 1: quirky frozen koi pond with cracks, snowbanks, and trapped koi silhouette
  function createIcepondBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    let seed = 2026;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // snowy winter bank perimeter
    const snowGrad = c.createRadialGradient(ARENA.cx, ARENA.cy, 220, ARENA.cx, ARENA.cy, 620);
    snowGrad.addColorStop(0, "#eef6fb");
    snowGrad.addColorStop(0.65, "#cfe1ec");
    snowGrad.addColorStop(1, "#9fb9cb");
    c.fillStyle = snowGrad;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // cute snowy pine mounds in outer corners
    const banks = [
      [26, 26],
      [CANVAS_W - 26, 26],
      [26, CANVAS_H - 26],
      [CANVAS_W - 26, CANVAS_H - 26],
    ];
    banks.forEach(([bx, by]) => {
      c.fillStyle = "#3f695c";
      for (let i = 0; i < 4; i += 1) {
        c.beginPath();
        c.arc(bx + (rand() - 0.5) * 28, by + (rand() - 0.5) * 22, 10 + rand() * 8, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = "#f4f9fc";
      c.beginPath();
      c.arc(bx, by - 4, 8, 0, Math.PI * 2);
      c.fill();
    });

    // frozen pond rim shadow + ice sheet
    c.fillStyle = "rgba(38, 66, 92, 0.25)";
    c.fillRect(ARENA.x - 6, ARENA.y - 4, ARENA.w + 12, ARENA.h + 12);

    const iceGrad = c.createRadialGradient(ARENA.cx - 70, ARENA.cy - 50, 40, ARENA.cx, ARENA.cy, ARENA.w * 0.65);
    iceGrad.addColorStop(0, "#d4ebf7");
    iceGrad.addColorStop(0.55, "#b1d3e6");
    iceGrad.addColorStop(1, "#89b4cf");
    c.fillStyle = iceGrad;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // graceful overhead kohaku koi painted beneath clear winter ice
    c.save();
    c.translate(ARENA.cx, ARENA.cy);
    c.rotate(-0.42);
    c.scale(1.18, 1.18);

    // soft shadow on pond bed below ice
    c.save();
    c.translate(4, 6);
    c.globalAlpha = 0.14;
    c.fillStyle = "#16384d";
    c.beginPath();
    c.moveTo(46, -2);
    c.bezierCurveTo(42, -17, 18, -20, 0, -14);
    c.bezierCurveTo(-18, -9, -28, -2, -39, 1);
    c.lineTo(-56, -10);
    c.quadraticCurveTo(-50, 5, -55, 22);
    c.lineTo(-37, 9);
    c.bezierCurveTo(-26, 11, -15, 16, 0, 17);
    c.bezierCurveTo(22, 19, 43, 12, 46, -2);
    c.closePath();
    c.fill();
    c.restore();

    c.globalAlpha = 0.56;

    // translucent fanned pectoral fins
    c.fillStyle = "rgba(255, 245, 232, 0.72)";
    c.strokeStyle = "rgba(186, 118, 84, 0.35)";
    c.lineWidth = 1;
    // upper pectoral
    c.beginPath();
    c.moveTo(15, -11);
    c.bezierCurveTo(10, -28, -4, -36, -13, -29);
    c.quadraticCurveTo(-15, -20, -1, -12);
    c.closePath();
    c.fill();
    c.stroke();
    // lower pectoral
    c.beginPath();
    c.moveTo(15, 11);
    c.bezierCurveTo(10, 28, -4, 36, -13, 29);
    c.quadraticCurveTo(-15, 20, -1, 12);
    c.closePath();
    c.fill();
    c.stroke();

    // small rear pelvic fins
    [[-16, -9, -26, -21, -30, -12], [-15, 10, -25, 22, -29, 13]].forEach(([x0, y0, cx1, cy1, x1, y1]) => {
      c.beginPath();
      c.moveTo(x0, y0);
      c.quadraticCurveTo(cx1, cy1, x1, y1);
      c.quadraticCurveTo(x0 - 8, y0 * 0.85, x0 - 9, y0 * 0.35);
      c.closePath();
      c.fill();
    });

    // graceful forked caudal tail fin
    c.fillStyle = "rgba(255, 242, 226, 0.76)";
    c.beginPath();
    c.moveTo(-34, 1);
    c.bezierCurveTo(-45, -10, -56, -16, -61, -8);
    c.bezierCurveTo(-56, 1, -52, 4, -49, 6);
    c.bezierCurveTo(-53, 10, -56, 17, -55, 24);
    c.bezierCurveTo(-47, 25, -40, 17, -33, 9);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(220, 128, 76, 0.38)";
    c.lineWidth = 0.9;
    [[-56, -7], [-53, -1], [-51, 14], [-51, 20]].forEach(([tx, ty]) => {
      c.beginPath();
      c.moveTo(-36, 5);
      c.quadraticCurveTo((-36 + tx) * 0.5, (5 + ty) * 0.5 - 2, tx, ty);
      c.stroke();
    });

    // whiskers (barbels) curving gently from snout
    c.strokeStyle = "rgba(242, 168, 120, 0.7)";
    c.lineWidth = 1.4;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(45, -5);
    c.quadraticCurveTo(54, -12, 57, -7);
    c.moveTo(45, 2);
    c.quadraticCurveTo(54, 10, 56, 5);
    c.stroke();

    // unified smooth s-curve koi body
    const bodyPath = () => {
      c.beginPath();
      c.moveTo(48, -2);
      c.bezierCurveTo(45, -17, 22, -21, 1, -15);
      c.bezierCurveTo(-16, -10, -27, -2, -37, 1);
      c.quadraticCurveTo(-39, 5, -36, 9);
      c.bezierCurveTo(-26, 10, -15, 16, 1, 17);
      c.bezierCurveTo(23, 19, 44, 12, 48, -2);
      c.closePath();
    };

    const bodyGrad = c.createLinearGradient(0, -18, 0, 18);
    bodyGrad.addColorStop(0, "#fffaf0");
    bodyGrad.addColorStop(0.55, "#f5eadb");
    bodyGrad.addColorStop(1, "#dfd0be");
    c.fillStyle = bodyGrad;
    bodyPath();
    c.fill();

    // clip traditional kohaku red-orange markings cleanly inside body
    c.save();
    bodyPath();
    c.clip();
    c.fillStyle = "#e05828";
    // forehead crown patch
    c.beginPath();
    c.ellipse(34, -3, 13, 10, -0.15, 0, Math.PI * 2);
    c.fill();
    // mid-body dorsal saddle
    c.beginPath();
    c.moveTo(16, -18);
    c.bezierCurveTo(4, -22, -10, -16, -12, -2);
    c.bezierCurveTo(-13, 10, -2, 13, 8, 9);
    c.bezierCurveTo(18, 5, 22, -10, 16, -18);
    c.closePath();
    c.fill();
    // tail-base splash
    c.fillStyle = "#cc441e";
    c.beginPath();
    c.ellipse(-25, 4, 11, 7, 0.22, 0, Math.PI * 2);
    c.fill();
    // subtle ink (sumi) accents
    c.fillStyle = "rgba(46, 38, 36, 0.65)";
    c.beginPath();
    c.ellipse(6, 5, 4.5, 3, 0.4, 0, Math.PI * 2);
    c.ellipse(-18, -3, 3.2, 2.2, -0.2, 0, Math.PI * 2);
    c.fill();
    // delicate translucent dorsal sheen
    c.strokeStyle = "rgba(255, 255, 255, 0.45)";
    c.lineWidth = 2.6;
    c.beginPath();
    c.moveTo(30, -5);
    c.bezierCurveTo(12, -7, -6, -4, -31, 4);
    c.stroke();
    c.restore();

    // subtle outer rim + tiny glossy eyes
    c.strokeStyle = "rgba(92, 118, 138, 0.35)";
    c.lineWidth = 1.2;
    bodyPath();
    c.stroke();
    c.fillStyle = "#1d2730";
    c.beginPath();
    c.arc(36, -9.5, 2.1, 0, Math.PI * 2);
    c.arc(36, 6.2, 2.1, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // center frosty ring + crisp diagonal shine bands
    c.strokeStyle = "rgba(255, 255, 255, 0.45)";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(ARENA.cx, ARENA.cy, 88, 0, Math.PI * 2);
    c.stroke();

    c.save();
    c.beginPath();
    c.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.clip();
    [160, 480, 740].forEach((sx) => {
      c.fillStyle = "rgba(255, 255, 255, 0.16)";
      c.beginPath();
      c.moveTo(sx, ARENA.y);
      c.lineTo(sx + 65, ARENA.y);
      c.lineTo(sx - 95, ARENA.bottom);
      c.lineTo(sx - 150, ARENA.bottom);
      c.closePath();
      c.fill();
    });

    // crisp ice crack lines
    c.strokeStyle = "rgba(255, 255, 255, 0.36)";
    c.lineWidth = 1.6;
    for (let i = 0; i < 14; i += 1) {
      let cx = ARENA.x + rand() * ARENA.w;
      let cy = ARENA.y + rand() * ARENA.h;
      c.beginPath();
      c.moveTo(cx, cy);
      for (let s = 0; s < 3; s += 1) {
        cx += (rand() - 0.5) * 48;
        cy += (rand() - 0.5) * 40;
        c.lineTo(cx, cy);
      }
      c.stroke();
    }
    c.restore();

    // bold cartoon border
    c.strokeStyle = "#3a5c73";
    c.lineWidth = 4;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // frosty blue-white snow-orb emitter ports
    LANTERNS.forEach((l) => {
      drawEmitterPort(c, l, {
        body: "#4c7f9e",
        stroke: "#1d3545",
        core: "#9fe3ff",
        coreInner: "#f2fcff",
        glow: "rgba(138, 220, 255, 0.34)",
        glowR: 20,
      });
    });

    return off;
  }

  // new map 2: playful cartoon volcano caldera with bubbling orange lava moat
  function createVolcanoBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    let seed = 8888;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // bubbling cartoon lava moat outside the volcanic island
    const lavaGrad = c.createRadialGradient(ARENA.cx, ARENA.cy, 220, ARENA.cx, ARENA.cy, 620);
    lavaGrad.addColorStop(0, "#ff9924");
    lavaGrad.addColorStop(0.55, "#e6521c");
    lavaGrad.addColorStop(1, "#a62412");
    c.fillStyle = lavaGrad;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // chunky cartoon lava bubbles around outer edge
    for (let i = 0; i < 34; i += 1) {
      const lx = rand() * CANVAS_W;
      const ly = rand() * CANVAS_H;
      if (lx > ARENA.x - 4 && lx < ARENA.right + 4 && ly > ARENA.y - 4 && ly < ARENA.bottom + 4) continue;
      c.fillStyle = rand() > 0.45 ? "#ffd452" : "#ff6b26";
      c.strokeStyle = "#8a1e0e";
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(lx, ly, 4 + rand() * 8, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }

    // dark basalt drop rim
    c.fillStyle = "#2b1612";
    c.fillRect(ARENA.x - 8, ARENA.y - 8, ARENA.w + 16, ARENA.h + 16);

    // calm warm charcoal-terracotta volcanic floor
    const floorGrad = c.createRadialGradient(ARENA.cx, ARENA.cy, 40, ARENA.cx, ARENA.cy, ARENA.w * 0.68);
    floorGrad.addColorStop(0, "#66433a");
    floorGrad.addColorStop(0.6, "#4d312b");
    floorGrad.addColorStop(1, "#38221e");
    c.fillStyle = floorGrad;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // chunky rounded basalt stone blocks
    const tileW = 70.66;
    const tileH = 62;
    for (let row = 0; row < 8; row += 1) {
      const stag = row % 2 === 1 ? tileW * 0.5 : 0;
      for (let col = -1; col < 13; col += 1) {
        const tx = ARENA.x + col * tileW + stag;
        const ty = ARENA.y + row * tileH;
        const x1 = Math.max(ARENA.x, tx);
        const y1 = Math.max(ARENA.y, ty);
        const x2 = Math.min(ARENA.right, tx + tileW);
        const y2 = Math.min(ARENA.bottom, ty + tileH);
        if (x2 - x1 <= 2 || y2 - y1 <= 2) continue;
        c.fillStyle = (rand() - 0.5) > 0 ? "rgba(255,180,120,0.03)" : "rgba(18,8,6,0.1)";
        c.fillRect(x1 + 2, y1 + 2, x2 - x1 - 4, y2 - y1 - 4);
        c.strokeStyle = "rgba(255, 118, 42, 0.14)";
        c.lineWidth = 1.2;
        c.strokeRect(x1, y1, x2 - x1, y2 - y1);
      }
    }

    // faint glowing caldera ring in center
    c.strokeStyle = "rgba(255, 152, 54, 0.34)";
    c.lineWidth = 6;
    c.beginPath();
    c.arc(ARENA.cx, ARENA.cy, 90, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = "#1c0e0b";
    c.lineWidth = 4;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // magma corner vents
    [
      [ARENA.x, ARENA.y],
      [ARENA.right, ARENA.y],
      [ARENA.x, ARENA.bottom],
      [ARENA.right, ARENA.bottom],
    ].forEach(([cx, cy]) => {
      c.fillStyle = "#241310";
      c.fillRect(cx - 14, cy - 14, 28, 28);
      c.fillStyle = "#d9501e";
      c.fillRect(cx - 9, cy - 9, 18, 18);
      c.fillStyle = "#ffd95e";
      c.beginPath();
      c.arc(cx, cy, 5, 0, Math.PI * 2);
      c.fill();
    });

    LANTERNS.forEach((l) => {
      drawEmitterPort(c, l, {
        body: "#3b211c",
        stroke: "#170b08",
        core: "#ffbc42",
        coreInner: "#fff3c2",
        glow: "rgba(255, 162, 54, 0.38)",
        glowR: 22,
      });
    });

    return off;
  }

  // new map 3: bright classic tatami dojo sumo ring (clean obstacle-free duel floor)
  function createTatamiBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    // dark cherry dojo wood border
    const woodGrad = c.createLinearGradient(0, 0, 0, CANVAS_H);
    woodGrad.addColorStop(0, "#5c2a1e");
    woodGrad.addColorStop(1, "#3b1811");
    c.fillStyle = woodGrad;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // bright straw-green woven tatami mats inside arena
    const matW = ARENA.w / 4;
    const matH = ARENA.h / 2;
    for (let r = 0; r < 2; r += 1) {
      for (let col = 0; col < 4; col += 1) {
        const mx = ARENA.x + col * matW;
        const my = ARENA.y + r * matH;
        c.fillStyle = (r + col) % 2 === 0 ? "#ded69c" : "#cfc788";
        c.fillRect(mx, my, matW, matH);
        // subtle woven straw texture lines
        c.strokeStyle = "rgba(92, 84, 38, 0.1)";
        c.lineWidth = 1;
        if ((r + col) % 2 === 0) {
          for (let y = my + 6; y < my + matH; y += 6) {
            c.beginPath();
            c.moveTo(mx + 6, y);
            c.lineTo(mx + matW - 6, y);
            c.stroke();
          }
        } else {
          for (let x = mx + 6; x < mx + matW; x += 6) {
            c.beginPath();
            c.moveTo(x, my + 6);
            c.lineTo(x, my + matH - 6);
            c.stroke();
          }
        }
        // crisp black-cloth tatami heri edging
        c.strokeStyle = "#26211d";
        c.lineWidth = 6;
        c.strokeRect(mx + 3, my + 3, matW - 6, matH - 6);
      }
    }

    // bold crimson painted sumo / dojo ring at exact center
    c.strokeStyle = "rgba(182, 42, 34, 0.72)";
    c.lineWidth = 8;
    c.beginPath();
    c.arc(ARENA.cx, ARENA.cy, 118, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = "rgba(182, 42, 34, 0.45)";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(ARENA.cx - 42, ARENA.cy - 22);
    c.lineTo(ARENA.cx + 42, ARENA.cy - 22);
    c.moveTo(ARENA.cx - 42, ARENA.cy + 22);
    c.lineTo(ARENA.cx + 42, ARENA.cy + 22);
    c.stroke();

    c.strokeStyle = "#241410";
    c.lineWidth = 5;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // red lacquered dojo posts
    [
      [ARENA.x, ARENA.y],
      [ARENA.right, ARENA.y],
      [ARENA.x, ARENA.bottom],
      [ARENA.right, ARENA.bottom],
    ].forEach(([cx, cy]) => {
      c.fillStyle = "#240f0c";
      c.fillRect(cx - 14, cy - 14, 28, 28);
      c.fillStyle = "#c9382e";
      c.fillRect(cx - 10, cy - 10, 20, 20);
      c.fillStyle = "#ffe5b5";
      c.beginPath();
      c.arc(cx, cy, 4.5, 0, Math.PI * 2);
      c.fill();
    });

    // glowing cream-gold dojo paper lanterns
    LANTERNS.forEach((l) => {
      c.save();
      c.translate(l.x, l.y);
      c.fillStyle = "#ffdf85";
      c.strokeStyle = "#6e241c";
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(0, 0, 11, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#fff9e0";
      c.beginPath();
      c.arc(-2.5, -2.5, 3.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });

    return off;
  }

  // dark map 1: blood-moon eclipse shrine with obsidian-crimson stone and ember rim
  function createEclipseBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    let seed = 6667;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const bg = c.createRadialGradient(ARENA.cx, ARENA.cy, 200, ARENA.cx, ARENA.cy, 620);
    bg.addColorStop(0, "#240f15");
    bg.addColorStop(0.55, "#15090d");
    bg.addColorStop(1, "#080305");
    c.fillStyle = bg;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // faint crimson eclipse corona glowing around outer edges
    for (let i = 0; i < 24; i += 1) {
      const rx = rand() * CANVAS_W;
      const ry = rand() * CANVAS_H;
      if (rx > ARENA.x - 10 && rx < ARENA.right + 10 && ry > ARENA.y - 10 && ry < ARENA.bottom + 10) continue;
      c.fillStyle = rand() > 0.5 ? "rgba(220, 62, 56, 0.14)" : "rgba(255, 160, 72, 0.12)";
      c.beginPath();
      c.arc(rx, ry, 2 + rand() * 5, 0, Math.PI * 2);
      c.fill();
    }

    c.fillStyle = "#080305";
    c.fillRect(ARENA.x - 8, ARENA.y - 8, ARENA.w + 16, ARENA.h + 16);

    const floor = c.createRadialGradient(ARENA.cx, ARENA.cy, 30, ARENA.cx, ARENA.cy, ARENA.w * 0.66);
    floor.addColorStop(0, "#2c1c20");
    floor.addColorStop(0.55, "#1f1417");
    floor.addColorStop(1, "#120b0e");
    c.fillStyle = floor;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    const tileW = 70.66;
    const tileH = 62;
    for (let row = 0; row < 8; row += 1) {
      const stag = row % 2 === 1 ? tileW * 0.5 : 0;
      for (let col = -1; col < 13; col += 1) {
        const tx = ARENA.x + col * tileW + stag;
        const ty = ARENA.y + row * tileH;
        const x1 = Math.max(ARENA.x, tx);
        const y1 = Math.max(ARENA.y, ty);
        const x2 = Math.min(ARENA.right, tx + tileW);
        const y2 = Math.min(ARENA.bottom, ty + tileH);
        if (x2 - x1 <= 2 || y2 - y1 <= 2) continue;
        const shade = (rand() - 0.5) * 0.05;
        c.fillStyle = shade > 0 ? `rgba(220,120,120,${shade})` : `rgba(4,2,3,${-shade * 2.4})`;
        c.fillRect(x1 + 1.5, y1 + 1.5, x2 - x1 - 3, y2 - y1 - 3);
        c.strokeStyle = "rgba(180, 48, 48, 0.14)";
        c.lineWidth = 1;
        c.strokeRect(x1, y1, x2 - x1, y2 - y1);
      }
    }

    // dramatic blood-moon eclipse emblem inlaid in the exact center
    c.save();
    c.translate(ARENA.cx, ARENA.cy);
    const corona = c.createRadialGradient(0, 0, 56, 0, 0, 118);
    corona.addColorStop(0, "rgba(235, 62, 52, 0.34)");
    corona.addColorStop(0.55, "rgba(200, 38, 38, 0.12)");
    corona.addColorStop(1, "rgba(200, 38, 38, 0)");
    c.fillStyle = corona;
    c.beginPath();
    c.arc(0, 0, 118, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = "rgba(242, 92, 72, 0.42)";
    c.lineWidth = 3.5;
    c.beginPath();
    c.arc(0, 0, 68, 0, Math.PI * 2);
    c.stroke();

    c.fillStyle = "#0e070a";
    c.beginPath();
    c.arc(0, 0, 62, 0, Math.PI * 2);
    c.fill();
    c.restore();

    c.strokeStyle = "#0b0507";
    c.lineWidth = 4;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.strokeStyle = "rgba(235, 82, 68, 0.45)";
    c.lineWidth = 1.5;
    c.strokeRect(ARENA.x - 4, ARENA.y - 4, ARENA.w + 8, ARENA.h + 8);

    // crimson-ember corner posts
    [
      [ARENA.x, ARENA.y],
      [ARENA.right, ARENA.y],
      [ARENA.x, ARENA.bottom],
      [ARENA.right, ARENA.bottom],
    ].forEach(([cx, cy]) => {
      c.fillStyle = "#120709";
      c.fillRect(cx - 14, cy - 14, 28, 28);
      c.fillStyle = "#69191d";
      c.fillRect(cx - 10, cy - 10, 20, 20);
      c.fillStyle = "#ff785c";
      c.beginPath();
      c.arc(cx, cy, 4.5, 0, Math.PI * 2);
      c.fill();
    });

    LANTERNS.forEach((l) => {
      c.save();
      c.translate(l.x, l.y);
      const g = c.createRadialGradient(0, 0, 2, 0, 0, 24);
      g.addColorStop(0, "rgba(255, 92, 68, 0.58)");
      g.addColorStop(1, "rgba(255, 62, 48, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, 24, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#2b1214";
      c.strokeStyle = "#0e0607";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 11, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#ff8566";
      c.beginPath();
      c.arc(l.nx * 3.5, l.ny * 3.5, 4.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });

    return off;
  }

  // dark map 2: bioluminescent indigo abyss garden with cyan spirit lanterns
  function createAbyssBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    let seed = 4096;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const bg = c.createRadialGradient(ARENA.cx, ARENA.cy, 200, ARENA.cx, ARENA.cy, 620);
    bg.addColorStop(0, "#121c2e");
    bg.addColorStop(0.55, "#0a0f1c");
    bg.addColorStop(1, "#04060d");
    c.fillStyle = bg;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // soft glowing cyan-violet mist rings around outside void
    for (let i = 0; i < 22; i += 1) {
      const rx = rand() * CANVAS_W;
      const ry = rand() * CANVAS_H;
      if (rx > ARENA.x - 10 && rx < ARENA.right + 10 && ry > ARENA.y - 10 && ry < ARENA.bottom + 10) continue;
      c.fillStyle = rand() > 0.45 ? "rgba(72, 212, 206, 0.14)" : "rgba(156, 114, 240, 0.14)";
      c.beginPath();
      c.arc(rx, ry, 2 + rand() * 6, 0, Math.PI * 2);
      c.fill();
    }

    c.fillStyle = "#060812";
    c.fillRect(ARENA.x - 8, ARENA.y - 8, ARENA.w + 16, ARENA.h + 16);

    const floor = c.createRadialGradient(ARENA.cx, ARENA.cy, 30, ARENA.cx, ARENA.cy, ARENA.w * 0.66);
    floor.addColorStop(0, "#1e2438");
    floor.addColorStop(0.55, "#151929");
    floor.addColorStop(1, "#0d101c");
    c.fillStyle = floor;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    const tileW = 70.66;
    const tileH = 62;
    for (let row = 0; row < 8; row += 1) {
      const stag = row % 2 === 1 ? tileW * 0.5 : 0;
      for (let col = -1; col < 13; col += 1) {
        const tx = ARENA.x + col * tileW + stag;
        const ty = ARENA.y + row * tileH;
        const x1 = Math.max(ARENA.x, tx);
        const y1 = Math.max(ARENA.y, ty);
        const x2 = Math.min(ARENA.right, tx + tileW);
        const y2 = Math.min(ARENA.bottom, ty + tileH);
        if (x2 - x1 <= 2 || y2 - y1 <= 2) continue;
        const shade = (rand() - 0.5) * 0.05;
        c.fillStyle = shade > 0 ? `rgba(110,200,225,${shade})` : `rgba(3,4,10,${-shade * 2.2})`;
        c.fillRect(x1 + 1.5, y1 + 1.5, x2 - x1 - 3, y2 - y1 - 3);
        c.strokeStyle = "rgba(88, 204, 212, 0.12)";
        c.lineWidth = 1;
        c.strokeRect(x1, y1, x2 - x1, y2 - y1);
      }
    }

    // concentric bioluminescent teal + violet wave seal at center
    c.save();
    c.translate(ARENA.cx, ARENA.cy);
    c.strokeStyle = "rgba(130, 114, 232, 0.24)";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(0, 0, 122, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = "rgba(72, 224, 216, 0.34)";
    c.lineWidth = 6;
    c.lineCap = "round";
    c.beginPath();
    c.arc(0, 0, 86, 0.35, Math.PI * 2 - 0.25);
    c.stroke();

    c.strokeStyle = "rgba(168, 240, 240, 0.28)";
    c.lineWidth = 1.6;
    c.beginPath();
    c.arc(0, 0, 52, 0, Math.PI * 2);
    c.stroke();
    c.restore();

    c.strokeStyle = "#080a14";
    c.lineWidth = 4;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.strokeStyle = "rgba(88, 220, 218, 0.45)";
    c.lineWidth = 1.5;
    c.strokeRect(ARENA.x - 4, ARENA.y - 4, ARENA.w + 8, ARENA.h + 8);

    [
      [ARENA.x, ARENA.y],
      [ARENA.right, ARENA.y],
      [ARENA.x, ARENA.bottom],
      [ARENA.right, ARENA.bottom],
    ].forEach(([cx, cy]) => {
      c.fillStyle = "#0b0d18";
      c.fillRect(cx - 14, cy - 14, 28, 28);
      c.fillStyle = "#2b2452";
      c.fillRect(cx - 10, cy - 10, 20, 20);
      c.fillStyle = "#5eead4";
      c.beginPath();
      c.arc(cx, cy, 4.5, 0, Math.PI * 2);
      c.fill();
    });

    LANTERNS.forEach((l) => {
      c.save();
      c.translate(l.x, l.y);
      const g = c.createRadialGradient(0, 0, 2, 0, 0, 24);
      g.addColorStop(0, "rgba(82, 232, 224, 0.6)");
      g.addColorStop(1, "rgba(82, 200, 224, 0)");
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, 24, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#1c2036";
      c.strokeStyle = "#090b16";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, 11, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#7cf5ea";
      c.beginPath();
      c.arc(l.nx * 3.5, l.ny * 3.5, 4.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });

    return off;
  }

  // neutral mid-tone map 1: raked zen sand & pebble garden (great contrast for both dark and bright styles)
  function createGardenBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    let seed = 5150;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // warm muted slate veranda outer border
    const outer = c.createRadialGradient(ARENA.cx, ARENA.cy, 220, ARENA.cx, ARENA.cy, 620);
    outer.addColorStop(0, "#4f4b44");
    outer.addColorStop(1, "#322f2a");
    c.fillStyle = outer;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // stone curb rim shadow
    c.fillStyle = "rgba(18, 16, 12, 0.35)";
    c.fillRect(ARENA.x - 8, ARENA.y - 8, ARENA.w + 16, ARENA.h + 16);

    // mid-tone warm stone-taupe raked zen sand floor
    const sand = c.createRadialGradient(ARENA.cx, ARENA.cy, 40, ARENA.cx, ARENA.cy, ARENA.w * 0.65);
    sand.addColorStop(0, "#a89f8e");
    sand.addColorStop(0.6, "#938a7a");
    sand.addColorStop(1, "#7c7364");
    c.fillStyle = sand;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // subtle horizontal raked sand grooves
    c.save();
    c.beginPath();
    c.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.clip();
    for (let y = ARENA.y + 10; y < ARENA.bottom; y += 14) {
      c.strokeStyle = "rgba(255, 248, 232, 0.14)";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(ARENA.x, y);
      c.lineTo(ARENA.right, y);
      c.stroke();
      c.strokeStyle = "rgba(52, 46, 38, 0.14)";
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(ARENA.x, y + 3);
      c.lineTo(ARENA.right, y + 3);
      c.stroke();
    }
    c.restore();

    // concentric raked ripples around center stone circle
    c.save();
    c.translate(ARENA.cx, ARENA.cy);
    [76, 92, 108].forEach((r) => {
      c.strokeStyle = "rgba(255, 248, 232, 0.18)";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = "rgba(48, 42, 34, 0.18)";
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(0, 0, r + 3, 0, Math.PI * 2);
      c.stroke();
    });

    // subtle center stone inlay
    c.strokeStyle = "rgba(52, 46, 38, 0.28)";
    c.lineWidth = 7;
    c.lineCap = "round";
    c.beginPath();
    c.arc(0, 0, 56, 0.3, Math.PI * 2 - 0.22);
    c.stroke();
    c.restore();

    // fine sand mineral speckles
    for (let i = 0; i < 800; i += 1) {
      const px = ARENA.x + rand() * ARENA.w;
      const py = ARENA.y + rand() * ARENA.h;
      c.fillStyle = rand() > 0.5 ? "rgba(255,250,238,0.1)" : "rgba(48,42,34,0.09)";
      c.fillRect(px, py, 1.5, 1.5);
    }

    // crisp carved stone frame
    c.strokeStyle = "#36312a";
    c.lineWidth = 5;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // mossy corner pebbles
    [
      [ARENA.x, ARENA.y],
      [ARENA.right, ARENA.y],
      [ARENA.x, ARENA.bottom],
      [ARENA.right, ARENA.bottom],
    ].forEach(([cx, cy]) => {
      c.fillStyle = "#332f29";
      c.fillRect(cx - 13, cy - 13, 26, 26);
      c.fillStyle = "#6c7563";
      c.fillRect(cx - 9, cy - 9, 18, 18);
      c.fillStyle = "#ded2b6";
      c.beginPath();
      c.arc(cx, cy, 4, 0, Math.PI * 2);
      c.fill();
    });

    // warm stone emitter lanterns
    LANTERNS.forEach((l) => {
      c.save();
      c.translate(l.x, l.y);
      c.fillStyle = "#635d52";
      c.strokeStyle = "#2b2722";
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(0, 0, 11, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#f2c86b";
      c.beginPath();
      c.arc(l.nx * 3, l.ny * 3, 4.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });

    return off;
  }

  // neutral mid-tone map 2: weathered slate-wood harbor pier over calm sea water
  function createHarborBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    let seed = 7077;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // calm dusty teal harbor water outside pier
    const sea = c.createRadialGradient(ARENA.cx, ARENA.cy, 220, ARENA.cx, ARENA.cy, 620);
    sea.addColorStop(0, "#3b6578");
    sea.addColorStop(0.6, "#2c4e5e");
    sea.addColorStop(1, "#1f3742");
    c.fillStyle = sea;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // soft wave lines outside pier
    c.strokeStyle = "rgba(210, 238, 248, 0.16)";
    c.lineWidth = 2;
    for (let i = 0; i < 24; i += 1) {
      const rx = rand() * CANVAS_W;
      const ry = rand() * CANVAS_H;
      if (rx > ARENA.x - 8 && rx < ARENA.right + 8 && ry > ARENA.y - 8 && ry < ARENA.bottom + 8) continue;
      c.beginPath();
      c.moveTo(rx - 14, ry);
      c.quadraticCurveTo(rx, ry - 4, rx + 14, ry);
      c.stroke();
    }

    // pier drop shadow
    c.fillStyle = "rgba(12, 24, 30, 0.42)";
    c.fillRect(ARENA.x - 4, ARENA.y + 4, ARENA.w + 14, ARENA.h + 12);

    // mid-tone weathered driftwood-slate deck planks
    const deck = c.createRadialGradient(ARENA.cx, ARENA.cy, 40, ARENA.cx, ARENA.cy, ARENA.w * 0.68);
    deck.addColorStop(0, "#839194");
    deck.addColorStop(0.6, "#6f7d82");
    deck.addColorStop(1, "#5c696e");
    c.fillStyle = deck;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    const plankH = 31;
    for (let y = ARENA.y; y < ARENA.bottom; y += plankH) {
      const h = Math.min(plankH, ARENA.bottom - y);
      const tint = (rand() - 0.5) * 0.06;
      c.fillStyle = tint > 0 ? `rgba(240,248,250,${tint})` : `rgba(22,30,36,${-tint * 1.4})`;
      c.fillRect(ARENA.x, y, ARENA.w, h);
      c.strokeStyle = "rgba(28, 36, 42, 0.28)";
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(ARENA.x, y);
      c.lineTo(ARENA.right, y);
      c.stroke();

      // staggered plank nail joints
      const jx = ARENA.x + 120 + ((Math.round(y / plankH) * 197) % (ARENA.w - 220));
      c.beginPath();
      c.moveTo(jx, y);
      c.lineTo(jx, y + h);
      c.stroke();
      c.fillStyle = "rgba(28, 36, 42, 0.45)";
      c.fillRect(jx - 6, y + 6, 3, 3);
      c.fillRect(jx - 6, y + h - 9, 3, 3);
      c.fillRect(jx + 4, y + 6, 3, 3);
      c.fillRect(jx + 4, y + h - 9, 3, 3);
    }

    // subtle painted hemp rope center circle
    c.strokeStyle = "rgba(232, 214, 172, 0.34)";
    c.lineWidth = 5;
    c.setLineDash([12, 6]);
    c.beginPath();
    c.arc(ARENA.cx, ARENA.cy, 92, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);

    // chunky dock beam border
    c.strokeStyle = "#3b352c";
    c.lineWidth = 6;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // coiled-rope corner mooring bollards
    [
      [ARENA.x, ARENA.y],
      [ARENA.right, ARENA.y],
      [ARENA.x, ARENA.bottom],
      [ARENA.right, ARENA.bottom],
    ].forEach(([cx, cy]) => {
      c.fillStyle = "#2b251e";
      c.beginPath();
      c.arc(cx, cy, 15, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#9c7e52";
      c.beginPath();
      c.arc(cx, cy, 11, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#6e5536";
      c.beginPath();
      c.arc(cx, cy, 6, 0, Math.PI * 2);
      c.fill();
    });

    // warm brass harbor beacon emitter caps
    LANTERNS.forEach((l) => {
      c.save();
      c.translate(l.x, l.y);
      c.fillStyle = "#7a5e32";
      c.strokeStyle = "#292218";
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(0, 0, 11, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#ffe082";
      c.beginPath();
      c.arc(l.nx * 3, l.ny * 3, 4.6, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });

    return off;
  }

  // new extra map 1: giant cartoon ramen bowl with miso broth & toppings along rim
  function createRamenBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    // dark wooden table surface outside bowl
    c.fillStyle = "#2b1e16";
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);
    for (let y = 0; y < CANVAS_H; y += 34) {
      c.fillStyle = y % 68 === 0 ? "rgba(255,214,165,0.03)" : "rgba(0,0,0,0.08)";
      c.fillRect(0, y, CANVAS_W, 18);
    }

    // cream porcelain bowl lip framing arena
    const rim = c.createLinearGradient(0, 0, 0, CANVAS_H);
    rim.addColorStop(0, "#f5ead4");
    rim.addColorStop(0.5, "#e8d7b7");
    rim.addColorStop(1, "#cdb994");
    c.fillStyle = rim;
    c.strokeStyle = "#3a2518";
    c.lineWidth = 4;
    c.fillRect(18, 18, CANVAS_W - 36, CANVAS_H - 36);
    c.strokeRect(18, 18, CANVAS_W - 36, CANVAS_H - 36);

    // classic red ramen stripe around porcelain rim
    c.strokeStyle = "#b82d24";
    c.lineWidth = 6;
    c.strokeRect(30, 30, CANVAS_W - 60, CANVAS_H - 60);

    // playful red meander dashes along top & bottom edges
    c.fillStyle = "#b82d24";
    for (let x = 70; x < CANVAS_W - 70; x += 36) {
      c.fillRect(x, 22, 16, 4);
      c.fillRect(x, CANVAS_H - 26, 16, 4);
    }

    // savory miso-amber broth floor (mid-dark for crisp samurai & bullet contrast)
    const broth = c.createRadialGradient(ARENA.cx - 40, ARENA.cy - 30, 40, ARENA.cx, ARENA.cy, ARENA.w * 0.65);
    broth.addColorStop(0, "#9c5e2c");
    broth.addColorStop(0.6, "#7e461f");
    broth.addColorStop(1, "#5c3013");
    c.fillStyle = broth;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // subtle golden chili oil shimmer rings
    c.save();
    c.beginPath();
    c.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.clip();
    const oilRings = [
      [150, 120, 18], [260, 490, 14], [790, 130, 22], [740, 470, 16], [480, 110, 12], [520, 500, 15],
    ];
    oilRings.forEach(([ox, oy, or]) => {
      c.strokeStyle = "rgba(255, 206, 112, 0.2)";
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(ox, oy, or, 0, Math.PI * 2);
      c.stroke();
    });
    // wavy noodle silhouettes deep under broth
    c.strokeStyle = "rgba(245, 212, 130, 0.14)";
    c.lineWidth = 7;
    c.lineCap = "round";
    for (let row = 0; row < 4; row += 1) {
      const sy = ARENA.y + 85 + row * 112;
      c.beginPath();
      for (let x = ARENA.x + 30; x <= ARENA.right - 30; x += 28) {
        const wy = sy + Math.sin(x * 0.045 + row * 1.4) * 14;
        if (x === ARENA.x + 30) c.moveTo(x, wy);
        else c.lineTo(x, wy);
      }
      c.stroke();
    }
    c.restore();

    // center swirl emblem
    c.save();
    c.translate(ARENA.cx, ARENA.cy);
    c.strokeStyle = "rgba(255, 224, 156, 0.28)";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(0, 0, 82, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = "rgba(240, 128, 136, 0.28)";
    c.lineWidth = 4;
    c.beginPath();
    for (let a = 0; a < Math.PI * 5.2; a += 0.12) {
      const r = a * 2.7;
      if (a === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.stroke();
    c.restore();

    // goofy toppings perched along outer lip corners (outside combat floor)
    // soft-boiled egg (top left)
    c.save();
    c.translate(64, 58);
    c.fillStyle = "#fff9eb";
    c.strokeStyle = "#4d2f18";
    c.lineWidth = 2.5;
    c.beginPath();
    c.ellipse(0, 0, 26, 20, -0.3, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = "#ff9d1c";
    c.beginPath();
    c.arc(2, 1, 10, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ffdc75";
    c.beginPath();
    c.arc(-1, -2, 3.5, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // narutomaki fish cake (bottom right)
    c.save();
    c.translate(CANVAS_W - 64, CANVAS_H - 58);
    c.fillStyle = "#fffdf7";
    c.strokeStyle = "#4d2f18";
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, 0, 20, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.strokeStyle = "#eb5e84";
    c.lineWidth = 3;
    c.beginPath();
    for (let a = 0; a < Math.PI * 4.5; a += 0.15) {
      const r = a * 0.9;
      if (a === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.stroke();
    c.restore();

    // crispy nori sheet (top right)
    c.save();
    c.translate(CANVAS_W - 66, 56);
    c.rotate(0.2);
    c.fillStyle = "#1f2e24";
    c.strokeStyle = "#0e1711";
    c.lineWidth = 2;
    c.fillRect(-20, -24, 40, 48);
    c.strokeRect(-20, -24, 40, 48);
    c.restore();

    // cute pair of resting chopsticks along bottom left rim
    c.save();
    c.translate(82, CANVAS_H - 52);
    c.rotate(-0.18);
    c.fillStyle = "#d99e5e";
    c.strokeStyle = "#3a2212";
    c.lineWidth = 1.8;
    c.fillRect(-46, -7, 96, 5);
    c.strokeRect(-46, -7, 96, 5);
    c.fillRect(-44, 2, 96, 5);
    c.strokeRect(-44, 2, 96, 5);
    c.restore();

    // bowl rim stroke
    c.strokeStyle = "#382010";
    c.lineWidth = 4;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // golden naruto-style lantern vents
    LANTERNS.forEach((l) => {
      c.save();
      c.translate(l.x, l.y);
      c.fillStyle = "#fff5dc";
      c.strokeStyle = "#6e2018";
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(0, 0, 11.5, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#eb5e84";
      c.beginPath();
      c.arc(l.nx * 2, l.ny * 2, 4.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });

    return off;
  }

  // new extra map 2: retro indigo arcade cabinet deck with joystick & buttons
  function createArcadeBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    // dark arcade bezel frame
    const bezel = c.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
    bezel.addColorStop(0, "#121324");
    bezel.addColorStop(0.5, "#1d1a38");
    bezel.addColorStop(1, "#0d0e1c");
    c.fillStyle = bezel;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // tiny colorful confetti dots on retro carpet border
    const specks = ["#ff4da6", "#42f5e6", "#ffd93d", "#9b6bff"];
    let seed = 4242;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 64; i += 1) {
      const sx = rand() * CANVAS_W;
      const sy = rand() * CANVAS_H;
      if (sx > ARENA.x - 10 && sx < ARENA.right + 10 && sy > ARENA.y - 10 && sy < ARENA.bottom + 10) continue;
      c.fillStyle = specks[i % specks.length];
      c.globalAlpha = 0.45;
      c.fillRect(sx, sy, 3.5, 3.5);
    }
    c.globalAlpha = 1;

    // deep indigo matte CRT playfield
    const floor = c.createRadialGradient(ARENA.cx, ARENA.cy, 40, ARENA.cx, ARENA.cy, ARENA.w * 0.65);
    floor.addColorStop(0, "#232854");
    floor.addColorStop(0.65, "#171b38");
    floor.addColorStop(1, "#0f1226");
    c.fillStyle = floor;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // subtle retro synth grid
    c.save();
    c.beginPath();
    c.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.clip();
    c.strokeStyle = "rgba(66, 245, 230, 0.11)";
    c.lineWidth = 1;
    for (let x = ARENA.x; x <= ARENA.right; x += 53) {
      c.beginPath();
      c.moveTo(x, ARENA.y);
      c.lineTo(x, ARENA.bottom);
      c.stroke();
    }
    for (let y = ARENA.y; y <= ARENA.bottom; y += 50) {
      c.beginPath();
      c.moveTo(ARENA.x, y);
      c.lineTo(ARENA.right, y);
      c.stroke();
    }
    // subtle horizontal CRT scanlines
    c.fillStyle = "rgba(0, 0, 0, 0.12)";
    for (let y = ARENA.y; y < ARENA.bottom; y += 4) {
      c.fillRect(ARENA.x, y, ARENA.w, 1);
    }
    c.restore();

    // center air-hockey / arcade court lines
    c.strokeStyle = "rgba(255, 77, 166, 0.42)";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(ARENA.cx, ARENA.y + 8);
    c.lineTo(ARENA.cx, ARENA.bottom - 8);
    c.stroke();

    c.strokeStyle = "rgba(66, 245, 230, 0.48)";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(ARENA.cx, ARENA.cy, 82, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = "rgba(255, 217, 61, 0.35)";
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(ARENA.cx, ARENA.cy, 46, 0, Math.PI * 2);
    c.stroke();

    // outer neon cabinet trim
    c.strokeStyle = "#42f5e6";
    c.lineWidth = 3.5;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.strokeStyle = "rgba(255, 77, 166, 0.65)";
    c.lineWidth = 2;
    c.strokeRect(ARENA.x - 6, ARENA.y - 6, ARENA.w + 12, ARENA.h + 12);

    // cute joystick & arcade buttons on outer rim
    // joystick (left rim)
    c.fillStyle = "#2b2f4d";
    c.beginPath();
    c.arc(26, ARENA.cy, 15, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ff4d6d";
    c.strokeStyle = "#111";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(26, ARENA.cy, 9.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = "#ffccd5";
    c.beginPath();
    c.arc(23, ARENA.cy - 3, 2.5, 0, Math.PI * 2);
    c.fill();

    // arcade buttons (right rim)
    [
      [CANVAS_W - 26, ARENA.cy - 28, "#ffd93d"],
      [CANVAS_W - 26, ARENA.cy + 4, "#42f5e6"],
      [CANVAS_W - 26, ARENA.cy + 36, "#ff4da6"],
    ].forEach(([bx, by, col]) => {
      c.fillStyle = col;
      c.strokeStyle = "#0e1020";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(bx, by, 8.5, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    });

    // glowing pixel-port emitter vents
    LANTERNS.forEach((l) => {
      drawEmitterPort(c, l, {
        body: "#1b1f40",
        bodyHi: "rgba(66,245,230,0.4)",
        stroke: "#42f5e6",
        core: "#ff4da6",
        coreInner: "#ffe3f2",
        glow: "rgba(66, 245, 230, 0.28)",
        glowR: 22,
        square: true,
      });
    });

    return off;
  }

  // new extra map 3: sunny sumo dohyo with braided straw rope & zabuton cushions
  function createSumoBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    // festival wooden hall perimeter
    c.fillStyle = "#3a251c";
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);
    for (let x = 0; x < CANVAS_W; x += 48) {
      c.fillStyle = x % 96 === 0 ? "rgba(255,220,175,0.04)" : "rgba(0,0,0,0.08)";
      c.fillRect(x, 0, 24, CANVAS_H);
    }

    // cute square zabuton spectator cushions around outer edges
    const cushionColors = ["#b8322a", "#2b4f7d", "#b8322a", "#2b4f7d"];
    for (let i = 0; i < 6; i += 1) {
      const cx = 140 + i * 136;
      [24, CANVAS_H - 24].forEach((cy) => {
        c.fillStyle = cushionColors[i % cushionColors.length];
        c.strokeStyle = "#1c120d";
        c.lineWidth = 2;
        c.fillRect(cx - 22, cy - 12, 44, 24);
        c.strokeRect(cx - 22, cy - 12, 44, 24);
        c.fillStyle = "#f2cf78";
        c.fillRect(cx - 3, cy - 3, 6, 6);
      });
    }

    // warm packed clay arena floor
    const clay = c.createRadialGradient(ARENA.cx, ARENA.cy, 30, ARENA.cx, ARENA.cy, ARENA.w * 0.65);
    clay.addColorStop(0, "#d4a468");
    clay.addColorStop(0.65, "#bc8a50");
    clay.addColorStop(1, "#9a6c39");
    c.fillStyle = clay;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // faint raked clay grain speckles
    let seed = 7777;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 90; i += 1) {
      c.fillStyle = rand() > 0.5 ? "rgba(255,245,220,0.16)" : "rgba(65,38,16,0.14)";
      c.fillRect(ARENA.x + rand() * ARENA.w, ARENA.y + rand() * ARENA.h, 3, 2);
    }

    // bold braided straw sumo ring (tawara)
    c.save();
    c.translate(ARENA.cx, ARENA.cy);
    c.strokeStyle = "#5c3b18";
    c.lineWidth = 18;
    c.beginPath();
    c.arc(0, 0, 178, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = "#e3c072";
    c.lineWidth = 12;
    c.beginPath();
    c.arc(0, 0, 178, 0, Math.PI * 2);
    c.stroke();
    // straw rope twist notches
    c.strokeStyle = "#91652a";
    c.lineWidth = 3;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 18) {
      c.beginPath();
      c.moveTo(Math.cos(a) * 171, Math.sin(a) * 171);
      c.lineTo(Math.cos(a + 0.08) * 185, Math.sin(a + 0.08) * 185);
      c.stroke();
    }
    // crisp white shikiri-sen starting lines
    c.fillStyle = "#fff7e6";
    c.fillRect(-38, -32, 10, 64);
    c.fillRect(28, -32, 10, 64);
    c.restore();

    // braided straw outer border
    c.strokeStyle = "#5c3b18";
    c.lineWidth = 6;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.strokeStyle = "#d9b366";
    c.lineWidth = 2.5;
    c.strokeRect(ARENA.x - 1, ARENA.y - 1, ARENA.w + 2, ARENA.h + 2);

    // festival paper lanterns at vents
    LANTERNS.forEach((l) => {
      c.save();
      c.translate(l.x, l.y);
      c.fillStyle = "#d63e2d";
      c.strokeStyle = "#2b120e";
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(0, 0, 11, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#ffe69e";
      c.beginPath();
      c.arc(l.nx * 2.5, l.ny * 2.5, 4.2, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });

    return off;
  }

  // new extra map 4: glossy black/red lacquer bento box with cute snacks along outer lip
  function createBentoBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    // glossy black lacquer box shell
    c.fillStyle = "#161414";
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // bold vermilion lacquer inner lip
    c.fillStyle = "#b52820";
    c.strokeStyle = "#0b0909";
    c.lineWidth = 4;
    c.fillRect(26, 22, CANVAS_W - 52, CANVAS_H - 44);
    c.strokeRect(26, 22, CANVAS_W - 52, CANVAS_H - 44);

    // dark toasted sesame/nori battle compartment (super high contrast for all styles & bullets)
    const mat = c.createRadialGradient(ARENA.cx, ARENA.cy, 40, ARENA.cx, ARENA.cy, ARENA.w * 0.65);
    mat.addColorStop(0, "#3b423c");
    mat.addColorStop(0.65, "#2b302c");
    mat.addColorStop(1, "#1e221f");
    c.fillStyle = mat;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // subtle sesame grain dashes & faint geometric divider ring
    c.save();
    c.beginPath();
    c.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.clip();
    let seed = 9191;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (let i = 0; i < 110; i += 1) {
      c.save();
      c.translate(ARENA.x + rand() * ARENA.w, ARENA.y + rand() * ARENA.h);
      c.rotate(rand() * Math.PI);
      c.fillStyle = i % 3 === 0 ? "rgba(255,244,210,0.09)" : "rgba(18,22,18,0.22)";
      c.beginPath();
      c.ellipse(0, 0, 2.8, 1.3, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    c.restore();

    // center crimson-gold lacquer crest ring
    c.strokeStyle = "rgba(220, 68, 52, 0.38)";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(ARENA.cx, ARENA.cy, 86, 0, Math.PI * 2);
    c.stroke();

    // white bento grass divider trim along inner edge
    c.strokeStyle = "#f2ead8";
    c.lineWidth = 3;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // cute side snacks tucked along the red lacquer border
    // tamagoyaki egg blocks (top left)
    c.save();
    c.translate(64, 34);
    c.fillStyle = "#f7cf54";
    c.strokeStyle = "#593b12";
    c.lineWidth = 1.8;
    c.fillRect(-16, -10, 32, 20);
    c.strokeRect(-16, -10, 32, 20);
    c.fillRect(20, -10, 28, 20);
    c.strokeRect(20, -10, 28, 20);
    c.restore();

    // cherry tomatoes (top right)
    [[CANVAS_W - 88, 34], [CANVAS_W - 60, 34]].forEach(([tx, ty]) => {
      c.fillStyle = "#e83b3b";
      c.strokeStyle = "#541111";
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(tx, ty, 10, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#ffb0b0";
      c.beginPath();
      c.arc(tx - 3, ty - 3, 2.8, 0, Math.PI * 2);
      c.fill();
    });

    // cute edamame pod (bottom left)
    c.save();
    c.translate(80, CANVAS_H - 32);
    c.fillStyle = "#6db84b";
    c.strokeStyle = "#1f4214";
    c.lineWidth = 1.8;
    c.beginPath();
    c.ellipse(0, 0, 28, 8.5, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    [-12, 0, 12].forEach((px) => {
      c.fillStyle = "#95db6c";
      c.beginPath();
      c.arc(px, 0, 4.5, 0, Math.PI * 2);
      c.fill();
    });
    c.restore();

    // tiny soy sauce fish bottle (bottom right)
    c.save();
    c.translate(CANVAS_W - 78, CANVAS_H - 32);
    c.fillStyle = "#4d2f22";
    c.strokeStyle = "#170d09";
    c.lineWidth = 1.6;
    c.beginPath();
    c.ellipse(0, 0, 16, 7.5, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = "#e83838";
    c.fillRect(14, -4, 7, 8);
    c.restore();

    LANTERNS.forEach((l) => {
      c.save();
      c.translate(l.x, l.y);
      c.fillStyle = "#f2ead8";
      c.strokeStyle = "#8a1e18";
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(0, 0, 11, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#e84a38";
      c.beginPath();
      c.arc(l.nx * 2, l.ny * 2, 4.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });

    return off;
  }

  // new extra map 5: quirky sento tile bathhouse with aqua mosaic & yellow ducks
  function createBathhouseBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    // cream stone bath deck outer border
    c.fillStyle = "#dfd7c5";
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);
    c.strokeStyle = "#a89f8c";
    c.lineWidth = 2;
    for (let x = 0; x < CANVAS_W; x += 64) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, CANVAS_H);
      c.stroke();
    }

    // calm deep aqua-teal mosaic tile floor
    const tile = c.createRadialGradient(ARENA.cx - 40, ARENA.cy - 30, 40, ARENA.cx, ARENA.cy, ARENA.w * 0.65);
    tile.addColorStop(0, "#4f9aa3");
    tile.addColorStop(0.65, "#3a7d87");
    tile.addColorStop(1, "#2a5d66");
    c.fillStyle = tile;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // crisp mosaic tile grid lines
    c.save();
    c.beginPath();
    c.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.clip();
    c.strokeStyle = "rgba(225, 248, 250, 0.22)";
    c.lineWidth = 1.4;
    for (let x = ARENA.x; x <= ARENA.right; x += 32) {
      c.beginPath();
      c.moveTo(x, ARENA.y);
      c.lineTo(x, ARENA.bottom);
      c.stroke();
    }
    for (let y = ARENA.y; y <= ARENA.bottom; y += 32) {
      c.beginPath();
      c.moveTo(ARENA.x, y);
      c.lineTo(ARENA.right, y);
      c.stroke();
    }
    // playful diagonal glossy water sheen stripes
    c.fillStyle = "rgba(255, 255, 255, 0.08)";
    [140, 440, 720].forEach((sx) => {
      c.beginPath();
      c.moveTo(sx, ARENA.y);
      c.lineTo(sx + 56, ARENA.y);
      c.lineTo(sx - 84, ARENA.bottom);
      c.lineTo(sx - 140, ARENA.bottom);
      c.closePath();
      c.fill();
    });
    c.restore();

    // clean illustrated rubber duck emblem inside bathhouse center ring
    c.save();
    c.translate(ARENA.cx, ARENA.cy + 2);
    c.strokeStyle = "rgba(240, 252, 255, 0.44)";
    c.lineWidth = 5;
    c.beginPath();
    c.arc(0, -2, 84, 0, Math.PI * 2);
    c.stroke();

    c.scale(1.16, 1.16);
    c.globalAlpha = 0.8;

    // soft floating water ripples under duck
    c.strokeStyle = "rgba(235, 252, 255, 0.5)";
    c.lineWidth = 2;
    c.lineCap = "round";
    c.beginPath();
    c.ellipse(-2, 34, 46, 8, 0, 0.14 * Math.PI, 0.86 * Math.PI);
    c.stroke();
    c.globalAlpha = 0.55;
    c.beginPath();
    c.ellipse(-2, 37, 56, 10, 0, 0.2 * Math.PI, 0.8 * Math.PI);
    c.stroke();

    c.globalAlpha = 0.82;
    // unified smooth continuous duck silhouette
    const duckPath = () => {
      c.beginPath();
      c.moveTo(4, -36);
      c.bezierCurveTo(19, -36, 26, -26, 25, -15);
      c.bezierCurveTo(24, -7, 17, -4, 17, 1);
      c.bezierCurveTo(31, 3, 42, 11, 39, 24);
      c.bezierCurveTo(36, 35, 19, 37, -2, 37);
      c.bezierCurveTo(-24, 37, -40, 33, -42, 21);
      c.bezierCurveTo(-44, 11, -38, 2, -40, -6);
      c.bezierCurveTo(-30, -3, -23, 2, -16, 2);
      c.bezierCurveTo(-11, 2, -10, -5, -13, -12);
      c.bezierCurveTo(-17, -23, -10, -36, 4, -36);
      c.closePath();
    };

    const duckGrad = c.createLinearGradient(0, -36, 0, 38);
    duckGrad.addColorStop(0, "#ffe869");
    duckGrad.addColorStop(0.55, "#ffd038");
    duckGrad.addColorStop(1, "#e8a922");
    c.fillStyle = duckGrad;
    duckPath();
    c.fill();

    // soft sunlit highlight on crown & chest
    c.save();
    duckPath();
    c.clip();
    c.fillStyle = "rgba(255, 252, 210, 0.45)";
    c.beginPath();
    c.ellipse(2, -26, 13, 8, -0.25, 0, Math.PI * 2);
    c.fill();
    // gentle shaded underside along water line
    c.fillStyle = "rgba(186, 118, 12, 0.18)";
    c.fillRect(-48, 26, 94, 18);
    c.restore();

    // smooth outer contour
    c.strokeStyle = "rgba(92, 62, 14, 0.48)";
    c.lineWidth = 2.2;
    c.lineJoin = "round";
    duckPath();
    c.stroke();

    // rounded curved orange bill
    c.fillStyle = "#ff852e";
    c.strokeStyle = "rgba(112, 46, 8, 0.5)";
    c.lineWidth = 1.8;
    c.beginPath();
    c.moveTo(23, -20);
    c.bezierCurveTo(32, -21, 39, -18, 38, -14);
    c.bezierCurveTo(37, -10, 29, -9, 22, -11);
    c.quadraticCurveTo(20, -15.5, 23, -20);
    c.closePath();
    c.fill();
    c.stroke();

    // clean smooth folded wing
    c.fillStyle = "rgba(255, 232, 118, 0.52)";
    c.strokeStyle = "rgba(156, 102, 18, 0.48)";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-25, 11);
    c.bezierCurveTo(-13, 3, 6, 5, 14, 14);
    c.bezierCurveTo(6, 26, -15, 29, -27, 21);
    c.quadraticCurveTo(-30, 15, -25, 11);
    c.closePath();
    c.fill();
    c.stroke();

    // friendly glossy eye
    c.fillStyle = "#1f1914";
    c.beginPath();
    c.arc(13.5, -21, 3.1, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.arc(14.6, -22.2, 1.15, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // wooden hinoki bucket (top left) & folded towel (bottom right)
    c.fillStyle = "#d9a966";
    c.strokeStyle = "#4d3214";
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(30, 34, 15, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = "#76c8d6";
    c.beginPath();
    c.arc(30, 34, 10, 0, Math.PI * 2);
    c.fill();

    // cute yellow rubber duckies on bath deck corners
    [[CANVAS_W - 28, 34], [28, CANVAS_H - 34]].forEach(([dx, dy]) => {
      c.save();
      c.translate(dx, dy);
      c.fillStyle = "#ffd93b";
      c.strokeStyle = "#664908";
      c.lineWidth = 1.8;
      c.beginPath();
      c.ellipse(0, 3, 10, 7.5, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.beginPath();
      c.arc(4, -5, 6, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#ff7b24";
      c.beginPath();
      c.moveTo(9, -6);
      c.lineTo(14, -4.5);
      c.lineTo(9, -3);
      c.closePath();
      c.fill();
      c.fillStyle = "#1c1510";
      c.beginPath();
      c.arc(5.5, -6, 1.3, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });

    // folded white towel (bottom right)
    c.fillStyle = "#faf8f2";
    c.strokeStyle = "#6b655c";
    c.lineWidth = 1.8;
    c.fillRect(CANVAS_W - 46, CANVAS_H - 42, 34, 22);
    c.strokeRect(CANVAS_W - 46, CANVAS_H - 42, 34, 22);
    c.fillStyle = "#4fa4b8";
    c.fillRect(CANVAS_W - 46, CANVAS_H - 33, 34, 4);

    // crisp pool coping edge
    c.strokeStyle = "#1b3f47";
    c.lineWidth = 4;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // brass bathhouse vent emitter ports
    LANTERNS.forEach((l) => {
      drawEmitterPort(c, l, {
        body: "#c6a35e",
        stroke: "#1b3f47",
        core: "#ffe28a",
        coreInner: "#fffbe8",
        glow: "rgba(255, 224, 148, 0.28)",
        glowR: 18,
      });
    });

    return off;
  }

  // flagship #1 map: clean twilight festival dojo (calm matte deck, subtle wood grain, refined gold ring)
  function createDojoBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    // calm dark indigo-slate night perimeter
    const sky = c.createRadialGradient(ARENA.cx, ARENA.cy, 250, ARENA.cx, ARENA.cy, 620);
    sky.addColorStop(0, "#232338");
    sky.addColorStop(1, "#12121f");
    c.fillStyle = sky;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // slim lacquered vermilion border frame
    c.fillStyle = "rgba(0, 0, 0, 0.35)";
    c.fillRect(ARENA.x - 12, ARENA.y - 10, ARENA.w + 24, ARENA.h + 24);
    c.fillStyle = "#8a261f";
    c.strokeStyle = "#170b0a";
    c.lineWidth = 3.5;
    c.fillRect(ARENA.x - 8, ARENA.y - 8, ARENA.w + 16, ARENA.h + 16);
    c.strokeRect(ARENA.x - 8, ARENA.y - 8, ARENA.w + 16, ARENA.h + 16);

    // smooth matte warm walnut-cedar deck (restful on the eyes, crisp contrast for all styles)
    const deck = c.createRadialGradient(ARENA.cx, ARENA.cy, 60, ARENA.cx, ARENA.cy, ARENA.w * 0.68);
    deck.addColorStop(0, "#5c4638");
    deck.addColorStop(0.65, "#4a372c");
    deck.addColorStop(1, "#3b2c23");
    c.fillStyle = deck;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // ultra-subtle horizontal wood bands (no vertical joint grid noise)
    c.save();
    c.beginPath();
    c.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.clip();
    const plankH = 44;
    for (let py = ARENA.y, row = 0; py < ARENA.bottom; py += plankH, row += 1) {
      if (row % 2 === 0) {
        c.fillStyle = "rgba(255, 228, 196, 0.025)";
        c.fillRect(ARENA.x, py, ARENA.w, plankH);
      }
      c.strokeStyle = "rgba(20, 12, 8, 0.14)";
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(ARENA.x, py);
      c.lineTo(ARENA.right, py);
      c.stroke();
    }
    c.restore();

    // refined minimalist gold center circle
    c.save();
    c.translate(ARENA.cx, ARENA.cy);
    c.strokeStyle = "rgba(228, 184, 96, 0.34)";
    c.lineWidth = 3.5;
    c.lineCap = "round";
    c.beginPath();
    c.arc(0, 0, 86, 0.25, Math.PI * 1.9);
    c.stroke();
    c.strokeStyle = "rgba(228, 184, 96, 0.16)";
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(0, 0, 74, 0, Math.PI * 2);
    c.stroke();
    c.restore();

    // neat brass corner brackets
    [
      [ARENA.x, ARENA.y, 1, 1],
      [ARENA.right, ARENA.y, -1, 1],
      [ARENA.x, ARENA.bottom, 1, -1],
      [ARENA.right, ARENA.bottom, -1, -1],
    ].forEach(([cx, cy, sx, sy]) => {
      c.save();
      c.translate(cx, cy);
      c.scale(sx, sy);
      c.fillStyle = "#cc9836";
      c.strokeStyle = "#26150e";
      c.lineWidth = 1.8;
      c.fillRect(-7, -7, 20, 8);
      c.fillRect(-7, -7, 8, 20);
      c.strokeRect(-7, -7, 20, 8);
      c.restore();
    });

    // clean inner timber rim
    c.strokeStyle = "#21120c";
    c.lineWidth = 3.5;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // calm Daruma dolls tucked on outer side porches
    const drawDaruma = (dx, dy, bodyCol, browCol) => {
      c.save();
      c.translate(dx, dy);
      c.fillStyle = bodyCol;
      c.strokeStyle = "#170b0a";
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(0, 0, 12.5, 14, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#faefd7";
      c.beginPath();
      c.ellipse(0, -2.5, 8.5, 5.8, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = browCol;
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(-5.5, -5.2); c.lineTo(-2, -3.5);
      c.moveTo(5.5, -5.2); c.lineTo(2, -3.5);
      c.stroke();
      c.fillStyle = "#170b0a";
      c.beginPath();
      c.arc(-3.2, -1.8, 1.6, 0, Math.PI * 2);
      c.arc(3.2, -1.8, 1.6, 0, Math.PI * 2);
      c.fill();
      c.restore();
    };
    drawDaruma(25, ARENA.cy, "#c4342c", "#170b0a");
    drawDaruma(CANVAS_W - 25, ARENA.cy, "#d49b2c", "#3a220c");

    // clean glowing paper lantern emitter ports
    LANTERNS.forEach((l) => {
      c.save();
      c.translate(l.x, l.y);
      c.fillStyle = "rgba(255, 200, 108, 0.2)";
      c.beginPath();
      c.arc(0, 0, 14, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#c93b2c";
      c.strokeStyle = "#240e0b";
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(0, 0, 10.5, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = "#ffe596";
      c.beginPath();
      c.arc(l.nx * 2.2, l.ny * 2.2, 4.2, 0, Math.PI * 2);
      c.fill();
      c.restore();
    });

    return off;
  }

  // new map inspired by Japanese cherry blossom (sakura) trees
  function createSakuraBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    let seed = 3303;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // serene dusk plum-slate garden surround
    const outer = c.createRadialGradient(ARENA.cx, ARENA.cy, 240, ARENA.cx, ARENA.cy, 620);
    outer.addColorStop(0, "#3a2e3f");
    outer.addColorStop(1, "#1e1824");
    c.fillStyle = outer;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // stone curb border shadow
    c.fillStyle = "rgba(12, 8, 16, 0.38)";
    c.fillRect(ARENA.x - 10, ARENA.y - 10, ARENA.w + 20, ARENA.h + 20);

    // calm dusty plum-slate stone courtyard (restful & clean for all styles + pink petals)
    const floor = c.createRadialGradient(ARENA.cx, ARENA.cy, 40, ARENA.cx, ARENA.cy, ARENA.w * 0.68);
    floor.addColorStop(0, "#5c5261");
    floor.addColorStop(0.65, "#4a414f");
    floor.addColorStop(1, "#3a323f");
    c.fillStyle = floor;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // subtle faint flagstone texture inside arena
    c.save();
    c.beginPath();
    c.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.clip();
    for (let i = 0; i < 16; i += 1) {
      const px = ARENA.x + rand() * ARENA.w;
      const py = ARENA.y + rand() * ARENA.h;
      const pr = 1.8 + rand() * 2.4;
      c.save();
      c.translate(px, py);
      c.rotate(rand() * Math.PI);
      c.fillStyle = i % 3 === 0 ? "rgba(255, 214, 232, 0.16)" : "rgba(240, 172, 200, 0.12)";
      c.beginPath();
      c.ellipse(0, 0, pr * 1.4, pr * 0.75, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    c.restore();

    // delicate minimalist center sakura blossom emblem
    c.save();
    c.translate(ARENA.cx, ARENA.cy);
    c.strokeStyle = "rgba(255, 208, 226, 0.28)";
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(0, 0, 82, 0, Math.PI * 2);
    c.stroke();

    for (let p = 0; p < 5; p += 1) {
      c.save();
      c.rotate((p * Math.PI * 2) / 5 - Math.PI * 0.5);
      c.fillStyle = "rgba(255, 192, 216, 0.2)";
      c.beginPath();
      c.moveTo(0, -8);
      c.quadraticCurveTo(22, -26, 12, -46);
      c.lineTo(0, -39);
      c.lineTo(-12, -46);
      c.quadraticCurveTo(-22, -26, 0, -8);
      c.fill();
      c.restore();
    }
    c.fillStyle = "rgba(255, 232, 182, 0.28)";
    c.beginPath();
    c.arc(0, 0, 8, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // crisp mossy-stone inner border
    c.strokeStyle = "#261f2b";
    c.lineWidth = 4;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // soft scattered fallen petals along outer stone ledge
    for (let i = 0; i < 14; i += 1) {
      const lx = rand() * CANVAS_W;
      const ly = rand() * CANVAS_H;
      if (lx > ARENA.x - 4 && lx < ARENA.right + 4 && ly > ARENA.y - 4 && ly < ARENA.bottom + 4) continue;
      c.save();
      c.translate(lx, ly);
      c.rotate(rand() * Math.PI);
      c.fillStyle = i % 2 === 0 ? "#ffc2d8" : "#ffe8f0";
      c.beginPath();
      c.ellipse(0, 0, 3.6, 2, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // warm stone emitter ports with subtle pink-gold glow
    LANTERNS.forEach((l) => {
      drawEmitterPort(c, l, {
        body: "#5c5361",
        stroke: "#221b26",
        core: "#ffd98c",
        coreInner: "#fff8e0",
        glow: "rgba(255, 198, 214, 0.26)",
        glowR: 20,
      });
    });

    return off;
  }

  // flagship #1 map: calm misty teal-slate courtyard inspired by sakura grove with minimalist duck crest
  function createDuckCourtBackdrop(dpr = 1) {
    const off = document.createElement("canvas");
    off.width = Math.round(CANVAS_W * dpr);
    off.height = Math.round(CANVAS_H * dpr);
    const c = off.getContext("2d");
    if (c.setTransform) c.setTransform(dpr, 0, 0, dpr, 0, 0);

    let seed = 4048;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // serene dusk slate-teal outer surround
    const outer = c.createRadialGradient(ARENA.cx, ARENA.cy, 240, ARENA.cx, ARENA.cy, 620);
    outer.addColorStop(0, "#2c3d45");
    outer.addColorStop(1, "#162026");
    c.fillStyle = outer;
    c.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // stone curb border shadow
    c.fillStyle = "rgba(8, 14, 18, 0.38)";
    c.fillRect(ARENA.x - 10, ARENA.y - 10, ARENA.w + 20, ARENA.h + 20);

    // calm matte misty teal-slate stone courtyard
    const floor = c.createRadialGradient(ARENA.cx, ARENA.cy, 40, ARENA.cx, ARENA.cy, ARENA.w * 0.68);
    floor.addColorStop(0, "#50646e");
    floor.addColorStop(0.65, "#40515a");
    floor.addColorStop(1, "#33424a");
    c.fillStyle = floor;
    c.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // subtle faint scattered golden-cream & mist leaf specks inside arena
    c.save();
    c.beginPath();
    c.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
    c.clip();
    for (let i = 0; i < 16; i += 1) {
      const px = ARENA.x + rand() * ARENA.w;
      const py = ARENA.y + rand() * ARENA.h;
      const pr = 1.8 + rand() * 2.2;
      c.save();
      c.translate(px, py);
      c.rotate(rand() * Math.PI);
      c.fillStyle = i % 3 === 0 ? "rgba(255, 228, 156, 0.14)" : "rgba(188, 232, 226, 0.11)";
      c.beginPath();
      c.ellipse(0, 0, pr * 1.4, pr * 0.72, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    c.restore();

    // refined cinnabar outer ring harmonized with cool slate floor + crisp mincho kanji
    c.save();
    c.translate(ARENA.cx, ARENA.cy);
    c.strokeStyle = "rgba(212, 88, 76, 0.56)";
    c.lineWidth = 3.2;
    c.beginPath();
    c.arc(0, 0, 82, 0, Math.PI * 2);
    c.stroke();

    c.strokeStyle = "rgba(240, 232, 218, 0.15)";
    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(0, 0, 74, 0, Math.PI * 2);
    c.stroke();

    // real CJK mincho/serif stack (avoids blocky fallback sans font overlaps)
    c.fillStyle = "rgba(244, 238, 226, 0.68)";
    c.font = '500 78px "Yu Mincho", "Hiragino Mincho ProN", "Noto Serif JP", "MS PMincho", "BIZ UDPMincho", serif';
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("剣", 0, 3);
    c.restore();

    // crisp dark slate inner border
    c.strokeStyle = "#1e292e";
    c.lineWidth = 4;
    c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

    // soft scattered golden-cream leaves along outer stone ledge
    for (let i = 0; i < 12; i += 1) {
      const lx = rand() * CANVAS_W;
      const ly = rand() * CANVAS_H;
      if (lx > ARENA.x - 4 && lx < ARENA.right + 4 && ly > ARENA.y - 4 && ly < ARENA.bottom + 4) continue;
      c.save();
      c.translate(lx, ly);
      c.rotate(rand() * Math.PI);
      c.fillStyle = i % 2 === 0 ? "#f7e094" : "#cbeae5";
      c.beginPath();
      c.ellipse(0, 0, 3.4, 1.9, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    // warm slate-stone emitter ports with soft pale-gold glow
    LANTERNS.forEach((l) => {
      drawEmitterPort(c, l, {
        body: "#485a63",
        stroke: "#1c262b",
        core: "#ffe28a",
        coreInner: "#fff9e6",
        glow: "rgba(255, 224, 148, 0.26)",
        glowR: 20,
      });
    });

    return off;
  }

  function createArenaBackdrop(mapName, dpr = 1) {
    if (mapName === "duckcourt") return createDuckCourtBackdrop(dpr);
    if (mapName === "sakura") return createSakuraBackdrop(dpr);
    if (mapName === "arcade") return createArcadeBackdrop(dpr);
    if (mapName === "bathhouse") return createBathhouseBackdrop(dpr);
    if (mapName === "icepond") return createIcepondBackdrop(dpr);
    if (mapName === "volcano") return createVolcanoBackdrop(dpr);
    if (mapName === "legacy") return createLegacyBackdrop(dpr);
    if (mapName === "moonlit") return createMoonlitBackdrop(dpr);
    return createBambooBackdrop(dpr);
  }

  function makeInitialAIState() {
    return {
      decisionTimer: 0.05 + Math.random() * 0.08,
      moveX: 0,
      moveY: 0,
      strafeSign: Math.random() > 0.5 ? 1 : -1,
      strafeFlipTimer: 1.0 + Math.random() * 1.4,
      pendingDeflects: new Map(),
    };
  }

  function makeSamurai(slot, role, style, x, y, facing) {
    const scarf = [];
    for (let i = 0; i < 6; i += 1) {
      scarf.push({ x: x - Math.cos(facing) * i * 6, y: y - Math.sin(facing) * i * 6 });
    }
    const customName = sanitizeSlotName(slotNames[slot.id] || "");
    return {
      id: slot.id,
      name: customName || style.name,
      role, // "human" | "ai"
      isRemote: Boolean(netClient && netClient.mode === "host" && remoteSlots.has(slot.id)),
      team: slotTeams[slot.id] || slot.defaultTeam || "A",
      slot,
      styleId: style.id,
      crestShape: style.crestShape || "diamond",
      palette: style.palette,
      alive: true,
      x,
      y,
      prevX: x,
      prevY: y,
      vx: 0,
      vy: 0,
      facing,
      renderFacing: facing,
      prevRenderFacing: facing,
      hearts: state.maxHearts,
      slashTimer: 0,
      slashCooldown: 0,
      slashAngle: facing,
      slashDir: 1,
      slashHitIds: new Set(),
      slashDeflectedIds: new Set(),
      isDashSlash: false,
      dashSlashGrace: 0,
      dashTimer: 0,
      dashCooldown: 0,
      dashDx: Math.cos(facing),
      dashDy: Math.sin(facing),
      afterimages: [],
      // ultimate & power-up buffs
      ultType: slotUlts[slot.id] || "storm",
      ultCharge: 0,
      hurricaneTimer: 0,
      speedBuffTimer: 0,
      dashBuffTimer: 0,
      slashBuffTimer: 0,
      invulnTimer: 0,
      stunTimer: 0,
      hitFlash: 0,
      walkPhase: 0,
      scarf,
      aiBrain: makeInitialAIState(),
    };
  }

  function getSpawnTransforms(count) {
    const bw = activeBounds.right - activeBounds.x;
    const bh = activeBounds.bottom - activeBounds.y;
    const bcx = activeBounds.x + bw * 0.5;
    const bcy = activeBounds.y + bh * 0.5;
    if (count === 2) {
      return [
        { x: activeBounds.x + bw * 0.25, y: bcy, facing: 0 },
        { x: activeBounds.x + bw * 0.75, y: bcy, facing: Math.PI },
      ];
    }
    if (count === 3) {
      return [
        { x: bcx, y: activeBounds.y + bh * 0.24, facing: Math.PI * 0.5 },
        { x: activeBounds.x + bw * 0.26, y: activeBounds.y + bh * 0.76, facing: -Math.PI * 0.2 },
        { x: activeBounds.x + bw * 0.74, y: activeBounds.y + bh * 0.76, facing: -Math.PI * 0.8 },
      ];
    }
    return [
      { x: activeBounds.x + bw * 0.22, y: activeBounds.y + bh * 0.25, facing: Math.PI * 0.25 },
      { x: activeBounds.x + bw * 0.78, y: activeBounds.y + bh * 0.25, facing: Math.PI * 0.75 },
      { x: activeBounds.x + bw * 0.22, y: activeBounds.y + bh * 0.75, facing: -Math.PI * 0.25 },
      { x: activeBounds.x + bw * 0.78, y: activeBounds.y + bh * 0.75, facing: -Math.PI * 0.75 },
    ];
  }

  // dom references
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
  const MAP_NAMES = {
    duckcourt: "Mist",
    sakura: "Sakura",
    arcade: "Arcade",
    bathhouse: "Bathhouse",
    bamboo: "Bamboo",
    sushi: "Sushi",
    icepond: "Icepond",
    volcano: "Volcano",
    moonlit: "Moonlit",
    legacy: "Legacy",
  };
  const MAP_ORDER = [
    "duckcourt",
    "sakura",
    "arcade",
    "bathhouse",
    "bamboo",
    "sushi",
    "icepond",
    "volcano",
    "moonlit",
    "legacy",
  ];
  const MAP_LABELS = {
    duckcourt: "Map: Mist",
    sakura: "Map: Sakura",
    arcade: "Map: Arcade",
    bathhouse: "Map: Bathhouse",
    bamboo: "Map: Bamboo",
    sushi: "Map: Sushi",
    icepond: "Map: Icepond",
    volcano: "Map: Volcano",
    moonlit: "Map: Moonlit",
    legacy: "Map: Legacy",
  };
  const mapThumbCache = new Map();
  let renderDpr = Math.min((window && window.devicePixelRatio) || 1, 2);
  let activeMap = "duckcourt";
  let activeObstacles = [];
  let activeLanterns = LANTERNS;
  let activeBounds = ARENA;
  let backdrop = createArenaBackdrop(activeMap, renderDpr);
  const sound = new SoundEngine();

  function applyCanvasResolution() {
    renderDpr = Math.min((window && window.devicePixelRatio) || 1, 2);
    canvas.width = Math.round(CANVAS_W * renderDpr);
    canvas.height = Math.round(CANVAS_H * renderDpr);
    if (ctx.setTransform) ctx.setTransform(renderDpr, 0, 0, renderDpr, 0, 0);
    backdrop = createArenaBackdrop(activeMap, renderDpr);
  }
  applyCanvasResolution();
  window.addEventListener("resize", applyCanvasResolution);

  const ui = {
    hudHeader: document.getElementById("hudHeader"),
    hudLeft: document.getElementById("hudLeft"),
    hudRight: document.getElementById("hudRight"),
    hudFighters: document.getElementById("hudLeft"),
    rallyBadge: document.getElementById("rallyBadge"),
    rallyCount: document.getElementById("rallyCount"),
    titleOverlay: document.getElementById("titleOverlay"),
    pauseOverlay: document.getElementById("pauseOverlay"),
    endOverlay: document.getElementById("endOverlay"),
    titleLobby: document.getElementById("titleLobby"),
    endLobby: document.getElementById("endLobby"),
    titleMapPicker: document.getElementById("titleMapPicker"),
    endMapPicker: document.getElementById("endMapPicker"),
    winnerBanner: document.getElementById("winnerBanner"),
    statDeflects: document.getElementById("statDeflects"),
    statRally: document.getElementById("statRally"),
    statTime: document.getElementById("statTime"),
    startBtn: document.getElementById("startBtn"),
    resumeBtn: document.getElementById("resumeBtn"),
    pauseRestartBtn: document.getElementById("pauseRestartBtn"),
    pauseMenuBtn: document.getElementById("pauseMenuBtn"),
    playAgainBtn: document.getElementById("playAgainBtn"),
    pauseBtn: document.getElementById("pauseBtn"),
    muteBtn: document.getElementById("muteBtn"),
    volumeSlider: document.getElementById("volumeSlider"),
    musicSlider: document.getElementById("musicSlider"),
    restartBtn: document.getElementById("restartBtn"),
    mainMenu: document.getElementById("mainMenu"),
    lobbyContent: document.getElementById("lobbyContent"),
    localPlayBtn: document.getElementById("localPlayBtn"),
    showJoinBtn: document.getElementById("showJoinBtn"),
    menuJoinRow: document.getElementById("menuJoinRow"),
    menuNetStatus: document.getElementById("menuNetStatus"),
    backToMenuBtn: document.getElementById("backToMenuBtn"),
    netControls: document.getElementById("netControls"),
    netActive: document.getElementById("netActive"),
    netRoomPill: document.getElementById("netRoomPill"),
    netStatus: document.getElementById("netStatus"),
    hostBtn: document.getElementById("hostBtn"),
    joinBtn: document.getElementById("joinBtn"),
    joinCodeInput: document.getElementById("joinCodeInput"),
    copyCodeBtn: document.getElementById("copyCodeBtn"),
    leaveRoomBtn: document.getElementById("leaveRoomBtn"),
    controlsOverlay: document.getElementById("controlsOverlay"),
    controlsGrid: document.getElementById("controlsGrid"),
    controlsResetBtn: document.getElementById("controlsResetBtn"),
    controlsDoneBtn: document.getElementById("controlsDoneBtn"),
    openControlsButtons: Array.from(document.querySelectorAll("[data-open-controls]")),
    diffButtons: Array.from(document.querySelectorAll(".diff-btn[data-diff]")),
    speedMultButtons: Array.from(document.querySelectorAll("[data-speed-mult]")),
    simLagButtons: Array.from(document.querySelectorAll("[data-sim-lag]")),
    tabButtons: Array.from(document.querySelectorAll("[data-tab-btn]")),
    tabPanels: Array.from(document.querySelectorAll("[data-tab-panel]")),
    teamsButtons: Array.from(document.querySelectorAll("[data-teams-toggle]")),
    practiceButtons: Array.from(document.querySelectorAll("[data-practice-toggle]")),
    powerupButtons: Array.from(document.querySelectorAll("[data-powerups-toggle]")),
    obstacleButtons: Array.from(document.querySelectorAll("[data-obstacles-toggle]")),
    livesStepButtons: Array.from(document.querySelectorAll("[data-lives-step]")),
    livesValueEls: Array.from(document.querySelectorAll("[data-lives-val]")),
    mapButtons: Array.from(document.querySelectorAll("[data-map-toggle]")),
  };

  // persistent match configuration and win counters
  const ULT_TYPES = ["storm", "wall", "hurricane"];
  const ULT_LABELS = {
    storm: "Storm",
    wall: "Thunder Wall",
    hurricane: "Hurricane",
  };
  const ULT_DESCS = {
    storm: "Freezes arena and launches every active bullet at rivals (+120 spd).",
    wall: "4s thunder barrier that splits incoming bullets x2 toward rivals (+120 spd).",
    hurricane: "2.2s 360° spinning aura that auto-reflects bullets (+120 spd).",
  };
  const slotRoles = {};
  const slotStyles = {};
  const slotNames = {};
  const slotTeams = {};
  const slotUlts = {};
  const slotWins = {};
  const remoteSlots = new Set(); // slots owned by connected webrtc guests
  const slotPings = {}; // slotId -> last measured rttMs
  const slotReady = {}; // slotId -> guest ready-up boolean
  const inputs = {};
  const keyMap = new Map(); // KeyboardEvent.code -> { id, action }
  let netClient = null;
  let hostWorker = null;
  let netSnapAccum = 0;
  let guestInputAccum = 0;
  let guestInputSeq = 1;
  let guestEdgeFlags = { s: 0, da: 0, ul: 0 };
  let guestInputState = { u: 0, d: 0, l: 0, r: 0 };
  let guestLocalSlash = { timer: 0, angle: 0, dir: 1 };
  let guestSnapBuf = [];
  let guestSimTime = 0;
  let pendingNetEvents = [];
  let guestMode = "title";
  const INTERP_DELAY = 0.036; // ~2.1 frames at 60Hz

  // custom rebindable controls for local P1 and online guests (persisted locally)
  const CONTROLS_STORAGE_KEY = "pongo_duel_controls_v1";
  const DEFAULT_P1_BINDINGS = {
    up: "ArrowUp",
    down: "ArrowDown",
    left: "ArrowLeft",
    right: "ArrowRight",
    slash: "KeyZ",
    dash: "KeyX",
    ult: "KeyC",
  };
  const CONTROL_LABELS = [
    ["up", "Up"],
    ["down", "Down"],
    ["left", "Left"],
    ["right", "Right"],
    ["slash", "Slash"],
    ["dash", "Dash"],
    ["ult", "Ultimate"],
  ];
  let customBindings = { ...DEFAULT_P1_BINDINGS };
  let listeningAction = null;
  let listenStartedAt = 0;
  let suppressBindClick = false;
  let suppressNextContextMenu = false;

  function loadCustomBindings() {
    try {
      if (typeof localStorage === "undefined") return;
      const raw = localStorage.getItem(CONTROLS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return;
      Object.keys(DEFAULT_P1_BINDINGS).forEach((k) => {
        if (typeof parsed[k] === "string" && parsed[k].length > 0) {
          customBindings[k] = parsed[k];
        }
      });
    } catch {}
  }

  function saveCustomBindings() {
    try {
      if (typeof localStorage === "undefined") return;
      localStorage.setItem(CONTROLS_STORAGE_KEY, JSON.stringify(customBindings));
    } catch {}
  }

  function formatKeyCode(code) {
    if (!code) return "-";
    if (code === "Mouse0") return "L-Click";
    if (code === "Mouse1") return "M-Click";
    if (code === "Mouse2") return "R-Click";
    if (code.startsWith("Key")) return code.slice(3);
    if (code.startsWith("Digit")) return code.slice(5);
    if (code === "ArrowUp") return "↑";
    if (code === "ArrowDown") return "↓";
    if (code === "ArrowLeft") return "←";
    if (code === "ArrowRight") return "→";
    if (code === "Space") return "Space";
    if (code.startsWith("Shift")) return "Shift";
    if (code.startsWith("Control")) return "Ctrl";
    if (code.startsWith("Alt")) return "Alt";
    if (code.startsWith("Numpad")) return "Num" + code.slice(6);
    return code;
  }

  function rebuildKeyMap() {
    keyMap.clear();
    const p1Def = SLOT_DEFS.find((s) => s.id === "p1");
    if (p1Def) {
      p1Def.bindings = {
        up: [customBindings.up],
        down: [customBindings.down],
        left: [customBindings.left],
        right: [customBindings.right],
        slash: [customBindings.slash],
        dash: [customBindings.dash],
        ult: [customBindings.ult],
      };
      p1Def.slashKey = formatKeyCode(customBindings.slash);
      p1Def.dashKey = formatKeyCode(customBindings.dash);
      p1Def.ultKey = formatKeyCode(customBindings.ult);
      p1Def.keyLabel = `${formatKeyCode(customBindings.up)}${formatKeyCode(customBindings.left)}${formatKeyCode(customBindings.down)}${formatKeyCode(customBindings.right)} · ${p1Def.slashKey} / ${p1Def.dashKey} / ${p1Def.ultKey}`;
    }
    SLOT_DEFS.forEach((slot) => {
      Object.keys(slot.bindings).forEach((action) => {
        slot.bindings[action].forEach((code) => {
          keyMap.set(code, { id: slot.id, action });
        });
      });
    });
  }

  function assignControlBinding(code) {
    if (!listeningAction || !code) return;
    const prevKey = customBindings[listeningAction];
    Object.keys(customBindings).forEach((k) => {
      if (k !== listeningAction && customBindings[k] === code) {
        customBindings[k] = prevKey;
      }
    });
    customBindings[listeningAction] = code;
    listeningAction = null;
    rebuildKeyMap();
    saveCustomBindings();
    renderControlsModal();
  }

  function renderControlsModal() {
    if (!ui.controlsGrid) return;
    ui.controlsGrid.innerHTML = CONTROL_LABELS.map(([action, label]) => {
      const listening = listeningAction === action;
      const text = listening ? "Press key / click" : formatKeyCode(customBindings[action]);
      return `<div class="rule-row">
        <span class="rule-lbl">${label}</span>
        <button type="button" class="toggle-btn keybind-btn${listening ? " is-active" : ""}" data-bind-action="${action}">${text}</button>
      </div>`;
    }).join("");
    const btns = ui.controlsGrid.querySelectorAll ? ui.controlsGrid.querySelectorAll("[data-bind-action]") : [];
    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (suppressBindClick) {
          suppressBindClick = false;
          return;
        }
        sound.unlock();
        if (listeningAction === btn.dataset.bindAction) {
          listeningAction = null;
        } else {
          listeningAction = btn.dataset.bindAction;
          listenStartedAt = performance.now();
        }
        renderControlsModal();
      });
    });
  }

  function openControlsModal() {
    listeningAction = null;
    if (ui.controlsOverlay) ui.controlsOverlay.hidden = false;
    renderControlsModal();
  }

  function closeControlsModal() {
    listeningAction = null;
    if (ui.controlsOverlay) ui.controlsOverlay.hidden = true;
  }

  loadCustomBindings();

  SLOT_DEFS.forEach((slot) => {
    slotRoles[slot.id] = slot.defaultRole;
    slotStyles[slot.id] = slot.defaultStyle;
    slotNames[slot.id] = "";
    slotTeams[slot.id] = slot.defaultTeam || "A";
    slotUlts[slot.id] = "storm";
    slotWins[slot.id] = 0;
    inputs[slot.id] = {
      up: false,
      down: false,
      left: false,
      right: false,
      slashBuffer: 0,
      dashBuffer: 0,
      ultBuffer: 0,
    };
  });
  rebuildKeyMap();

  let hudRefs = new Map();
  let lastActiveRally = -1;
  let accumulator = 0;

  const state = {
    mode: "title", // title | playing | paused | gameover
    difficulty: "normal",
    map: "duckcourt",
    powerUpsEnabled: true,
    obstaclesEnabled: true,
    teamsEnabled: false,
    practiceEnabled: false,
    bulletSpeedMult: 1,
    randomMap: false,
    simLagMs: 0,
    maxHearts: MAX_HEARTS,
    countdownTimer: 0,
    countdownLastDigit: 0,
    countdownIsResume: false,
    fightBannerTimer: 0,
    elapsed: 0,
    hitstop: 0,
    shakeMag: 0,
    shakeX: 0,
    shakeY: 0,
    nextBulletId: 1,
    spawnTimer: 1.0,
    powerUpSpawnTimer: 6.5,
    totalDeflects: 0,
    longestRally: 0,
    activeRally: 0,
    fighters: [],
    fighterMap: new Map(),
    koMarks: [],
    koFinale: null,
    koShards: [],
    windWalls: [],
    bullets: [],
    powerUps: [],
    shockwaves: [],
    activeStorm: null,
    stormFlash: 0,
    telegraphs: [],
    portFlashes: [],
    particles: [],
    popups: [],
    lockLines: [],
    leaves: [],
  };

  for (let i = 0; i < 5; i += 1) {
    state.leaves.push({
      x: Math.random() * CANVAS_W,
      y: Math.random() * CANVAS_H,
      vx: 14 + Math.random() * 18,
      vy: 8 + Math.random() * 14,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 2.2,
      size: 3.5 + Math.random() * 3,
      hue: Math.random() > 0.4 ? "#b8442a" : "#cf7a2e",
    });
  }

  function getActiveSlots() {
    return SLOT_DEFS.filter((s) => slotRoles[s.id] !== "off");
  }

  function setSlotRole(slotId, nextRole) {
    if (netClient && netClient.mode === "guest") return;
    if (netClient && netClient.mode === "host" && remoteSlots.has(slotId)) return;
    if (nextRole === "off" && getActiveSlots().length <= 2) return;
    if (!["human", "ai", "off"].includes(nextRole)) return;
    slotRoles[slotId] = nextRole;
    addingSlotId = null;
    renderLobby();
    if (state.mode === "title") {
      resetRound();
    }
    if (netClient && netClient.mode === "host") broadcastLobbyState();
  }

  function cycleSlotRole(slotId) {
    if (netClient && netClient.mode === "guest") return;
    if (netClient && netClient.mode === "host" && remoteSlots.has(slotId)) return;
    const curr = slotRoles[slotId];
    const activeCount = getActiveSlots().length;
    let next = curr === "human" ? "ai" : curr === "ai" ? "off" : "human";
    // enforce at least 2 active fighters
    if (next === "off" && activeCount <= 2) {
      next = "human";
    }
    slotRoles[slotId] = next;
    renderLobby();
    if (state.mode === "title") {
      resetRound();
    }
    if (netClient && netClient.mode === "host") broadcastLobbyState();
  }

  function cycleSlotStyle(slotId, dir = 1) {
    const step = dir < 0 ? -1 : 1;
    if (netClient && netClient.mode === "guest") {
      if (netClient.mySlotId === slotId) netClient.sendToHostReliable({ t: "req", kind: "style", slotId, dir: step });
      return;
    }
    const currIdx = Math.max(0, SAMURAI_STYLES.findIndex((s) => s.id === slotStyles[slotId]));
    const nextIdx = (currIdx + step + SAMURAI_STYLES.length) % SAMURAI_STYLES.length;
    slotStyles[slotId] = SAMURAI_STYLES[nextIdx].id;
    renderLobby();
    if (state.mode === "title") {
      resetRound();
    }
    if (netClient && netClient.mode === "host") broadcastLobbyState();
  }

  function drawSamuraiPreview(previewCanvas, style) {
    if (!previewCanvas || !previewCanvas.getContext) return;
    const pctx = previewCanvas.getContext("2d");
    if (!pctx) return;
    const w = 68;
    const h = 48;
    if (pctx.setTransform) pctx.setTransform(2, 0, 0, 2, 0, 0);

    // match preview floor tint to selected arena map
    pctx.fillStyle =
      activeMap === "duckcourt"
        ? "#40515a"
        : activeMap === "sakura"
        ? "#4a414f"
        : activeMap === "ramen"
        ? "#7e461f"
        : activeMap === "arcade"
        ? "#191d3b"
        : activeMap === "sumo"
        ? "#bc8a50"
        : activeMap === "bento"
        ? "#2b302c"
        : activeMap === "bathhouse"
        ? "#3a7d87"
        : activeMap === "garden"
        ? "#938a7a"
        : activeMap === "harbor"
        ? "#6f7d82"
        : activeMap === "eclipse"
        ? "#211418"
        : activeMap === "abyss"
        ? "#161a2b"
        : activeMap === "icepond"
        ? "#b4d4e6"
        : activeMap === "volcano"
        ? "#52352e"
        : activeMap === "sushi"
        ? "#b88e60"
        : activeMap === "bamboo"
        ? "#24322e"
        : activeMap === "moonlit"
        ? "#1d2431"
        : "#dfd1b4";
    pctx.fillRect(0, 0, w, h);

    // subtle colored slash flourish behind samurai to preview attack trail color
    const pal = style.palette;
    pctx.save();
    pctx.translate(w * 0.52, h * 0.52);
    pctx.rotate(-0.35);
    pctx.globalAlpha = 0.52;
    pctx.strokeStyle = pal.slashEdge;
    pctx.lineWidth = 7;
    pctx.lineCap = "round";
    pctx.beginPath();
    pctx.arc(0, 0, 21, -0.9, 0.9);
    pctx.stroke();
    pctx.strokeStyle = pal.slashCore;
    pctx.lineWidth = 2.5;
    pctx.beginPath();
    pctx.arc(0, 0, 21.5, -0.78, 0.78);
    pctx.stroke();
    pctx.restore();

    // ground shadow
    pctx.fillStyle = activeMap === "moonlit" ? "rgba(0, 0, 0, 0.45)" : "rgba(35, 24, 16, 0.28)";
    pctx.beginPath();
    pctx.ellipse(w * 0.48 + 1, h * 0.55 + 9, 15, 7.5, 0, 0, Math.PI * 2);
    pctx.fill();

    // flowing scarf ribbon
    pctx.strokeStyle = pal.scarf;
    pctx.lineWidth = 5.5;
    pctx.lineCap = "round";
    pctx.lineJoin = "round";
    pctx.beginPath();
    pctx.moveTo(w * 0.45, h * 0.54);
    pctx.quadraticCurveTo(w * 0.26, h * 0.44, w * 0.14, h * 0.62);
    pctx.stroke();

    // body, katana, kasa hat, and crest matching in-game silhouette
    pctx.save();
    pctx.translate(w * 0.48, h * 0.54);
    pctx.rotate(-0.22);

    pctx.fillStyle = pal.haori;
    pctx.strokeStyle = "#1c1512";
    pctx.lineWidth = 2;
    pctx.beginPath();
    pctx.ellipse(-2, 0, 11.5, 14.5, 0, 0, Math.PI * 2);
    pctx.fill();
    pctx.stroke();

    pctx.strokeStyle = pal.trim;
    pctx.lineWidth = 1.6;
    pctx.beginPath();
    pctx.arc(-1, 0, 9.5, -1.05, 1.05);
    pctx.stroke();

    // katana
    pctx.save();
    pctx.rotate(0.55);
    pctx.strokeStyle = "#261d17";
    pctx.lineWidth = 3.2;
    pctx.beginPath();
    pctx.moveTo(3, 0);
    pctx.lineTo(11, 0);
    pctx.stroke();
    pctx.fillStyle = "#d9a238";
    pctx.fillRect(10, -3.2, 2.5, 6.4);
    pctx.strokeStyle = "#edf2f5";
    pctx.lineWidth = 2.4;
    pctx.beginPath();
    pctx.moveTo(12.5, 0);
    pctx.lineTo(31, 0);
    pctx.stroke();
    pctx.restore();

    // kasa conical hat
    pctx.fillStyle = pal.hat;
    pctx.strokeStyle = pal.hatRim;
    pctx.lineWidth = 2.2;
    pctx.beginPath();
    pctx.arc(0, 0, 11.8, 0, Math.PI * 2);
    pctx.fill();
    pctx.stroke();

    pctx.strokeStyle =
      style.id === "azure" || style.id === "jade" || style.id === "sakura" || style.id === "ivory"
        ? "rgba(65, 50, 30, 0.35)"
        : "rgba(255, 255, 255, 0.16)";
    pctx.lineWidth = 1;
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      pctx.beginPath();
      pctx.moveTo(0, 0);
      pctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
      pctx.stroke();
    }

    // clean front triangle facing pointer
    pctx.fillStyle = pal.crest;
    pctx.beginPath();
    pctx.moveTo(9, -4.8);
    pctx.lineTo(14, 0);
    pctx.lineTo(9, 4.8);
    pctx.closePath();
    pctx.fill();

    pctx.fillStyle = "#2b1d15";
    pctx.beginPath();
    pctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    pctx.fill();

    pctx.restore();
  }

  function sanitizeSlotName(raw) {
    return String(raw || "")
      .toUpperCase()
      .replace(/[^A-Z0-9 _-]/g, "")
      .trim()
      .slice(0, 8);
  }

  function setSlotName(slotId, raw, fromNetwork = false) {
    const clean = sanitizeSlotName(raw);
    slotNames[slotId] = clean;
    const f = state.fighterMap.get(slotId);
    if (f) {
      const style = STYLE_MAP.get(slotStyles[slotId]) || SAMURAI_STYLES[0];
      f.name = clean || style.name;
    }
    if (!fromNetwork && netClient && netClient.mode === "guest" && netClient.mySlotId === slotId) {
      netClient.sendToHostReliable({ t: "req", kind: "name", slotId, value: clean });
    } else if (netClient && netClient.mode === "host") {
      broadcastLobbyState();
    }
  }

  function getReadyStats() {
    let total = 0;
    let ready = 0;
    remoteSlots.forEach((id) => {
      total += 1;
      if (slotReady[id]) ready += 1;
    });
    return { total, ready };
  }

  function areAllGuestsReady() {
    if (!netClient || netClient.mode !== "host") return true;
    const { total, ready } = getReadyStats();
    return total === 0 || ready >= total;
  }

  function resetGuestReady() {
    Object.keys(slotReady).forEach((id) => { slotReady[id] = false; });
  }

  function syncActionButtons() {
    const mode = netClient ? netClient.mode : "offline";
    const isHost = mode === "host";
    const isGuest = mode === "guest";
    const { total, ready } = getReadyStats();
    const myReady = isGuest && netClient.mySlotId ? Boolean(slotReady[netClient.mySlotId]) : false;

    [
      [ui.startBtn, "PLAY"],
      [ui.playAgainBtn, "PLAY AGAIN"],
    ].forEach(([btn, defaultLabel]) => {
      if (!btn) return;
      if (isGuest) {
        btn.disabled = false;
        btn.textContent = myReady ? "READY ✓" : "READY";
        btn.classList?.toggle("is-ready", myReady);
        btn.classList?.toggle("is-guest-wait", !myReady);
      } else if (isHost && total > 0 && ready < total) {
        btn.disabled = true;
        btn.textContent = `WAITING (${ready}/${total})`;
        btn.classList?.toggle("is-ready", false);
        btn.classList?.toggle("is-guest-wait", false);
      } else {
        btn.disabled = false;
        btn.textContent = defaultLabel;
        btn.classList?.toggle("is-ready", false);
        btn.classList?.toggle("is-guest-wait", false);
      }
    });
  }

  function formatPingClass(ms) {
    if (ms === null || ms === undefined || ms < 0) return "";
    if (ms < 50) return "is-good";
    if (ms < 100) return "is-mid";
    return "is-bad";
  }

  function updateSlotPingEls(slotId) {
    const ms = slotPings[slotId];
    const text = typeof ms === "number" ? `${ms}ms` : "...";
    const cls = formatPingClass(ms);
    document.querySelectorAll(`[data-ping-slot="${slotId}"]`).forEach((el) => {
      el.textContent = text;
      el.classList.remove("is-good", "is-mid", "is-bad");
      if (cls) el.classList.add(cls);
    });
  }

  let addingSlotId = null;

  function buildLobbyMarkup() {
    const isOnline = Boolean(netClient && netClient.mode !== "offline");
    const isGuest = Boolean(netClient && netClient.mode === "guest");
    const canRemoveAny = !isGuest && getActiveSlots().length > 2;
    return SLOT_DEFS.map((slot) => {
      const role = slotRoles[slot.id];
      const style = STYLE_MAP.get(slotStyles[slot.id]) || SAMURAI_STYLES[0];
      const isMe = isOnline ? netClient.mySlotId === slot.id : role === "human" && slot.id === "p1";
      const isNetPeer = isOnline && remoteSlots.has(slot.id) && !isMe;

      // empty slot: + button opens inline Human / AI chooser
      if (role === "off") {
        if (!isGuest && addingSlotId === slot.id) {
          return `<div class="slot-card is-empty is-choosing">
            <div class="slot-add-chooser">
              <span class="slot-add-lbl">${slot.label}</span>
              <button type="button" class="net-btn slot-pick-btn" data-pick-slot="${slot.id}" data-pick-role="human">Player</button>
              <button type="button" class="net-btn slot-pick-btn" data-pick-slot="${slot.id}" data-pick-role="ai">AI</button>
              <button type="button" class="slot-pick-cancel" data-pick-cancel="${slot.id}">Cancel</button>
            </div>
          </div>`;
        }
        const disabledAttr = isGuest ? "disabled" : "";
        return `<div class="slot-card is-empty">
          <button type="button" class="slot-add-btn" data-add-slot="${slot.id}" ${disabledAttr} aria-label="Add player to ${slot.label}">
            <span class="slot-add-plus">+</span>
            <span class="slot-add-lbl">${slot.label}</span>
          </button>
        </div>`;
      }

      const roleLabel = isMe ? "YOU" : isNetPeer ? "NET" : role === "human" ? "PLAYER" : "AI";
      const displayName = slotNames[slot.id] || style.name;
      const team = slotTeams[slot.id] || slot.defaultTeam || "A";
      const ultType = slotUlts[slot.id] || "storm";
      const ultLabel = ULT_LABELS[ultType] || "Storm";
      const ultDesc = ULT_DESCS[ultType] || ULT_DESCS.storm;
      const teamBtnHtml = state.teamsEnabled
        ? `<button type="button" class="team-btn is-team-${team.toLowerCase()}" data-team-slot="${slot.id}">TEAM ${team}</button>`
        : "";
      const canRemove = canRemoveAny && !isNetPeer;
      const removeBtnHtml = canRemove
        ? `<button type="button" class="slot-remove-btn" data-remove-slot="${slot.id}" aria-label="Remove ${slot.label}" title="Remove player">×</button>`
        : "";
      const canEditName = !isOnline || isMe || (netClient.mode === "host" && !isNetPeer);
      const nameDisabled = canEditName ? "" : "disabled";
      const showPing = isOnline && (isMe || isNetPeer) && slot.id !== "p1";
      const pingMs = slotPings[slot.id];
      const isSlotReady = Boolean(slotReady[slot.id]);
      const pingHtml = showPing
        ? `<span class="slot-ping ${formatPingClass(pingMs)}" data-ping-slot="${slot.id}">${typeof pingMs === "number" ? `${pingMs}ms` : "..."}</span><span class="slot-ready-tag${isSlotReady ? " is-ready" : ""}">${isSlotReady ? "READY" : "WAIT"}</span>`
        : isOnline && slot.id === "p1"
        ? '<span class="slot-ping is-host">HOST</span>'
        : "";
      const chevL = '<svg viewBox="0 0 10 16" aria-hidden="true"><polyline points="7.5,2 2.5,8 7.5,14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      const chevR = '<svg viewBox="0 0 10 16" aria-hidden="true"><polyline points="2.5,2 7.5,8 2.5,14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      return `<div class="slot-card${isMe && isOnline ? " is-me" : ""}">
        ${removeBtnHtml}
        <div class="slot-top is-${role}">
          <div class="slot-head-static">
            <span class="slot-dot" style="background:${style.palette.trim}"></span>
            <span data-head-slot="${slot.id}">${slot.label} · ${displayName}</span>
          </div>
          <div class="slot-skin-row">
            <button type="button" class="slot-arrow" data-style-slot="${slot.id}" data-style-dir="-1" aria-label="Previous style for ${slot.label}">${chevL}</button>
            <canvas class="slot-preview" width="136" height="96" data-preview-style="${style.id}" aria-hidden="true"></canvas>
            <button type="button" class="slot-arrow" data-style-slot="${slot.id}" data-style-dir="1" aria-label="Next style for ${slot.label}">${chevR}</button>
          </div>
          <div class="slot-role-line">
            <span class="slot-role-flat is-${role}${isMe ? " is-you" : ""}">${roleLabel}</span>
            ${pingHtml}
          </div>
        </div>
        <input type="text" class="name-input" data-name-slot="${slot.id}" maxlength="8" value="${slotNames[slot.id] || ""}" placeholder="NAME" aria-label="${slot.label} name" ${nameDisabled} />
        <div class="slot-ult-row">
          <button type="button" class="slot-arrow" data-ult-slot="${slot.id}" data-ult-dir="-1" aria-label="Previous ultimate for ${slot.label}">${chevL}</button>
          <button type="button" class="ult-btn" data-ult-slot="${slot.id}" data-ult-dir="1" data-ult-desc="${ultDesc}" aria-label="Ultimate: ${ultLabel}. ${ultDesc}">${ultLabel}</button>
          <button type="button" class="slot-arrow" data-ult-slot="${slot.id}" data-ult-dir="1" aria-label="Next ultimate for ${slot.label}">${chevR}</button>
        </div>
        ${teamBtnHtml}
      </div>`;
    }).join("");
  }

  function renderLobby() {
    const html = buildLobbyMarkup();
    [ui.titleLobby, ui.endLobby].forEach((container) => {
      if (!container) return;
      container.innerHTML = html;
      const previews = container.querySelectorAll ? container.querySelectorAll(".slot-preview") : [];
      previews.forEach((pv) => {
        const style = STYLE_MAP.get(pv.dataset.previewStyle) || SAMURAI_STYLES[0];
        drawSamuraiPreview(pv, style);
      });
      const addButtons = container.querySelectorAll ? container.querySelectorAll("[data-add-slot]") : [];
      addButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
          sound.unlock();
          addingSlotId = btn.dataset.addSlot;
          renderLobby();
        });
      });
      const pickButtons = container.querySelectorAll ? container.querySelectorAll("[data-pick-slot]") : [];
      pickButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
          sound.unlock();
          setSlotRole(btn.dataset.pickSlot, btn.dataset.pickRole);
        });
      });
      const cancelButtons = container.querySelectorAll ? container.querySelectorAll("[data-pick-cancel]") : [];
      cancelButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
          addingSlotId = null;
          renderLobby();
        });
      });
      const removeButtons = container.querySelectorAll ? container.querySelectorAll("[data-remove-slot]") : [];
      removeButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
          sound.unlock();
          setSlotRole(btn.dataset.removeSlot, "off");
        });
      });
      const nameInputs = container.querySelectorAll ? container.querySelectorAll(".name-input") : [];
      nameInputs.forEach((inp) => {
        inp.addEventListener("click", (ev) => ev.stopPropagation());
        inp.addEventListener("input", () => {
          const id = inp.dataset.nameSlot;
          const clean = sanitizeSlotName(inp.value);
          slotNames[id] = clean;
          const style = STYLE_MAP.get(slotStyles[id]) || SAMURAI_STYLES[0];
          const label = SLOT_DEFS.find((s) => s.id === id)?.label || id.toUpperCase();
          document.querySelectorAll(`[data-head-slot="${id}"]`).forEach((el) => {
            el.textContent = `${label} · ${clean || style.name}`;
          });
        });
        inp.addEventListener("change", () => {
          setSlotName(inp.dataset.nameSlot, inp.value, false);
        });
      });
      const styleButtons = container.querySelectorAll ? container.querySelectorAll("[data-style-slot]") : [];
      styleButtons.forEach((btn) => {
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          sound.unlock();
          cycleSlotStyle(btn.dataset.styleSlot, Number(btn.dataset.styleDir) || 1);
        });
      });
      const ultButtons = container.querySelectorAll ? container.querySelectorAll("[data-ult-slot]") : [];
      ultButtons.forEach((btn) => {
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          sound.unlock();
          cycleSlotUlt(btn.dataset.ultSlot, Number(btn.dataset.ultDir) || 1);
        });
      });
      const teamButtons = container.querySelectorAll ? container.querySelectorAll(".team-btn") : [];
      teamButtons.forEach((btn) => {
        btn.addEventListener("click", () => {
          sound.unlock();
          toggleSlotTeam(btn.dataset.teamSlot);
        });
      });
    });
    syncActionButtons();
  }

  function buildHUD() {
    const active = state.fighters;
    hudRefs = new Map();
    const isCompact = active.length > 2;
    if (ui.hudHeader && ui.hudHeader.classList) {
      ui.hudHeader.classList.toggle("is-compact", isCompact);
    }
    const splitIdx = Math.ceil(active.length / 2);
    const leftFighters = active.slice(0, splitIdx);
    const rightFighters = active.slice(splitIdx);

    const renderCard = (f, side) => {
      const tag = state.practiceEnabled && f.role === "ai" ? " DUMMY" : f.role === "ai" ? " AI" : "";
      const teamPill = state.teamsEnabled
        ? `<span class="team-badge is-team-${(f.team || "A").toLowerCase()}">${f.team || "A"}</span>`
        : "";
      return `<div class="hud-card is-${side}" id="hc-${f.id}">
        <div class="fighter-label">
          <span class="fighter-id">
            <span class="swatch" style="background:${f.palette.trim}"></span>
            <span class="fighter-name">${f.name}${tag}</span>
            <span class="win-pips" id="hw-${f.id}">${slotWins[f.id]}W</span>
            ${teamPill}
          </span>
          <span class="hud-top-right">
            <span class="buff-row" id="hb-${f.id}"></span>
            <span class="ult-ready-tag" id="hr-${f.id}">READY</span>
          </span>
        </div>
        <div class="hearts" id="hh-${f.id}"></div>
        <div class="meters">
          <div class="meter meter-ult" id="hum-${f.id}">
            <div class="meter-track"><div class="meter-fill ult-fill" id="hu-${f.id}"></div></div>
          </div>
          <div class="meter meter-dash">
            <div class="meter-track"><div class="meter-fill fill-dash" id="hd-${f.id}"></div></div>
          </div>
        </div>
      </div>`;
    };

    if (ui.hudLeft) ui.hudLeft.innerHTML = leftFighters.map((f) => renderCard(f, "left")).join("");
    if (ui.hudRight) ui.hudRight.innerHTML = rightFighters.map((f) => renderCard(f, "right")).join("");

    active.forEach((f) => {
      hudRefs.set(f.id, {
        card: document.getElementById(`hc-${f.id}`),
        wins: document.getElementById(`hw-${f.id}`),
        hearts: document.getElementById(`hh-${f.id}`),
        buffs: document.getElementById(`hb-${f.id}`),
        slash: null,
        dash: document.getElementById(`hd-${f.id}`),
        ultWrap: document.getElementById(`hum-${f.id}`),
        ult: document.getElementById(`hu-${f.id}`),
        lastHearts: -1,
        lastWins: -1,
        lastAlive: true,
        lastSlash: -1,
        lastDash: -1,
        lastUlt: -1,
        lastBuffKey: "",
      });
    });
  }

  function resetRound() {
    accumulator = 0;
    state.elapsed = 0;
    state.hitstop = 0;
    state.shakeMag = 0;
    state.shakeX = 0;
    state.shakeY = 0;
    state.spawnTimer = 0.85;
    state.powerUpSpawnTimer = 6.0;
    state.totalDeflects = 0;
    state.longestRally = 0;
    state.activeRally = 0;
    state.bullets = [];
    state.powerUps = [];
    state.shockwaves = [];
    state.activeStorm = null;
    state.stormFlash = 0;
    state.telegraphs = [];
    state.portFlashes = [];
    state.particles = [];
    state.popups = [];
    state.lockLines = [];
    state.koMarks = [];
    state.koFinale = null;
    state.koShards = [];
    state.windWalls = [];
    state.countdownTimer = 0;
    state.countdownLastDigit = 0;
    state.countdownIsResume = false;
    state.fightBannerTimer = 0;

    SLOT_DEFS.forEach((slot) => {
      inputs[slot.id].slashBuffer = 0;
      inputs[slot.id].dashBuffer = 0;
      inputs[slot.id].ultBuffer = 0;
    });

    const activeSlots = state.practiceEnabled ? [SLOT_DEFS[0], SLOT_DEFS[1]] : getActiveSlots();
    const spawns = getSpawnTransforms(activeSlots.length);
    state.fighters = [];
    state.fighterMap.clear();

    activeSlots.forEach((slot, idx) => {
      const sp = spawns[idx];
      const style = STYLE_MAP.get(slotStyles[slot.id]) || SAMURAI_STYLES[0];
      const role = state.practiceEnabled ? (idx === 0 ? "human" : "ai") : slotRoles[slot.id];
      const f = makeSamurai(slot, role, style, sp.x, sp.y, sp.facing);
      if (state.practiceEnabled && role === "human") {
        f.ultCharge = ULT_MAX_CHARGE;
      }
      state.fighters.push(f);
      state.fighterMap.set(f.id, f);
    });

    // ensure at least two opposing teams exist when Teams mode is enabled
    if (state.teamsEnabled && state.fighters.length >= 2) {
      const firstTeam = state.fighters[0].team;
      if (state.fighters.every((f) => f.team === firstTeam)) {
        const last = state.fighters[state.fighters.length - 1];
        last.team = firstTeam === "A" ? "B" : "A";
        slotTeams[last.id] = last.team;
      }
    }

    lastActiveRally = -1;
    ui.rallyBadge.hidden = true;
    resetMapObstacles();
    buildHUD();
    syncHUD();
    syncMeters();
  }

  function setMode(newMode) {
    state.mode = newMode;
    ui.titleOverlay.hidden = newMode !== "title";
    ui.pauseOverlay.hidden = newMode !== "paused";
    ui.endOverlay.hidden = newMode !== "gameover";
    sound._syncBgMusic?.(newMode === "paused", newMode !== "playing" && newMode !== "paused");
  }

  function spawnOpeningVolley() {
    scheduleBulletFromLantern();
    scheduleBulletFromLantern();
    state.spawnTimer = 1.6;
  }

  function startMatch() {
    if (netClient && netClient.mode === "guest") return;
    if (
      netClient &&
      netClient.mode === "host" &&
      state.mode !== "playing" &&
      state.mode !== "paused" &&
      !areAllGuestsReady()
    ) {
      return;
    }
    sound.unlock();
    if (state.randomMap) {
      const pool = MAP_ORDER.length > 1 ? MAP_ORDER.filter((m) => m !== activeMap) : MAP_ORDER;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      setMap(pick, true);
    }
    resetRound();
    setMode("playing");
    if (state.practiceEnabled) {
      state.countdownTimer = 0;
      state.countdownLastDigit = 0;
      state.fightBannerTimer = 0;
      spawnOpeningVolley();
      sound.roundStart();
      if (netClient && netClient.mode === "host") {
        broadcastLobbyState();
        emitNetEvent("sfx", { name: "roundStart" });
        broadcastSnapshot();
      }
    } else {
      state.countdownTimer = 2.25; // 3, 2, 1 (0.75s each) -> FIGHT!
      state.countdownLastDigit = 3;
      state.countdownIsResume = false;
      state.fightBannerTimer = 0;
      sound.countdownTick(false);
      if (netClient && netClient.mode === "host") {
        broadcastLobbyState();
        emitNetEvent("sfx", { name: "countdownTick" });
        broadcastSnapshot();
      }
    }
  }

  function openLobby() {
    if (netClient && netClient.mode === "guest") return;
    resetGuestReady();
    resetRound();
    renderLobby();
    setMode("title");
    if (netClient && netClient.mode === "host") {
      broadcastLobbyState();
    }
  }

  function setLobbyTab(tabName) {
    ui.tabButtons.forEach((btn) => {
      const active = btn.dataset.tabBtn === tabName;
      btn.classList.toggle("is-active", active);
      if (btn.setAttribute) btn.setAttribute("aria-selected", String(active));
    });
    ui.tabPanels.forEach((panel) => {
      panel.hidden = panel.dataset.tabPanel !== tabName;
    });
    if (tabName === "players") {
      renderLobby();
      renderMapPicker();
    }
  }

  function setBulletSpeedMult(mult) {
    const parsed = Number(mult);
    const clamped = Number.isFinite(parsed) ? clamp(parsed, 0.5, 1.5) : 1;
    state.bulletSpeedMult = clamped;
    ui.speedMultButtons.forEach((btn) => {
      btn.classList.toggle("is-active", Math.abs(Number(btn.dataset.speedMult) - clamped) < 0.01);
    });
    if (netClient && netClient.mode === "host") broadcastLobbyState();
  }

  function setSimLag(ms) {
    const val = Math.max(0, Math.min(250, Number(ms) || 0));
    state.simLagMs = val;
    if (netClient) {
      netClient.setSimulatedLatency(Math.round(val * 0.25));
    }
    ui.simLagButtons.forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.simLag) === val);
    });
  }

  function setDifficulty(diff) {
    if (!DIFFICULTIES[diff]) return;
    state.difficulty = diff;
    ui.diffButtons.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.diff === diff);
    });
    if (netClient && netClient.mode === "host") broadcastLobbyState();
  }

  function areAllies(a, b) {
    return Boolean(state.teamsEnabled && a && b && a.id !== b.id && a.team === b.team);
  }

  function toggleSlotTeam(slotId) {
    if (netClient && netClient.mode === "guest") {
      if (netClient.mySlotId === slotId) netClient.sendToHostReliable({ t: "req", kind: "team", slotId });
      return;
    }
    slotTeams[slotId] = slotTeams[slotId] === "B" ? "A" : "B";
    renderLobby();
    if (netClient && netClient.mode === "host") broadcastLobbyState();
  }

  function cycleSlotUlt(slotId, dir = 1) {
    const step = dir < 0 ? -1 : 1;
    if (netClient && netClient.mode === "guest") {
      if (netClient.mySlotId === slotId) netClient.sendToHostReliable({ t: "req", kind: "ult", slotId, dir: step });
      return;
    }
    const curr = slotUlts[slotId] || "storm";
    const idx = Math.max(0, ULT_TYPES.indexOf(curr));
    slotUlts[slotId] = ULT_TYPES[(idx + step + ULT_TYPES.length) % ULT_TYPES.length];
    renderLobby();
    if (netClient && netClient.mode === "host") broadcastLobbyState();
  }

  function setTeamsEnabled(enabled) {
    state.teamsEnabled = Boolean(enabled);
    ui.teamsButtons.forEach((btn) => {
      btn.classList.toggle("is-teams", state.teamsEnabled);
      btn.textContent = state.teamsEnabled ? "Mode: TEAMS" : "Mode: FFA";
      if (btn.setAttribute) {
        btn.setAttribute("aria-pressed", String(state.teamsEnabled));
      }
    });
    renderLobby();
    if (netClient && netClient.mode === "host") broadcastLobbyState();
  }

  function setPracticeEnabled(enabled) {
    state.practiceEnabled = Boolean(enabled);
    ui.practiceButtons.forEach((btn) => {
      btn.classList.toggle("is-practice", state.practiceEnabled);
      btn.textContent = state.practiceEnabled ? "Practice: ON" : "Practice";
      if (btn.setAttribute) {
        btn.setAttribute("aria-pressed", String(state.practiceEnabled));
      }
    });
    if (netClient && netClient.mode === "host") broadcastLobbyState();
  }

  function setPowerUpsEnabled(enabled) {
    state.powerUpsEnabled = Boolean(enabled);
    if (!state.powerUpsEnabled) {
      state.powerUps = [];
    }
    ui.powerupButtons.forEach((btn) => {
      btn.classList.toggle("is-active", state.powerUpsEnabled);
      btn.textContent = state.powerUpsEnabled ? "Power-Ups: ON" : "Power-Ups: OFF";
      if (btn.setAttribute) {
        btn.setAttribute("aria-pressed", String(state.powerUpsEnabled));
      }
    });
    if (netClient && netClient.mode === "host") broadcastLobbyState();
  }

  function setMaxHearts(count) {
    const parsed = Number(count);
    const base = Number.isFinite(parsed) ? parsed : MAX_HEARTS;
    const next = Math.max(1, Math.min(9, Math.round(base)));
    state.maxHearts = next;
    ui.livesValueEls.forEach((el) => {
      el.textContent = String(next);
    });
    if (netClient && netClient.mode === "host") broadcastLobbyState();
  }

  function mapHasObstacles() {
    return state.obstaclesEnabled;
  }

  function setObstaclesEnabled(enabled) {
    state.obstaclesEnabled = Boolean(enabled);
    if (!state.obstaclesEnabled) {
      activeObstacles = [];
    } else {
      resetMapObstacles();
    }
    ui.obstacleButtons.forEach((btn) => {
      btn.classList.toggle("is-active", state.obstaclesEnabled);
      btn.textContent = state.obstaclesEnabled ? "Obstacles: ON" : "Obstacles: OFF";
      if (btn.setAttribute) {
        btn.setAttribute("aria-pressed", String(state.obstaclesEnabled));
      }
    });
    renderMapPicker();
    if (netClient && netClient.mode === "host") broadcastLobbyState();
  }

  function pickObstaclePosition(existing) {
    const padX = 96;
    const padY = 82;
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const cx = activeBounds.x + padX + Math.random() * (activeBounds.right - activeBounds.x - padX * 2);
      const cy = activeBounds.y + padY + Math.random() * (activeBounds.bottom - activeBounds.y - padY * 2);
      const nearFighter = state.fighters.some((f) => f.alive && Math.hypot(f.x - cx, f.y - cy) < 82);
      const nearOther = existing.some((o) => Math.hypot(o.x - cx, o.y - cy) < 165);
      const nearPowerUp = state.powerUps.some((p) => Math.hypot(p.x - cx, p.y - cy) < 62);
      if (!nearFighter && !nearOther && !nearPowerUp) {
        return { x: cx, y: cy };
      }
    }
    const fallback = BAMBOO_PILLARS[Math.floor(Math.random() * BAMBOO_PILLARS.length)];
    return { x: fallback.x, y: fallback.y };
  }

  function spawnDynamicObstacle(instant = false) {
    if (!mapHasObstacles(activeMap) || activeObstacles.length >= MAX_DYNAMIC_OBSTACLES) return;
    const pos = pickObstaclePosition(activeObstacles);
    const life =
      OBSTACLE_LIFETIME_MIN + Math.random() * (OBSTACLE_LIFETIME_MAX - OBSTACLE_LIFETIME_MIN);
    activeObstacles.push({
      x: pos.x,
      y: pos.y,
      r: 22,
      life,
      maxLife: life,
      appearTimer: instant ? 0 : OBSTACLE_SPAWN_TELEGRAPH,
      campTimer: 0,
    });
  }

  function resetMapObstacles() {
    activeObstacles = [];
    if (!mapHasObstacles()) return;
    const bw = activeBounds.right - activeBounds.x;
    const bh = activeBounds.bottom - activeBounds.y;
    const bcx = activeBounds.x + bw * 0.5;
    const bcy = activeBounds.y + bh * 0.5;
    // start with 2 well-spaced solid pillars strictly inside activeBounds
    const p1 = { x: bcx - bw * 0.19, y: bcy - bh * 0.12, r: 22, life: 7.0, maxLife: 7.0, appearTimer: 0, campTimer: 0 };
    const p2 = { x: bcx + bw * 0.19, y: bcy + bh * 0.12, r: 22, life: 9.2, maxLife: 9.2, appearTimer: 0, campTimer: 0 };
    activeObstacles.push(p1, p2);
  }

  function updateObstacles(dt) {
    if (!mapHasObstacles(activeMap)) return;
    for (let i = activeObstacles.length - 1; i >= 0; i -= 1) {
      const o = activeObstacles[i];
      if (o.appearTimer > 0) {
        o.appearTimer = Math.max(0, o.appearTimer - dt);
        if (o.appearTimer === 0) {
          spawnParticles(o.x, o.y, 12, "#cfe6c8", 45, 145, 0.16, 0.34, 2, 4.5);
          // gently nudge any samurai overlapping at the exact materialize tick
          for (let j = 0; j < state.fighters.length; j += 1) {
            const f = state.fighters[j];
            if (!f.alive) continue;
            const dx = f.x - o.x;
            const dy = f.y - o.y;
            const minD = o.r + SAMURAI_RADIUS;
            const dSq = dx * dx + dy * dy;
            if (dSq < minD * minD) {
              const d = Math.sqrt(dSq) || 0.001;
              f.x = o.x + (dx / d) * (minD + 2);
              f.y = o.y + (dy / d) * (minD + 2);
            }
          }
        }
        continue;
      }
      // anti-camping proximity pressure (scales faster when multiple players hug same pillar)
      const campCheckR = o.r + SAMURAI_RADIUS + 26;
      const campCheckRSq = campCheckR * campCheckR;
      let camperCount = 0;
      for (let j = 0; j < state.fighters.length; j += 1) {
        const f = state.fighters[j];
        if (!f.alive) continue;
        const dx = f.x - o.x;
        const dy = f.y - o.y;
        if (dx * dx + dy * dy <= campCheckRSq) {
          camperCount += 1;
        }
      }
      o.campTimer = camperCount > 0
        ? (o.campTimer || 0) + dt * camperCount
        : Math.max(0, (o.campTimer || 0) - dt * 1.25);

      if (o.campTimer >= 2.1) {
        const blastR = o.r + SAMURAI_RADIUS + 64;
        for (let j = 0; j < state.fighters.length; j += 1) {
          const f = state.fighters[j];
          if (!f.alive) continue;
          const dx = f.x - o.x;
          const dy = f.y - o.y;
          const d = Math.hypot(dx, dy);
          if (d <= blastR) {
            const nx = d > 0.001 ? dx / d : Math.cos(Math.random() * Math.PI * 2);
            const ny = d > 0.001 ? dy / d : Math.sin(Math.random() * Math.PI * 2);
            f.dashTimer = 0;
            f.stunTimer = 0.5;
            f.vx = nx * 460;
            f.vy = ny * 460;
          }
        }
        state.shockwaves.push({
          x: o.x,
          y: o.y,
          r: o.r,
          maxR: blastR + 24,
          color: "#ffd06b",
          life: 0.34,
          maxLife: 0.34,
        });
        spawnParticles(o.x, o.y, 18, "#ffd06b", 75, 220, 0.18, 0.4, 2.5, 5.5);
        spawnPopup(o.x, o.y - 26, "STUN!", "#ffd06b", 1.0);
        addShake(3.8);
        sound.clash();
        emitNetEvent("sfx", { name: "clash" });
        activeObstacles[i] = activeObstacles[activeObstacles.length - 1];
        activeObstacles.pop();
        continue;
      }

      o.life -= dt;
      if (o.life <= 0) {
        spawnParticles(o.x, o.y, 14, "#94a89c", 50, 155, 0.18, 0.38, 2.5, 5);
        activeObstacles[i] = activeObstacles[activeObstacles.length - 1];
        activeObstacles.pop();
      }
    }
    while (activeObstacles.length < MAX_DYNAMIC_OBSTACLES) {
      spawnDynamicObstacle(false);
    }
  }

  function setRandomMap(enabled) {
    state.randomMap = Boolean(enabled);
    renderMapPicker();
    if (netClient && netClient.mode === "host") broadcastLobbyState();
  }

  function setMap(mapName, keepRandom = false) {
    if (!keepRandom) state.randomMap = false;
    activeMap = MAP_ORDER.includes(mapName) ? mapName : "duckcourt";
    state.map = activeMap;
    activeLanterns = activeMap === "sushi" ? SUSHI_LANTERNS : LANTERNS;
    activeBounds = activeMap === "sushi" ? SUSHI_BOUNDS : ARENA;
    backdrop = createArenaBackdrop(activeMap, renderDpr);
    resetMapObstacles();
    for (let i = 0; i < state.leaves.length; i += 1) {
      if (activeMap === "duckcourt") {
        state.leaves[i].hue = i % 3 === 0 ? "#ffe28a" : i % 3 === 1 ? "#d4f0ec" : "#fff5d1";
      } else if (activeMap === "sakura") {
        state.leaves[i].hue = i % 3 === 0 ? "#ffc2d8" : i % 3 === 1 ? "#fff0f6" : "#f29bb9";
      } else if (activeMap === "ramen") {
        state.leaves[i].hue = i % 3 === 0 ? "#82cf67" : i % 3 === 1 ? "#ffd56b" : "#f79cb5";
      } else if (activeMap === "arcade") {
        state.leaves[i].hue = i % 3 === 0 ? "#42f5e6" : i % 3 === 1 ? "#ff4da6" : "#ffd93d";
      } else if (activeMap === "sumo") {
        state.leaves[i].hue = i % 2 === 0 ? "#f7edd6" : "#e3c072";
      } else if (activeMap === "bento") {
        state.leaves[i].hue = i % 3 === 0 ? "#f7cf54" : i % 3 === 1 ? "#95db6c" : "#f2ead8";
      } else if (activeMap === "bathhouse") {
        state.leaves[i].hue = i % 2 === 0 ? "#ffffff" : "#b8f2ff";
      } else if (activeMap === "garden") {
        state.leaves[i].hue = i % 2 === 0 ? "#e8ddc4" : "#96ad84";
      } else if (activeMap === "harbor") {
        state.leaves[i].hue = i % 2 === 0 ? "#dcebf2" : "#e3d1a3";
      } else if (activeMap === "eclipse") {
        state.leaves[i].hue = i % 2 === 0 ? "#ff6854" : "#d94646";
      } else if (activeMap === "abyss") {
        state.leaves[i].hue = i % 2 === 0 ? "#5eead4" : "#a78bfa";
      } else if (activeMap === "icepond") {
        state.leaves[i].hue = i % 2 === 0 ? "#ffffff" : "#cbe9fa";
      } else if (activeMap === "volcano") {
        state.leaves[i].hue = i % 2 === 0 ? "#ffd95e" : "#ff6b26";
      } else if (activeMap === "sushi") {
        state.leaves[i].hue = i % 3 === 0 ? "#7bd46c" : "#f79cab";
      } else if (activeMap === "bamboo") {
        state.leaves[i].hue = i % 3 === 0 ? "#e6e0a2" : "#7fd196";
      } else if (activeMap === "moonlit") {
        state.leaves[i].hue = i % 3 === 0 ? "#f29d5e" : "#8fb8e6";
      } else {
        state.leaves[i].hue = i % 5 < 3 ? "#b8442a" : "#cf7a2e";
      }
    }
    ui.mapButtons.forEach((btn) => {
      btn.textContent = MAP_LABELS[activeMap];
    });
    if (state.mode === "title" || state.mode === "gameover") {
      renderLobby();
    }
    renderMapPicker();
    if (netClient && netClient.mode === "host") broadcastLobbyState();
  }

  function drawMapThumbnail(thumbCanvas, mapName) {
    if (!thumbCanvas || !thumbCanvas.getContext) return;
    const tctx = thumbCanvas.getContext("2d");
    if (!tctx) return;
    const w = thumbCanvas.width || 160;
    const h = thumbCanvas.height || 100;

    if (mapName === "sanctuary" && sanctuaryImg && sanctuaryImg.complete && sanctuaryImg.naturalWidth > 0) {
      tctx.drawImage(sanctuaryImg, 0, 0, w, h);
      return;
    }
    if (mapName === "sushi" && sushiImg && sushiImg.complete && sushiImg.naturalWidth > 0) {
      tctx.drawImage(sushiImg, 0, 0, w, h);
      return;
    }
    if (mapName === "onsen" && onsenImg && onsenImg.complete && onsenImg.naturalWidth > 0) {
      tctx.drawImage(onsenImg, 0, 0, w, h);
      return;
    }

    let cached = mapThumbCache.get(mapName);
    if (!cached) {
      cached = createArenaBackdrop(mapName, 1);
      mapThumbCache.set(mapName, cached);
    }
    tctx.drawImage(cached, 0, 0, w, h);

    // stamp 2 dynamic pillars on preview thumbnail when obstacles are enabled
    if (mapHasObstacles()) {
      const sx = w / CANVAS_W;
      const sy = h / CANVAS_H;
      const previewPillars = [
        { x: ARENA.cx - 155, y: ARENA.cy - 60, r: 22 },
        { x: ARENA.cx + 155, y: ARENA.cy + 60, r: 22 },
      ];
      const pFill =
        mapName === "duckcourt"
          ? "#485a63"
          : mapName === "sakura"
          ? "#5c5361"
          : mapName === "ramen"
          ? "#fff5dc"
          : mapName === "arcade"
          ? "#22274f"
          : mapName === "sumo"
          ? "#d9b366"
          : mapName === "bento"
          ? "#e6c34e"
          : mapName === "bathhouse"
          ? "#d9a966"
          : mapName === "garden"
          ? "#6f7062"
          : mapName === "harbor"
          ? "#8c6e46"
          : mapName === "eclipse"
          ? "#3b171b"
          : mapName === "abyss"
          ? "#202847"
          : mapName === "icepond"
          ? "#d6eefc"
          : mapName === "volcano"
          ? "#291512"
          : mapName === "sushi"
          ? "#8ac462"
          : mapName === "moonlit"
          ? "#252c38"
          : mapName === "legacy"
          ? "#8f7b61"
          : "#314039";
      const pStroke =
        mapName === "duckcourt"
          ? "#ffe28a"
          : mapName === "sakura"
          ? "#ffb8d2"
          : mapName === "ramen"
          ? "#eb5e84"
          : mapName === "arcade"
          ? "#42f5e6"
          : mapName === "sumo"
          ? "#4f3214"
          : mapName === "bento"
          ? "#593b12"
          : mapName === "bathhouse"
          ? "#4d3214"
          : mapName === "garden"
          ? "#e3d9c0"
          : mapName === "harbor"
          ? "#e6d2a4"
          : mapName === "eclipse"
          ? "#ff785c"
          : mapName === "abyss"
          ? "#5eead4"
          : mapName === "icepond"
          ? "#3b6e8c"
          : mapName === "volcano"
          ? "#ff9f38"
          : mapName === "sushi"
          ? "#2d4f1e"
          : "#e8dc9e";
      for (let i = 0; i < previewPillars.length; i += 1) {
        const p = previewPillars[i];
        tctx.fillStyle = pFill;
        tctx.strokeStyle = pStroke;
        tctx.lineWidth = 1.4;
        tctx.beginPath();
        tctx.arc(p.x * sx, p.y * sy, p.r * sx, 0, Math.PI * 2);
        tctx.fill();
        tctx.stroke();
      }
    }
  }

  function drawRandomMapThumb(thumbCanvas) {
    if (!thumbCanvas || !thumbCanvas.getContext) return;
    const tctx = thumbCanvas.getContext("2d");
    if (!tctx) return;
    const w = thumbCanvas.width || 160;
    const h = thumbCanvas.height || 100;
    const g = tctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#2f2a33");
    g.addColorStop(1, "#1e1a1e");
    tctx.fillStyle = g;
    tctx.fillRect(0, 0, w, h);
    tctx.strokeStyle = "rgba(217, 155, 38, 0.35)";
    tctx.lineWidth = 2;
    tctx.strokeRect(4, 4, w - 8, h - 8);
    tctx.fillStyle = "#f2c65e";
    tctx.font = `800 ${Math.round(h * 0.56)}px "Segoe UI", system-ui, sans-serif`;
    tctx.textAlign = "center";
    tctx.textBaseline = "middle";
    tctx.fillText("?", w / 2, h / 2 + 2);
  }

  function renderMapPicker() {
    const isGuest = Boolean(netClient && netClient.mode === "guest");
    const disAttr = isGuest ? "disabled" : "";
    const idx = MAP_ORDER.indexOf(activeMap);
    const mapId = activeMap;
    const tag = state.randomMap
      ? "Rolls a new map on start"
      : mapHasObstacles()
      ? "2 Moving Pillars"
      : "Open Arena";
    const title = state.randomMap ? "Random" : `${MAP_NAMES[mapId]} · ${idx + 1}/${MAP_ORDER.length}`;
    const hostHint = isGuest ? '<span class="host-only-note">Host selects</span>' : "";
    const chevL = '<svg viewBox="0 0 10 16" aria-hidden="true"><polyline points="7.5,2 2.5,8 7.5,14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const chevR = '<svg viewBox="0 0 10 16" aria-hidden="true"><polyline points="2.5,2 7.5,8 2.5,14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const html = `<div class="map-carousel">
        <button type="button" class="map-nav-btn is-sm" data-map-step="-1" ${disAttr} aria-label="Previous map">${chevL}</button>
        <canvas class="map-thumb-sm" width="160" height="100" data-thumb-map="${state.randomMap ? "random" : mapId}" aria-hidden="true"></canvas>
        <button type="button" class="map-nav-btn is-sm" data-map-step="1" ${disAttr} aria-label="Next map">${chevR}</button>
      </div>
      <div class="map-meta is-inline">
        <span class="map-card-name">${title}</span>
        <span class="map-card-tag">${tag} ${hostHint}</span>
      </div>
      <button type="button" class="toggle-btn map-rand-btn ${state.randomMap ? "is-active" : ""}" data-map-random ${disAttr} aria-pressed="${String(state.randomMap)}">Random</button>`;

    [ui.titleMapPicker, ui.endMapPicker].forEach((container) => {
      if (!container) return;
      container.innerHTML = html;
      const thumbs = container.querySelectorAll ? container.querySelectorAll(".map-thumb-sm") : [];
      thumbs.forEach((cv) => {
        if (cv.dataset.thumbMap === "random") drawRandomMapThumb(cv);
        else drawMapThumbnail(cv, cv.dataset.thumbMap);
      });
      const navBtns = container.querySelectorAll ? container.querySelectorAll("[data-map-step]") : [];
      navBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (netClient && netClient.mode === "guest") return;
          sound.unlock();
          const step = Number(btn.dataset.mapStep) || 1;
          const nextIdx = (MAP_ORDER.indexOf(activeMap) + step + MAP_ORDER.length) % MAP_ORDER.length;
          setMap(MAP_ORDER[nextIdx], false);
        });
      });
      const randBtns = container.querySelectorAll ? container.querySelectorAll("[data-map-random]") : [];
      randBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (netClient && netClient.mode === "guest") return;
          sound.unlock();
          setRandomMap(!state.randomMap);
        });
      });
    });

    ui.obstacleButtons.forEach((btn) => {
      btn.disabled = isGuest;
    });
  }

  [sanctuaryImg, sushiImg, onsenImg].forEach((img) => {
    if (!img) return;
    img.addEventListener("load", () => {
      if (state.mode === "title" || state.mode === "gameover") {
        renderMapPicker();
      }
    });
  });

  function togglePause() {
    if (state.mode === "playing") {
      setMode("paused");
    } else if (state.mode === "paused") {
      setMode("playing");
      if (!state.practiceEnabled) {
        const wasInitialCountdown = state.countdownTimer > 0 && !state.countdownIsResume;
        state.countdownIsResume = !wasInitialCountdown;
        state.countdownTimer = 2.25;
        state.countdownLastDigit = 3;
        state.fightBannerTimer = 0;
        sound.countdownTick(false);
        emitNetEvent("sfx", { name: "countdownTick" });
      }
    }
  }

  function clearKeys() {
    SLOT_DEFS.forEach((slot) => {
      const inp = inputs[slot.id];
      inp.up = false;
      inp.down = false;
      inp.left = false;
      inp.right = false;
    });
  }

  // fx helpers
  function addShake(amount) {
    state.shakeMag = Math.min(14, Math.max(state.shakeMag, amount));
  }

  function spawnParticles(x, y, count, color, speedMin, speedMax, lifeMin, lifeMax, sizeMin, sizeMax) {
    const arr = state.particles;
    for (let i = 0; i < count; i += 1) {
      if (arr.length >= MAX_PARTICLES) return;
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const life = lifeMin + Math.random() * (lifeMax - lifeMin);
      arr.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life,
        maxLife: life,
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        color,
      });
    }
  }

  function spawnPopup(x, y, text, color, scale = 1) {
    state.popups.push({
      x,
      y,
      vy: -42,
      text,
      color,
      scale,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  function getNearestLivingOpponent(self) {
    let best = null;
    let bestDistSq = Infinity;
    const list = state.fighters;
    for (let i = 0; i < list.length; i += 1) {
      const f = list[i];
      if (!f.alive || f.id === self.id || areAllies(self, f)) continue;
      const dx = f.x - self.x;
      const dy = f.y - self.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = f;
      }
    }
    return best;
  }

  function performSlash(fighter, aimAngle = null) {
    if (!fighter.alive || fighter.slashCooldown > 0 || fighter.slashTimer > 0) return false;
    if (aimAngle !== null) {
      fighter.facing = aimAngle;
    }
    const isDashSlash = fighter.dashTimer > 0 || fighter.dashSlashGrace > 0;
    fighter.isDashSlash = isDashSlash;
    fighter.dashSlashGrace = 0;
    fighter.slashTimer = isDashSlash ? SLASH_DASH_DURATION : SLASH_DURATION;
    fighter.slashCooldown = SLASH_COOLDOWN * (fighter.slashBuffTimer > 0 ? BUFF_SLASH_CD_MULT : 1);
    fighter.slashAngle = fighter.facing;
    fighter.renderFacing = fighter.slashAngle;
    fighter.prevRenderFacing = fighter.slashAngle;
    fighter.slashDir = -fighter.slashDir;
    fighter.slashHitIds.clear();
    fighter.slashDeflectedIds.clear();
    fighter.vx += Math.cos(fighter.facing) * (isDashSlash ? 130 : 95);
    fighter.vy += Math.sin(fighter.facing) * (isDashSlash ? 130 : 95);
    if (isDashSlash) {
      spawnParticles(fighter.x, fighter.y, 6, "#ffe494", 60, 160, 0.14, 0.28, 2, 4);
    }
    sound.slash();
    emitNetEvent("sfx", { name: "slash" });
    return true;
  }

  function performDash(fighter, dx, dy) {
    if (!fighter.alive || fighter.dashCooldown > 0 || fighter.dashTimer > 0) return false;
    let len = Math.hypot(dx, dy);
    if (len < 0.05) {
      dx = Math.cos(fighter.facing);
      dy = Math.sin(fighter.facing);
      len = 1;
    }
    dx /= len;
    dy /= len;
    fighter.dashDx = dx;
    fighter.dashDy = dy;
    fighter.facing = Math.atan2(dy, dx);
    fighter.dashTimer = DASH_DURATION;
    fighter.dashCooldown = DASH_COOLDOWN * (fighter.dashBuffTimer > 0 ? BUFF_DASH_CD_MULT : 1);
    spawnParticles(fighter.x, fighter.y + 8, 7, "rgba(235,222,195,0.85)", 40, 125, 0.16, 0.3, 3, 6);
    sound.dash();
    emitNetEvent("sfx", { name: "dash" });
    return true;
  }

  function triggerWindWall(caster) {
    if (!caster.alive || caster.ultCharge < ULT_MAX_CHARGE || state.activeStorm) return false;
    caster.ultCharge = 0;

    const fx = Math.cos(caster.facing);
    const fy = Math.sin(caster.facing);
    const px = -fy;
    const py = fx;
    const halfLen = 96;
    const cx = clamp(caster.x + fx * 54, activeBounds.x + 24, activeBounds.right - 24);
    const cy = clamp(caster.y + fy * 54, activeBounds.y + 24, activeBounds.bottom - 24);

    state.windWalls.push({
      casterId: caster.id,
      x1: cx - px * halfLen,
      y1: cy - py * halfLen,
      x2: cx + px * halfLen,
      y2: cy + py * halfLen,
      cx,
      cy,
      nx: fx,
      ny: fy,
      color: caster.palette.trim,
      life: 4.0,
      maxLife: 4.0,
    });

    state.shockwaves.push({
      x: cx,
      y: cy,
      r: 12,
      maxR: 130,
      color: caster.palette.trim,
      life: 0.36,
      maxLife: 0.36,
    });
    spawnParticles(cx, cy, 18, "#e6f8ff", 70, 220, 0.2, 0.42, 2.5, 5);
    spawnPopup(caster.x, caster.y - 30, "THUNDER WALL!", caster.palette.trim, 1.15);
    state.hitstop = 0.045;
    addShake(5.5);
    sound.ultimate();
    emitNetEvent("sfx", { name: "ultimate" });
    return true;
  }

  function triggerHurricane(caster) {
    if (!caster.alive || caster.ultCharge < ULT_MAX_CHARGE || state.activeStorm) return false;
    caster.ultCharge = 0;
    caster.hurricaneTimer = 2.2;
    state.shockwaves.push({
      x: caster.x,
      y: caster.y,
      r: 18,
      maxR: 145,
      color: caster.palette.trim,
      life: 0.36,
      maxLife: 0.36,
    });
    spawnParticles(caster.x, caster.y, 20, "#fff2c2", 80, 250, 0.18, 0.4, 2.5, 5.5);
    spawnPopup(caster.x, caster.y - 30, "HURRICANE!", caster.palette.trim, 1.15);
    state.hitstop = 0.045;
    addShake(6.0);
    sound.ultimate();
    emitNetEvent("sfx", { name: "ultimate" });
    return true;
  }

  function triggerUltimate(caster) {
    if (caster.ultType === "wall") return triggerWindWall(caster);
    if (caster.ultType === "hurricane") return triggerHurricane(caster);
    return triggerBulletStorm(caster);
  }

  function triggerBulletStorm(caster) {
    if (!caster.alive || caster.ultCharge < ULT_MAX_CHARGE || state.activeStorm) return false;
    if (state.bullets.length === 0) return false;
    const rivals = state.fighters.filter((f) => f.alive && f.id !== caster.id && !areAllies(caster, f));
    if (rivals.length === 0) return false;

    caster.ultCharge = 0;

    // sort rivals by distance so distribution prioritizes nearest threats first
    rivals.sort((a, b) => {
      const da = (a.x - caster.x) ** 2 + (a.y - caster.y) ** 2;
      const db = (b.x - caster.x) ** 2 + (b.y - caster.y) ** 2;
      return da - db;
    });

    // lock every active bullet onto a rival during the dramatic wind-up
    const assignments = [];
    for (let i = 0; i < state.bullets.length; i += 1) {
      const b = state.bullets[i];
      const target = rivals[i % rivals.length];
      b.owner = caster.id;
      b.rally = Math.max(b.rally + 1, 2);
      if (b.rally > state.longestRally) state.longestRally = b.rally;
      b.flashTimer = STORM_CHARGE_DURATION;
      b.prevX = b.x;
      b.prevY = b.y;
      b.trail = [{ x: b.x, y: b.y }];
      assignments.push({ bulletId: b.id, targetId: target.id });
    }

    state.activeStorm = {
      casterId: caster.id,
      casterName: caster.name,
      color: caster.palette.trim,
      spark: caster.palette.spark,
      timer: STORM_CHARGE_DURATION,
      duration: STORM_CHARGE_DURATION,
      assignments,
      sparkTick: 0,
    };

    state.shockwaves.push({
      x: caster.x,
      y: caster.y,
      r: 18,
      maxR: 150,
      color: caster.palette.trim,
      life: 0.28,
      maxLife: 0.28,
    });
    spawnParticles(caster.x, caster.y, 18, "#ffe07d", 60, 180, 0.22, 0.45, 2.5, 5);
    addShake(4.5);
    sound.ultCharge();
    updateActiveRally();
    syncMeters();
    return true;
  }

  function launchActiveStorm() {
    const storm = state.activeStorm;
    if (!storm) return;
    const caster = state.fighterMap.get(storm.casterId);
    state.activeStorm = null;
    if (!caster) return;

    for (let i = 0; i < storm.assignments.length; i += 1) {
      const asgn = storm.assignments[i];
      const b = state.bullets.find((item) => item.id === asgn.bulletId);
      const target = state.fighterMap.get(asgn.targetId);
      if (!b || !target || !target.alive) continue;

      const angle = Math.atan2(target.y - b.y, target.x - b.x);
      const mult = (state.bulletSpeedMult || 1) * BASE_BULLET_SPEED_SCALE;
      const speed = Math.min(
        (REFLECT_MAX_SPEED + STORM_SPEED_BONUS) * mult,
        (REFLECT_BASE_SPEED + (b.rally - 1) * REFLECT_SPEED_STEP + STORM_SPEED_BONUS) * mult
      );
      b.vx = Math.cos(angle) * speed;
      b.vy = Math.sin(angle) * speed;
      b.speed = speed;
      b.prevX = b.x;
      b.prevY = b.y;
      b.flashTimer = 0.28;
      b.trail = [{ x: b.x, y: b.y }];

      state.lockLines.push({
        x1: b.x,
        y1: b.y,
        x2: target.x,
        y2: target.y,
        color: storm.color,
        life: 0.22,
        maxLife: 0.22,
      });
      spawnParticles(b.x, b.y, 12, storm.spark, 95, 260, 0.16, 0.34, 2.5, 5);
    }

    state.shockwaves.push({
      x: caster.x,
      y: caster.y,
      r: 20,
      maxR: 370,
      color: storm.color,
      life: 0.42,
      maxLife: 0.42,
    });
    spawnParticles(caster.x, caster.y, 26, "#ffe07d", 110, 340, 0.2, 0.46, 2.5, 6);
    state.hitstop = 0.055;
    state.stormFlash = 0.38;
    addShake(9.5);
    sound.ultimate();
    emitNetEvent("sfx", { name: "ultimate" });
  }

  function spawnPowerUp() {
    if (!state.powerUpsEnabled || state.powerUps.length >= POWERUP_MAX_ACTIVE) return;
    // try up to 10 spots away from walls and samurais
    let px = ARENA.cx;
    let py = ARENA.cy;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const cx = activeBounds.x + 64 + Math.random() * (activeBounds.right - activeBounds.x - 128);
      const cy = activeBounds.y + 64 + Math.random() * (activeBounds.bottom - activeBounds.y - 128);
      const nearFighter = state.fighters.some((f) => f.alive && Math.hypot(f.x - cx, f.y - cy) < 76);
      const nearOther = state.powerUps.some((p) => Math.hypot(p.x - cx, p.y - cy) < 90);
      const nearObs = activeObstacles.some((o) => Math.hypot(o.x - cx, o.y - cy) < o.r + POWERUP_RADIUS + 26);
      if (!nearFighter && !nearOther && !nearObs) {
        px = cx;
        py = cy;
        break;
      }
    }

    const type = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    state.powerUps.push({
      type,
      x: px,
      y: py,
      life: POWERUP_LIFETIME,
      maxLife: POWERUP_LIFETIME,
      phase: Math.random() * Math.PI * 2,
    });
    spawnParticles(px, py, 10, "#fff2c2", 40, 120, 0.18, 0.36, 2, 4.5);
  }

  function applyPowerUp(fighter, type) {
    if (type === "heart") {
      if (fighter.hearts >= state.maxHearts) return false;
      fighter.hearts = Math.min(state.maxHearts, fighter.hearts + 1);
      spawnParticles(fighter.x, fighter.y, 14, "#ff766b", 70, 210, 0.18, 0.4, 2.5, 5);
      spawnPopup(fighter.x, fighter.y - 26, "+1 ♥", "#ff766b", 1.18);
      syncHUD();
    } else if (type === "speed") {
      fighter.speedBuffTimer = BUFF_SPEED_DURATION;
      spawnParticles(fighter.x, fighter.y, 14, "#7cd4ff", 70, 210, 0.18, 0.4, 2.5, 5);
      spawnPopup(fighter.x, fighter.y - 26, "SPEED+", "#7cd4ff", 1.12);
    } else if (type === "dash") {
      fighter.dashBuffTimer = BUFF_DASH_DURATION;
      fighter.dashCooldown = 0;
      spawnParticles(fighter.x, fighter.y, 14, "#72e0a8", 70, 210, 0.18, 0.4, 2.5, 5);
      spawnPopup(fighter.x, fighter.y - 26, "DASH+", "#72e0a8", 1.12);
    } else if (type === "slash") {
      fighter.slashBuffTimer = BUFF_SLASH_DURATION;
      fighter.slashCooldown = 0;
      spawnParticles(fighter.x, fighter.y, 14, "#ffd45e", 70, 210, 0.18, 0.4, 2.5, 5);
      spawnPopup(fighter.x, fighter.y - 26, "SLASH+", "#ffd45e", 1.12);
    }
    sound.pickup(type);
    emitNetEvent("sfx", { name: "pickup", type });
    return true;
  }

  function updatePowerUps(dt) {
    if (!state.powerUpsEnabled) return;
    state.powerUpSpawnTimer -= dt;
    if (state.powerUpSpawnTimer <= 0 && state.powerUps.length < POWERUP_MAX_ACTIVE) {
      spawnPowerUp();
      state.powerUpSpawnTimer = 7.5 + Math.random() * 5.0;
    }

    const collectR = SAMURAI_RADIUS + POWERUP_RADIUS;
    const collectRSq = collectR * collectR;
    const pups = state.powerUps;

    for (let i = pups.length - 1; i >= 0; i -= 1) {
      const pu = pups[i];
      pu.life -= dt;
      pu.phase += dt * 4.2;
      if (pu.life <= 0) {
        pups[i] = pups[pups.length - 1];
        pups.pop();
        continue;
      }

      let taken = false;
      for (let j = 0; j < state.fighters.length; j += 1) {
        const f = state.fighters[j];
        if (!f.alive) continue;
        const dx = f.x - pu.x;
        const dy = f.y - pu.y;
        if (dx * dx + dy * dy <= collectRSq) {
          // heart does nothing if fighter already has full 3 hearts
          if (applyPowerUp(f, pu.type)) {
            pups[i] = pups[pups.length - 1];
            pups.pop();
            taken = true;
            break;
          }
        }
      }
      if (taken) continue;
    }
  }

  function scheduleBulletFromLantern() {
    const available = activeLanterns.filter(
      (l) => !state.telegraphs.some((t) => Math.abs(t.x - l.x) < 4 && Math.abs(t.y - l.y) < 4)
    );
    if (available.length === 0) return;
    const lantern = available[Math.floor(Math.random() * available.length)];

    const living = state.fighters.filter((f) => f.alive);
    let tx = ARENA.cx + (Math.random() - 0.5) * ARENA.w * 0.54;
    let ty = ARENA.cy + (Math.random() - 0.5) * ARENA.h * 0.54;

    if (living.length > 0 && Math.random() < 0.72) {
      const target = living[Math.floor(Math.random() * living.length)];
      tx = target.x + (Math.random() - 0.5) * 90;
      ty = target.y + (Math.random() - 0.5) * 90;
    }

    tx = clamp(tx, activeBounds.x + 56, activeBounds.right - 56);
    ty = clamp(ty, activeBounds.y + 56, activeBounds.bottom - 56);

    const angle = Math.atan2(ty - lantern.y, tx - lantern.x);
    const speed = (215 + Math.min(state.elapsed * 2.5, 95) + Math.random() * 55) * BASE_BULLET_SPEED_SCALE * state.bulletSpeedMult;

    state.telegraphs.push({
      x: lantern.x,
      y: lantern.y,
      spawnX: lantern.x + lantern.nx * 18,
      spawnY: lantern.y + lantern.ny * 18,
      angle,
      speed,
      timer: 0.72,
      duration: 0.72,
    });
    sound.charge();
  }

  function reflectBullet(bullet, deflector, explicitTarget = null, isManualSlash = true, extraSpeed = 0) {
    const target = explicitTarget || getNearestLivingOpponent(deflector);
    const prevOwner = bullet.owner;
    bullet.owner = deflector.id;
    bullet.rally = prevOwner === "none" ? 1 : bullet.rally + 1;
    bullet.flashTimer = 0.25;
    bullet.deflectCooldown = BULLET_DEFLECT_COOLDOWN;
    bullet.recentBounceTimer = BULLET_CLASH_WINDOW;
    deflector.slashDeflectedIds.add(bullet.id);

    state.totalDeflects += 1;
    const prevUlt = deflector.ultCharge;
    if (isManualSlash) {
      deflector.ultCharge = Math.min(ULT_MAX_CHARGE, prevUlt + 1);
    }
    const justReady = isManualSlash && prevUlt < ULT_MAX_CHARGE && deflector.ultCharge === ULT_MAX_CHARGE;
    if (bullet.rally > state.longestRally) {
      state.longestRally = bullet.rally;
    }

    let angle = deflector.slashAngle;
    let lockX = deflector.x + Math.cos(angle) * 260;
    let lockY = deflector.y + Math.sin(angle) * 260;
    if (target) {
      angle = Math.atan2(target.y - bullet.y, target.x - bullet.x);
      lockX = target.x;
      lockY = target.y;
    }

    // reward manual slashes aimed close to the outgoing shot angle toward the target
    let alignBonus = 0;
    let isCleanAngle = false;
    if (isManualSlash && target) {
      const alignDiff = Math.abs(normalizeAngle(deflector.slashAngle - angle));
      if (alignDiff <= 0.56) {
        // full sweet-spot bonus within ~32 deg of outgoing shot line
        alignBonus = 105;
        isCleanAngle = true;
      } else if (alignDiff <= 1.13) {
        // smooth taper from 32 deg to 65 deg
        alignBonus = Math.round(105 * (1 - (alignDiff - 0.56) / (1.13 - 0.56)));
      }
    }

    const dashBonus = deflector.isDashSlash ? DASH_SLASH_SPEED_BONUS : 0;
    const bonusCap = Math.max(isCleanAngle ? 90 : alignBonus * 0.6, extraSpeed > 0 ? extraSpeed : 0);
    const mult = (state.bulletSpeedMult || 1) * BASE_BULLET_SPEED_SCALE;
    const maxCap = (REFLECT_MAX_SPEED + (deflector.isDashSlash ? 40 : 0) + bonusCap) * mult;
    const speed = Math.min(
      maxCap,
      (REFLECT_BASE_SPEED + (bullet.rally - 1) * REFLECT_SPEED_STEP + dashBonus + alignBonus + extraSpeed) * mult
    );

    bullet.vx = Math.cos(angle) * speed;
    bullet.vy = Math.sin(angle) * speed;
    bullet.speed = speed;
    bullet.prevX = bullet.x;
    bullet.prevY = bullet.y;
    bullet.trail = [{ x: bullet.x, y: bullet.y }];

    state.lockLines.push({
      x1: bullet.x,
      y1: bullet.y,
      x2: lockX,
      y2: lockY,
      color: deflector.palette.trim,
      life: 0.16,
      maxLife: 0.16,
    });

    spawnParticles(bullet.x, bullet.y, 14 + bullet.rally * 2, deflector.palette.spark, 110, 320, 0.18, 0.36, 2.5, 5);
    spawnParticles(bullet.x, bullet.y, isCleanAngle ? 12 : 6, "#fff5cc", 140, 290, 0.1, 0.24, 2, isCleanAngle ? 4.5 : 3.5);
    spawnPopup(
      bullet.x,
      bullet.y - 18,
      justReady
        ? `ULT READY [${deflector.slot.ultKey}]!`
        : deflector.isDashSlash
        ? "DASH SLASH!"
        : isCleanAngle
        ? "CLEAN!"
        : bullet.rally > 1
        ? `RALLY x${bullet.rally}!`
        : "REFLECT!",
      justReady
        ? "#ffd866"
        : deflector.isDashSlash
        ? "#fff0a6"
        : isCleanAngle
        ? "#a8f5ff"
        : bullet.rally > 1
        ? "#ffd059"
        : deflector.palette.spark,
      justReady || deflector.isDashSlash ? 1.18 : bullet.rally > 1 ? 1.15 : 1.0
    );

    // keep normal deflects fluid and continuous; reserve freeze/heavy shake for high rallies & hits
    if (bullet.rally >= 4) {
      state.hitstop = 0.02;
      addShake(Math.min(4.0, 1.5 + bullet.rally * 0.4));
    } else {
      addShake(0.8 + bullet.rally * 0.25);
    }
    sound.deflect(bullet.rally);
    emitNetEvent("sfx", { name: "deflect", rally: bullet.rally });
    updateActiveRally();
  }

  function applyBulletHit(victim, bullet) {
    if (!victim.alive) return;
    victim.hearts = state.practiceEnabled
      ? Math.max(1, victim.hearts - 1)
      : Math.max(0, victim.hearts - 1);
    victim.invulnTimer = HIT_INVULN;
    victim.hitFlash = 0.22;

    const kLen = Math.hypot(bullet.vx, bullet.vy) || 1;
    let kx = bullet.vx / kLen;
    let ky = bullet.vy / kLen;
    // bias knockback gently toward arena center if victim is pinned near a wall or corner
    const wallPad = 95;
    if (
      victim.x < activeBounds.x + wallPad ||
      victim.x > activeBounds.right - wallPad ||
      victim.y < activeBounds.y + wallPad ||
      victim.y > activeBounds.bottom - wallPad
    ) {
      const cx = ARENA.cx - victim.x;
      const cy = ARENA.cy - victim.y;
      const cLen = Math.hypot(cx, cy) || 1;
      kx = kx * 0.25 + (cx / cLen) * 0.75;
      ky = ky * 0.25 + (cy / cLen) * 0.75;
      const nLen = Math.hypot(kx, ky) || 1;
      kx /= nLen;
      ky /= nLen;
    }
    victim.vx += kx * 290;
    victim.vy += ky * 290;
    // reset dash cooldown on non-lethal hit so players can escape traps cleanly
    if (victim.hearts > 0) {
      victim.dashCooldown = 0;
    }

    spawnParticles(victim.x, victim.y, 20, victim.palette.trim, 90, 280, 0.22, 0.48, 3, 6);
    spawnParticles(victim.x, victim.y, 10, "#fff2cf", 100, 230, 0.14, 0.28, 2, 4);

    if (victim.hearts <= 0) {
      victim.alive = false;
      state.koMarks.push({ x: victim.x, y: victim.y, color: victim.palette.haori });
      spawnParticles(victim.x, victim.y, 28, victim.palette.scarf, 80, 320, 0.3, 0.7, 3, 7);
      spawnPopup(victim.x, victim.y - 28, `${victim.name} KO!`, victim.palette.trim, 1.3);
      state.hitstop = 0.125;
      addShake(11);
    } else {
      spawnPopup(victim.x, victim.y - 26, "-1 ♥", "#ff6b5e", 1.2);
      state.hitstop = 0.085;
      addShake(8.5);
    }

    sound.hit();
    emitNetEvent("sfx", { name: "hit" });
    syncHUD();

    const living = state.fighters.filter((f) => f.alive);
    const livingTeams = state.teamsEnabled ? new Set(living.map((f) => f.team)) : null;
    const matchOver = state.teamsEnabled ? livingTeams.size <= 1 : living.length <= 1;
    if (matchOver) {
      let winner = null;
      let winnerTeam = null;
      if (state.teamsEnabled) {
        winnerTeam = livingTeams.size === 1 ? [...livingTeams][0] : null;
        if (winnerTeam) {
          state.fighters.forEach((f) => {
            if (f.team === winnerTeam) slotWins[f.id] += 1;
          });
          winner = living[0] || null;
        }
      } else {
        winner = living.length === 1 ? living[0] : null;
        if (winner) slotWins[winner.id] += 1;
      }
      // trigger dramatic camera-zoom disintegration finale before showing end overlay
      state.activeStorm = null;
      state.koShards = [];
      state.koFinale = {
        victimId: victim.id,
        victimName: victim.name,
        victimColor: victim.palette.haori,
        victimTrim: victim.palette.trim,
        victimScarf: victim.palette.scarf,
        victimHat: victim.palette.hat,
        winnerId: winner ? winner.id : null,
        winnerTeam,
        winnerName: winnerTeam ? `TEAM ${winnerTeam}` : winner ? winner.name : null,
        winnerLabel: winnerTeam ? null : winner ? winner.slot.label : null,
        winnerColor: winnerTeam ? (winnerTeam === "A" ? "#2468b8" : "#c2352d") : winner ? winner.palette.haori : "#ffe28a",
        winnerTrim: winner ? winner.palette.trim : "#ffe28a",
        x: victim.x,
        y: victim.y,
        facing: victim.renderFacing,
        angle: Math.atan2(bullet.vy, bullet.vx) || 0,
        timer: 2.8,
        duration: 2.8,
      };
      // spawn 60 slow-drifting ash, ember, and garment disintegration shards
      for (let s = 0; s < 60; s += 1) {
        const ox = (Math.random() - 0.5) * 28;
        const oy = (Math.random() - 0.5) * 30;
        const a = Math.random() * Math.PI * 2;
        const spd = 18 + Math.random() * 88;
        state.koShards.push({
          x: victim.x + ox,
          y: victim.y + oy,
          vx: Math.cos(a) * spd + (bullet.vx / kLen) * 32,
          vy: Math.sin(a) * spd - 18 - Math.random() * 34,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 4.2,
          size: 3 + Math.random() * 6.5,
          delay: Math.random() * 0.85,
          life: 1.45 + Math.random() * 1.15,
          maxLife: 2.1,
          color:
            s % 5 === 0
              ? "#fff5d1"
              : s % 3 === 0
              ? victim.palette.trim
              : s % 2 === 0
              ? victim.palette.haori
              : victim.palette.scarf,
        });
      }
      state.shockwaves = [];
      state.hitstop = 0;
      addShake(12);
      sound.koGong();
      emitNetEvent("sfx", { name: "koGong" });
      state.mode = "finishing";
      sound._syncBgMusic?.(false, true);
    }
  }

  function showGameOver(winner, winnerTeam = null) {
    resetGuestReady();
    setMode("gameover");
    renderLobby();
    if (netClient && netClient.mode === "host") broadcastLobbyState();
      if (state.teamsEnabled && winnerTeam) {
      ui.winnerBanner.textContent = `TEAM ${winnerTeam} WINS!`;
      if (ui.winnerBanner.style) {
        ui.winnerBanner.style.color = winnerTeam === "A" ? "#67b6f2" : "#ff7b6e";
      }
    } else if (winner) {
      ui.winnerBanner.textContent = `${winner.slot.label} · ${winner.name} WINS!`;
      // use bright trim color for strong contrast on dark mode end screen
      if (ui.winnerBanner.style) {
        ui.winnerBanner.style.color = winner.palette.trim || "#ffe28a";
      }
    } else {
      ui.winnerBanner.textContent = "DRAW!";
      if (ui.winnerBanner.style) ui.winnerBanner.style.color = "#f2e8d5";
    }
    ui.statDeflects.textContent = String(state.totalDeflects);
    ui.statRally.textContent = String(state.longestRally);
    ui.statTime.textContent = `${state.elapsed.toFixed(1)}s`;
    renderLobby();
    syncHUD();
  }

  function updateActiveRally() {
    let maxR = 0;
    for (let i = 0; i < state.bullets.length; i += 1) {
      if (state.bullets[i].rally > maxR) maxR = state.bullets[i].rally;
    }
    state.activeRally = maxR;
    if (lastActiveRally === maxR) return;
    lastActiveRally = maxR;
    if (maxR >= 2) {
      ui.rallyBadge.hidden = false;
      ui.rallyCount.textContent = String(maxR);
    } else {
      ui.rallyBadge.hidden = true;
    }
  }

  function syncHUD() {
    for (let i = 0; i < state.fighters.length; i += 1) {
      const f = state.fighters[i];
      const ref = hudRefs.get(f.id);
      if (!ref) continue;
      if ((ref.lastHearts !== f.hearts || ref.lastMaxHearts !== state.maxHearts) && ref.hearts) {
        ref.lastHearts = f.hearts;
        ref.lastMaxHearts = state.maxHearts;
        let html = "";
        for (let h = 0; h < state.maxHearts; h += 1) html += buildHeartSvg(h < f.hearts);
        ref.hearts.innerHTML = html;
      }
      if (ref.lastWins !== slotWins[f.id] && ref.wins) {
        ref.lastWins = slotWins[f.id];
        ref.wins.textContent = `${slotWins[f.id]}W`;
      }
      if (ref.lastAlive !== f.alive && ref.card) {
        ref.lastAlive = f.alive;
        ref.card.classList.toggle("is-ko", !f.alive);
      }
    }
  }

  function syncMeters() {
    for (let i = 0; i < state.fighters.length; i += 1) {
      const f = state.fighters[i];
      const ref = hudRefs.get(f.id);
      if (!ref) continue;
      const slashCdMax = SLASH_COOLDOWN * (f.slashBuffTimer > 0 ? BUFF_SLASH_CD_MULT : 1);
      const dashCdMax = DASH_COOLDOWN * (f.dashBuffTimer > 0 ? BUFF_DASH_CD_MULT : 1);
      const slashPct = f.alive ? clamp(1 - f.slashCooldown / slashCdMax, 0, 1) : 0;
      const dashPct = f.alive ? clamp(1 - f.dashCooldown / dashCdMax, 0, 1) : 0;
      const ultPct = f.alive ? clamp(f.ultCharge / ULT_MAX_CHARGE, 0, 1) : 0;

      if (ref.slash && Math.abs(slashPct - ref.lastSlash) > 0.005) {
        ref.lastSlash = slashPct;
        ref.slash.style.transform = `scaleX(${slashPct.toFixed(3)})`;
        ref.slash.style.opacity = slashPct >= 0.99 ? "1" : "0.5";
      }
      if (ref.dash && Math.abs(dashPct - ref.lastDash) > 0.005) {
        ref.lastDash = dashPct;
        ref.dash.style.transform = `scaleX(${dashPct.toFixed(3)})`;
        ref.dash.style.opacity = dashPct >= 0.99 ? "1" : "0.5";
      }
      if (ref.ult && Math.abs(ultPct - ref.lastUlt) > 0.005) {
        ref.lastUlt = ultPct;
        ref.ult.style.transform = `scaleX(${ultPct.toFixed(3)})`;
        ref.ult.style.opacity = ultPct >= 0.99 ? "1" : "0.65";
        if (ref.ultWrap && ref.ultWrap.classList) {
          ref.ultWrap.classList.toggle("is-ult-ready", ultPct >= 0.99 && f.alive);
        }
        if (ref.card && ref.card.classList) {
          ref.card.classList.toggle("is-ult-ready", ultPct >= 0.99 && f.alive);
        }
      }
      if (ref.buffs) {
        const key = `${f.speedBuffTimer > 0 ? "S" : ""}${f.dashBuffTimer > 0 ? "D" : ""}${f.slashBuffTimer > 0 ? "A" : ""}`;
        if (key !== ref.lastBuffKey) {
          ref.lastBuffKey = key;
          let html = "";
          if (f.speedBuffTimer > 0) html += '<span class="buff-chip is-speed">SPD</span>';
          if (f.dashBuffTimer > 0) html += '<span class="buff-chip is-dash">DSH</span>';
          if (f.slashBuffTimer > 0) html += '<span class="buff-chip is-slash">SLS</span>';
          ref.buffs.innerHTML = html;
        }
      }
    }
  }

  function updateHuman(f, dt) {
    const inp = inputs[f.id];
    if (f.stunTimer > 0) {
      inp.slashBuffer = 0;
      inp.dashBuffer = 0;
      inp.ultBuffer = 0;
      return;
    }
    let mx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    let my = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
    const mLen = Math.hypot(mx, my);
    if (mLen > 0) {
      mx /= mLen;
      my /= mLen;
    }

    if (inp.ultBuffer > 0) {
      inp.ultBuffer -= dt;
      if (triggerUltimate(f)) inp.ultBuffer = 0;
    }
    if (inp.dashBuffer > 0) {
      inp.dashBuffer -= dt;
      if (performDash(f, mx, my)) inp.dashBuffer = 0;
    }
    if (inp.slashBuffer > 0) {
      inp.slashBuffer -= dt;
      // allow aiming dash-slash independently of dash travel direction
      const aimAngle = mLen > 0 ? Math.atan2(my, mx) : null;
      if (performSlash(f, aimAngle)) inp.slashBuffer = 0;
    }

    // let players freely turn blade aim even mid-dash (dash path stays locked)
    if (mLen > 0 && f.slashTimer <= 0) {
      f.facing = Math.atan2(my, mx);
    }

    if (f.dashTimer <= 0) {
      const moveSpd = MOVE_SPEED * (f.speedBuffTimer > 0 ? BUFF_SPEED_MULT : 1);
      const targetVx = mx * moveSpd;
      const targetVy = my * moveSpd;
      const blend = 1 - Math.exp(-16 * dt);
      f.vx += (targetVx - f.vx) * blend;
      f.vy += (targetVy - f.vy) * blend;
    }
  }

  function updateAI(ai, dt) {
    if (ai.stunTimer > 0) return;
    const brain = ai.aiBrain;
    const cfg = DIFFICULTIES[state.difficulty];
    const rival = getNearestLivingOpponent(ai);

    brain.strafeFlipTimer -= dt;
    if (brain.strafeFlipTimer <= 0) {
      brain.strafeSign = -brain.strafeSign;
      brain.strafeFlipTimer = 1.1 + Math.random() * 1.6;
    }

    let nearestThreat = null;
    let nearestTime = Infinity;
    let nearestDist = Infinity;

    for (let i = 0; i < state.bullets.length; i += 1) {
      const b = state.bullets[i];
      if (b.owner === ai.id || areAllies(ai, state.fighterMap.get(b.owner))) continue;

      const rx = ai.x - b.x;
      const ry = ai.y - b.y;
      const spdSq = b.vx * b.vx + b.vy * b.vy;
      if (spdSq < 1) continue;
      const proj = (rx * b.vx + ry * b.vy) / spdSq;
      if (proj < -0.02 || proj > 0.72) continue;

      const cx = b.x + b.vx * Math.max(0, proj);
      const cy = b.y + b.vy * Math.max(0, proj);
      const perpDist = Math.hypot(ai.x - cx, ai.y - cy);
      const currDist = Math.hypot(rx, ry);

      if (perpDist < SLASH_RADIUS + 20) {
        if (proj < nearestTime || (Math.abs(proj - nearestTime) < 0.04 && currDist < nearestDist)) {
          nearestTime = proj;
          nearestDist = currDist;
          nearestThreat = { bullet: b, t: proj, dist: currDist, perpDist };
        }
      }
    }

    for (const id of brain.pendingDeflects.keys()) {
      if (!state.bullets.some((b) => b.id === id)) {
        brain.pendingDeflects.delete(id);
      }
    }

    if (nearestThreat) {
      const b = nearestThreat.bullet;
      const speed = Math.hypot(b.vx, b.vy);
      const deflectReach = SLASH_RADIUS + BULLET_RADIUS - 4;

      if (state.practiceEnabled) {
        // practice dummy only dodges incoming bullets — never slashes back
        if (
          nearestThreat.perpDist < SAMURAI_RADIUS + BULLET_RADIUS + 28 &&
          nearestThreat.t < 0.34 &&
          ai.dashCooldown <= 0 &&
          ai.dashTimer <= 0
        ) {
          const spd = Math.hypot(b.vx, b.vy) || 1;
          let px = -b.vy / spd;
          let py = b.vx / spd;
          if ((ai.x - b.x) * px + (ai.y - b.y) * py < 0) {
            px = -px;
            py = -py;
          }
          if (ai.x + px * 95 < activeBounds.x + 28 || ai.x + px * 95 > activeBounds.right - 28) px = -px;
          if (ai.y + py * 95 < activeBounds.y + 28 || ai.y + py * 95 > activeBounds.bottom - 28) py = -py;
          performDash(ai, px, py);
        }
      } else if (nearestThreat.dist <= deflectReach + speed * 0.06) {
        let decision = brain.pendingDeflects.get(b.id);
        if (!decision) {
          const willTry = Math.random() < cfg.deflectChance;
          decision = {
            willTry,
            delay: willTry ? cfg.reactionDelay * (0.4 + Math.random() * 0.7) : cfg.mistakeCooldown,
          };
          brain.pendingDeflects.set(b.id, decision);
        } else {
          decision.delay -= dt;
        }

        if (decision.willTry && decision.delay <= 0 && ai.slashCooldown <= 0 && ai.slashTimer <= 0) {
          ai.facing = Math.atan2(b.y - ai.y, b.x - ai.x);
          performSlash(ai);
          brain.pendingDeflects.delete(b.id);
        } else if (
          (!decision.willTry || ai.slashCooldown > 0.06) &&
          nearestThreat.perpDist < SAMURAI_RADIUS + BULLET_RADIUS + 18 &&
          nearestThreat.t < 0.22 &&
          ai.dashCooldown <= 0 &&
          ai.dashTimer <= 0 &&
          Math.random() < cfg.dashChance
        ) {
          const spd = Math.hypot(b.vx, b.vy) || 1;
          let px = -b.vy / spd;
          let py = b.vx / spd;
          if ((ai.x - b.x) * px + (ai.y - b.y) * py < 0) {
            px = -px;
            py = -py;
          }
          if (ai.x + px * 95 < activeBounds.x + 28 || ai.x + px * 95 > activeBounds.right - 28) px = -px;
          if (ai.y + py * 95 < activeBounds.y + 28 || ai.y + py * 95 > activeBounds.bottom - 28) py = -py;
          performDash(ai, px, py);
        }
      }
    }

    brain.decisionTimer -= dt;
    if (brain.decisionTimer <= 0) {
      brain.decisionTimer = cfg.decisionInterval * (0.8 + Math.random() * 0.4);
      let sx = 0;
      let sy = 0;

      if (nearestThreat && nearestThreat.perpDist < SAMURAI_RADIUS + BULLET_RADIUS + 26) {
        const b = nearestThreat.bullet;
        const spd = Math.hypot(b.vx, b.vy) || 1;
        let px = -b.vy / spd;
        let py = b.vx / spd;
        if ((ai.x - b.x) * px + (ai.y - b.y) * py < 0) {
          px = -px;
          py = -py;
        }
        sx += px * 1.15;
        sy += py * 1.15;
      } else {
        let targetNeutral = null;
        let bestScore = Infinity;
        for (let i = 0; i < state.bullets.length; i += 1) {
          const b = state.bullets[i];
          if (b.owner !== "none") continue;
          const d = Math.hypot(b.x - ai.x, b.y - ai.y);
          if (d < 290 && d < bestScore) {
            bestScore = d;
            targetNeutral = b;
          }
        }

        if (targetNeutral && !state.practiceEnabled && Math.random() < cfg.seekNeutral) {
          const leadX = targetNeutral.x + targetNeutral.vx * 0.14;
          const leadY = targetNeutral.y + targetNeutral.vy * 0.14;
          const d = Math.hypot(leadX - ai.x, leadY - ai.y) || 1;
          sx += ((leadX - ai.x) / d) * 0.95;
          sy += ((leadY - ai.y) / d) * 0.95;
        } else if (rival) {
          const dx = ai.x - rival.x;
          const dy = ai.y - rival.y;
          const d = Math.hypot(dx, dy) || 1;
          const ideal = 270;
          if (d < ideal - 60) {
            sx += (dx / d) * 0.85;
            sy += (dy / d) * 0.85;
          } else if (d > ideal + 90) {
            sx -= (dx / d) * 0.7;
            sy -= (dy / d) * 0.7;
          }
          sx += (-dy / d) * 0.55 * brain.strafeSign;
          sy += (dx / d) * 0.55 * brain.strafeSign;
        }
      }

      // gentle crowd repulsion for 3-4 player arenas
      for (let i = 0; i < state.fighters.length; i += 1) {
        const other = state.fighters[i];
        if (!other.alive || other.id === ai.id) continue;
        const dx = ai.x - other.x;
        const dy = ai.y - other.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 130) {
          const push = (130 - d) / 130;
          sx += (dx / d) * push * 0.85;
          sy += (dy / d) * push * 0.85;
        }
      }

      // gentle avoidance around active map stone pillars
      for (let oi = 0; oi < activeObstacles.length; oi += 1) {
        const obs = activeObstacles[oi];
        const dx = ai.x - obs.x;
        const dy = ai.y - obs.y;
        const d = Math.hypot(dx, dy) || 1;
        const avoidR = obs.r + SAMURAI_RADIUS + 42;
        if (d < avoidR) {
          const push = (avoidR - d) / avoidR;
          sx += (dx / d) * push * 1.45;
          sy += (dy / d) * push * 1.45;
        }
      }

      const wallMargin = 92;
      if (ai.x < activeBounds.x + wallMargin) sx += (activeBounds.x + wallMargin - ai.x) / wallMargin;
      if (ai.x > activeBounds.right - wallMargin) sx -= (ai.x - (activeBounds.right - wallMargin)) / wallMargin;
      if (ai.y < activeBounds.y + wallMargin) sy += (activeBounds.y + wallMargin - ai.y) / wallMargin;
      if (ai.y > activeBounds.bottom - wallMargin) sy -= (ai.y - (activeBounds.bottom - wallMargin)) / wallMargin;

      const mag = Math.hypot(sx, sy);
      if (mag > 0.12) {
        brain.moveX = (sx / mag) * cfg.moveScale;
        brain.moveY = (sy / mag) * cfg.moveScale;
      } else {
        brain.moveX = 0;
        brain.moveY = 0;
      }
    }

    // ai triggers equipped ultimate when charged and bullets are active (disabled in practice)
    if (!state.practiceEnabled && ai.ultCharge >= ULT_MAX_CHARGE && state.bullets.length >= 2 && rival) {
      triggerUltimate(ai);
    }

    if (ai.dashTimer <= 0) {
      const moveSpd = MOVE_SPEED * (ai.speedBuffTimer > 0 ? BUFF_SPEED_MULT : 1);
      const targetVx = brain.moveX * moveSpd;
      const targetVy = brain.moveY * moveSpd;
      const blend = 1 - Math.exp(-12 * dt);
      ai.vx += (targetVx - ai.vx) * blend;
      ai.vy += (targetVy - ai.vy) * blend;

      if (ai.slashTimer <= 0) {
        if (nearestThreat) {
          ai.facing = Math.atan2(nearestThreat.bullet.y - ai.y, nearestThreat.bullet.x - ai.x);
        } else if (rival) {
          ai.facing = Math.atan2(rival.y - ai.y, rival.x - ai.x);
        }
      }
    }
  }

  function updateFighterPhysics(f, dt) {
    f.prevX = f.x;
    f.prevY = f.y;
    f.prevRenderFacing = f.renderFacing;

    if (!f.alive) return;

    if (f.slashCooldown > 0) f.slashCooldown = Math.max(0, f.slashCooldown - dt);
    if (f.slashTimer > 0) {
      f.slashTimer = Math.max(0, f.slashTimer - dt);
      if (f.slashTimer === 0) f.isDashSlash = false;
    }
    if (f.dashCooldown > 0) f.dashCooldown = Math.max(0, f.dashCooldown - dt);
    if (f.dashTimer > 0) {
      f.dashSlashGrace = DASH_SLASH_GRACE;
    } else if (f.dashSlashGrace > 0) {
      f.dashSlashGrace = Math.max(0, f.dashSlashGrace - dt);
    }
    if (f.speedBuffTimer > 0) f.speedBuffTimer = Math.max(0, f.speedBuffTimer - dt);
    if (f.dashBuffTimer > 0) f.dashBuffTimer = Math.max(0, f.dashBuffTimer - dt);
    if (f.slashBuffTimer > 0) f.slashBuffTimer = Math.max(0, f.slashBuffTimer - dt);
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (state.practiceEnabled) {
      if (f.role === "human") f.ultCharge = ULT_MAX_CHARGE;
      if (f.invulnTimer <= 0 && f.hearts < state.maxHearts) {
        f.hearts = state.maxHearts;
        syncHUD();
      }
    }
    if (f.hurricaneTimer > 0) f.hurricaneTimer = Math.max(0, f.hurricaneTimer - dt);
    if (f.stunTimer > 0) {
      f.stunTimer = Math.max(0, f.stunTimer - dt);
      const stunDamp = Math.exp(-4.2 * dt);
      f.vx *= stunDamp;
      f.vy *= stunDamp;
    }
    if (f.hitFlash > 0) f.hitFlash = Math.max(0, f.hitFlash - dt);

    if (f.dashTimer > 0) {
      f.dashTimer = Math.max(0, f.dashTimer - dt);
      f.vx = f.dashDx * DASH_SPEED;
      f.vy = f.dashDy * DASH_SPEED;
      if (
        f.afterimages.length === 0 ||
        Math.hypot(
          f.x - f.afterimages[f.afterimages.length - 1].x,
          f.y - f.afterimages[f.afterimages.length - 1].y
        ) > 10
      ) {
        f.afterimages.push({ x: f.x, y: f.y, life: 0.19, maxLife: 0.19 });
      }
    }

    f.x += f.vx * dt;
    f.y += f.vy * dt;

    f.x = clamp(f.x, activeBounds.x + SAMURAI_RADIUS + 4, activeBounds.right - SAMURAI_RADIUS - 4);
    f.y = clamp(f.y, activeBounds.y + SAMURAI_RADIUS + 4, activeBounds.bottom - SAMURAI_RADIUS - 4);

    // slide smoothly around solid stone pillar obstacles (ignore telegraphing ones)
    for (let oi = 0; oi < activeObstacles.length; oi += 1) {
      const obs = activeObstacles[oi];
      if (obs.appearTimer > 0) continue;
      const dx = f.x - obs.x;
      const dy = f.y - obs.y;
      const minD = obs.r + SAMURAI_RADIUS;
      const dSq = dx * dx + dy * dy;
      if (dSq < minD * minD) {
        const d = Math.sqrt(dSq) || 0.001;
        f.x = obs.x + (dx / d) * minD;
        f.y = obs.y + (dy / d) * minD;
      }
    }

    if (f.slashTimer > 0) {
      f.renderFacing = f.slashAngle;
    } else {
      const angDiff = normalizeAngle(f.facing - f.renderFacing);
      const turnBlend = 1 - Math.exp(-32 * dt);
      f.renderFacing = normalizeAngle(f.renderFacing + angDiff * turnBlend);
    }

    const speed = Math.hypot(f.vx, f.vy);
    if (speed > 20) f.walkPhase += dt * (speed * 0.045);

    const sc = f.scarf;
    sc[0].x = f.x - Math.cos(f.renderFacing) * 6;
    sc[0].y = f.y - Math.sin(f.renderFacing) * 6;
    const t = state.elapsed;
    const swayBlend = 1 - Math.exp(-20 * dt);
    for (let i = 1; i < sc.length; i += 1) {
      const prev = sc[i - 1];
      const curr = sc[i];
      const targetX = prev.x - Math.cos(f.renderFacing) * 5.2 + Math.sin(t * 5.2 + i * 0.75) * (1.2 + i * 0.55);
      const targetY = prev.y - Math.sin(f.renderFacing) * 5.2 + Math.cos(t * 4.1 + i * 0.65) * (1.0 + i * 0.45);
      curr.x += (targetX - curr.x) * swayBlend;
      curr.y += (targetY - curr.y) * swayBlend;
    }

    const imgs = f.afterimages;
    for (let i = imgs.length - 1; i >= 0; i -= 1) {
      imgs[i].life -= dt;
      if (imgs[i].life <= 0) {
        imgs[i] = imgs[imgs.length - 1];
        imgs.pop();
      }
    }
  }

  function resolveSamuraiSeparationAndClash() {
    const list = state.fighters;
    const minDist = SAMURAI_RADIUS * 2;
    const activeCutoff = SLASH_DURATION - SLASH_ACTIVE_END;

    for (let i = 0; i < list.length; i += 1) {
      const a = list[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < list.length; j += 1) {
        const b = list[j];
        if (!b.alive) continue;

        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.001 && dist < minDist) {
          const push = (minDist - dist) * 0.5;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }

        const aActive = a.slashTimer > activeCutoff;
        const bActive = b.slashTimer > activeCutoff;
        const aHitsB = aActive && !a.slashHitIds.has(b.id) && isPointInSlash(b.x, b.y, a, SAMURAI_RADIUS - 4);
        const bHitsA = bActive && !b.slashHitIds.has(a.id) && isPointInSlash(a.x, a.y, b, SAMURAI_RADIUS - 4);

        if (aHitsB || bHitsA) {
          const mx = (a.x + b.x) * 0.5;
          const my = (a.y + b.y) * 0.5;
          const nx = dist > 0.001 ? dx / dist : 1;
          const ny = dist > 0.001 ? dy / dist : 0;

          if (aHitsB && bHitsA) {
            a.slashHitIds.add(b.id);
            b.slashHitIds.add(a.id);
            a.vx -= nx * 210;
            a.vy -= ny * 210;
            b.vx += nx * 210;
            b.vy += ny * 210;
            spawnParticles(mx, my, 12, "#ffe89e", 90, 250, 0.12, 0.26, 2, 4);
            spawnPopup(mx, my - 22, "CLASH", "#ffe89e", 0.92);
            addShake(2.0);
            sound.clash();
            emitNetEvent("sfx", { name: "clash" });
          } else if (aHitsB) {
            a.slashHitIds.add(b.id);
            b.vx += nx * 130;
            b.vy += ny * 130;
            spawnParticles(mx, my, 5, "#e6dfd0", 50, 140, 0.1, 0.2, 1.5, 3);
            sound.clash();
            emitNetEvent("sfx", { name: "clash" });
          } else {
            b.slashHitIds.add(a.id);
            a.vx -= nx * 130;
            a.vy -= ny * 130;
            spawnParticles(mx, my, 5, "#e6dfd0", 50, 140, 0.1, 0.2, 1.5, 3);
            sound.clash();
            emitNetEvent("sfx", { name: "clash" });
          }
        }
      }
    }
  }

  function burstBullet(bullet, f1, f2) {
    // explosive non-damaging resolution when two samurais clash on the same bullet
    const bx = bullet.x;
    const by = bullet.y;
    const dx = f2.x - f1.x;
    const dy = f2.y - f1.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    f1.vx -= nx * 285;
    f1.vy -= ny * 285;
    f2.vx += nx * 285;
    f2.vy += ny * 285;
    f1.slashDeflectedIds.add(bullet.id);
    f2.slashDeflectedIds.add(bullet.id);

    state.shockwaves.push({
      x: bx,
      y: by,
      r: 10,
      maxR: 135,
      color: "#ff9b42",
      life: 0.3,
      maxLife: 0.3,
    });
    spawnParticles(bx, by, 26, "#ffcb5c", 110, 340, 0.18, 0.45, 2.5, 6);
    spawnParticles(bx, by, 14, "#ff6842", 80, 260, 0.16, 0.38, 2.5, 5);
    spawnPopup(bx, by - 22, "BURST!", "#ffd066", 1.24);

    state.hitstop = 0.065;
    addShake(7.5);
    sound.burst();
    emitNetEvent("sfx", { name: "burst" });
  }

  function updateBullets(dt) {
    let neutralCount = state.telegraphs.length;
    for (let i = 0; i < state.bullets.length; i += 1) {
      if (state.bullets[i].owner === "none") neutralCount += 1;
    }
    const extraFighters = Math.max(0, state.fighters.length - 2);
    const desiredMax = Math.min(14, 2 + extraFighters + Math.floor(state.elapsed / 9));
    const volleyCount = state.elapsed >= 45 ? 3 : state.elapsed >= 20 ? 2 : 1;
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0 && neutralCount + state.telegraphs.length < desiredMax) {
      const slotsLeft = desiredMax - (neutralCount + state.telegraphs.length);
      const shots = Math.min(volleyCount, slotsLeft);
      for (let s = 0; s < shots; s += 1) {
        scheduleBulletFromLantern();
      }
      const baseInterval = Math.max(0.32, 1.75 - extraFighters * 0.18 - state.elapsed * 0.032);
      state.spawnTimer = baseInterval * (0.75 + Math.random() * 0.45);
    }

    for (let i = state.telegraphs.length - 1; i >= 0; i -= 1) {
      const t = state.telegraphs[i];
      t.timer -= dt;
      if (t.timer <= 0) {
        state.bullets.push({
          id: state.nextBulletId++,
          x: t.spawnX,
          y: t.spawnY,
          prevX: t.spawnX,
          prevY: t.spawnY,
          vx: Math.cos(t.angle) * t.speed,
          vy: Math.sin(t.angle) * t.speed,
          speed: t.speed,
          owner: "none",
          rally: 0,
          flashTimer: 0.12,
          deflectCooldown: 0,
          recentBounceTimer: 0,
          enteredArena: false,
          trail: [{ x: t.spawnX, y: t.spawnY }],
        });
        state.portFlashes.push({
          x: t.spawnX,
          y: t.spawnY,
          angle: t.angle,
          life: 0.24,
          maxLife: 0.24,
        });
        for (let sp = 0; sp < 7; sp += 1) {
          const spread = (Math.random() - 0.5) * 0.85;
          const spd = 75 + Math.random() * 145;
          state.particles.push({
            x: t.spawnX,
            y: t.spawnY,
            vx: Math.cos(t.angle + spread) * spd,
            vy: Math.sin(t.angle + spread) * spd,
            life: 0.14 + Math.random() * 0.14,
            maxLife: 0.28,
            size: 1.8 + Math.random() * 2.2,
            color: sp % 2 === 0 ? "#fff0b8" : "#f5ae42",
          });
        }
        sound.fire();
        emitNetEvent("sfx", { name: "fire" });
        state.telegraphs[i] = state.telegraphs[state.telegraphs.length - 1];
        state.telegraphs.pop();
      }
    }

    const fighters = state.fighters;
    const activeCutoff = SLASH_DURATION - SLASH_ACTIVE_END;
    const hitR = SAMURAI_RADIUS + BULLET_RADIUS - 3;
    const hitRSq = hitR * hitR;
    let removedAny = false;

    for (let i = state.bullets.length - 1; i >= 0; i -= 1) {
      const b = state.bullets[i];
      b.prevX = b.x;
      b.prevY = b.y;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.flashTimer > 0) b.flashTimer = Math.max(0, b.flashTimer - dt);
      if (b.deflectCooldown > 0) b.deflectCooldown = Math.max(0, b.deflectCooldown - dt);
      if (b.recentBounceTimer > 0) b.recentBounceTimer = Math.max(0, b.recentBounceTimer - dt);

      const lastPt = b.trail.length > 0 ? b.trail[b.trail.length - 1] : null;
      if (!lastPt) {
        b.trail.push({ x: b.x, y: b.y });
      } else {
        const tdx = b.x - lastPt.x;
        const tdy = b.y - lastPt.y;
        if (tdx * tdx + tdy * tdy >= TRAIL_STEP_SQ) {
          const maxTrail = b.owner === "none" ? TRAIL_CAP_NEUTRAL : TRAIL_CAP_REFLECTED;
          if (b.trail.length < maxTrail) {
            b.trail.push({ x: b.x, y: b.y });
          } else {
            const recycled = b.trail.shift();
            recycled.x = b.x;
            recycled.y = b.y;
            b.trail.push(recycled);
          }
        }
      }

      // wind wall barrier check: flips enemy/neutral bullets to caster & redirects at rivals
      if (b.deflectCooldown <= 0 && state.windWalls.length > 0) {
        let wallReflected = false;
        for (let wi = 0; wi < state.windWalls.length; wi += 1) {
          const w = state.windWalls[wi];
          const caster = state.fighterMap.get(w.casterId);
          if (!caster || b.owner === caster.id || areAllies(caster, state.fighterMap.get(b.owner))) continue;
          const dSq = distSqPointToSegment(b.x, b.y, w.x1, w.y1, w.x2, w.y2);
          if (dSq <= (BULLET_RADIUS + 14) * (BULLET_RADIUS + 14)) {
            const canSplit = !b.fromWindWallSplit && state.bullets.length < 16;
            reflectBullet(b, caster, null, false, 120);
            if (canSplit) {
              const baseAng = Math.atan2(b.vy, b.vx);
              const spd = Math.hypot(b.vx, b.vy);
              const spread = 0.22;
              b.vx = Math.cos(baseAng - spread) * spd;
              b.vy = Math.sin(baseAng - spread) * spd;
              b.fromWindWallSplit = true;
              const twin = {
                id: state.nextBulletId++,
                x: b.x,
                y: b.y,
                prevX: b.x,
                prevY: b.y,
                vx: Math.cos(baseAng + spread) * spd,
                vy: Math.sin(baseAng + spread) * spd,
                speed: spd,
                owner: caster.id,
                rally: b.rally,
                flashTimer: 0.25,
                deflectCooldown: BULLET_DEFLECT_COOLDOWN,
                recentBounceTimer: BULLET_CLASH_WINDOW,
                enteredArena: b.enteredArena,
                fromWindWallSplit: true,
                trail: [{ x: b.x, y: b.y }],
              };
              state.bullets.push(twin);
              spawnPopup(b.x, b.y - 26, "SPLIT x2!", "#a8f5ff", 1.0);
            }
            spawnParticles(b.x, b.y, canSplit ? 14 : 10, "#e6f8ff", 70, 220, 0.14, 0.3, 2, 4.5);
            wallReflected = true;
            break;
          }
        }
        if (wallReflected) continue;
      }

      // blade hurricane 360-degree auto-reflect aura check
      if (b.deflectCooldown <= 0) {
        let spun = false;
        for (let j = 0; j < fighters.length; j += 1) {
          const f = fighters[j];
          if (!f.alive || f.hurricaneTimer <= 0 || b.owner === f.id || areAllies(f, state.fighterMap.get(b.owner))) continue;
          const auraR = SLASH_RADIUS + 14 + BULLET_RADIUS;
          if (distSqPointToSegment(f.x, f.y, b.prevX, b.prevY, b.x, b.y) <= auraR * auraR) {
            reflectBullet(b, f, null, false, 120);
            spawnParticles(b.x, b.y, 8, "#fff2c2", 75, 220, 0.12, 0.26, 2, 4);
            spun = true;
            break;
          }
        }
        if (spun) continue;
      }

      // deflection pass first: per-swing tracking + short cooldown + explosive clash on simultaneous hits
      if (b.deflectCooldown <= 0) {
        const hitDeflectors = [];
        for (let j = 0; j < fighters.length; j += 1) {
          const f = fighters[j];
          // small 35ms grace window for remote webrtc guests (no visual bullet rewind)
          const fCutoff = f.isRemote ? Math.max(0, activeCutoff - 0.035) : activeCutoff;
          if (
            !f.alive ||
            b.owner === f.id ||
            f.slashTimer <= fCutoff ||
            f.slashDeflectedIds.has(b.id)
          ) {
            continue;
          }
          if (segmentHitsSlash(b.prevX, b.prevY, b.x, b.y, f, BULLET_RADIUS)) {
            hitDeflectors.push(f);
          }
        }

        if (hitDeflectors.length >= 2) {
          burstBullet(b, hitDeflectors[0], hitDeflectors[1]);
          state.bullets[i] = state.bullets[state.bullets.length - 1];
          state.bullets.pop();
          removedAny = true;
          continue;
        }
        if (hitDeflectors.length === 1) {
          const deflector = hitDeflectors[0];
          const prevFighter = state.fighterMap.get(b.owner);
          if (b.recentBounceTimer > 0 && prevFighter && prevFighter.alive && b.rally >= 2) {
            burstBullet(b, prevFighter, deflector);
            state.bullets[i] = state.bullets[state.bullets.length - 1];
            state.bullets.pop();
            removedAny = true;
            continue;
          }
          reflectBullet(b, deflector, null, true);
          continue;
        }
      }

      // swept bullet-vs-samurai damage check
      let hitDone = false;
      for (let j = 0; j < fighters.length; j += 1) {
        const f = fighters[j];
        if (!f.alive || b.owner === f.id || areAllies(f, state.fighterMap.get(b.owner)) || f.invulnTimer > 0 || f.dashTimer > 0) continue;
        if (distSqPointToSegment(f.x, f.y, b.prevX, b.prevY, b.x, b.y) <= hitRSq) {
          applyBulletHit(f, b);
          state.bullets[i] = state.bullets[state.bullets.length - 1];
          state.bullets.pop();
          hitDone = true;
          removedAny = true;
          break;
        }
      }
      if (hitDone || state.mode !== "playing") continue;

      // stone pillar ricochet (up to 2 bounces, then shatter cleanly)
      if (activeObstacles.length > 0) {
        let shattered = false;
        for (let oi = 0; oi < activeObstacles.length; oi += 1) {
          const obs = activeObstacles[oi];
          if (obs.appearTimer > 0) continue;
          const minR = obs.r + BULLET_RADIUS;
          if (distSqPointToSegment(obs.x, obs.y, b.prevX, b.prevY, b.x, b.y) <= minR * minR) {
            const dx = b.x - obs.x;
            const dy = b.y - obs.y;
            const d = Math.hypot(dx, dy) || 1;
            const nx = dx / d;
            const ny = dy / d;
            b.wallBounces = (b.wallBounces || 0) + 1;
            if (b.wallBounces > 2) {
              spawnParticles(obs.x + nx * obs.r, obs.y + ny * obs.r, 10, "#d4e8c8", 60, 190, 0.14, 0.3, 2, 4.5);
              sound.clash();
              emitNetEvent("sfx", { name: "clash" });
              state.bullets[i] = state.bullets[state.bullets.length - 1];
              state.bullets.pop();
              removedAny = true;
              shattered = true;
              break;
            }
            const dot = b.vx * nx + b.vy * ny;
            if (dot < 0) {
              b.vx -= 2 * dot * nx;
              b.vy -= 2 * dot * ny;
            }
            b.x = obs.x + nx * (minR + 2);
            b.y = obs.y + ny * (minR + 2);
            b.prevX = b.x;
            b.prevY = b.y;
            b.trail = [{ x: b.x, y: b.y }];
            b.flashTimer = 0.14;
            spawnParticles(obs.x + nx * obs.r, obs.y + ny * obs.r, 7, "#e8f2d8", 55, 165, 0.12, 0.24, 2, 3.8);
            sound.clash();
            emitNetEvent("sfx", { name: "clash" });
            break;
          }
        }
        if (shattered) continue;
      }

      // remove bullets strictly at the active map wall boundary once they have entered
      if (
        !b.enteredArena &&
        b.x >= activeBounds.x &&
        b.x <= activeBounds.right &&
        b.y >= activeBounds.y &&
        b.y <= activeBounds.bottom
      ) {
        b.enteredArena = true;
      }
      const wallMargin = 4;
      const exitedPlay =
        b.enteredArena &&
        (b.x < activeBounds.x - wallMargin ||
          b.x > activeBounds.right + wallMargin ||
          b.y < activeBounds.y - wallMargin ||
          b.y > activeBounds.bottom + wallMargin);
      const exitedCanvas =
        b.x < -30 || b.x > CANVAS_W + 30 || b.y < -30 || b.y > CANVAS_H + 30;
      if (exitedPlay || exitedCanvas) {
        const ownerFighter = state.fighterMap.get(b.owner);
        spawnParticles(
          clamp(b.x, activeBounds.x, activeBounds.right),
          clamp(b.y, activeBounds.y, activeBounds.bottom),
          ownerFighter ? 8 : 4,
          ownerFighter ? ownerFighter.palette.trim : "#d9a54c",
          50,
          150,
          0.12,
          0.26,
          2,
          4
        );
        state.bullets[i] = state.bullets[state.bullets.length - 1];
        state.bullets.pop();
        removedAny = true;
      }
    }

    if (removedAny) updateActiveRally();
  }

  function updateEffects(dt) {
    const damp = Math.exp(-5.0 * dt);

    const parts = state.particles;
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        parts[i] = parts[parts.length - 1];
        parts.pop();
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= damp;
      p.vy *= damp;
    }

    const pops = state.popups;
    for (let i = pops.length - 1; i >= 0; i -= 1) {
      const pop = pops[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        pops[i] = pops[pops.length - 1];
        pops.pop();
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= damp;
    }

    const lines = state.lockLines;
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      lines[i].life -= dt;
      if (lines[i].life <= 0) {
        lines[i] = lines[lines.length - 1];
        lines.pop();
      }
    }

    const waves = state.shockwaves;
    for (let i = waves.length - 1; i >= 0; i -= 1) {
      const w = waves[i];
      w.life -= dt;
      if (w.life <= 0) {
        waves[i] = waves[waves.length - 1];
        waves.pop();
        continue;
      }
      const prog = 1 - w.life / w.maxLife;
      const ease = 1 - (1 - prog) * (1 - prog);
      w.r = 18 + (w.maxR - 18) * ease;
    }

    if (state.stormFlash > 0) {
      state.stormFlash = Math.max(0, state.stormFlash - dt * 1.9);
    }

    const flashes = state.portFlashes;
    for (let i = flashes.length - 1; i >= 0; i -= 1) {
      flashes[i].life -= dt;
      if (flashes[i].life <= 0) {
        flashes[i] = flashes[flashes.length - 1];
        flashes.pop();
      }
    }

    if (state.shakeMag > 0.08) {
      const wt = state.elapsed * 78;
      state.shakeX = Math.sin(wt * 1.13) * state.shakeMag;
      state.shakeY = Math.cos(wt * 0.91) * state.shakeMag * 0.85;
      state.shakeMag *= Math.exp(-15 * dt);
    } else {
      state.shakeMag = 0;
      state.shakeX = 0;
      state.shakeY = 0;
    }

    const t = state.elapsed;
    for (let i = state.windWalls.length - 1; i >= 0; i -= 1) {
      const w = state.windWalls[i];
      w.life -= dt;
      if (w.life <= 0) {
        state.windWalls[i] = state.windWalls[state.windWalls.length - 1];
        state.windWalls.pop();
      }
    }
    for (let i = 0; i < state.leaves.length; i += 1) {
      const lf = state.leaves[i];
      lf.x += (lf.vx + Math.sin(t + i) * 8) * dt;
      lf.y += lf.vy * dt;
      lf.rot += lf.vrot * dt;
      if (lf.x > CANVAS_W + 20) lf.x = -20;
      if (lf.y > CANVAS_H + 20) lf.y = -20;
    }
  }

  function step(dt) {
    // run particles, shockwaves, shake, and leaves in dreamy 0.24x slow-mo during final KO
    const fxDt = state.mode === "finishing" ? dt * 0.24 : dt;
    updateEffects(fxDt);

    if (state.mode !== "playing") {
      if (state.mode === "finishing" && state.koFinale) {
        const fin = state.koFinale;
        fin.timer -= dt;
        // float disintegration shards outward & upward in dreamy slow motion
        const damp = Math.exp(-0.95 * dt);
        for (let i = state.koShards.length - 1; i >= 0; i -= 1) {
          const sh = state.koShards[i];
          if (sh.delay > 0) {
            sh.delay -= dt;
            continue;
          }
          sh.life -= dt;
          if (sh.life <= 0) {
            state.koShards[i] = state.koShards[state.koShards.length - 1];
            state.koShards.pop();
            continue;
          }
          sh.x += sh.vx * dt * 0.52;
          sh.y += sh.vy * dt * 0.52;
          sh.vx *= damp;
          sh.vy -= 18 * dt;
          sh.rot += sh.vrot * dt * 0.55;
        }
        // subtle slow-mo drift for ambient world
        state.elapsed += dt * 0.18;
        if (fin.timer <= 0) {
          const winner = fin.winnerId ? state.fighterMap.get(fin.winnerId) : null;
          const winnerTeam = fin.winnerTeam || null;
          state.koFinale = null;
          state.koShards = [];
          sound.victory();
          emitNetEvent("sfx", { name: "victory" });
          showGameOver(winner, winnerTeam);
        }
        return;
      }
      if (state.mode === "title") {
        state.elapsed += dt;
        for (let i = 0; i < state.fighters.length; i += 1) {
          updateFighterPhysics(state.fighters[i], dt * 0.5);
        }
      }
      return;
    }

    // advance dramatic super-flash wind-up while keeping arena paused cleanly
    if (state.activeStorm) {
      const storm = state.activeStorm;
      storm.timer -= dt;
      storm.sparkTick -= dt;
      const caster = state.fighterMap.get(storm.casterId);
      if (caster && storm.sparkTick <= 0 && state.particles.length < MAX_PARTICLES) {
        storm.sparkTick = 0.04;
        const ang = Math.random() * Math.PI * 2;
        const dist = 85 + Math.random() * 45;
        state.particles.push({
          x: caster.x + Math.cos(ang) * dist,
          y: caster.y + Math.sin(ang) * dist,
          vx: -Math.cos(ang) * 260,
          vy: -Math.sin(ang) * 260,
          life: 0.26,
          maxLife: 0.26,
          size: 3 + Math.random() * 2.5,
          color: Math.random() > 0.4 ? "#ffd866" : storm.spark,
        });
      }
      if (storm.timer <= 0) {
        launchActiveStorm();
      }
      return;
    }

    if (state.hitstop > 0) {
      state.hitstop -= dt;
      return;
    }

    // match-start 3..2..1..FIGHT! countdown (skipped in practice mode)
    if (state.countdownTimer > 0) {
      state.countdownTimer = Math.max(0, state.countdownTimer - dt);
      const digit = Math.ceil(state.countdownTimer / 0.75);
      if (digit > 0 && digit < state.countdownLastDigit) {
        state.countdownLastDigit = digit;
        sound.countdownTick(false);
        emitNetEvent("sfx", { name: "countdownTick" });
      }
      if (state.countdownTimer === 0) {
        state.countdownLastDigit = 0;
        state.fightBannerTimer = 0.65;
        if (!state.countdownIsResume) spawnOpeningVolley();
        state.countdownIsResume = false;
        sound.roundStart();
        emitNetEvent("sfx", { name: "roundStart" });
      }
      return;
    }
    if (state.fightBannerTimer > 0) {
      state.fightBannerTimer = Math.max(0, state.fightBannerTimer - dt);
    }

    state.elapsed += dt;
    for (let i = 0; i < state.fighters.length; i += 1) {
      const f = state.fighters[i];
      if (!f.alive) continue;
      if (f.role === "human") updateHuman(f, dt);
      else updateAI(f, dt);
    }
    for (let i = 0; i < state.fighters.length; i += 1) {
      updateFighterPhysics(state.fighters[i], dt);
    }
    resolveSamuraiSeparationAndClash();
    updateBullets(dt);
    updatePowerUps(dt);
    updateObstacles(dt);
  }

  // rendering
  function drawKoMarks() {
    const marks = state.koMarks;
    for (let i = 0; i < marks.length; i += 1) {
      const m = marks[i];
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = m.color;
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(m.x, m.y, 16, 0, Math.PI * 2);
      ctx.moveTo(m.x - 8, m.y - 8);
      ctx.lineTo(m.x + 8, m.y + 8);
      ctx.moveTo(m.x + 8, m.y - 8);
      ctx.lineTo(m.x - 8, m.y + 8);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPowerUps() {
    const pups = state.powerUps;
    if (pups.length === 0) return;
    for (let i = 0; i < pups.length; i += 1) {
      const pu = pups[i];
      const expiring = pu.life < 2.6 && Math.floor(pu.life * 9) % 2 === 0;
      const lifeRatio = clamp(pu.life / Math.max(0.1, pu.maxLife || POWERUP_LIFETIME), 0, 1);
      const bob = Math.sin(pu.phase * 1.15) * 3.8;
      const pulse = 1 + Math.sin(pu.phase * 2.2) * 0.06;
      const glowMeta =
        pu.type === "heart"
          ? { rgb: "255, 68, 60", a: 0.42 }
          : pu.type === "speed"
          ? { rgb: "48, 232, 130", a: 0.42 }
          : pu.type === "dash"
          ? { rgb: "46, 162, 255", a: 0.44 }
          : { rgb: "255, 200, 48", a: 0.44 };
      const glowColor = `rgba(${glowMeta.rgb}, ${glowMeta.a})`;
      const glowFade = `rgba(${glowMeta.rgb}, 0)`;

      ctx.save();
      if (expiring) ctx.globalAlpha = 0.42;

      // arcade ground shadow + shrinking lifetime ring on the floor
      ctx.fillStyle = "rgba(18, 12, 10, 0.3)";
      ctx.beginPath();
      ctx.ellipse(pu.x, pu.y + 16, 12 - bob * 0.35, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = glowColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(pu.x, pu.y + 16, 10 + 9 * lifeRatio, 3.8 + 3.2 * lifeRatio, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.translate(pu.x, pu.y + bob);

      // soft bright arcade bloom fading to same hue alpha 0 (no grey halo on light floors)
      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 25);
      aura.addColorStop(0, glowColor);
      aura.addColorStop(1, glowFade);
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 25, 0, Math.PI * 2);
      ctx.fill();

      ctx.scale(pulse, pulse);
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      if (pu.type === "heart") {
        // chunky glossy arcade heart with thick ink outline
        const heartPath = () => {
          ctx.beginPath();
          ctx.moveTo(0, 11.5);
          ctx.bezierCurveTo(-15.5, 1.5, -15, -12, -5.8, -11);
          ctx.bezierCurveTo(-1.8, -10.5, 0, -6.5, 0, -6.5);
          ctx.bezierCurveTo(0, -6.5, 1.8, -10.5, 5.8, -11);
          ctx.bezierCurveTo(15, -12, 15.5, 1.5, 0, 11.5);
          ctx.closePath();
        };
        const hg = ctx.createLinearGradient(0, -11, 0, 12);
        hg.addColorStop(0, "#ff7870");
        hg.addColorStop(0.45, "#f02c26");
        hg.addColorStop(1, "#a8120e");
        ctx.strokeStyle = "#2b0908";
        ctx.lineWidth = 4.6;
        heartPath();
        ctx.stroke();
        ctx.fillStyle = hg;
        heartPath();
        ctx.fill();
        // crisp arcade white shine
        ctx.fillStyle = "rgba(255, 250, 245, 0.88)";
        ctx.beginPath();
        ctx.ellipse(-5.5, -5.2, 3.3, 1.9, -0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-8.2, -1.8, 1.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (pu.type === "speed") {
        // bold arcade emerald lightning bolt
        const boltPath = () => {
          ctx.beginPath();
          ctx.moveTo(4.2, -13);
          ctx.lineTo(-9.5, 1.8);
          ctx.lineTo(-1.2, 1.8);
          ctx.lineTo(-4.8, 13);
          ctx.lineTo(9.8, -2.2);
          ctx.lineTo(1.2, -2.2);
          ctx.closePath();
        };
        const sg = ctx.createLinearGradient(-6, -13, 6, 13);
        sg.addColorStop(0, "#b8ffd4");
        sg.addColorStop(0.45, "#2ce07b");
        sg.addColorStop(1, "#0f9448");
        ctx.strokeStyle = "#0a2a18";
        ctx.lineWidth = 4.6;
        boltPath();
        ctx.stroke();
        ctx.fillStyle = sg;
        boltPath();
        ctx.fill();
        // inner white lightning core highlight
        ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(1.8, -8.5);
        ctx.lineTo(-4.8, -0.4);
        ctx.stroke();
      } else if (pu.type === "dash") {
        // bold mana-blue chunky arcade double-arrow
        const drawChev = (ox) => {
          ctx.beginPath();
          ctx.moveTo(ox - 5.5, -9.5);
          ctx.lineTo(ox + 1.5, -9.5);
          ctx.lineTo(ox + 9, 0);
          ctx.lineTo(ox + 1.5, 9.5);
          ctx.lineTo(ox - 5.5, 9.5);
          ctx.lineTo(ox + 2, 0);
          ctx.closePath();
        };
        const dg = ctx.createLinearGradient(-10, -9, 12, 9);
        dg.addColorStop(0, "#a8e3ff");
        dg.addColorStop(0.45, "#2b9eff");
        dg.addColorStop(1, "#0f5cb8");
        ctx.strokeStyle = "#081f38";
        ctx.lineWidth = 4.4;
        drawChev(-5.5);
        ctx.stroke();
        drawChev(4.5);
        ctx.stroke();
        ctx.fillStyle = dg;
        drawChev(-5.5);
        ctx.fill();
        ctx.fillStyle = "#b8ecff";
        drawChev(4.5);
        ctx.fill();
      } else {
        // chunky arcade katana sword with tsuba crossguard + tip glint
        ctx.save();
        ctx.rotate(Math.PI / 4);

        // sword outline silhouette (blade -> tsuba -> wrapped handle)
        const bladePath = () => {
          ctx.beginPath();
          ctx.moveTo(0, -15.5);
          ctx.lineTo(3.4, -9.5);
          ctx.lineTo(3.1, 3.2);
          ctx.lineTo(-3.1, 3.2);
          ctx.lineTo(-2.7, -10.2);
          ctx.closePath();
        };

        // hilt
        ctx.strokeStyle = "#261608";
        ctx.lineWidth = 7.4;
        ctx.beginPath();
        ctx.moveTo(0, 4.2);
        ctx.lineTo(0, 12.2);
        ctx.stroke();
        ctx.strokeStyle = "#b5362c";
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(0, 4.2);
        ctx.lineTo(0, 12.0);
        ctx.stroke();
        // handle wrap diamonds
        ctx.strokeStyle = "#2b1614";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-2, 6.2); ctx.lineTo(2, 8.2);
        ctx.moveTo(-2, 9.2); ctx.lineTo(2, 11.2);
        ctx.stroke();

        // gold pommel cap
        ctx.fillStyle = "#f2b838";
        ctx.strokeStyle = "#261608";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-2.6, 11.4, 5.2, 2.8, 1);
        ctx.fill();
        ctx.stroke();

        // steel katana blade with bright cutting edge
        ctx.strokeStyle = "#1d1a1a";
        ctx.lineWidth = 4.0;
        bladePath();
        ctx.stroke();
        const bg = ctx.createLinearGradient(-3, 0, 3.5, 0);
        bg.addColorStop(0, "#aebac4");
        bg.addColorStop(0.5, "#eef6fb");
        bg.addColorStop(1, "#ffffff");
        ctx.fillStyle = bg;
        bladePath();
        ctx.fill();

        // bold gold tsuba crossguard
        ctx.fillStyle = "#ffc436";
        ctx.strokeStyle = "#261608";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(-7.2, 2.0, 14.4, 3.8, 1.8);
        ctx.fill();
        ctx.stroke();

        ctx.restore();

        // gleaming golden 4-point sparkle near blade tip
        ctx.fillStyle = "#fff6b3";
        ctx.strokeStyle = "#a66408";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(10.5, -14.8);
        ctx.lineTo(11.9, -11.4);
        ctx.lineTo(15.2, -10);
        ctx.lineTo(11.9, -8.6);
        ctx.lineTo(10.5, -5.2);
        ctx.lineTo(9.1, -8.6);
        ctx.lineTo(5.8, -10);
        ctx.lineTo(9.1, -11.4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  function drawShockwaves() {
    const waves = state.shockwaves;
    if (waves.length === 0) return;
    for (let i = 0; i < waves.length; i += 1) {
      const w = waves[i];
      const alpha = clamp(w.life / w.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha * 0.72;
      ctx.strokeStyle = "#ffd866";
      ctx.lineWidth = 8 * alpha + 2;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = w.color;
      ctx.lineWidth = 3 * alpha + 1;
      ctx.beginPath();
      ctx.arc(w.x, w.y, Math.max(2, w.r - 12), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawLeaves() {
    ctx.save();
    state.leaves.forEach((lf) => {
      const inCourt =
        lf.x > activeBounds.x && lf.x < activeBounds.right && lf.y > activeBounds.y && lf.y < activeBounds.bottom;
      ctx.globalAlpha = inCourt ? 0.12 : 0.42;
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      ctx.fillStyle = lf.hue;
      ctx.beginPath();
      ctx.ellipse(0, 0, lf.size, lf.size * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });
    ctx.restore();
  }

  function drawTelegraphs() {
    // post-shot directional muzzle flash and recoil arc
    for (let i = 0; i < state.portFlashes.length; i += 1) {
      const pf = state.portFlashes[i];
      const prog = 1 - pf.life / pf.maxLife;
      const alpha = Math.max(0, pf.life / pf.maxLife);
      ctx.save();
      ctx.translate(pf.x, pf.y);
      ctx.rotate(pf.angle);

      ctx.globalAlpha = alpha * 0.72;
      ctx.fillStyle = "#fff2c2";
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(14 + prog * 18, 0);
      ctx.lineTo(0, 4);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#ffc452";
      ctx.lineWidth = 2.4 * alpha;
      ctx.beginPath();
      ctx.arc(2, 0, 7 + prog * 18, -0.95, 0.95);
      ctx.stroke();
      ctx.restore();
    }

    state.telegraphs.forEach((t) => {
      const progress = clamp(1 - t.timer / t.duration, 0, 1);
      const beamLen = 58 + progress * 48;
      const halfSpread = 12 * (1 - progress * 0.68);
      ctx.save();

      // tapered warning beam narrowing into firing line
      ctx.save();
      ctx.translate(t.spawnX ?? t.x, t.spawnY ?? t.y);
      ctx.rotate(t.angle);
      const beamGrad = ctx.createLinearGradient(0, 0, beamLen, 0);
      beamGrad.addColorStop(0, `rgba(255, 206, 88, ${0.32 + progress * 0.42})`);
      beamGrad.addColorStop(1, "rgba(255, 162, 52, 0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, -2.2);
      ctx.lineTo(beamLen, -halfSpread);
      ctx.lineTo(beamLen, halfSpread);
      ctx.lineTo(0, 2.2);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 232, 164, ${0.26 + progress * 0.58})`;
      // shaft stops cleanly at arrowhead base
      const tipX = beamLen * 0.92;
      const headLen = 11;
      const headW = 5.5;
      ctx.lineWidth = 1.4 + progress * 1.3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.max(2, tipX - headLen + 2.5), 0);
      ctx.stroke();

      // crisp directional arrowhead anchored at the line tip
      ctx.fillStyle = `rgba(255, 240, 192, ${0.48 + progress * 0.5})`;
      ctx.beginPath();
      ctx.moveTo(tipX, 0);
      ctx.lineTo(tipX - headLen, -headW);
      ctx.lineTo(tipX - headLen + 3, 0);
      ctx.lineTo(tipX - headLen, headW);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // bright nozzle charge core + tightening focus ring
      const glowR = 7 + progress * 11;
      const muzzleGlow = ctx.createRadialGradient(t.x, t.y, 1, t.x, t.y, glowR * 1.5);
      muzzleGlow.addColorStop(0, `rgba(255, 248, 210, ${0.55 + progress * 0.42})`);
      muzzleGlow.addColorStop(0.45, `rgba(255, 186, 66, ${0.34 + progress * 0.36})`);
      muzzleGlow.addColorStop(1, "rgba(255, 140, 32, 0)");
      ctx.fillStyle = muzzleGlow;
      ctx.beginPath();
      ctx.arc(t.x, t.y, glowR * 1.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 242, 196, ${0.48 + progress * 0.5})`;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(t.x, t.y, Math.max(4, 17 * (1 - progress * 0.66)), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawLockLines() {
    state.lockLines.forEach((ln) => {
      const alpha = ln.life / ln.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha * 0.55;
      ctx.strokeStyle = ln.color;
      ctx.lineWidth = 3 * alpha;
      ctx.beginPath();
      ctx.moveTo(ln.x1, ln.y1);
      ctx.lineTo(ln.x2, ln.y2);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawBullets(alpha = 1) {
    const TWO_PI = Math.PI * 2;
    const bullets = state.bullets;
    ctx.lineCap = "round";
    for (let bi = 0; bi < bullets.length; bi += 1) {
      const b = bullets[bi];
      const bx = b.prevX + (b.x - b.prevX) * alpha;
      const by = b.prevY + (b.y - b.prevY) * alpha;
      const ownerFighter = state.fighterMap.get(b.owner);
      const pal = ownerFighter ? ownerFighter.palette : null;
      const trail = b.trail;

      const tLen = trail.length;
      if (tLen > 0) {
        const mid = Math.floor(tLen * 0.45);
        if (tLen > 1 && mid > 0) {
          ctx.strokeStyle = pal ? pal.trailDim : "rgba(217, 132, 36, 0.22)";
          ctx.lineWidth = pal ? 5 : 3;
          ctx.beginPath();
          ctx.moveTo(trail[0].x, trail[0].y);
          for (let i = 1; i <= mid; i += 1) ctx.lineTo(trail[i].x, trail[i].y);
          ctx.stroke();
        }
        ctx.strokeStyle = pal ? pal.trailBright : "rgba(217, 132, 36, 0.48)";
        ctx.lineWidth = pal ? 8 + Math.min(b.rally, 4) : 5;
        ctx.beginPath();
        ctx.moveTo(trail[mid].x, trail[mid].y);
        for (let i = mid + 1; i < tLen; i += 1) ctx.lineTo(trail[i].x, trail[i].y);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }

      ctx.fillStyle = "rgba(35, 25, 18, 0.25)";
      ctx.beginPath();
      ctx.ellipse(bx + 2, by + 8, BULLET_RADIUS * 0.9, BULLET_RADIUS * 0.48, 0, 0, TWO_PI);
      ctx.fill();

      ctx.fillStyle = pal ? pal.glow : "rgba(248, 182, 62, 0.44)";
      ctx.beginPath();
      ctx.arc(bx, by, BULLET_RADIUS + (pal ? 7 : 6), 0, TWO_PI);
      ctx.fill();

      ctx.fillStyle = b.flashTimer > 0 ? "#fffdf0" : pal ? pal.core : activeMap === "moonlit" || activeMap === "bamboo" || activeMap === "sanctuary" || activeMap === "eclipse" || activeMap === "abyss" || activeMap === "arcade" || activeMap === "bento" ? "#453226" : "#2a201b";
      ctx.strokeStyle = pal ? pal.stroke : activeMap === "moonlit" || activeMap === "bamboo" || activeMap === "sanctuary" || activeMap === "eclipse" || activeMap === "abyss" || activeMap === "arcade" || activeMap === "bento" ? "#ffc452" : "#e8a538";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(bx, by, BULLET_RADIUS, 0, TWO_PI);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pal ? pal.dot : "#ffd56b";
      ctx.beginPath();
      ctx.arc(bx - 1.5, by - 1.5, 3, 0, TWO_PI);
      ctx.fill();
    }
  }

  function drawSamurai(f, alpha = 1) {
    if (!f.alive) return;
    const fx = f.prevX + (f.x - f.prevX) * alpha;
    const fy = f.prevY + (f.y - f.prevY) * alpha;
    const angDiff = normalizeAngle(f.renderFacing - f.prevRenderFacing);
    const drawFacing = f.prevRenderFacing + angDiff * alpha;

    const imgs = f.afterimages;
    for (let i = 0; i < imgs.length; i += 1) {
      const img = imgs[i];
      ctx.globalAlpha = (img.life / img.maxLife) * 0.3;
      ctx.fillStyle = f.palette.trim;
      ctx.beginPath();
      ctx.arc(img.x, img.y, SAMURAI_RADIUS, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    const blinking = f.invulnTimer > 0 && Math.floor(f.invulnTimer * 18) % 2 === 0;
    const isDashing = f.dashTimer > 0;

    ctx.save();
    if (blinking) ctx.globalAlpha = 0.45;
    else if (isDashing) ctx.globalAlpha = 0.72;

    ctx.fillStyle = "rgba(35, 24, 16, 0.28)";
    ctx.beginPath();
    ctx.ellipse(fx + 2, fy + 12, SAMURAI_RADIUS * 1.05, SAMURAI_RADIUS * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // clear team ring underneath samurai in Teams mode
    if (state.teamsEnabled) {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = f.team === "A" ? "#3b9eff" : "#ff5e52";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(fx, fy + 8, SAMURAI_RADIUS * 1.28, SAMURAI_RADIUS * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // radial invulnerability countdown shield ring so i-frame duration reads clearly
    if (f.invulnTimer > 0) {
      const frac = clamp(f.invulnTimer / HIT_INVULN, 0, 1);
      ctx.save();
      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = "#fff4d4";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(fx, fy, SAMURAI_RADIUS + 11, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
      ctx.stroke();
      ctx.restore();
    }

    // subtle floating YOU tag above local player's samurai during online play
    if (netClient && netClient.mode !== "offline" && netClient.mySlotId === f.id) {
      ctx.save();
      ctx.font = '900 9px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const ty = fy - (f.stunTimer > 0 ? 35 : 27);
      ctx.fillStyle = "rgba(36, 104, 184, 0.9)";
      ctx.beginPath();
      ctx.fillRect(fx - 13, ty - 6, 26, 12);
      ctx.fillStyle = "#fffdf7";
      ctx.fillText("YOU", fx, ty + 0.5);
      ctx.restore();
    }

    // crisp spinning gold stun stars when knocked back by anti-camp pillar burst
    if (f.stunTimer > 0) {
      ctx.save();
      for (let s = 0; s < 3; s += 1) {
        const a = state.elapsed * 9.5 + (s * Math.PI * 2) / 3;
        const sx = fx + Math.cos(a) * 14;
        const sy = fy - 24 + Math.sin(a) * 4.5;
        ctx.fillStyle = "#ffe066";
        ctx.strokeStyle = "#2e1a08";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // spinning 360-degree Blade Hurricane deflect aura
    if (f.hurricaneTimer > 0) {
      const spin = state.elapsed * 18;
      const auraR = SLASH_RADIUS + 10;
      ctx.save();
      ctx.globalAlpha = clamp(f.hurricaneTimer / 0.45, 0.25, 0.92);
      for (let k = 0; k < 2; k += 1) {
        const a0 = spin + k * Math.PI;
        ctx.strokeStyle = f.palette.slashEdge;
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(fx, fy, auraR, a0, a0 + Math.PI * 0.62);
        ctx.stroke();
        ctx.strokeStyle = "#fff8dc";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(fx, fy, auraR + 1, a0 + 0.08, a0 + Math.PI * 0.56);
        ctx.stroke();
      }
      ctx.restore();
    }

    // subtle non-distracting golden flame wisps when ultimate is ready
    if (f.ultCharge >= ULT_MAX_CHARGE) {
      const t = state.elapsed;
      ctx.save();
      // soft warm ground glow under feet
      const g = ctx.createRadialGradient(fx, fy + 4, 4, fx, fy + 4, SAMURAI_RADIUS + 16);
      g.addColorStop(0, "rgba(255, 208, 72, 0.28)");
      g.addColorStop(1, "rgba(255, 160, 32, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx, fy + 4, SAMURAI_RADIUS + 16, 0, Math.PI * 2);
      ctx.fill();

      // 5 small smooth rising ember tongues orbiting gently around the character
      for (let k = 0; k < 5; k += 1) {
        const phase = (t * 1.9 + k * 0.2) % 1;
        const baseAng = (k * Math.PI * 2) / 5 + t * 1.2;
        const rx = fx + Math.cos(baseAng) * (SAMURAI_RADIUS + 4);
        const ry = fy + 6 + Math.sin(baseAng) * 7 - phase * 18;
        const sz = (1 - phase) * 4.8 + 1.2;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.65;
        ctx.fillStyle = phase < 0.45 ? "#ffd866" : "#ff8f32";
        ctx.beginPath();
        ctx.ellipse(rx, ry, sz * 0.62, sz, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // active power-up subtle ring cue
    if (f.speedBuffTimer > 0 || f.dashBuffTimer > 0 || f.slashBuffTimer > 0) {
      const buffColor =
        f.slashBuffTimer > 0 ? "#ffd45e" : f.speedBuffTimer > 0 ? "#7cd4ff" : "#72e0a8";
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = buffColor;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(fx, fy, SAMURAI_RADIUS + 4, state.elapsed * 3, state.elapsed * 3 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.strokeStyle = f.palette.scarf;
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(f.scarf[0].x, f.scarf[0].y);
    for (let i = 1; i < f.scarf.length; i += 1) {
      ctx.lineTo(f.scarf[i].x, f.scarf[i].y);
    }
    ctx.stroke();

    ctx.save();
    ctx.translate(fx, fy);
    const bob = Math.sin(f.walkPhase) * 1.6;
    ctx.translate(0, bob);
    ctx.rotate(drawFacing);

    ctx.fillStyle = f.hitFlash > 0 ? "#fff3ea" : f.palette.haori;
    ctx.strokeStyle = "#1c1512";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 14, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = f.palette.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-1, 0, 12, -1.05, 1.05);
    ctx.stroke();

    const swingDur = getSlashDuration(f);
    const swingT = f.slashTimer > 0 ? 1 - f.slashTimer / swingDur : 0;
    const easeT = 1 - (1 - swingT) * (1 - swingT) * (1 - swingT);
    const katanaAngle = f.slashTimer > 0 ? f.slashDir * (-1.15 + easeT * 2.3) : 0.72 * f.slashDir;
    ctx.save();
    ctx.rotate(katanaAngle);
    ctx.strokeStyle = "#261d17";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(14, 0);
    ctx.stroke();
    ctx.fillStyle = "#d9a238";
    ctx.fillRect(13, -4, 3, 8);
    ctx.strokeStyle = "#edf2f5";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(44, 0);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = f.hitFlash > 0 ? "#fff5e8" : f.palette.hat;
    ctx.strokeStyle = f.palette.hatRim;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle =
      f.styleId === "azure" || f.styleId === "jade" || f.styleId === "sakura" || f.styleId === "ivory"
        ? "rgba(65, 50, 30, 0.32)"
        : "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.stroke();
    }

    // clean front triangle facing pointer
    ctx.fillStyle = f.palette.crest;
    ctx.beginPath();
    ctx.moveTo(11, -6);
    ctx.lineTo(17, 0);
    ctx.lineTo(11, 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#2b1d15";
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // small p1/p2/p3/p4 overhead badge when 3+ fighters are active
    if (state.fighters.length >= 3) {
      ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#1c1410";
      const label = f.role === "ai" ? "AI" : f.id.toUpperCase();
      ctx.strokeText(label, fx, fy - 24);
      ctx.fillStyle = f.palette.core;
      ctx.fillText(label, fx, fy - 24);
    }

    if (f.slashTimer > 0) {
      const progress = 1 - f.slashTimer / getSlashDuration(f);
      const alphaArc = progress < 0.72 ? 1 - progress * 0.25 : (1 - progress) / 0.28;
      const slashR = getSlashRadius(f);
      const halfArc = getSlashHalfArc(f);
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(f.slashAngle);
      ctx.globalAlpha = clamp(alphaArc, 0, 1);

      const start = -halfArc;
      const end = halfArc;
      ctx.strokeStyle = f.isDashSlash ? "#f0a92b" : f.palette.slashEdge;
      ctx.lineWidth = (f.isDashSlash ? 19 : 16) * (1 - progress * 0.45);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, slashR - 12, start, end);
      ctx.stroke();

      ctx.strokeStyle = f.isDashSlash ? "#fff7d1" : f.palette.slashCore;
      ctx.lineWidth = (f.isDashSlash ? 8 : 6) * (1 - progress * 0.35);
      ctx.beginPath();
      ctx.arc(0, 0, slashR - 9, start + 0.08, end - 0.08);
      ctx.stroke();

      ctx.strokeStyle = f.isDashSlash ? "rgba(255,232,140,0.72)" : "rgba(255,255,255,0.4)";
      ctx.lineWidth = f.isDashSlash ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, slashR, start + 0.14, end - 0.14);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawParticles() {
    const parts = state.particles;
    if (parts.length === 0) return;
    const TWO_PI = Math.PI * 2;
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + alpha * 0.6), 0, TWO_PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups() {
    const pops = state.popups;
    if (pops.length === 0) return;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#1c1410";
    let lastFont = "";
    for (let i = 0; i < pops.length; i += 1) {
      const pop = pops[i];
      ctx.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
      const font = `800 ${Math.round(16 * pop.scale)}px "Segoe UI", system-ui, sans-serif`;
      if (font !== lastFont) {
        ctx.font = font;
        lastFont = font;
      }
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawActiveStormOverlay() {
    const storm = state.activeStorm;
    if (!storm) return;
    const caster = state.fighterMap.get(storm.casterId);
    if (!caster) return;
    const progress = clamp(1 - storm.timer / storm.duration, 0, 1);

    ctx.save();

    // dramatic dark super-freeze veil
    const veilIn = Math.min(1, progress * 7);
    const veilOut = progress > 0.9 ? 1 - (progress - 0.9) * 3 : 1;
    ctx.fillStyle = `rgba(12, 9, 8, ${(0.72 * veilIn * veilOut).toFixed(3)})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // rotating anime speed-lines radiating from caster
    ctx.save();
    ctx.translate(caster.x, caster.y);
    ctx.rotate(progress * 0.75);
    const rayCount = 24;
    for (let i = 0; i < rayCount; i += 1) {
      const a = (i / rayCount) * Math.PI * 2;
      const inner = 72 + ((i * 29) % 44) - progress * 24;
      const outer = 680;
      const alpha = (i % 2 === 0 ? 0.16 : 0.08) * veilIn;
      ctx.strokeStyle = i % 3 === 0 ? `rgba(255, 224, 125, ${alpha.toFixed(3)})` : `rgba(255, 250, 236, ${alpha.toFixed(3)})`;
      ctx.lineWidth = i % 2 === 0 ? 3.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
      ctx.stroke();
    }
    ctx.restore();

    // glowing vertical pillar and radial spotlight centered on caster
    const pillarW = 78 * (0.6 + 0.4 * Math.sin(progress * Math.PI));
    const pillar = ctx.createLinearGradient(caster.x - pillarW, 0, caster.x + pillarW, 0);
    pillar.addColorStop(0, "rgba(255, 216, 102, 0)");
    pillar.addColorStop(0.5, `rgba(255, 234, 156, ${(0.3 * veilIn).toFixed(3)})`);
    pillar.addColorStop(1, "rgba(255, 216, 102, 0)");
    ctx.fillStyle = pillar;
    ctx.fillRect(caster.x - pillarW, 0, pillarW * 2, CANVAS_H);

    const spotR = 135 + Math.sin(progress * Math.PI) * 38;
    const spot = ctx.createRadialGradient(caster.x, caster.y, 14, caster.x, caster.y, spotR);
    spot.addColorStop(0, "rgba(255, 240, 178, 0.56)");
    spot.addColorStop(0.5, "rgba(255, 198, 72, 0.2)");
    spot.addColorStop(1, "rgba(255, 190, 72, 0)");
    ctx.fillStyle = spot;
    ctx.beginPath();
    ctx.arc(caster.x, caster.y, spotR, 0, Math.PI * 2);
    ctx.fill();

    // counter-rotating golden seal rings + contracting ignition ring
    ctx.save();
    ctx.translate(caster.x, caster.y);
    ctx.strokeStyle = "#ffd866";
    ctx.lineWidth = 3 + progress * 4.5;
    const ringR = 175 * (1 - progress * 0.84) + 14;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = storm.color;
    ctx.lineWidth = 3.2;
    ctx.setLineDash([18, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 56 + (1 - progress) * 28, progress * 7, progress * 7 + Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 246, 204, 0.85)";
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 38 + (1 - progress) * 18, -progress * 10, -progress * 10 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // sequential laser lock-ons from every claimed bullet to its target rival
    const lockedTargets = new Set();
    ctx.lineCap = "round";
    for (let i = 0; i < storm.assignments.length; i += 1) {
      const asgn = storm.assignments[i];
      const b = state.bullets.find((item) => item.id === asgn.bulletId);
      const target = state.fighterMap.get(asgn.targetId);
      if (!b || !target || !target.alive) continue;
      lockedTargets.add(target);

      const lockDelay = Math.min(0.45, i * 0.08);
      const lockProg = clamp((progress - lockDelay) / 0.25, 0, 1);
      const jitter = (1 - progress * 0.4) * 3.0;
      const jx = Math.sin(progress * 110 + i * 2.1) * jitter;
      const jy = Math.cos(progress * 96 + i * 1.7) * jitter;

      if (lockProg > 0) {
        const tx = b.x + (target.x - b.x) * lockProg;
        const ty = b.y + (target.y - b.y) * lockProg;
        ctx.globalAlpha = 0.4 + progress * 0.52;
        ctx.strokeStyle = storm.color;
        ctx.lineWidth = 3 + progress * 2.5;
        ctx.setLineDash([12, 7]);
        ctx.beginPath();
        ctx.moveTo(b.x + jx, b.y + jy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // blazing white-gold halo around claimed bullet
      ctx.globalAlpha = 0.95;
      ctx.strokeStyle = "#fff2a8";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(b.x + jx, b.y + jy, BULLET_RADIUS + 10 + Math.sin(progress * 32) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // spinning diamond target reticle around every locked rival
    lockedTargets.forEach((target) => {
      ctx.save();
      ctx.translate(target.x, target.y);
      ctx.rotate(progress * 4.2 + Math.PI * 0.25);
      const sz = 30 - Math.sin(progress * Math.PI) * 5;
      ctx.globalAlpha = clamp(progress * 2.5, 0, 0.9);
      ctx.strokeStyle = "#ff5f4f";
      ctx.lineWidth = 2.8;
      ctx.strokeRect(-sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
    });

    // fighting-game cut-in ribbon drawn separately above fighters
    ctx.restore();
  }

  function drawActiveStormBanner() {
    const storm = state.activeStorm;
    if (!storm) return;
    const progress = clamp(1 - storm.timer / storm.duration, 0, 1);
    const slideIn = 1 - Math.pow(1 - Math.min(1, progress / 0.16), 3);
    const slideOut = progress > 0.88 ? Math.pow((progress - 0.88) / 0.12, 2) : 0;
    const ribbonX = (slideIn - 1) * 420 + slideOut * 560;
    const ribbonY = ARENA.y + 66;
    const ribbonW = CANVAS_W + 40;
    const ribbonH = 66;

    ctx.save();
    ctx.translate(ribbonX, ribbonY);
    ctx.transform(1, 0, -0.18, 1, 0, 0);

    ctx.fillStyle = "rgba(18, 12, 10, 0.92)";
    ctx.fillRect(-20, -ribbonH * 0.5, ribbonW, ribbonH);
    ctx.fillStyle = storm.color;
    ctx.fillRect(-20, -ribbonH * 0.5, ribbonW, 5);
    ctx.fillRect(-20, ribbonH * 0.5 - 5, ribbonW, 5);

    ctx.fillStyle = "#ffd866";
    ctx.fillRect(-20, ribbonH * 0.5 - 10, ribbonW * progress, 4);
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = clamp(slideIn * (1 - slideOut), 0, 1);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = "#ffd866";
    ctx.fillText(`剣 · ${storm.casterName} ULTIMATE`, ARENA.cx + ribbonX * 0.35, ribbonY - 14);
    ctx.font = '900 28px "Georgia", "Times New Roman", serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = "#160e0b";
    ctx.strokeText("BULLET STORM", ARENA.cx + ribbonX * 0.35, ribbonY + 11);
    ctx.fillStyle = "#fff8e4";
    ctx.fillText("BULLET STORM", ARENA.cx + ribbonX * 0.35, ribbonY + 11);

    if (progress < 0.08) {
      ctx.fillStyle = `rgba(255, 248, 214, ${((1 - progress / 0.08) * 0.55).toFixed(3)})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    } else if (progress > 0.92) {
      ctx.fillStyle = `rgba(255, 244, 196, ${(((progress - 0.92) / 0.08) * 0.5).toFixed(3)})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
    ctx.restore();
  }

  function drawObstacles() {
    if (activeObstacles.length === 0) return;
    for (let i = 0; i < activeObstacles.length; i += 1) {
      const o = activeObstacles[i];
      ctx.save();

      // telegraph ring while materializing at a new spot
      if (o.appearTimer > 0) {
        const prog = clamp(1 - o.appearTimer / OBSTACLE_SPAWN_TELEGRAPH, 0, 1);
        ctx.globalAlpha = 0.25 + prog * 0.55;
        ctx.strokeStyle = "#cfe8c4";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r + 8 * (1 - prog), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(140, 210, 160, ${(0.12 + prog * 0.22).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r * (0.45 + prog * 0.55), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        continue;
      }

      // fade/blink warning before vanishing and moving elsewhere
      const vanishing = o.life < 1.3 && Math.floor(o.life * 8) % 2 === 0;
      if (vanishing) ctx.globalAlpha = 0.45;

      // anti-camping radial charge telegraph & subtle pillar jitter
      const campFrac = clamp((o.campTimer || 0) / 2.1, 0, 1);
      const jx = campFrac > 0.68 ? Math.sin(state.elapsed * 65 + i) * 2.2 * ((campFrac - 0.68) / 0.32) : 0;
      const jy = campFrac > 0.68 ? Math.cos(state.elapsed * 59 + i) * 2.2 * ((campFrac - 0.68) / 0.32) : 0;
      if (campFrac > 0.15) {
        ctx.save();
        ctx.globalAlpha = 0.25 + campFrac * 0.65;
        ctx.strokeStyle = campFrac > 0.68 ? "#ff8243" : "#ffd06b";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r + 7, -Math.PI * 0.5, -Math.PI * 0.5 + campFrac * Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // soft southeast cast shadow
      ctx.fillStyle = "rgba(4, 10, 8, 0.48)";
      ctx.beginPath();
      ctx.ellipse(o.x + jx + 5, o.y + jy + 8, o.r + 3, o.r * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      const obsStyle =
        activeMap === "duckcourt"
          ? { base: "#485a63", edge: "#1c262b", cap: "#607682", ring: "rgba(255,226,138,0.55)", dot: "#ffe28a" }
          : activeMap === "sakura"
          ? { base: "#5c5361", edge: "#221b26", cap: "#756a7a", ring: "rgba(255,204,224,0.58)", dot: "#ffbad2" }
          : activeMap === "ramen"
          ? { base: "#fff5dc", edge: "#592818", cap: "#fffdf7", ring: "#eb5e84", dot: "#eb5e84" }
          : activeMap === "arcade"
          ? { base: "#22274f", edge: "#42f5e6", cap: "#30366b", ring: "rgba(255,77,166,0.7)", dot: "#ffd93d" }
          : activeMap === "sumo"
          ? { base: "#d9b366", edge: "#4f3214", cap: "#edd28e", ring: "rgba(92,59,24,0.55)", dot: "#b8322a" }
          : activeMap === "bento"
          ? { base: "#e6c34e", edge: "#593b12", cap: "#f7dc74", ring: "rgba(255,250,224,0.65)", dot: "#e84a38" }
          : activeMap === "bathhouse"
          ? { base: "#d9a966", edge: "#4d3214", cap: "#78c8d6", ring: "rgba(255,255,255,0.65)", dot: "#ffd93b" }
          : activeMap === "garden"
          ? { base: "#69665c", edge: "#2e2b24", cap: "#878478", ring: "rgba(236,226,198,0.5)", dot: "#a6bd93" }
          : activeMap === "harbor"
          ? { base: "#785d3c", edge: "#2b2116", cap: "#a38356", ring: "rgba(235,214,168,0.58)", dot: "#e8d29c" }
          : activeMap === "eclipse"
          ? { base: "#2e1216", edge: "#ff7259", cap: "#4a1c22", ring: "rgba(255,112,86,0.62)", dot: "#ff9b80" }
          : activeMap === "abyss"
          ? { base: "#1d223b", edge: "#5eead4", cap: "#2f385c", ring: "rgba(94,234,212,0.62)", dot: "#a78bfa" }
          : activeMap === "icepond"
          ? { base: "#e3f4ff", edge: "#3b6e8c", cap: "#f7fcff", ring: "rgba(80,160,210,0.55)", dot: "#7cc8f0" }
          : activeMap === "volcano"
          ? { base: "#2a1410", edge: "#ff9f38", cap: "#52251c", ring: "rgba(255,196,72,0.65)", dot: "#ffcf52" }
          : activeMap === "sushi"
          ? { base: "#6da84e", edge: "#243d18", cap: "#9fd67a", ring: "rgba(255,244,214,0.55)", dot: "#e6f5cc" }
          : activeMap === "moonlit"
          ? { base: "#262d3b", edge: "#0c1018", cap: "#3a4457", ring: "rgba(235,194,102,0.55)", dot: "#e8b85c" }
          : activeMap === "legacy"
          ? { base: "#6c5d4c", edge: "#2b2017", cap: "#8c7a64", ring: "rgba(217,155,38,0.48)", dot: "#d99b26" }
          : { base: "#314039", edge: "#0e1714", cap: "#485b52", ring: "rgba(218,192,106,0.48)", dot: "#8bc994" };

      const ox = o.x + jx;
      const oy = o.y + jy;
      ctx.fillStyle = obsStyle.base;
      ctx.strokeStyle = obsStyle.edge;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(ox, oy, o.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = obsStyle.cap;
      ctx.beginPath();
      ctx.arc(ox - 1.5, oy - 2, o.r - 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = obsStyle.ring;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(ox - 1, oy - 1.5, o.r - 9, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = obsStyle.dot;
      ctx.beginPath();
      ctx.arc(ox - 1, oy - 1.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawWindWalls() {
    const walls = state.windWalls;
    if (walls.length === 0) return;
    const t = state.elapsed;
    for (let i = 0; i < walls.length; i += 1) {
      const w = walls[i];
      const age = w.maxLife - w.life;
      const deploy = clamp(age / 0.16, 0, 1);
      const easeDeploy = 1 - Math.pow(1 - deploy, 3);
      const fadeOut = clamp(w.life / 0.55, 0, 1);
      const lifeFrac = clamp(w.life / w.maxLife, 0, 1);
      const alpha = easeDeploy * fadeOut;

      const dx = w.x2 - w.x1;
      const dy = w.y2 - w.y1;
      const halfLen = Math.hypot(dx, dy) * 0.5 * easeDeploy;
      const ang = Math.atan2(dy, dx);

      ctx.save();
      ctx.translate(w.cx, w.cy);
      ctx.rotate(ang);
      ctx.globalAlpha = alpha;
      ctx.lineCap = "round";

      // soft grounded shadow underneath the wind curtain
      ctx.strokeStyle = "rgba(10, 20, 28, 0.24)";
      ctx.lineWidth = 22;
      ctx.beginPath();
      ctx.moveTo(-halfLen, 7);
      ctx.lineTo(halfLen, 7);
      ctx.stroke();

      // wide billowing caster-tinted gale aura
      const auraGrad = ctx.createLinearGradient(0, -24, 0, 24);
      auraGrad.addColorStop(0, "rgba(224, 248, 255, 0)");
      auraGrad.addColorStop(0.5, w.color);
      auraGrad.addColorStop(1, "rgba(224, 248, 255, 0)");
      ctx.save();
      ctx.globalAlpha = alpha * (0.28 + Math.sin(t * 7 + i) * 0.06);
      ctx.fillStyle = auraGrad;
      ctx.fillRect(-halfLen, -24, halfLen * 2, 48);
      ctx.restore();

      // 3 layered animated sine-wave wind ribbons tapering at both ends
      const segs = 20;
      const ribbons = [
        { amp: 9.5, freq: 2.6, spd: 9.2, col: w.color, lw: 4.5, op: 0.72, phase: 0 },
        { amp: 6.5, freq: 3.4, spd: -11.5, col: "#dff8ff", lw: 3.2, op: 0.88, phase: 1.9 },
        { amp: 4.0, freq: 4.2, spd: 13.0, col: "#ffffff", lw: 2.0, op: 0.92, phase: 3.6 },
      ];
      for (let r = 0; r < ribbons.length; r += 1) {
        const rb = ribbons[r];
        ctx.save();
        ctx.globalAlpha = alpha * rb.op;
        ctx.strokeStyle = rb.col;
        ctx.lineWidth = rb.lw;
        ctx.beginPath();
        for (let s = 0; s <= segs; s += 1) {
          const u = s / segs;
          const x = -halfLen + u * halfLen * 2;
          const taper = Math.sin(u * Math.PI);
          const y = Math.sin(u * Math.PI * rb.freq - t * rb.spd + rb.phase) * rb.amp * taper;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      // subtle center core wind bar shrinking slightly as duration runs out
      ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-halfLen * lifeFrac, 0);
      ctx.lineTo(halfLen * lifeFrac, 0);
      ctx.stroke();

      // spinning mini wind-streak gusts flowing perpendicular along the barrier
      for (let g = 0; g < 5; g += 1) {
        const phase = (t * 2.1 + g * 0.2) % 1;
        const gx = -halfLen * 0.8 + (g / 4) * halfLen * 1.6;
        const gy = (phase - 0.5) * 32;
        const gAlpha = Math.sin(phase * Math.PI) * 0.65;
        ctx.save();
        ctx.globalAlpha = alpha * gAlpha;
        ctx.strokeStyle = "#e8faff";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(gx - 5, gy - 3);
        ctx.lineTo(gx, gy + 2);
        ctx.lineTo(gx + 5, gy - 3);
        ctx.stroke();
        ctx.restore();
      }

      // two rotating vortex pillar caps anchoring the wall endpoints
      [-halfLen, halfLen].forEach((ex, idx) => {
        const spin = (idx === 0 ? 1 : -1) * t * 11;
        ctx.save();
        ctx.translate(ex, 0);
        ctx.fillStyle = "rgba(18, 28, 38, 0.55)";
        ctx.strokeStyle = w.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.rotate(spin);
        ctx.strokeStyle = "#f0fcff";
        ctx.lineWidth = 2.2;
        for (let b = 0; b < 3; b += 1) {
          const ba = (b * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.arc(0, 0, 13.5, ba, ba + 0.95);
          ctx.stroke();
        }
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      ctx.restore();
    }
  }

  function drawKoFinale() {
    const fin = state.koFinale;
    if (!fin) return;
    const progress = clamp(1 - fin.timer / fin.duration, 0, 1);

    // crisp fatal slash flash fading quickly into slow-mo disintegration shards
    if (progress < 0.36) {
      const slFade = progress < 0.1 ? progress / 0.1 : 1 - (progress - 0.1) / 0.26;
      const len = 120 + progress * 90;
      ctx.save();
      ctx.translate(fin.x, fin.y);
      ctx.rotate(fin.angle + 0.32);
      ctx.globalAlpha = clamp(slFade, 0, 1);
      ctx.strokeStyle = "#fff8dc";
      ctx.lineWidth = Math.max(1.2, 7 * slFade);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.lineTo(len, 0);
      ctx.stroke();

      ctx.strokeStyle = fin.victimTrim;
      ctx.lineWidth = Math.max(1, 2.8 * slFade);
      ctx.beginPath();
      ctx.moveTo(-len * 0.85, 0);
      ctx.lineTo(len * 0.85, 0);
      ctx.stroke();
      ctx.restore();
    }

    // swirling disintegration ash / garment shards
    const shards = state.koShards;
    for (let i = 0; i < shards.length; i += 1) {
      const sh = shards[i];
      if (sh.delay > 0) continue;
      const a = clamp(sh.life / sh.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.fillStyle = sh.color;
      const s = sh.size * (0.35 + 0.65 * a);
      ctx.fillRect(-s * 0.65, -s * 0.35, s * 1.3, s * 0.7);
      ctx.restore();
    }
  }

  function drawKoFinaleOverlay() {
    const fin = state.koFinale;
    if (!fin) return;
    const progress = clamp(1 - fin.timer / fin.duration, 0, 1);
    const vigAlpha = Math.sin(progress * Math.PI) * 0.55;

    // soft dramatic dark edge vignette focusing eyes on the downed samurai
    const vig = ctx.createRadialGradient(
      CANVAS_W * 0.5,
      CANVAS_H * 0.5,
      110,
      CANVAS_W * 0.5,
      CANVAS_H * 0.5,
      620
    );
    vig.addColorStop(0, "rgba(10, 6, 8, 0)");
    vig.addColorStop(1, `rgba(10, 6, 8, ${vigAlpha.toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // crisp finishing banner punch-in
    const pop = Math.min(1, progress / 0.14);
    const scale = 1.35 - 0.35 * (1 - Math.pow(1 - pop, 3));
    const fade = progress > 0.8 ? 1 - (progress - 0.8) / 0.2 : pop;
    ctx.save();
    ctx.globalAlpha = clamp(fade, 0, 1);
    ctx.translate(CANVAS_W * 0.5, CANVAS_H * 0.26);
    ctx.scale(scale, scale);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '900 44px "Georgia", "Times New Roman", serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = "#180d0c";
    ctx.strokeText("K.O.", 0, 0);
    ctx.fillStyle = "#ffe28a";
    ctx.fillText("K.O.", 0, 0);

    ctx.font = '900 18px "Segoe UI", system-ui, sans-serif';
    ctx.lineWidth = 5;
    const winText = fin.winnerTeam
      ? `TEAM ${fin.winnerTeam} WINS!`
      : fin.winnerName
      ? `${fin.winnerLabel} · ${fin.winnerName} WINS!`
      : "DRAW!";
    ctx.strokeText(winText, 0, 34);
    ctx.fillStyle = fin.winnerName ? "#fff0a8" : "#fff6e0";
    ctx.fillText(winText, 0, 34);

    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.lineWidth = 3.5;
    ctx.strokeText(`${fin.victimName} DEFEATED`, 0, 56);
    ctx.fillStyle = "rgba(255, 240, 220, 0.85)";
    ctx.fillText(`${fin.victimName} DEFEATED`, 0, 56);
    ctx.restore();
  }

  function drawCountdownOverlay() {
    if (state.mode !== "playing") return;
    if (state.countdownTimer > 0) {
      const digit = Math.max(1, Math.min(3, Math.ceil(state.countdownTimer / 0.75)));
      const sub = (state.countdownTimer % 0.75) / 0.75; // 1 -> 0 within digit
      const pop = 1 + sub * 0.42;
      const alpha = clamp(Math.min(1, sub * 4), 0.35, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(CANVAS_W * 0.5, CANVAS_H * 0.46);
      ctx.scale(pop, pop);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '900 92px "Georgia", "Times New Roman", serif';
      ctx.lineWidth = 12;
      ctx.strokeStyle = "#180d0c";
      ctx.strokeText(String(digit), 0, 0);
      ctx.fillStyle = "#ffe28a";
      ctx.fillText(String(digit), 0, 0);
      ctx.restore();
    } else if (state.fightBannerTimer > 0) {
      const frac = clamp(state.fightBannerTimer / 0.65, 0, 1);
      const scale = 1.0 + (1 - frac) * 0.18;
      ctx.save();
      ctx.globalAlpha = clamp(frac * 1.6, 0, 1);
      ctx.translate(CANVAS_W * 0.5, CANVAS_H * 0.46);
      ctx.scale(scale, scale);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = '900 68px "Georgia", "Times New Roman", serif';
      ctx.lineWidth = 10;
      ctx.strokeStyle = "#180d0c";
      ctx.strokeText("FIGHT!", 0, 0);
      ctx.fillStyle = "#ff6b52";
      ctx.fillText("FIGHT!", 0, 0);
      ctx.restore();
    }
  }

  function render(alpha = 1) {
    ctx.save();
    // smooth camera zoom straight onto defeated samurai during Final KO disintegration
    if (state.koFinale) {
      const fin = state.koFinale;
      const progress = clamp(1 - fin.timer / fin.duration, 0, 1);
      const easeIn = 1 - Math.pow(1 - Math.min(1, progress / 0.38), 3);
      const easeOut = progress > 0.84 ? (progress - 0.84) / 0.16 : 0;
      const zoom = 1 + 0.65 * easeIn * (1 - easeOut * 0.65);
      const fx = clamp(ARENA.cx + (fin.x - ARENA.cx) * 0.72, 240, CANVAS_W - 240);
      const fy = clamp(ARENA.cy + (fin.y - ARENA.cy) * 0.72, 175, CANVAS_H - 175);
      ctx.translate(CANVAS_W * 0.5, CANVAS_H * 0.5);
      ctx.scale(zoom, zoom);
      ctx.translate(-fx, -fy);
    } else if (state.activeStorm) {
      const storm = state.activeStorm;
      const caster = state.fighterMap.get(storm.casterId);
      if (caster) {
        const progress = clamp(1 - storm.timer / storm.duration, 0, 1);
        const zoom = 1 + 0.065 * Math.sin(progress * Math.PI);
        const fx = ARENA.cx + (caster.x - ARENA.cx) * 0.25;
        const fy = ARENA.cy + (caster.y - ARENA.cy) * 0.25;
        ctx.translate(CANVAS_W * 0.5, CANVAS_H * 0.5);
        ctx.scale(zoom, zoom);
        ctx.translate(-fx, -fy);
      }
    }
    ctx.translate(state.shakeX, state.shakeY);
    if (activeMap === "sushi" && sushiImg && sushiImg.complete && sushiImg.naturalWidth > 0) {
      ctx.drawImage(sushiImg, 0, 0, CANVAS_W, CANVAS_H);
    } else {
      ctx.drawImage(backdrop, 0, 0, CANVAS_W, CANVAS_H);
    }
    // subtle animated moat ripple shimmer on courtyard and moonlit maps
    if (activeMap === "courtyard" || activeMap === "moonlit") {
      const shimmer = (activeMap === "moonlit" ? 0.08 : 0.04) + Math.sin(state.elapsed * 1.6) * 0.025;
      ctx.strokeStyle = activeMap === "moonlit"
        ? `rgba(170, 210, 250, ${shimmer.toFixed(3)})`
        : `rgba(190, 232, 232, ${shimmer.toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ARENA.x - 18, ARENA.y - 18, ARENA.w + 36, ARENA.h + 36);
    }
    drawKoMarks();
    drawObstacles();
    drawWindWalls();
    drawPowerUps();
    drawTelegraphs();
    drawShockwaves();
    drawLockLines();
    drawActiveStormOverlay();
    for (let i = 0; i < state.fighters.length; i += 1) {
      drawSamurai(state.fighters[i], alpha);
    }
    drawBullets(alpha);
    drawKoFinale();
    drawParticles();
    drawLeaves();
    drawPopups();
    ctx.restore();
    drawActiveStormBanner();
    drawKoFinaleOverlay();
    drawCountdownOverlay();

    if (state.stormFlash > 0) {
      ctx.fillStyle = `rgba(255, 246, 208, ${(state.stormFlash * 0.65).toFixed(3)})`;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    }
  }

  // event listeners
  window.addEventListener("keydown", (e) => {
    const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    const code = e.code;
    const key = e.key ? e.key.toLowerCase() : "";

    if (
      code === "ArrowUp" ||
      code === "ArrowDown" ||
      code === "ArrowLeft" ||
      code === "ArrowRight" ||
      code === "Space"
    ) {
      e.preventDefault();
    }

    sound.unlock();

    // capture key while remapping controls in the controls modal
    if (listeningAction) {
      e.preventDefault();
      if (code === "Escape") {
        listeningAction = null;
        renderControlsModal();
        return;
      }
      assignControlBinding(code);
      return;
    }

    const mapped = keyMap.get(code);
    if (netClient && netClient.mode === "guest") {
      let movedChanged = false;
      if ((code === customBindings.up || code === "ArrowUp" || code === "KeyW" || code === "KeyI") && !guestInputState.u) { guestInputState.u = 1; movedChanged = true; }
      else if ((code === customBindings.down || code === "ArrowDown" || code === "KeyS" || code === "KeyK") && !guestInputState.d) { guestInputState.d = 1; movedChanged = true; }
      else if ((code === customBindings.left || code === "ArrowLeft" || code === "KeyA" || code === "KeyJ") && !guestInputState.l) { guestInputState.l = 1; movedChanged = true; }
      else if ((code === customBindings.right || code === "ArrowRight" || code === "KeyD" || code === "KeyL") && !guestInputState.r) { guestInputState.r = 1; movedChanged = true; }
      else if (!e.repeat && state.mode === "playing") {
        if (code === customBindings.slash || code === "KeyZ" || code === "KeyF") {
          const me = state.fighterMap.get(netClient.mySlotId);
          if (me && me.alive && me.slashCooldown <= 0) {
            const mx = guestInputState.r - guestInputState.l;
            const my = guestInputState.d - guestInputState.u;
            guestLocalSlash.angle = (mx || my) ? Math.atan2(my, mx) : me.facing;
            guestLocalSlash.timer = SLASH_DURATION;
            guestLocalSlash.dir = -guestLocalSlash.dir;
            sound.slash();
          }
          netClient.sendToHostFast({ t: "in", seq: guestInputSeq++, ...guestInputState, s: 1, da: guestEdgeFlags.da, ul: guestEdgeFlags.ul });
        } else if (code === customBindings.dash || code === "KeyX" || code === "KeyG") {
          netClient.sendToHostFast({ t: "in", seq: guestInputSeq++, ...guestInputState, s: guestEdgeFlags.s, da: 1, ul: guestEdgeFlags.ul });
        } else if (code === customBindings.ult || code === "KeyC" || code === "KeyH") {
          netClient.sendToHostFast({ t: "in", seq: guestInputSeq++, ...guestInputState, s: guestEdgeFlags.s, da: guestEdgeFlags.da, ul: 1 });
        }
      }
      if (movedChanged && state.mode === "playing") {
        netClient.sendToHostFast({ t: "in", seq: guestInputSeq++, ...guestInputState, s: guestEdgeFlags.s, da: guestEdgeFlags.da, ul: guestEdgeFlags.ul });
      }
    } else if (mapped) {
      // let p1 use ijkl as an arrow-key alias when p3 isn't a local human
      const isMoveAction = mapped.action === "up" || mapped.action === "down" || mapped.action === "left" || mapped.action === "right";
      const targetId = mapped.id === "p3" && isMoveAction && slotRoles.p3 !== "human" ? "p1" : mapped.id;
      const applyKeyDown = () => {
        const inp = inputs[targetId];
        if (mapped.action === "up") inp.up = true;
        else if (mapped.action === "down") inp.down = true;
        else if (mapped.action === "left") inp.left = true;
        else if (mapped.action === "right") inp.right = true;
        else if (!e.repeat && state.mode === "playing") {
          if (mapped.action === "slash") inp.slashBuffer = INPUT_BUFFER_TIME;
          else if (mapped.action === "dash") inp.dashBuffer = INPUT_BUFFER_TIME;
          else if (mapped.action === "ult") inp.ultBuffer = INPUT_BUFFER_TIME;
        }
      };
      if (state.simLagMs > 0 && mapped.id === "p1" && (!netClient || netClient.mode === "offline")) {
        setTimeout(applyKeyDown, state.simLagMs);
      } else {
        applyKeyDown();
      }
    }

    if (!e.repeat) {
      if (code === "Escape" && (state.mode === "playing" || state.mode === "paused")) {
        togglePause();
      } else if (
        ((state.mode === "title" && (!ui.mainMenu || ui.mainMenu.hidden)) || state.mode === "gameover") &&
        (code === "Enter" || code === "Space")
      ) {
        startMatch();
      }

      if (key === "m") {
        const muted = sound.toggleMute();
        ui.muteBtn.classList.toggle("is-muted", muted);
      }
      if (key === "r" && (state.mode === "playing" || state.mode === "paused" || state.mode === "gameover" || state.mode === "finishing")) {
        startMatch();
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    if (netClient && netClient.mode === "guest") {
      let movedChanged = false;
      if ((e.code === customBindings.up || e.code === "ArrowUp" || e.code === "KeyW" || e.code === "KeyI") && guestInputState.u) { guestInputState.u = 0; movedChanged = true; }
      else if ((e.code === customBindings.down || e.code === "ArrowDown" || e.code === "KeyS" || e.code === "KeyK") && guestInputState.d) { guestInputState.d = 0; movedChanged = true; }
      else if ((e.code === customBindings.left || e.code === "ArrowLeft" || e.code === "KeyA" || e.code === "KeyJ") && guestInputState.l) { guestInputState.l = 0; movedChanged = true; }
      else if ((e.code === customBindings.right || e.code === "ArrowRight" || e.code === "KeyD" || e.code === "KeyL") && guestInputState.r) { guestInputState.r = 0; movedChanged = true; }
      if (movedChanged && state.mode === "playing") {
        netClient.sendToHostFast({ t: "in", seq: guestInputSeq++, ...guestInputState, s: guestEdgeFlags.s, da: guestEdgeFlags.da, ul: guestEdgeFlags.ul });
      }
      return;
    }
    const mapped = keyMap.get(e.code);
    if (!mapped) return;
    const isMoveAction = mapped.action === "up" || mapped.action === "down" || mapped.action === "left" || mapped.action === "right";
    const targetId = mapped.id === "p3" && isMoveAction && slotRoles.p3 !== "human" ? "p1" : mapped.id;
    const applyKeyUp = () => {
      const inp = inputs[targetId];
      if (mapped.action === "up") inp.up = false;
      else if (mapped.action === "down") inp.down = false;
      else if (mapped.action === "left") inp.left = false;
      else if (mapped.action === "right") inp.right = false;
    };
    if (state.simLagMs > 0 && mapped.id === "p1" && (!netClient || netClient.mode === "offline")) {
      setTimeout(applyKeyUp, state.simLagMs);
    } else {
      applyKeyUp();
    }
  });

  window.addEventListener("blur", clearKeys);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearKeys();
  });

  // swallow the click paired with a mouse-button bind mousedown
  window.addEventListener("click", (e) => {
    if (!suppressBindClick) return;
    suppressBindClick = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);

  // capture mouse buttons (left/middle/right) for control binding and gameplay
  window.addEventListener("mousedown", (e) => {
    if (e.button !== 0 && e.button !== 1 && e.button !== 2) return;
    if (listeningAction) {
      if (performance.now() - listenStartedAt < 120) return;
      if (e.target && e.target.closest && e.target.closest("#controlsResetBtn, #controlsDoneBtn")) return;
      e.preventDefault();
      e.stopPropagation();
      suppressBindClick = true;
      if (e.button === 2) suppressNextContextMenu = true;
      assignControlBinding(`Mouse${e.button}`);
      return;
    }
    if (state.mode !== "playing") return;
    if (e.target !== canvas) return;
    sound.unlock();
    const code = `Mouse${e.button}`;
    if (netClient && netClient.mode === "guest") {
      if (code === customBindings.slash) {
        const me = state.fighterMap.get(netClient.mySlotId);
        if (me && me.alive && me.slashCooldown <= 0) {
          const mx = guestInputState.r - guestInputState.l;
          const my = guestInputState.d - guestInputState.u;
          guestLocalSlash.angle = (mx || my) ? Math.atan2(my, mx) : me.facing;
          guestLocalSlash.timer = SLASH_DURATION;
          guestLocalSlash.dir = -guestLocalSlash.dir;
          sound.slash();
        }
        netClient.sendToHostFast({ t: "in", seq: guestInputSeq++, ...guestInputState, s: 1, da: guestEdgeFlags.da, ul: guestEdgeFlags.ul });
      } else if (code === customBindings.dash) {
        netClient.sendToHostFast({ t: "in", seq: guestInputSeq++, ...guestInputState, s: guestEdgeFlags.s, da: 1, ul: guestEdgeFlags.ul });
      } else if (code === customBindings.ult) {
        netClient.sendToHostFast({ t: "in", seq: guestInputSeq++, ...guestInputState, s: guestEdgeFlags.s, da: guestEdgeFlags.da, ul: 1 });
      }
      return;
    }
    const mapped = keyMap.get(code);
    if (!mapped) return;
    const applyMouse = () => {
      const inp = inputs[mapped.id];
      if (!inp) return;
      if (mapped.action === "slash") inp.slashBuffer = INPUT_BUFFER_TIME;
      else if (mapped.action === "dash") inp.dashBuffer = INPUT_BUFFER_TIME;
      else if (mapped.action === "ult") inp.ultBuffer = INPUT_BUFFER_TIME;
    };
    if (state.simLagMs > 0 && mapped.id === "p1" && (!netClient || netClient.mode === "offline")) {
      setTimeout(applyMouse, state.simLagMs);
    } else {
      applyMouse();
    }
  }, true);

  window.addEventListener("contextmenu", (e) => {
    const usesRight = Object.values(customBindings).includes("Mouse2");
    if (suppressNextContextMenu) {
      suppressNextContextMenu = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (listeningAction || (usesRight && (state.mode === "playing" || e.target === canvas))) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, true);

  function handlePrimaryLobbyAction() {
    if (netClient && netClient.mode === "guest" && netClient.mySlotId) {
      sound.unlock();
      const next = !slotReady[netClient.mySlotId];
      slotReady[netClient.mySlotId] = next;
      syncActionButtons();
      netClient.sendToHostReliable({ t: "req", kind: "ready", slotId: netClient.mySlotId, value: next });
      return;
    }
    startMatch();
  }

  ui.startBtn.addEventListener("click", handlePrimaryLobbyAction);
  ui.playAgainBtn.addEventListener("click", handlePrimaryLobbyAction);
  ui.resumeBtn.addEventListener("click", togglePause);
  ui.pauseRestartBtn.addEventListener("click", startMatch);
  ui.pauseMenuBtn.addEventListener("click", openLobby);
  ui.pauseBtn.addEventListener("click", togglePause);
  if (ui.restartBtn) ui.restartBtn.addEventListener("click", startMatch);
  ui.muteBtn.addEventListener("click", () => {
    sound.unlock();
    const muted = sound.toggleMute();
    ui.muteBtn.classList.toggle("is-muted", muted);
  });

  if (ui.volumeSlider) {
    ui.volumeSlider.addEventListener("input", () => {
      sound.unlock();
      const val = Number(ui.volumeSlider.value) / 100;
      sound.setVolume(val);
      if (val > 0 && sound.muted) {
        sound.toggleMute();
        ui.muteBtn.classList.toggle("is-muted", false);
      }
    });
  }

  if (ui.musicSlider) {
    ui.musicSlider.addEventListener("input", () => {
      sound.unlock();
      const val = Number(ui.musicSlider.value) / 100;
      sound.setMusicVolume(val);
    });
  }

  ui.diffButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setDifficulty(btn.dataset.diff);
    });
  });

  ui.simLagButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setSimLag(btn.dataset.simLag);
    });
  });

  ui.speedMultButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setBulletSpeedMult(btn.dataset.speedMult);
    });
  });

  ui.tabButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      setLobbyTab(btn.dataset.tabBtn);
    });
  });

  ui.powerupButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      sound.unlock();
      setPowerUpsEnabled(!state.powerUpsEnabled);
    });
  });

  ui.teamsButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      sound.unlock();
      setTeamsEnabled(!state.teamsEnabled);
    });
  });

  ui.practiceButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      sound.unlock();
      setPracticeEnabled(!state.practiceEnabled);
    });
  });

  ui.obstacleButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      if (netClient && netClient.mode === "guest") return;
      sound.unlock();
      setObstaclesEnabled(!state.obstaclesEnabled);
    });
  });

  ui.openControlsButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      sound.unlock();
      openControlsModal();
    });
  });
  if (ui.controlsDoneBtn) ui.controlsDoneBtn.addEventListener("click", closeControlsModal);
  if (ui.controlsResetBtn) ui.controlsResetBtn.addEventListener("click", () => {
    sound.unlock();
    customBindings = { ...DEFAULT_P1_BINDINGS };
    listeningAction = null;
    rebuildKeyMap();
    saveCustomBindings();
    renderControlsModal();
  });

  ui.livesStepButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      sound.unlock();
      const delta = Number(btn.dataset.livesStep) || 0;
      setMaxHearts(state.maxHearts + delta);
    });
  });

  ui.mapButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      sound.unlock();
      const idx = MAP_ORDER.indexOf(activeMap);
      setMap(MAP_ORDER[(idx + 1) % MAP_ORDER.length]);
    });
  });

  // online host-authoritative webrtc snapshot / event / worker tick helpers
  const r1 = (n) => Math.round(n * 10);
  const r2 = (n) => Math.round(n * 100);

  function serializeSnapshot() {
    const fArr = [];
    for (let i = 0; i < state.fighters.length; i += 1) {
      const f = state.fighters[i];
      const buffs =
        (f.speedBuffTimer > 0 ? 1 : 0) |
        (f.dashBuffTimer > 0 ? 2 : 0) |
        (f.slashBuffTimer > 0 ? 4 : 0) |
        (f.isDashSlash ? 8 : 0);
      fArr.push([
        f.id, r1(f.x), r1(f.y), r2(f.facing), f.hearts, r2(f.slashTimer), r2(f.slashAngle),
        r2(f.dashTimer), f.ultCharge, r2(f.invulnTimer), r2(f.stunTimer), r2(f.hurricaneTimer),
        f.alive ? 1 : 0, buffs, r2(f.dashCooldown), r2(f.slashCooldown), f.slashDir,
      ]);
    }
    const bArr = [];
    for (let i = 0; i < state.bullets.length; i += 1) {
      const b = state.bullets[i];
      bArr.push([b.id, r1(b.x), r1(b.y), r1(b.vx), r1(b.vy), b.owner, b.rally, r2(b.flashTimer), b.fromWindWallSplit ? 1 : 0]);
    }
    const tArr = [];
    for (let i = 0; i < state.telegraphs.length; i += 1) {
      const tg = state.telegraphs[i];
      tArr.push([r1(tg.x), r1(tg.y), r2(tg.angle), r2(tg.timer), r2(tg.duration), r1(tg.spawnX ?? tg.x), r1(tg.spawnY ?? tg.y)]);
    }
    const oArr = [];
    for (let i = 0; i < activeObstacles.length; i += 1) {
      const o = activeObstacles[i];
      oArr.push([r1(o.x), r1(o.y), o.r, r2(o.life), r2(o.appearTimer), r2(o.campTimer || 0)]);
    }
    const wArr = [];
    for (let i = 0; i < state.windWalls.length; i += 1) {
      const w = state.windWalls[i];
      wArr.push([r1(w.x1), r1(w.y1), r1(w.x2), r1(w.y2), r1(w.cx), r1(w.cy), w.color, r2(w.life), r2(w.maxLife)]);
    }
    const pArr = [];
    for (let i = 0; i < state.powerUps.length; i += 1) {
      const p = state.powerUps[i];
      pArr.push([p.type, r1(p.x), r1(p.y), r2(p.life)]);
    }
    return {
      t: "s", e: r2(state.elapsed), m: state.mode, r: state.activeRally, td: state.totalDeflects, lr: state.longestRally,
      cd: r2(state.countdownTimer), fb: r2(state.fightBannerTimer),
      f: fArr, b: bArr, tg: tArr, o: oArr, w: wArr, pu: pArr,
      st: state.activeStorm
        ? [state.activeStorm.casterId, state.activeStorm.casterName, state.activeStorm.color, r2(state.activeStorm.timer), r2(state.activeStorm.duration)]
        : null,
      kf: state.koFinale
        ? [r1(state.koFinale.x), r1(state.koFinale.y), r2(state.koFinale.angle), r2(state.koFinale.timer), r2(state.koFinale.duration), state.koFinale.victimName, state.koFinale.victimTrim, state.koFinale.winnerName || "", state.koFinale.winnerLabel || "", state.koFinale.winnerTeam || ""]
        : null,
    };
  }

  function broadcastSnapshot() {
    if (!netClient || netClient.mode !== "host" || netClient.peers.size === 0) return;
    netClient.broadcastFast(serializeSnapshot());
  }

  function emitNetEvent(kind, data = {}) {
    if (!netClient || netClient.mode !== "host" || netClient.peers.size === 0) return;
    netClient.broadcastReliable({ t: "ev", ts: state.elapsed, k: kind, d: data });
  }

  function broadcastLobbyState() {
    if (!netClient || netClient.mode !== "host") return;
    netClient.broadcastReliable({
      t: "lobby", map: activeMap, rm: state.randomMap, diff: state.difficulty, teams: state.teamsEnabled, practice: state.practiceEnabled,
      pu: state.powerUpsEnabled, ob: state.obstaclesEnabled, mh: state.maxHearts, bsm: state.bulletSpeedMult,
      roles: slotRoles, styles: slotStyles, names: slotNames, ults: slotUlts, teamsMap: slotTeams, wins: slotWins,
      readyMap: slotReady,
      remote: [...remoteSlots], mode: state.mode,
    });
  }

  function applyLobbyState(msg) {
    if (msg.roles) Object.assign(slotRoles, msg.roles);
    if (msg.styles) Object.assign(slotStyles, msg.styles);
    if (msg.names) Object.assign(slotNames, msg.names);
    if (msg.ults) Object.assign(slotUlts, msg.ults);
    if (msg.teamsMap) Object.assign(slotTeams, msg.teamsMap);
    if (msg.wins) Object.assign(slotWins, msg.wins);
    if (msg.readyMap) {
      Object.keys(slotReady).forEach((k) => delete slotReady[k]);
      Object.assign(slotReady, msg.readyMap);
    }
    remoteSlots.clear();
    if (Array.isArray(msg.remote)) msg.remote.forEach((id) => remoteSlots.add(id));
    if (msg.map && msg.map !== activeMap) setMap(msg.map, Boolean(msg.rm));
    if (typeof msg.rm === "boolean" && msg.rm !== state.randomMap) setRandomMap(msg.rm);
    if (msg.diff) setDifficulty(msg.diff);
    if (typeof msg.teams === "boolean") setTeamsEnabled(msg.teams);
    if (typeof msg.practice === "boolean") setPracticeEnabled(msg.practice);
    if (typeof msg.pu === "boolean") setPowerUpsEnabled(msg.pu);
    if (typeof msg.ob === "boolean") setObstaclesEnabled(msg.ob);
    if (typeof msg.mh === "number") setMaxHearts(msg.mh);
    if (typeof msg.bsm === "number") setBulletSpeedMult(msg.bsm);
    guestMode = msg.mode || "title";
    if (guestMode === "playing" && state.mode !== "playing") {
      resetRound();
      setMode("playing");
    } else if (guestMode === "title" && state.mode !== "title") {
      resetRound();
      setMode("title");
    }
    renderLobby();
    renderMapPicker();
  }

  function applySnapshot(snap) {
    if (!snap || snap.t !== "s") return;
    const simT = snap.e / 100;
    guestSnapBuf.push({ simT, snap });
    if (guestSnapBuf.length > 6) guestSnapBuf.shift();
    if (guestSnapBuf.length === 1) guestSimTime = simT;

    state.totalDeflects = snap.td || 0;
    state.longestRally = snap.lr || 0;
    state.activeRally = snap.r || 0;
    state.countdownTimer = (snap.cd || 0) / 100;
    state.fightBannerTimer = (snap.fb || 0) / 100;
    if (snap.m && snap.m !== state.mode) {
      if (snap.m === "playing" && state.mode !== "playing") {
        resetRound();
        setMode("playing");
      } else if (snap.m === "gameover" && state.mode !== "gameover") {
        const wTeam = snap.kf ? snap.kf[9] || null : null;
        const winFighter = state.fighters.find((f) => f.alive) || null;
        showGameOver(winFighter, wTeam);
      } else if (snap.m === "title") {
        setMode("title");
      } else {
        state.mode = snap.m;
        if (snap.m === "finishing") sound._syncBgMusic?.(false, true);
      }
    }
    state.activeStorm = snap.st
      ? { casterId: snap.st[0], casterName: snap.st[1], color: snap.st[2], spark: "#ffd866", timer: snap.st[3] / 100, duration: snap.st[4] / 100, assignments: [] }
      : null;
    state.koFinale = snap.kf
      ? { x: snap.kf[0] / 10, y: snap.kf[1] / 10, angle: snap.kf[2] / 100, timer: snap.kf[3] / 100, duration: snap.kf[4] / 100, victimName: snap.kf[5], victimTrim: snap.kf[6], winnerName: snap.kf[7] || null, winnerLabel: snap.kf[8] || null, winnerTeam: snap.kf[9] || null }
      : null;
    activeObstacles = (snap.o || []).map((o) => ({ x: o[0] / 10, y: o[1] / 10, r: o[2], life: o[3] / 100, maxLife: 8, appearTimer: o[4] / 100, campTimer: o[5] / 100 }));
    state.windWalls = (snap.w || []).map((w) => ({ x1: w[0] / 10, y1: w[1] / 10, x2: w[2] / 10, y2: w[3] / 10, cx: w[4] / 10, cy: w[5] / 10, color: w[6], life: w[7] / 100, maxLife: w[8] / 100 }));
    state.powerUps = (snap.pu || []).map((p) => ({ type: p[0], x: p[1] / 10, y: p[2] / 10, life: p[3] / 100, maxLife: POWERUP_LIFETIME, phase: simT * 3 }));
    state.telegraphs = (snap.tg || []).map((tg) => ({
      x: tg[0] / 10, y: tg[1] / 10, angle: tg[2] / 100, timer: tg[3] / 100, duration: tg[4] / 100,
      spawnX: tg[5] != null ? tg[5] / 10 : tg[0] / 10,
      spawnY: tg[6] != null ? tg[6] / 10 : tg[1] / 10,
    }));
  }

  function applyInterpolatedSnapshot(dt) {
    if (guestSnapBuf.length === 0) return;
    const latest = guestSnapBuf[guestSnapBuf.length - 1];
    const targetSimT = Math.max(0, latest.simT - INTERP_DELAY);
    if (Math.abs(targetSimT - guestSimTime) > 0.25) guestSimTime = targetSimT;
    else guestSimTime += dt + (targetSimT - guestSimTime) * Math.min(1, dt * 8);
    state.elapsed = guestSimTime;

    let s0 = guestSnapBuf[0];
    let s1 = latest;
    for (let i = 0; i < guestSnapBuf.length - 1; i += 1) {
      if (guestSnapBuf[i].simT <= guestSimTime && guestSnapBuf[i + 1].simT >= guestSimTime) {
        s0 = guestSnapBuf[i];
        s1 = guestSnapBuf[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, s1.simT - s0.simT);
    const t = clamp((guestSimTime - s0.simT) / span, 0, 1.35);
    const mapA = new Map();
    s0.snap.f.forEach((row) => mapA.set(row[0], row));
    s1.snap.f.forEach((row) => {
      const id = row[0];
      let f = state.fighterMap.get(id);
      if (!f) {
        const slot = SLOT_DEFS.find((sl) => sl.id === id) || SLOT_DEFS[0];
        const style = STYLE_MAP.get(slotStyles[id]) || SAMURAI_STYLES[0];
        f = makeSamurai(slot, slotRoles[id], style, row[1] / 10, row[2] / 10, row[3] / 100);
        state.fighters.push(f);
        state.fighterMap.set(id, f);
      }
      const prev = mapA.get(id) || row;
      f.prevX = f.x; f.prevY = f.y;
      f.x = prev[1] / 10 + (row[1] / 10 - prev[1] / 10) * t;
      f.y = prev[2] / 10 + (row[2] / 10 - prev[2] / 10) * t;
      const angA = prev[3] / 100;
      f.facing = angA + normalizeAngle(row[3] / 100 - angA) * Math.min(1, t);
      f.prevRenderFacing = f.renderFacing;
      f.renderFacing = f.facing;
      f.hearts = row[4]; f.slashTimer = row[5] / 100; f.slashAngle = row[6] / 100; f.dashTimer = row[7] / 100;
      f.ultCharge = row[8]; f.invulnTimer = row[9] / 100; f.stunTimer = row[10] / 100; f.hurricaneTimer = row[11] / 100;
      f.alive = row[12] === 1;
      const buffs = row[13] || 0;
      f.speedBuffTimer = (buffs & 1) ? 1 : 0;
      f.dashBuffTimer = (buffs & 2) ? 1 : 0;
      f.slashBuffTimer = (buffs & 4) ? 1 : 0;
      f.isDashSlash = Boolean(buffs & 8);
      f.dashCooldown = row[14] / 100; f.slashCooldown = row[15] / 100; f.slashDir = row[16] || 1;
      if (netClient && netClient.mySlotId === f.id && guestLocalSlash.timer > 0 && f.slashTimer <= 0) {
        f.slashTimer = guestLocalSlash.timer; f.slashAngle = guestLocalSlash.angle; f.slashDir = guestLocalSlash.dir;
      }
      const sc = f.scarf;
      if (sc && sc.length > 0) {
        sc[0].x = f.x - Math.cos(f.renderFacing) * 6;
        sc[0].y = f.y - Math.sin(f.renderFacing) * 6;
        const blend = 1 - Math.exp(-18 * dt);
        for (let k = 1; k < sc.length; k += 1) {
          sc[k].x += (sc[k - 1].x - Math.cos(f.renderFacing) * 5 - sc[k].x) * blend;
          sc[k].y += (sc[k - 1].y - Math.sin(f.renderFacing) * 5 - sc[k].y) * blend;
        }
      }
    });
    if (guestLocalSlash.timer > 0) guestLocalSlash.timer = Math.max(0, guestLocalSlash.timer - dt);

    const bMapA = new Map();
    s0.snap.b.forEach((row) => bMapA.set(row[0], row));
    const nextBullets = [];
    s1.snap.b.forEach((row) => {
      const prev = bMapA.get(row[0]) || row;
      const x = prev[1] / 10 + (row[1] / 10 - prev[1] / 10) * t;
      const y = prev[2] / 10 + (row[2] / 10 - prev[2] / 10) * t;
      const old = state.bullets.find((item) => item.id === row[0]);
      const trail = old ? old.trail : [{ x, y }];
      if (old) {
        const lastPt = trail[trail.length - 1];
        if (!lastPt || (x - lastPt.x) ** 2 + (y - lastPt.y) ** 2 >= TRAIL_STEP_SQ) {
          trail.push({ x, y });
          if (trail.length > 10) trail.shift();
        }
      }
      nextBullets.push({ id: row[0], x, y, prevX: old ? old.x : x, prevY: old ? old.y : y, vx: row[3] / 10, vy: row[4] / 10, owner: row[5], rally: row[6], flashTimer: row[7] / 100, fromWindWallSplit: row[8] === 1, trail });
    });
    state.bullets = nextBullets;

    for (let i = pendingNetEvents.length - 1; i >= 0; i -= 1) {
      const ev = pendingNetEvents[i];
      if (guestSimTime >= ev.ts - 0.02 || latest.simT - ev.ts > 0.25) {
        playNetEvent(ev);
        pendingNetEvents.splice(i, 1);
      }
    }
    updateEffects(dt);
    updateActiveRally();
    syncHUD();
  }

  function playNetEvent(ev) {
    const k = ev.k;
    const d = ev.d || {};
    if (k === "sfx") {
      if (d.name === "slash") sound.slash();
      else if (d.name === "dash") sound.dash();
      else if (d.name === "fire") sound.fire();
      else if (d.name === "hit") sound.hit();
      else if (d.name === "clash") sound.clash();
      else if (d.name === "burst") sound.burst();
      else if (d.name === "deflect") sound.deflect(d.rally || 1);
      else if (d.name === "ultimate") sound.ultimate();
      else if (d.name === "koGong") sound.koGong();
      else if (d.name === "victory") sound.victory();
      else if (d.name === "roundStart") sound.roundStart();
      else if (d.name === "countdownTick") sound.countdownTick(false);
      else if (d.name === "pickup") sound.pickup(d.type || "speed");
    } else if (k === "fx") {
      if (d.type === "popup") spawnPopup(d.x, d.y, d.txt, d.col, d.sc || 1);
      else if (d.type === "burst") spawnParticles(d.x, d.y, d.n || 10, d.col || "#fff", 70, 220, 0.14, 0.3, 2, 4.5);
    }
  }

  // inline blob web worker so backgrounded host tab never freezes match for guests
  function startHostWorker() {
    if (hostWorker || typeof Worker === "undefined" || typeof Blob === "undefined") return;
    const src = "let id=null;onmessage=e=>{if(e.data==='start'&&!id){id=setInterval(()=>postMessage(1),8)}else if(e.data==='stop'&&id){clearInterval(id);id=null}};";
    try {
      const url = URL.createObjectURL(new Blob([src], { type: "application/javascript" }));
      hostWorker = new Worker(url);
      let lastWT = performance.now();
      hostWorker.onmessage = () => {
        if (!netClient || netClient.mode !== "host") return;
        const now = performance.now();
        const dt = Math.min(Math.max((now - lastWT) / 1000, 0), 0.05);
        lastWT = now;
        accumulator += dt;
        let steps = 0;
        while (accumulator >= FIXED_DT && steps < MAX_SUBSTEPS) {
          step(FIXED_DT);
          accumulator -= FIXED_DT;
          steps += 1;
        }
        if (steps >= MAX_SUBSTEPS) accumulator = 0;
        netSnapAccum += dt;
        if (netSnapAccum >= 1 / 60) {
          netSnapAccum %= 1 / 60;
          broadcastSnapshot();
        }
      };
      hostWorker.postMessage("start");
    } catch {
      hostWorker = null;
    }
  }

  function stopHostWorker() {
    if (!hostWorker) return;
    try { hostWorker.postMessage("stop"); hostWorker.terminate(); } catch {}
    hostWorker = null;
  }

  function setLobbyView(view) {
    const showLobby = view === "lobby";
    if (ui.mainMenu) ui.mainMenu.hidden = showLobby;
    if (ui.lobbyContent) ui.lobbyContent.hidden = !showLobby;
    if (showLobby) {
      renderLobby();
      renderMapPicker();
    }
  }

  function setNetUI(text, isError = false) {
    if (ui.netStatus) {
      ui.netStatus.textContent = text;
      ui.netStatus.classList.toggle("is-error", isError);
    }
    if (ui.menuNetStatus) {
      ui.menuNetStatus.textContent = text === "Offline" ? "" : text;
      ui.menuNetStatus.classList.toggle("is-error", isError);
    }
    const online = Boolean(netClient && netClient.mode !== "offline");
    if (ui.netControls) ui.netControls.hidden = online;
    if (ui.netActive) ui.netActive.hidden = !online;
    if (online && ui.netRoomPill) ui.netRoomPill.textContent = `ROOM: ${netClient.roomCode}`;
  }

  function initNetwork() {
    if (typeof window === "undefined" || !window.PongoNet) return;
    netClient = new window.PongoNet.PongoNetClient({
      onStatus: setNetUI,
      onHostOpen: () => {
        startHostWorker();
        broadcastLobbyState();
        renderLobby();
      },
      onGuestJoined: () => {
        const freeSlot = SLOT_DEFS.find((sl) => sl.id !== "p1" && !remoteSlots.has(sl.id));
        if (!freeSlot) return null;
        remoteSlots.add(freeSlot.id);
        slotRoles[freeSlot.id] = "human";
        slotReady[freeSlot.id] = false;
        renderLobby();
        setTimeout(() => broadcastLobbyState(), 60);
        return freeSlot.id;
      },
      onGuestLeft: (slotId) => {
        remoteSlots.delete(slotId);
        delete slotPings[slotId];
        delete slotReady[slotId];
        slotRoles[slotId] = "ai";
        const f = state.fighterMap.get(slotId);
        if (f) f.isRemote = false;
        renderLobby();
        broadcastLobbyState();
      },
      onGuestFast: (entry, msg) => {
        if (!entry.slotId || !msg || msg.t !== "in") return;
        const inp = inputs[entry.slotId];
        if (!inp) return;
        inp.up = Boolean(msg.u); inp.down = Boolean(msg.d); inp.left = Boolean(msg.l); inp.right = Boolean(msg.r);
        if (msg.s) inp.slashBuffer = INPUT_BUFFER_TIME;
        if (msg.da) inp.dashBuffer = INPUT_BUFFER_TIME;
        if (msg.ul) inp.ultBuffer = INPUT_BUFFER_TIME;
      },
      onGuestReliable: (entry, msg) => {
        if (!entry.slotId || !msg || msg.t !== "req" || msg.slotId !== entry.slotId) return;
        if (msg.kind === "style") cycleSlotStyle(entry.slotId, msg.dir || 1);
        else if (msg.kind === "team") toggleSlotTeam(entry.slotId);
        else if (msg.kind === "ult") cycleSlotUlt(entry.slotId, msg.dir || 1);
        else if (msg.kind === "name") setSlotName(entry.slotId, msg.value, true);
        else if (msg.kind === "ready") {
          slotReady[entry.slotId] = Boolean(msg.value);
          renderLobby();
          broadcastLobbyState();
        }
      },
      onJoinedRoom: () => { guestSnapBuf = []; pendingNetEvents = []; renderLobby(); },
      onRttUpdate: (slotId, rttMs) => {
        if (!slotId) return;
        slotPings[slotId] = rttMs;
        updateSlotPingEls(slotId);
      },
      onHostReliable: (msg) => {
        if (!msg) return;
        if (msg.t === "lobby") applyLobbyState(msg);
        else if (msg.t === "ev") pendingNetEvents.push(msg);
        else if (msg.t === "rtts" && msg.map) {
          Object.keys(msg.map).forEach((id) => {
            slotPings[id] = msg.map[id];
            updateSlotPingEls(id);
          });
        }
      },
      onHostFast: (msg) => { if (msg && msg.t === "s") applySnapshot(msg); },
      onDisconnected: () => {
        stopHostWorker();
        remoteSlots.clear();
        Object.keys(slotPings).forEach((k) => delete slotPings[k]);
        Object.keys(slotReady).forEach((k) => delete slotReady[k]);
        guestSnapBuf = [];
        pendingNetEvents = [];
        setNetUI("Offline");
        renderLobby();
      },
    });
  }
  initNetwork();

  function buildInviteUrl(code) {
    if (typeof window === "undefined" || !window.location) return code;
    const base = window.location.origin + window.location.pathname;
    return `${base}?room=${encodeURIComponent(code)}`;
  }

  if (ui.localPlayBtn) ui.localPlayBtn.addEventListener("click", () => {
    sound.unlock();
    setLobbyView("lobby");
  });
  if (ui.showJoinBtn) ui.showJoinBtn.addEventListener("click", () => {
    sound.unlock();
    if (ui.menuJoinRow) {
      const nextHidden = !ui.menuJoinRow.hidden;
      ui.menuJoinRow.hidden = nextHidden;
      if (!nextHidden && ui.joinCodeInput) ui.joinCodeInput.focus();
    }
  });
  if (ui.joinCodeInput) ui.joinCodeInput.addEventListener("keydown", (e) => {
    if (e.code === "Enter") {
      e.preventDefault();
      ui.joinBtn?.click();
    }
  });
  if (ui.backToMenuBtn) ui.backToMenuBtn.addEventListener("click", () => {
    sound.unlock();
    if (netClient && netClient.mode !== "offline") netClient.leaveRoom(false);
    setLobbyView("menu");
  });
  if (ui.hostBtn) ui.hostBtn.addEventListener("click", () => {
    sound.unlock();
    setLobbyView("lobby");
    netClient?.hostRoom();
  });
  if (ui.joinBtn) ui.joinBtn.addEventListener("click", () => {
    sound.unlock();
    const code = ui.joinCodeInput?.value || "";
    if (!code.trim()) {
      setNetUI("Enter a 4-letter room code", true);
      return;
    }
    setLobbyView("lobby");
    netClient?.joinRoom(code);
  });
  if (ui.leaveRoomBtn) ui.leaveRoomBtn.addEventListener("click", () => {
    netClient?.leaveRoom(false);
    setLobbyView("menu");
  });
  if (ui.copyCodeBtn) ui.copyCodeBtn.addEventListener("click", () => {
    if (netClient?.roomCode && navigator?.clipboard) {
      const url = buildInviteUrl(netClient.roomCode);
      navigator.clipboard.writeText(url).catch(() => {});
      setNetUI(`Link copied (${netClient.roomCode})`);
    }
  });

  // auto-fill & auto-join invite link (?room=XXXX) when opened from Discord
  if (typeof window !== "undefined" && window.location && window.location.search) {
    const params = new URLSearchParams(window.location.search);
    const inviteCode = window.PongoNet?.normalizeRoomCode(params.get("room") || "");
    if (inviteCode && inviteCode.length === 4) {
      if (ui.joinCodeInput) ui.joinCodeInput.value = inviteCode;
      setLobbyView("lobby");
      setNetUI(`Joining room ${inviteCode}...`);
      const tryAutoJoin = (attempts = 0) => {
        if (window.Peer) {
          netClient?.joinRoom(inviteCode);
        } else if (attempts < 20) {
          setTimeout(() => tryAutoJoin(attempts + 1), 200);
        } else {
          setNetUI(`Ready to join ${inviteCode} — click JOIN`, false);
        }
      };
      setTimeout(() => tryAutoJoin(0), 150);
    }
  }

  // fixed-timestep 240hz accumulator loop with sub-frame render interpolation
  let lastTs = performance.now();
  function frame(ts) {
    const rawDt = (ts - lastTs) / 1000;
    lastTs = ts;
    const clampedDt = Math.min(Math.max(rawDt, 0), 0.05);

    if (netClient && netClient.mode === "guest") {
      guestInputAccum += clampedDt;
      if (guestInputAccum >= 1 / 60) {
        guestInputAccum %= 1 / 60;
        netClient.sendToHostFast({
          t: "in", seq: guestInputSeq++, ...guestInputState,
          s: guestEdgeFlags.s, da: guestEdgeFlags.da, ul: guestEdgeFlags.ul,
        });
        guestEdgeFlags.s = 0; guestEdgeFlags.da = 0; guestEdgeFlags.ul = 0;
      }
      try {
        applyInterpolatedSnapshot(clampedDt);
        syncMeters();
        render(1);
      } catch (err) {
        console.error("guest frame error:", err);
        setNetUI(`Sync error: ${err?.message || err}`, true);
      }
      requestAnimationFrame(frame);
      return;
    }

    if (!hostWorker) {
      accumulator += clampedDt;
      let steps = 0;
      while (accumulator >= FIXED_DT && steps < MAX_SUBSTEPS) {
        step(FIXED_DT);
        accumulator -= FIXED_DT;
        steps += 1;
      }
      if (steps >= MAX_SUBSTEPS) accumulator = 0;
      if (netClient && netClient.mode === "host") {
        netSnapAccum += clampedDt;
        if (netSnapAccum >= 1 / 60) {
          netSnapAccum %= 1 / 60;
          broadcastSnapshot();
        }
      }
    }

    const alpha = state.hitstop > 0 || state.activeStorm ? 1 : clamp(accumulator / FIXED_DT, 0, 1);
    syncMeters();
    render(alpha);
    requestAnimationFrame(frame);
  }

  setMap("duckcourt");
  renderLobby();
  resetRound();
  setMode("title");
  requestAnimationFrame(frame);
})();
