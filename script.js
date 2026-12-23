    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');

    const LOGICAL_WIDTH = 960;
    const LOGICAL_HEIGHT = 540;
    const BORDER_OUTER = 18;
    const BORDER_INNER = 26;

    // Phase 2: Game State & Fixed-Timestep Loop
    const gameState = {
      mode: 'title', // 'title' | 'playing' | 'win' | 'lose'
      level: 1,
      dt: 0,
      time: 0,
      score: 0,
      restartCount: 0,
    };

    // Phase 9: Web Audio API Bell Synthesizer
    const BELL_NOTES = {
      C4: 261.63,
      E4: 329.63,
      G4: 392.00,
      B4: 493.88,
    };

    const audioEngine = {
      ctx: null,
      muted: false,

      init() {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (AudioCtx) {
            this.ctx = new AudioCtx();
          }
        }
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      },

      playBell(noteName, duration = 1.6, gainLevel = 0.16) {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const freq = typeof noteName === 'number' ? noteName : BELL_NOTES[noteName] || BELL_NOTES.C4;
        const now = this.ctx.currentTime;

        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(freq, now);

        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(freq * 1.003, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(gainLevel, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this.ctx.destination);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + duration + 0.05);
        osc2.stop(now + duration + 0.05);
      },

      // Phase 10: Mute toggle & sound helpers
      toggleMute() {
        this.muted = !this.muted;
        return this.muted;
      },

      playGateUnlockChord() {
        if (this.muted) return;
        this.init();
        const notes = ['C4', 'E4', 'G4', 'B4'];
        notes.forEach((n, idx) => {
          setTimeout(() => this.playBell(n, 1.8, 0.13), idx * 95);
        });
      },

      playStormHit() {
        if (this.muted) return;
        this.init();
        if (!this.ctx) return;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(118, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.32);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(340, now);
        filter.frequency.exponentialRampToValueAtTime(90, now + 0.32);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.22, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.4);
      },
    };

    function playGateUnlockChord() {
      audioEngine.playGateUnlockChord();
    }

    function playStormHit() {
      audioEngine.playStormHit();
    }

    const MUTE_BUTTON = { x: LOGICAL_WIDTH - 52, y: 48, r: 16 };

    function drawMuteButton() {
      ctx.save();
      ctx.translate(MUTE_BUTTON.x, MUTE_BUTTON.y);
      ctx.fillStyle = audioEngine.muted ? 'rgba(184, 74, 57, 0.18)' : 'rgba(201, 162, 75, 0.22)';
      ctx.strokeStyle = '#1B3249';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, MUTE_BUTTON.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Speaker icon
      ctx.fillStyle = '#1B3249';
      ctx.beginPath();
      ctx.moveTo(-6, -3);
      ctx.lineTo(-2, -3);
      ctx.lineTo(2, -7);
      ctx.lineTo(2, 7);
      ctx.lineTo(-2, 3);
      ctx.lineTo(-6, 3);
      ctx.closePath();
      ctx.fill();

      if (audioEngine.muted) {
        ctx.strokeStyle = '#B84A39';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(4, -5);
        ctx.lineTo(9, 5);
        ctx.moveTo(9, -5);
        ctx.lineTo(4, 5);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#1B3249';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(2, 0, 5, -0.7, 0.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(2, 0, 8, -0.7, 0.7);
        ctx.stroke();
      }
      ctx.restore();
    }

    const CHART_BOUNDS = {
      minX: BORDER_INNER + 4,
      maxX: LOGICAL_WIDTH - BORDER_INNER - 4,
      minY: BORDER_INNER + 4,
      maxY: LOGICAL_HEIGHT - BORDER_INNER - 4,
    };

    // Phase 3: Player Rig & Movement Physics
    const player = {
      x: LOGICAL_WIDTH / 2,
      y: LOGICAL_HEIGHT / 2,
      vx: 0,
      vy: 0,
      radius: 16,
      maxSpeed: 240,
      accel: 1050,
      drag: 4.8,
      aimAngle: -Math.PI / 2,
      // Phase 6: Dual-Battery State Variables
      batteries: [100, 100], // [Cell A, Cell B]
      activeCell: 0,
      dashActive: false,
      sputterTimer: 0,
      batteryRechargeRate: 34,
      batteryDrainRate: 72,
      rechargeSpeedThreshold: 35,
      // Phase 25 & 26: Magnetic Deflection & Hull Integrity
      hull: 3,
      maxHull: 3,
      invulnTimer: 0,
      inStormField: false,
    };

    // Phase 26 & 28: Juice (damage flash + screen shake)
    let damageFlash = 0;
    let shakeTimer = 0;
    let shakeMagnitude = 0;

    function triggerShake(magnitude = 5, duration = 0.18) {
      shakeMagnitude = Math.max(shakeMagnitude, magnitude);
      shakeTimer = Math.max(shakeTimer, duration);
    }

    // Phase 4: Azimuth Needle & Mouse Aiming
    const mouse = {
      x: LOGICAL_WIDTH / 2,
      y: LOGICAL_HEIGHT / 2 - 80,
    };

    function updateMousePos(e) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      mouse.x = (e.clientX - rect.left) * (LOGICAL_WIDTH / rect.width);
      mouse.y = (e.clientY - rect.top) * (LOGICAL_HEIGHT / rect.height);
    }

    canvas.addEventListener('mousemove', updateMousePos);
    window.addEventListener('mousemove', updateMousePos);

    function lerpAngle(current, target, t) {
      let diff = target - current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      return current + diff * t;
    }

    const keys = {};
    let rightMouseDown = false;
    window.addEventListener('keydown', (e) => {
      audioEngine.init();
      const code = e.code;
      keys[code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      if (code === 'KeyM' && !e.repeat) {
        audioEngine.toggleMute();
      }
      // Phase 22: Instant Restart (R) & Level Switching (1 / 2)
      if (code === 'Digit1' && !e.repeat) {
        loadLevel(1);
        gameState.mode = 'playing';
        return;
      }
      if (code === 'Digit2' && !e.repeat) {
        loadLevel(2);
        gameState.mode = 'playing';
        return;
      }
      if (code === 'KeyR' && !e.repeat && gameState.mode !== 'title') {
        gameState.restartCount += 1;
        loadLevel(gameState.level);
        gameState.mode = 'playing';
        return;
      }
      if (gameState.mode === 'title' && (code === 'Enter' || code === 'Space')) {
        loadLevel(1);
        gameState.mode = 'playing';
        playGateUnlockChord();
      } else if (gameState.mode === 'playing' && code === 'Space' && !e.repeat) {
        fireStrikerPulse();
      } else if ((gameState.mode === 'win' || gameState.mode === 'lose') && code === 'Enter' && !e.repeat) {
        gameState.restartCount += 1;
        const nextLevel = gameState.mode === 'win' && gameState.level === 1 ? 2 : gameState.level;
        loadLevel(nextLevel);
        gameState.mode = 'playing';
      }
    });
    window.addEventListener('keyup', (e) => {
      keys[e.code] = false;
    });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('mousedown', (e) => {
      audioEngine.init();
      updateMousePos(e);
      if (e.button === 0 && Math.hypot(mouse.x - MUTE_BUTTON.x, mouse.y - MUTE_BUTTON.y) <= MUTE_BUTTON.r + 2) {
        audioEngine.toggleMute();
        return;
      }
      if (e.button === 2) {
        rightMouseDown = true;
      }
      if (gameState.mode === 'title' && e.button === 0) {
        loadLevel(1);
        gameState.mode = 'playing';
        playGateUnlockChord();
      } else if (gameState.mode === 'playing' && e.button === 0) {
        fireStrikerPulse();
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) {
        rightMouseDown = false;
      }
    });

    // Phase 5: Rhumb-Line Wake Trail
    const wakeTrail = [];
    const WAKE_MAX_POINTS = 28;
    let wakeSampleTimer = 0;

    // Phase 8: Dash Afterimage Ghosts
    const dashGhosts = [];
    let ghostSampleTimer = 0;

    function updateDashGhosts(dt) {
      if (player.dashActive) {
        ghostSampleTimer += dt;
        if (ghostSampleTimer >= 0.028) {
          ghostSampleTimer = 0;
          dashGhosts.push({
            x: player.x,
            y: player.y,
            angle: player.aimAngle,
            alpha: 0.65,
          });
        }
      }
      for (let i = dashGhosts.length - 1; i >= 0; i--) {
        dashGhosts[i].alpha -= dt * 2.8;
        if (dashGhosts[i].alpha <= 0) {
          dashGhosts.splice(i, 1);
        }
      }
    }

    function drawDashGhosts() {
      if (dashGhosts.length === 0) return;
      ctx.save();
      for (const g of dashGhosts) {
        ctx.save();
        ctx.translate(g.x, g.y);
        ctx.strokeStyle = `rgba(64, 178, 168, ${g.alpha.toFixed(3)})`;
        ctx.fillStyle = `rgba(64, 178, 168, ${(g.alpha * 0.28).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    function updateWake(dt) {
      wakeSampleTimer += dt;
      if (wakeSampleTimer >= 0.025) {
        wakeSampleTimer = 0;
        const speed = Math.hypot(player.vx, player.vy);
        if (speed > 10) {
          wakeTrail.push({ x: player.x, y: player.y, alpha: 1 });
          if (wakeTrail.length > WAKE_MAX_POINTS) {
            wakeTrail.shift();
          }
        }
      }
      for (let i = wakeTrail.length - 1; i >= 0; i--) {
        wakeTrail[i].alpha -= dt * 1.1;
        if (wakeTrail[i].alpha <= 0) {
          wakeTrail.splice(i, 1);
        }
      }
    }

    function drawWake() {
      if (wakeTrail.length < 2) return;
      ctx.save();
      for (let i = 1; i < wakeTrail.length; i++) {
        const prev = wakeTrail[i - 1];
        const curr = wakeTrail[i];
        const ratio = i / wakeTrail.length;
        ctx.strokeStyle = `rgba(27, 50, 73, ${(curr.alpha * ratio * 0.55).toFixed(3)})`;
        ctx.lineWidth = 1.2 + ratio * 1.6;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Phase 11: Bell Node Data Structure & Rendering
    const bells = [
      { id: 0, x: 240, y: 170, note: 'C', radius: 26, ringTimer: 0, maxRingTime: 4.5 },
      { id: 1, x: 720, y: 170, note: 'E', radius: 26, ringTimer: 0, maxRingTime: 4.5 },
      { id: 2, x: 240, y: 375, note: 'G', radius: 26, ringTimer: 0, maxRingTime: 4.5 },
      { id: 3, x: 720, y: 375, note: 'B', radius: 26, ringTimer: 0, maxRingTime: 4.5 },
    ];

    function updateBells(dt) {
      for (const bell of bells) {
        if (bell.ringTimer > 0) {
          bell.ringTimer = Math.max(0, bell.ringTimer - dt);
        }
      }
    }

    // Phase 13: Particles (ink-ripple rings, bursts)
    const particles = [];

    function spawnRipple(x, y, startRadius, endRadius, color = '#1B3249', duration = 0.75) {
      particles.push({
        type: 'ripple',
        x,
        y,
        r: startRadius,
        endR: endRadius,
        color,
        life: duration,
        maxLife: duration,
      });
    }

    function updateParticles(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        if (p.type === 'burst') {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= Math.exp(-3.2 * dt);
          p.vy *= Math.exp(-3.2 * dt);
        }
      }
    }

    function drawParticles() {
      if (particles.length === 0) return;
      ctx.save();
      for (const p of particles) {
        const t = 1 - p.life / p.maxLife;
        const alpha = Math.max(0, 1 - t);
        if (p.type === 'ripple') {
          const radius = p.r + (p.endR - p.r) * t;
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = alpha * 0.75;
          ctx.lineWidth = 2.4 * (1 - t * 0.5);
          ctx.beginPath();
          ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.type === 'burst') {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - t * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    function drawBells() {
      ctx.save();
      for (const bell of bells) {
        ctx.save();
        ctx.translate(bell.x, bell.y);

        // Phase 13: Shrinking verdigris (#47A89A) radial progress arc when ringing
        if (bell.ringTimer > 0) {
          const ratio = bell.ringTimer / bell.maxRingTime;
          ctx.strokeStyle = 'rgba(71, 168, 154, 0.22)';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.arc(0, 0, bell.radius + 7, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = '#47A89A';
          ctx.lineWidth = 4.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, bell.radius + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
          ctx.stroke();
          ctx.lineCap = 'butt';
        }

        // Soft ink shadow
        ctx.fillStyle = 'rgba(27, 50, 73, 0.16)';
        ctx.beginPath();
        ctx.arc(2, 3, bell.radius, 0, Math.PI * 2);
        ctx.fill();

        // Outer concentric brass circle
        ctx.fillStyle = '#C9A24B';
        ctx.strokeStyle = '#1B3249';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, bell.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Middle parchment ring
        ctx.fillStyle = '#F7EED7';
        ctx.strokeStyle = '#1B3249';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(0, 0, bell.radius - 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner brass bezel
        ctx.strokeStyle = '#9A762A';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, bell.radius - 10, 0, Math.PI * 2);
        ctx.stroke();

        // Center letter note (C, E, G, B)
        ctx.fillStyle = '#1B3249';
        ctx.font = 'bold 18px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(bell.note, 0, 1);

        ctx.restore();
      }
      ctx.restore();
    }

    // Phase 12: Azimuth Striker Pulse
    const strikerPulses = [];
    const STRIKER_RANGE = 115;
    const STRIKER_HALF_ANGLE = 0.42; // cone half-angle in radians

    function fireStrikerPulse() {
      const pulse = {
        x: player.x,
        y: player.y,
        angle: player.aimAngle,
        range: STRIKER_RANGE,
        halfAngle: STRIKER_HALF_ANGLE,
        life: 0.24,
        maxLife: 0.24,
        hitBell: false,
      };
      strikerPulses.push(pulse);

      // Check cone/ray intersection against each bell
      for (const bell of bells) {
        const dx = bell.x - player.x;
        const dy = bell.y - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= STRIKER_RANGE + bell.radius) {
          const angleToBell = Math.atan2(dy, dx);
          let diff = angleToBell - player.aimAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const angularAllowance = STRIKER_HALF_ANGLE + Math.atan2(bell.radius, Math.max(dist, 1));
          if (Math.abs(diff) <= angularAllowance) {
            bell.ringTimer = bell.maxRingTime;
            pulse.hitBell = true;
            audioEngine.playBell(`${bell.note}4`, 1.75, 0.16);
            spawnRipple(bell.x, bell.y, bell.radius, bell.radius + 46, '#1B3249', 0.72);
            spawnRipple(bell.x, bell.y, bell.radius + 2, bell.radius + 32, '#47A89A', 0.55);
          }
        }
      }
    }

    function updateStrikerPulses(dt) {
      for (let i = strikerPulses.length - 1; i >= 0; i--) {
        strikerPulses[i].life -= dt;
        if (strikerPulses[i].life <= 0) {
          strikerPulses.splice(i, 1);
        }
      }
    }

    function drawStrikerPulses() {
      if (strikerPulses.length === 0) return;
      ctx.save();
      for (const p of strikerPulses) {
        const t = 1 - p.life / p.maxLife;
        const alpha = (1 - t) * 0.72;
        const currentRadius = player.radius + (p.range - player.radius) * Math.min(1, t * 1.15);

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);

        // Filled acoustic cone wave
        ctx.fillStyle = p.hitBell
          ? `rgba(64, 178, 168, ${(alpha * 0.28).toFixed(3)})`
          : `rgba(201, 162, 75, ${(alpha * 0.22).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, currentRadius, -p.halfAngle, p.halfAngle);
        ctx.closePath();
        ctx.fill();

        // Crisp leading acoustic arc
        ctx.strokeStyle = p.hitBell
          ? `rgba(64, 178, 168, ${alpha.toFixed(3)})`
          : `rgba(27, 50, 73, ${(alpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, currentRadius, -p.halfAngle, p.halfAngle);
        ctx.stroke();

        // Secondary trailing ripple
        if (currentRadius > player.radius + 16) {
          ctx.strokeStyle = `rgba(201, 162, 75, ${(alpha * 0.65).toFixed(3)})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, currentRadius - 14, -p.halfAngle * 0.85, p.halfAngle * 0.85);
          ctx.stroke();
        }

        ctx.restore();
      }
      ctx.restore();
    }

    // Phase 14: Acoustic Gate Data & Rendering
    let gates = [
      {
        id: 0,
        x1: 350,
        y1: 145,
        x2: 610,
        y2: 145,
        requiredNotes: ['C', 'E', 'G'],
        unlocked: false,
        unlockAnim: 0,
      },
    ];

    // Phase 15: Ink-burst particle helper & harmonic chord detection
    function spawnInkBurst(x, y, count = 22) {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.28;
        const speed = 60 + Math.random() * 145;
        particles.push({
          type: 'burst',
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2.5 + Math.random() * 3.5,
          color: i % 3 === 0 ? '#47A89A' : i % 2 === 0 ? '#C9A24B' : '#1B3249',
          life: 0.55 + Math.random() * 0.35,
          maxLife: 0.9,
        });
      }
      spawnRipple(x, y, 10, 88, '#47A89A', 0.85);
    }

    // Phase 16: Circle-to-line-segment gate collision blocking
    function resolveGateCollisions() {
      const halfThick = 5;
      for (const gate of gates) {
        if (gate.unlocked) continue;
        const abx = gate.x2 - gate.x1;
        const aby = gate.y2 - gate.y1;
        const abLenSq = abx * abx + aby * aby;
        if (abLenSq < 1e-6) continue;
        const apx = player.x - gate.x1;
        const apy = player.y - gate.y1;
        const t = Math.max(0, Math.min(1, (apx * abx + apy * aby) / abLenSq));
        const cx = gate.x1 + abx * t;
        const cy = gate.y1 + aby * t;
        const dx = player.x - cx;
        const dy = player.y - cy;
        const dist = Math.hypot(dx, dy);
        const minDist = player.radius + halfThick;

        if (dist < minDist) {
          let nx = 0;
          let ny = -1;
          if (dist > 1e-5) {
            nx = dx / dist;
            ny = dy / dist;
          } else {
            const len = Math.sqrt(abLenSq);
            nx = -aby / len;
            ny = abx / len;
          }
          const push = minDist - dist;
          player.x += nx * push;
          player.y += ny * push;
          const vn = player.vx * nx + player.vy * ny;
          if (vn < 0) {
            player.vx -= vn * nx;
            player.vy -= vn * ny;
          }
        }
      }
    }

    function updateGates(dt) {
      for (const gate of gates) {
        if (gate.unlocked) {
          gate.unlockAnim = Math.min(1, gate.unlockAnim + dt * 1.4);
          continue;
        }
        const allRinging = gate.requiredNotes.every((note) =>
          bells.some((b) => b.note === note && b.ringTimer > 0)
        );
        if (allRinging && gate.requiredNotes.length > 0) {
          gate.unlocked = true;
          gate.unlockAnim = 0;
          const mx = (gate.x1 + gate.x2) / 2;
          const my = (gate.y1 + gate.y2) / 2;
          playGateUnlockChord();
          spawnInkBurst(mx, my, 26);
          gameState.score += 100;
        }
      }
    }

    function drawHarmonicLinks() {
      ctx.save();
      const dashOffset = -gameState.time * 28;
      for (const gate of gates) {
        if (gate.unlocked) continue;
        const mx = (gate.x1 + gate.x2) / 2;
        const my = (gate.y1 + gate.y2) / 2;

        for (const bell of bells) {
          if (bell.ringTimer <= 0 || !gate.requiredNotes.includes(bell.note)) continue;
          const ratio = bell.ringTimer / bell.maxRingTime;
          ctx.strokeStyle = `rgba(201, 162, 75, ${(0.35 + ratio * 0.55).toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.lineDashOffset = dashOffset;
          ctx.beginPath();
          ctx.moveTo(bell.x, bell.y);
          ctx.lineTo(mx, my);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    function drawGates() {
      ctx.save();
      for (const gate of gates) {
        const dx = gate.x2 - gate.x1;
        const dy = gate.y2 - gate.y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const mx = (gate.x1 + gate.x2) / 2;
        const my = (gate.y1 + gate.y2) / 2;

        if (gate.unlocked) {
          // Faint open sea-lane indicator
          const alpha = Math.max(0.14, 0.55 * (1 - gate.unlockAnim));
          ctx.strokeStyle = `rgba(71, 168, 154, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 8]);
          ctx.beginPath();
          ctx.moveTo(gate.x1, gate.y1);
          ctx.lineTo(gate.x2, gate.y2);
          ctx.stroke();
          ctx.setLineDash([]);
          continue;
        }

        // Etched double ink lines
        const offset = 3.5;
        ctx.strokeStyle = '#1B3249';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(gate.x1 + nx * offset, gate.y1 + ny * offset);
        ctx.lineTo(gate.x2 + nx * offset, gate.y2 + ny * offset);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(gate.x1 - nx * offset, gate.y1 - ny * offset);
        ctx.lineTo(gate.x2 - nx * offset, gate.y2 - ny * offset);
        ctx.stroke();

        // Brass anchor pylons
        [
          [gate.x1, gate.y1],
          [gate.x2, gate.y2],
        ].forEach(([px, py]) => {
          ctx.fillStyle = '#C9A24B';
          ctx.strokeStyle = '#1B3249';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });

        // Glowing note glyphs showing required chord
        const count = gate.requiredNotes.length;
        const spacing = 28;
        const startOffset = -((count - 1) * spacing) / 2;
        const pulse = 0.72 + 0.28 * Math.sin(gameState.time * 4.2);

        gate.requiredNotes.forEach((note, idx) => {
          const tx = mx + (dx / len) * (startOffset + idx * spacing);
          const ty = my + (dy / len) * (startOffset + idx * spacing);
          const isRinging = bells.some((b) => b.note === note && b.ringTimer > 0);

          ctx.fillStyle = isRinging
            ? '#47A89A'
            : `rgba(238, 220, 184, 0.96)`;
          ctx.strokeStyle = isRinging ? '#1B3249' : `rgba(201, 162, 75, ${pulse.toFixed(3)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(tx, ty, 11, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isRinging ? '#F7EED7' : '#1B3249';
          ctx.font = 'bold 12px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(note, tx, ty + 0.5);
        });
      }
      ctx.restore();
    }

    // Phase 17: Beacon Goal & Win Condition
    let beacon = {
      x: LOGICAL_WIDTH / 2,
      y: 78,
      radius: 22,
      angle: 0,
    };
    let completionTime = 0;

    function updateBeacon(dt) {
      beacon.angle += dt * 1.45;
      const dist = Math.hypot(player.x - beacon.x, player.y - beacon.y);
      if (dist <= player.radius + beacon.radius) {
        gameState.mode = 'win';
        completionTime = gameState.time;
        playGateUnlockChord();
        spawnInkBurst(beacon.x, beacon.y, 32);
      }
    }

    function drawBeacon() {
      ctx.save();
      ctx.translate(beacon.x, beacon.y);

      // Spinning lighthouse light beams
      ctx.save();
      ctx.rotate(beacon.angle);
      for (let i = 0; i < 2; i++) {
        ctx.rotate(Math.PI);
        const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 74);
        grad.addColorStop(0, 'rgba(255, 232, 160, 0.55)');
        grad.addColorStop(1, 'rgba(255, 232, 160, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 74, -0.26, 0.26);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Outer stone/brass ring
      ctx.fillStyle = '#C9A24B';
      ctx.strokeStyle = '#1B3249';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, beacon.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner glowing lantern core
      ctx.fillStyle = '#FFF3C4';
      ctx.strokeStyle = '#1B3249';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, beacon.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 4-point star emblem
      ctx.fillStyle = '#B84A39';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // Phase 18: Level Loader & Reset Function
    let storms = [];

    function loadLevel(levelNum) {
      gameState.level = levelNum;
      gameState.time = 0;
      completionTime = 0;

      // Reset onboarding prompts on Level 1
      onboarding.moved = false;
      onboarding.struck = false;
      onboarding.dashed = false;
      onboarding.moveAlpha = 1;
      onboarding.strikeAlpha = 1;
      onboarding.dashAlpha = 1;

      // Reset transient arrays
      wakeTrail.length = 0;
      dashGhosts.length = 0;
      strikerPulses.length = 0;
      particles.length = 0;
      storms = [];

      // Reset player
      player.vx = 0;
      player.vy = 0;
      player.aimAngle = -Math.PI / 2;
      player.batteries = [100, 100];
      player.activeCell = 0;
      player.dashActive = false;
      player.sputterTimer = 0;
      player.hull = player.maxHull;
      player.invulnTimer = 0;
      player.inStormField = false;
      damageFlash = 0;
      shakeTimer = 0;

      // Populate level layout
      bells.length = 0;
      if (levelNum === 2) {
        // Phase 21: Level 2 â€” The Declination Squall (Multi-Node Layout)
        player.x = LOGICAL_WIDTH / 2;
        player.y = 468;
        bells.push(
          { id: 0, x: 165, y: 390, note: 'C', radius: 24, ringTimer: 0, maxRingTime: 4.5 },
          { id: 1, x: 795, y: 390, note: 'G', radius: 24, ringTimer: 0, maxRingTime: 4.5 },
          { id: 2, x: 185, y: 205, note: 'E', radius: 24, ringTimer: 0, maxRingTime: 4.5 },
          { id: 3, x: 775, y: 205, note: 'B', radius: 24, ringTimer: 0, maxRingTime: 4.5 }
        );
        gates = [
          {
            id: 0,
            x1: 310,
            y1: 300,
            x2: 650,
            y2: 300,
            requiredNotes: ['C', 'G'],
            unlocked: false,
            unlockAnim: 0,
          },
          {
            id: 1,
            x1: 330,
            y1: 145,
            x2: 630,
            y2: 145,
            requiredNotes: ['C', 'E', 'G', 'B'],
            unlocked: false,
            unlockAnim: 0,
          },
        ];
        beacon = { x: LOGICAL_WIDTH / 2, y: 74, radius: 22, angle: 0 };

        // Phase 23: Declination Storms for Level 2
        storms = [
          {
            x: 290,
            y: 375,
            radius: 30,
            outerRadius: 96,
            path: [
              { x: 290, y: 375 },
              { x: 670, y: 375 },
            ],
            pathIndex: 1,
            speed: 140,
            state: 'telegraph',
            timer: 2.0,
            angle: 0,
          },
          {
            x: 660,
            y: 225,
            radius: 28,
            outerRadius: 92,
            path: [
              { x: 660, y: 225 },
              { x: 300, y: 225 },
            ],
            pathIndex: 1,
            speed: 155,
            state: 'telegraph',
            timer: 2.0,
            angle: 0,
          },
        ];
      } else {
        // Level 1 â€” The Calm Lagoon
        player.x = LOGICAL_WIDTH / 2;
        player.y = 435;
        bells.push(
          { id: 0, x: 360, y: 290, note: 'C', radius: 26, ringTimer: 0, maxRingTime: 4.5 },
          { id: 1, x: 480, y: 245, note: 'E', radius: 26, ringTimer: 0, maxRingTime: 4.5 },
          { id: 2, x: 600, y: 290, note: 'G', radius: 26, ringTimer: 0, maxRingTime: 4.5 }
        );
        gates = [
          {
            id: 0,
            x1: 350,
            y1: 150,
            x2: 610,
            y2: 150,
            requiredNotes: ['C', 'E', 'G'],
            unlocked: false,
            unlockAnim: 0,
          },
        ];
        beacon = { x: LOGICAL_WIDTH / 2, y: 78, radius: 22, angle: 0 };
      }
    }

    // Phase 23, 24, 25, 26: Declination Storms (Patrol, Telegraph, Deflection, Damage)
    function updateStorms(dt) {
      if (player.invulnTimer > 0) {
        player.invulnTimer = Math.max(0, player.invulnTimer - dt);
      }
      if (damageFlash > 0) {
        damageFlash = Math.max(0, damageFlash - dt * 2.4);
      }
      player.inStormField = false;

      for (const s of storms) {
        s.angle += dt * (s.state === 'active' ? 3.2 : 1.1);
        if (s.state === 'telegraph') {
          s.timer -= dt;
          if (s.timer <= 0) {
            s.state = 'active';
          }
        } else {
          const target = s.path[s.pathIndex];
          const dx = target.x - s.x;
          const dy = target.y - s.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 4) {
            s.x = target.x;
            s.y = target.y;
            s.pathIndex = (s.pathIndex + 1) % s.path.length;
            s.state = 'telegraph';
            s.timer = 2.0;
          } else {
            s.x += (dx / dist) * s.speed * dt;
            s.y += (dy / dist) * s.speed * dt;
          }
        }

        // Only apply field deflection & damage while actively playing
        if (gameState.mode !== 'playing') continue;

        const pdx = player.x - s.x;
        const pdy = player.y - s.y;
        const pdist = Math.hypot(pdx, pdy);

        // Phase 25: Magnetic Needle Deflection (Â±25Â° sine wobble)
        if (pdist < s.outerRadius + player.radius) {
          player.inStormField = true;
          const wobble = Math.sin(gameState.time * 18) * ((25 * Math.PI) / 180) * dt * 6;
          player.aimAngle += wobble;
        }

        // Phase 26: Storm Core Collision & Hull Damage
        if (pdist < s.radius + player.radius && player.invulnTimer <= 0) {
          const nx = pdist > 1e-4 ? pdx / pdist : 0;
          const ny = pdist > 1e-4 ? pdy / pdist : -1;
          player.vx = nx * 360;
          player.vy = ny * 360;
          player.hull -= 1;
          player.invulnTimer = 1.2;
          damageFlash = 0.85;
          playStormHit();
          triggerShake(8, 0.28);
          spawnRipple(player.x, player.y, player.radius, player.radius + 48, '#B8423A', 0.45);
          if (player.hull <= 0) {
            player.hull = 0;
            gameState.mode = 'lose';
          }
        }
      }
    }

    function drawStorms() {
      if (storms.length === 0) return;
      ctx.save();
      for (const s of storms) {
        // Phase 24: Pulsing dashed crimson warning path during telegraph
        if (s.state === 'telegraph') {
          const target = s.path[s.pathIndex];
          const pulse = 0.35 + 0.45 * Math.abs(Math.sin(gameState.time * 5));
          ctx.save();
          ctx.strokeStyle = `rgba(184, 66, 58, ${pulse.toFixed(3)})`;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([8, 8]);
          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(target.x, target.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(target.x, target.y, s.radius * 0.55, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(s.x, s.y);

        // Outer magnetic deflection field
        const fieldGrad = ctx.createRadialGradient(0, 0, s.radius * 0.5, 0, 0, s.outerRadius);
        fieldGrad.addColorStop(0, 'rgba(184, 66, 58, 0.24)');
        fieldGrad.addColorStop(1, 'rgba(184, 66, 58, 0)');
        ctx.fillStyle = fieldGrad;
        ctx.beginPath();
        ctx.arc(0, 0, s.outerRadius, 0, Math.PI * 2);
        ctx.fill();

        // Swirling crimson ink vortex
        ctx.rotate(s.angle);
        ctx.fillStyle = 'rgba(184, 66, 58, 0.28)';
        ctx.strokeStyle = '#B8423A';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, s.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Rotating compass hash marks
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (s.radius - 7), Math.sin(a) * (s.radius - 7));
          ctx.lineTo(Math.cos(a) * (s.radius + 5), Math.sin(a) * (s.radius + 5));
          ctx.stroke();
        }

        // Inner swirling eye
        ctx.strokeStyle = 'rgba(120, 32, 26, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, s.radius * 0.45, 0.3, Math.PI * 1.45);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, s.radius * 0.22, Math.PI, Math.PI * 2.2);
        ctx.stroke();

        ctx.restore();
      }
      ctx.restore();
    }

    // Phase 19: Level 1 Cartographer Guide Lines (The Calm Lagoon)
    function drawLevelGuides() {
      if (gameState.level !== 1) return;
      ctx.save();
      ctx.strokeStyle = 'rgba(27, 50, 73, 0.19)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 7]);

      // Start -> C -> E -> G -> Gate -> Beacon
      ctx.beginPath();
      ctx.moveTo(LOGICAL_WIDTH / 2, 435);
      ctx.lineTo(360, 290);
      ctx.lineTo(480, 245);
      ctx.lineTo(600, 290);
      ctx.lineTo(LOGICAL_WIDTH / 2, 150);
      ctx.lineTo(beacon.x, beacon.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Faint chart subtitle
      ctx.fillStyle = 'rgba(27, 50, 73, 0.42)';
      ctx.font = 'italic 13px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.fillText('Chart I â€” The Calm Lagoon', BORDER_INNER + 16, LOGICAL_HEIGHT - BORDER_INNER - 14);
      ctx.restore();
    }

    // Phase 20: Level 1 Diegetic Onboarding Prompts
    const onboarding = {
      moved: false,
      struck: false,
      dashed: false,
      moveAlpha: 1,
      strikeAlpha: 1,
      dashAlpha: 1,
    };

    function updateOnboarding(dt) {
      if (gameState.level !== 1) return;
      if (Math.hypot(player.vx, player.vy) > 35) onboarding.moved = true;
      if (player.dashActive) onboarding.dashed = true;
      if (bells.some((b) => b.ringTimer > 0)) onboarding.struck = true;

      if (onboarding.moved) onboarding.moveAlpha = Math.max(0, onboarding.moveAlpha - dt * 1.6);
      if (onboarding.struck) onboarding.strikeAlpha = Math.max(0, onboarding.strikeAlpha - dt * 1.6);
      if (onboarding.dashed) onboarding.dashAlpha = Math.max(0, onboarding.dashAlpha - dt * 1.6);
    }

    function drawOnboardingPrompts() {
      if (gameState.level !== 1) return;
      ctx.save();
      ctx.font = 'italic 13px Georgia, serif';
      ctx.textAlign = 'center';

      const prompts = [
        { text: 'WASD Move', x: player.x, y: player.y + 38, alpha: onboarding.moveAlpha },
        { text: 'Click Bell', x: 360, y: 334, alpha: onboarding.strikeAlpha },
        { text: 'Shift Dash', x: player.x + 68, y: player.y - 26, alpha: onboarding.dashAlpha },
      ];

      for (const p of prompts) {
        if (p.alpha <= 0.02) continue;
        ctx.fillStyle = `rgba(27, 50, 73, ${(p.alpha * 0.72).toFixed(3)})`;
        ctx.fillText(p.text, p.x, p.y);
      }
      ctx.restore();
    }

    // Phase 27: Brass Instrument HUD
    function drawHUD() {
      ctx.save();

      // Top-Left: Chart label + active gate chord note badges
      const chartLabel = gameState.level === 2 ? 'CHART II' : 'CHART I';
      ctx.fillStyle = 'rgba(238, 220, 184, 0.88)';
      ctx.strokeStyle = '#1B3249';
      ctx.lineWidth = 1.5;
      ctx.fillRect(BORDER_INNER + 10, BORDER_INNER + 10, 178, 38);
      ctx.strokeRect(BORDER_INNER + 10, BORDER_INNER + 10, 178, 38);

      ctx.fillStyle = '#1B3249';
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(chartLabel, BORDER_INNER + 20, BORDER_INNER + 29);

      const activeGate = gates.find((g) => !g.unlocked);
      if (activeGate) {
        const badgeStart = BORDER_INNER + 96;
        activeGate.requiredNotes.forEach((note, idx) => {
          const isRinging = bells.some((b) => b.note === note && b.ringTimer > 0);
          const bx = badgeStart + idx * 22;
          const by = BORDER_INNER + 29;
          ctx.fillStyle = isRinging ? '#47A89A' : '#F7EED7';
          ctx.strokeStyle = '#1B3249';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.arc(bx, by, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isRinging ? '#F7EED7' : '#1B3249';
          ctx.font = 'bold 10px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText(note, bx, by + 0.5);
        });
      }

      // Top-Right: 3 Hull diamond pips + compact timer (left of mute button)
      const hudRight = LOGICAL_WIDTH - 92;
      ctx.fillStyle = 'rgba(238, 220, 184, 0.88)';
      ctx.strokeStyle = '#1B3249';
      ctx.lineWidth = 1.5;
      ctx.fillRect(hudRight - 140, BORDER_INNER + 10, 140, 38);
      ctx.strokeRect(hudRight - 140, BORDER_INNER + 10, 140, 38);

      for (let i = 0; i < player.maxHull; i++) {
        const dx = hudRight - 122 + i * 22;
        const dy = BORDER_INNER + 29;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = i < player.hull ? '#B8423A' : 'rgba(27, 50, 73, 0.16)';
        ctx.strokeStyle = '#1B3249';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-5.5, -5.5, 11, 11);
        ctx.strokeRect(-5.5, -5.5, 11, 11);
        ctx.restore();
      }

      ctx.fillStyle = '#1B3249';
      ctx.font = 'bold 13px Georgia, serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${gameState.time.toFixed(1)}s`, hudRight - 12, BORDER_INNER + 29);

      // Bottom-Center: Dual-Battery Gauge (two segmented brass capsules)
      const gaugeY = LOGICAL_HEIGHT - BORDER_INNER - 24;
      const capW = 92;
      const capH = 12;
      const gap = 14;
      [0, 1].forEach((idx) => {
        const x = idx === 0 ? LOGICAL_WIDTH / 2 - capW - gap / 2 : LOGICAL_WIDTH / 2 + gap / 2;
        const pct = Math.max(0, Math.min(1, player.batteries[idx] / 100));

        ctx.fillStyle = 'rgba(27, 50, 73, 0.18)';
        ctx.fillRect(x, gaugeY - capH / 2, capW, capH);

        ctx.fillStyle = player.sputterTimer > 0
          ? '#B8423A'
          : idx === 0
            ? '#47A89A'
            : '#C9A24B';
        ctx.fillRect(x, gaugeY - capH / 2, capW * pct, capH);

        ctx.strokeStyle = '#1B3249';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x, gaugeY - capH / 2, capW, capH);

        // Segment ticks
        ctx.beginPath();
        for (let s = 1; s < 4; s++) {
          const sx = x + (capW * s) / 4;
          ctx.moveTo(sx, gaugeY - capH / 2);
          ctx.lineTo(sx, gaugeY + capH / 2);
        }
        ctx.strokeStyle = 'rgba(27, 50, 73, 0.45)';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      ctx.restore();
    }

    function drawParchmentBackground() {
      // Base aged nautical parchment fill
      ctx.fillStyle = '#EEDCB8';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // Subtle radial aging vignette
      const vignette = ctx.createRadialGradient(
        LOGICAL_WIDTH / 2,
        LOGICAL_HEIGHT / 2,
        LOGICAL_HEIGHT * 0.3,
        LOGICAL_WIDTH / 2,
        LOGICAL_HEIGHT / 2,
        LOGICAL_WIDTH * 0.65
      );
      vignette.addColorStop(0, 'rgba(255, 248, 230, 0.22)');
      vignette.addColorStop(1, 'rgba(130, 96, 52, 0.18)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // Faint compass-grid overlay
      ctx.save();
      ctx.strokeStyle = 'rgba(27, 50, 73, 0.10)';
      ctx.lineWidth = 1;

      const gridStep = 60;
      for (let x = BORDER_INNER + gridStep; x < LOGICAL_WIDTH - BORDER_INNER; x += gridStep) {
        ctx.beginPath();
        ctx.moveTo(x, BORDER_INNER);
        ctx.lineTo(x, LOGICAL_HEIGHT - BORDER_INNER);
        ctx.stroke();
      }
      for (let y = BORDER_INNER + gridStep; y < LOGICAL_HEIGHT - BORDER_INNER; y += gridStep) {
        ctx.beginPath();
        ctx.moveTo(BORDER_INNER, y);
        ctx.lineTo(LOGICAL_WIDTH - BORDER_INNER, y);
        ctx.stroke();
      }

      // Faint central compass rose circles & rhumb rays
      const cx = LOGICAL_WIDTH / 2;
      const cy = LOGICAL_HEIGHT / 2;
      ctx.strokeStyle = 'rgba(27, 50, 73, 0.12)';
      [90, 180, 270].forEach((r) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      });

      for (let i = 0; i < 16; i++) {
        const angle = (i * Math.PI) / 8;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(angle) * 24, cy + Math.sin(angle) * 24);
        ctx.lineTo(cx + Math.cos(angle) * 320, cy + Math.sin(angle) * 320);
        ctx.stroke();
      }
      ctx.restore();

      // Double-line ink border (#1B3249)
      ctx.save();
      ctx.strokeStyle = '#1B3249';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(
        BORDER_OUTER,
        BORDER_OUTER,
        LOGICAL_WIDTH - BORDER_OUTER * 2,
        LOGICAL_HEIGHT - BORDER_OUTER * 2
      );

      ctx.lineWidth = 1;
      ctx.strokeRect(
        BORDER_INNER,
        BORDER_INNER,
        LOGICAL_WIDTH - BORDER_INNER * 2,
        LOGICAL_HEIGHT - BORDER_INNER * 2
      );
      ctx.restore();
    }

    function updatePlayer(dt) {
      // Phase 7: Sputter timer & Dash input
      if (player.sputterTimer > 0) {
        player.sputterTimer = Math.max(0, player.sputterTimer - dt);
      }

      const wantsDash = Boolean(keys['ShiftLeft'] || keys['ShiftRight'] || rightMouseDown);
      const hasCharge = player.batteries[0] > 0 || player.batteries[1] > 0;
      player.dashActive = wantsDash && hasCharge && player.sputterTimer <= 0;

      if (player.dashActive) {
        // Ensure activeCell points to a cell with charge
        if (player.batteries[player.activeCell] <= 0) {
          player.activeCell = 1 - player.activeCell;
        }
        player.batteries[player.activeCell] = Math.max(
          0,
          player.batteries[player.activeCell] - player.batteryDrainRate * dt
        );

        // Switch cell when Cell A hits 0; sputter if both hit 0
        if (player.batteries[player.activeCell] <= 0) {
          const other = 1 - player.activeCell;
          if (player.batteries[other] > 0) {
            player.activeCell = other;
          } else {
            player.dashActive = false;
            player.sputterTimer = 1.15;
          }
        }
      }

      const dashSpeed = 520;
      const effectiveMaxSpeed = player.dashActive
        ? dashSpeed
        : player.sputterTimer > 0
          ? player.maxSpeed * 0.45
          : player.maxSpeed;

      if (player.dashActive) {
        player.vx = Math.cos(player.aimAngle) * dashSpeed;
        player.vy = Math.sin(player.aimAngle) * dashSpeed;
      } else {
        let ix = 0;
        let iy = 0;
        if (keys['KeyW'] || keys['ArrowUp']) iy -= 1;
        if (keys['KeyS'] || keys['ArrowDown']) iy += 1;
        if (keys['KeyA'] || keys['ArrowLeft']) ix -= 1;
        if (keys['KeyD'] || keys['ArrowRight']) ix += 1;

        if (ix !== 0 || iy !== 0) {
          const len = Math.hypot(ix, iy);
          ix /= len;
          iy /= len;
          player.vx += ix * player.accel * dt;
          player.vy += iy * player.accel * dt;
        }

        // Water-like damping
        const damping = Math.exp(-player.drag * dt);
        player.vx *= damping;
        player.vy *= damping;
      }

      // Clamp speed
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > effectiveMaxSpeed) {
        player.vx = (player.vx / speed) * effectiveMaxSpeed;
        player.vy = (player.vy / speed) * effectiveMaxSpeed;
      }

      player.x += player.vx * dt;
      player.y += player.vy * dt;

      // Clamp inside parchment chart bounds
      const minX = CHART_BOUNDS.minX + player.radius;
      const maxX = CHART_BOUNDS.maxX - player.radius;
      const minY = CHART_BOUNDS.minY + player.radius;
      const maxY = CHART_BOUNDS.maxY - player.radius;
      if (player.x < minX) { player.x = minX; player.vx = 0; }
      if (player.x > maxX) { player.x = maxX; player.vx = 0; }
      if (player.y < minY) { player.y = minY; player.vy = 0; }
      if (player.y > maxY) { player.y = maxY; player.vy = 0; }

      // Phase 16: Circle-to-line-segment collision with locked gates
      resolveGateCollisions();

      // Smoothly aim brass azimuth needle toward cursor
      const targetAngle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
      player.aimAngle = lerpAngle(player.aimAngle, targetAngle, Math.min(1, dt * 16));

      // Phase 6: Recharge batteries when below low speed threshold
      if (!player.dashActive && speed < player.rechargeSpeedThreshold) {
        const rate = player.batteryRechargeRate * dt;
        if (player.batteries[0] < 100) {
          player.batteries[0] = Math.min(100, player.batteries[0] + rate);
        } else if (player.batteries[1] < 100) {
          player.batteries[1] = Math.min(100, player.batteries[1] + rate);
        }
        if (player.batteries[player.activeCell] <= 0 && player.batteries[1 - player.activeCell] > 0) {
          player.activeCell = 1 - player.activeCell;
        }
      }
    }

    function drawPlayer() {
      ctx.save();
      ctx.translate(player.x, player.y);

      // Phase 8: Two miniature curved battery arcs around the player rig
      const arcRadius = player.radius + 7.5;
      const cellA = player.batteries[0] / 100;
      const cellB = player.batteries[1] / 100;
      const arcSpan = Math.PI * 0.62;

      // Cell A track (left arc)
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(27, 50, 73, 0.18)';
      ctx.beginPath();
      ctx.arc(0, 0, arcRadius, Math.PI - arcSpan / 2, Math.PI + arcSpan / 2);
      ctx.stroke();
      if (cellA > 0) {
        ctx.strokeStyle = player.sputterTimer > 0 ? '#B84A39' : '#3C9E95';
        ctx.beginPath();
        ctx.arc(0, 0, arcRadius, Math.PI + arcSpan / 2 - arcSpan * cellA, Math.PI + arcSpan / 2);
        ctx.stroke();
      }

      // Cell B track (right arc)
      ctx.strokeStyle = 'rgba(27, 50, 73, 0.18)';
      ctx.beginPath();
      ctx.arc(0, 0, arcRadius, -arcSpan / 2, arcSpan / 2);
      ctx.stroke();
      if (cellB > 0) {
        ctx.strokeStyle = player.sputterTimer > 0 ? '#B84A39' : '#C9A24B';
        ctx.beginPath();
        ctx.arc(0, 0, arcRadius, -arcSpan / 2, -arcSpan / 2 + arcSpan * cellB);
        ctx.stroke();
      }
      ctx.lineCap = 'butt';

      // Phase 8: Brass thruster burst while dashing
      if (player.dashActive) {
        ctx.save();
        ctx.rotate(player.aimAngle + Math.PI);
        const flicker = 0.85 + Math.random() * 0.35;
        ctx.fillStyle = 'rgba(201, 162, 75, 0.72)';
        ctx.beginPath();
        ctx.moveTo(player.radius - 1, -6);
        ctx.lineTo(player.radius + 22 * flicker, 0);
        ctx.lineTo(player.radius - 1, 6);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(64, 196, 184, 0.80)';
        ctx.beginPath();
        ctx.moveTo(player.radius, -3.5);
        ctx.lineTo(player.radius + 14 * flicker, 0);
        ctx.lineTo(player.radius, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Subtle sighting arc extending ahead of the rig
      ctx.save();
      ctx.rotate(player.aimAngle);
      ctx.strokeStyle = 'rgba(27, 50, 73, 0.28)';
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 34, -0.38, 0.38);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(player.radius + 10, 0);
      ctx.lineTo(player.radius + 46, 0);
      ctx.strokeStyle = 'rgba(201, 162, 75, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // Soft ink shadow
      ctx.fillStyle = 'rgba(27, 50, 73, 0.20)';
      ctx.beginPath();
      ctx.arc(2, 4, player.radius, 0, Math.PI * 2);
      ctx.fill();

      // Brass hull ring
      ctx.fillStyle = '#C9A24B';
      ctx.strokeStyle = '#1B3249';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner enamel dial
      ctx.fillStyle = '#F7EED7';
      ctx.beginPath();
      ctx.arc(0, 0, player.radius - 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(27, 50, 73, 0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Brass azimuth needle
      ctx.save();
      ctx.rotate(player.aimAngle);
      // Forward pointer (brass/crimson tip)
      ctx.beginPath();
      ctx.moveTo(player.radius + 10, 0);
      ctx.lineTo(-2, -4.5);
      ctx.lineTo(2, 0);
      ctx.lineTo(-2, 4.5);
      ctx.closePath();
      ctx.fillStyle = '#B84A39';
      ctx.fill();
      ctx.strokeStyle = '#1B3249';
      ctx.lineWidth = 1;
      ctx.stroke();
      // Rear counterweight
      ctx.beginPath();
      ctx.moveTo(-player.radius + 3, 0);
      ctx.lineTo(0, -3);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fillStyle = '#C9A24B';
      ctx.fill();
      ctx.restore();

      // Center pivot pin
      ctx.fillStyle = '#1B3249';
      ctx.beginPath();
      ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    function update(dt) {
      gameState.dt = dt;
      if (shakeTimer > 0) {
        shakeTimer = Math.max(0, shakeTimer - dt);
      }
      if (gameState.mode === 'playing') {
        gameState.time += dt;
        updatePlayer(dt);
        updateWake(dt);
        updateDashGhosts(dt);
        updateBells(dt);
        updateGates(dt);
        updateStrikerPulses(dt);
        updateParticles(dt);
        updateStorms(dt);
        updateBeacon(dt);
        updateOnboarding(dt);
      }
    }

    function render() {
      ctx.save();
      if (shakeTimer > 0) {
        const mag = shakeMagnitude * (shakeTimer / 0.25);
        ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
      }

      drawParchmentBackground();

      if (gameState.mode === 'playing') {
        drawLevelGuides();
        drawBeacon();
        drawHarmonicLinks();
        drawGates();
        drawBells();
        drawStorms();
        drawParticles();
        drawWake();
        drawStrikerPulses();
        drawDashGhosts();
        drawPlayer();
        drawOnboardingPrompts();
        drawHUD();
      }

      // Phase 26: Crimson border flash on storm damage
      if (damageFlash > 0) {
        ctx.save();
        ctx.strokeStyle = `rgba(184, 66, 58, ${damageFlash.toFixed(3)})`;
        ctx.lineWidth = 14;
        ctx.strokeRect(7, 7, LOGICAL_WIDTH - 14, LOGICAL_HEIGHT - 14);
        ctx.restore();
      }

      if (gameState.mode === 'lose') {
        drawStorms();
        ctx.save();
        ctx.fillStyle = 'rgba(238, 220, 184, 0.92)';
        ctx.fillRect(LOGICAL_WIDTH / 2 - 220, LOGICAL_HEIGHT / 2 - 78, 440, 156);
        ctx.strokeStyle = '#B8423A';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(LOGICAL_WIDTH / 2 - 220, LOGICAL_HEIGHT / 2 - 78, 440, 156);
        ctx.fillStyle = '#B8423A';
        ctx.textAlign = 'center';
        ctx.font = 'bold 30px Georgia, serif';
        ctx.fillText('LOST TO DECLINATION', LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 18);
        ctx.fillStyle = '#1B3249';
        ctx.font = 'italic 15px Georgia, serif';
        ctx.fillText('Press R or Enter to restart chart', LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 24);
        ctx.restore();
      }

      if (gameState.mode === 'win') {
        drawBeacon();
        drawParticles();
        ctx.save();
        ctx.fillStyle = 'rgba(238, 220, 184, 0.88)';
        ctx.fillRect(LOGICAL_WIDTH / 2 - 210, LOGICAL_HEIGHT / 2 - 78, 420, 156);
        ctx.strokeStyle = '#1B3249';
        ctx.lineWidth = 2;
        ctx.strokeRect(LOGICAL_WIDTH / 2 - 210, LOGICAL_HEIGHT / 2 - 78, 420, 156);
        ctx.fillStyle = '#1B3249';
        ctx.textAlign = 'center';
        ctx.font = 'bold 34px Georgia, serif';
        ctx.fillText('CHART CLEARED', LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 22);
        ctx.font = '18px Georgia, serif';
        ctx.fillText(`Time: ${completionTime.toFixed(1)}s`, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 16);
        ctx.font = 'italic 14px Georgia, serif';
        ctx.fillStyle = 'rgba(27, 50, 73, 0.8)';
        const prompt = gameState.level === 1
          ? 'Press Enter for Chart II  â€¢  R to Replay'
          : 'Press R or Enter to Replay Chart II';
        ctx.fillText(prompt, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 48);
        ctx.restore();
      }

      if (gameState.mode === 'title') {
        ctx.save();
        ctx.fillStyle = '#1B3249';
        ctx.textAlign = 'center';
        ctx.font = 'bold 42px Georgia, serif';
        ctx.fillText('COMPASS CARILLON', LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 22);
        ctx.font = 'italic 16px Georgia, serif';
        ctx.fillStyle = 'rgba(27, 50, 73, 0.78)';
        ctx.fillText('Click or press Enter / Space to begin', LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 16);
        ctx.restore();
      }

      drawMuteButton();
      ctx.restore();
    }

    let lastTimestamp = 0;
    function gameLoop(timestamp) {
      if (!lastTimestamp) lastTimestamp = timestamp;
      const rawDt = (timestamp - lastTimestamp) / 1000;
      lastTimestamp = timestamp;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      update(dt);
      render();
      requestAnimationFrame(gameLoop);
    }

    requestAnimationFrame(gameLoop);
