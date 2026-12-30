import React, {useEffect, useRef} from 'react';

interface PlanetConfig {
  name: string;
  orbitFactor: number; // fraction of max orbit radius
  radius: number; // base px at scale=1
  speed: number; // radians per second
  initialAngle: number;
  colors: [string, string, string]; // highlight, mid, shadow
  glowColor?: string;
  hasMoon?: boolean;
  rings?: {
    inner: number;
    outer: number;
    color: string;
    tilt: number; // radians
  };
  stripe?: string;
  iceCap?: boolean;
}

const PLANETS: PlanetConfig[] = [
  {
    name: 'Mercúrio',
    orbitFactor: 0.19,
    radius: 6.2,
    speed: 0.58,
    initialAngle: 0.65,
    colors: ['#e4e4e7', '#9498a6', '#3f3f46'],
  },
  {
    name: 'Vênus',
    orbitFactor: 0.275,
    radius: 10.5,
    speed: 0.4,
    initialAngle: 2.45,
    colors: ['#fff4d8', '#dfad5e', '#6f4c24'],
    glowColor: 'rgba(245, 198, 108, 0.34)',
  },
  {
    name: 'Terra',
    orbitFactor: 0.37,
    radius: 12.6,
    speed: 0.28,
    initialAngle: 0.95,
    colors: ['#74c6ff', '#1e70cf', '#0b254a'],
    glowColor: 'rgba(56, 189, 248, 0.48)',
    hasMoon: true,
  },
  {
    name: 'Marte',
    orbitFactor: 0.465,
    radius: 8.8,
    speed: 0.21,
    initialAngle: 5.5,
    colors: ['#f4976c', '#c14d30', '#4c1a12'],
    glowColor: 'rgba(235, 110, 74, 0.3)',
    iceCap: true,
  },
  {
    name: 'Júpiter',
    orbitFactor: 0.61,
    radius: 26.5,
    speed: 0.12,
    initialAngle: 1.55,
    colors: ['#f6e3c5', '#cd915e', '#553620'],
    stripe: 'rgba(178, 96, 54, 0.58)',
    glowColor: 'rgba(226, 178, 124, 0.24)',
  },
  {
    name: 'Saturno',
    orbitFactor: 0.76,
    radius: 21.5,
    speed: 0.085,
    initialAngle: 3.55,
    colors: ['#faecc0', '#cda96c', '#594726'],
    stripe: 'rgba(186, 152, 92, 0.42)',
    glowColor: 'rgba(242, 216, 150, 0.26)',
    rings: {
      inner: 1.36,
      outer: 2.42,
      color: 'rgba(236, 212, 156, 0.72)',
      tilt: -0.32,
    },
  },
  {
    name: 'Urano',
    orbitFactor: 0.89,
    radius: 14.2,
    speed: 0.058,
    initialAngle: 0.18,
    colors: ['#bef5ff', '#4cb8c9', '#164c5a'],
    glowColor: 'rgba(103, 232, 249, 0.34)',
    rings: {
      inner: 1.34,
      outer: 1.62,
      color: 'rgba(165, 243, 252, 0.38)',
      tilt: 1.22,
    },
  },
  {
    name: 'Netuno',
    orbitFactor: 1.0,
    radius: 13.5,
    speed: 0.042,
    initialAngle: 4.55,
    colors: ['#85b7ff', '#2555d4', '#0d1e5c'],
    glowColor: 'rgba(59, 130, 246, 0.4)',
  },
];

interface Star {
  x: number;
  y: number;
  r: number;
  alpha: number;
  twinkleSpeed: number;
  phase: number;
  tint: string;
}

interface Asteroid {
  angle: number;
  orbitOffset: number;
  speed: number;
  size: number;
  alpha: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  length: number;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SolarSystemBackdrop: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const rng = mulberry32(42077);

    const starTints = ['#ffffff', '#e0f2fe', '#bae6fd', '#fef3c7', '#e2e8f0'];
    const stars: Star[] = Array.from({length: 210}, () => ({
      x: rng(),
      y: rng(),
      r: rng() < 0.85 ? 0.6 + rng() * 0.9 : 1.5 + rng() * 0.8,
      alpha: 0.28 + rng() * 0.72,
      twinkleSpeed: 0.8 + rng() * 2.2,
      phase: rng() * Math.PI * 2,
      tint: starTints[Math.floor(rng() * starTints.length)],
    }));

    const asteroids: Asteroid[] = Array.from({length: 140}, () => ({
      angle: rng() * Math.PI * 2,
      orbitOffset: 0.515 + rng() * 0.042,
      speed: 0.14 + rng() * 0.048,
      size: 0.8 + rng() * 1.45,
      alpha: 0.22 + rng() * 0.46,
    }));

    let shootingStar: ShootingStar | null = null;
    let nextShootAt = 3.5;

    let width = 1;
    let height = 1;
    let dpr = 1;

    const bgCanvas = document.createElement('canvas');
    const bgCtx = bgCanvas.getContext('2d');
    const sunCanvas = document.createElement('canvas');
    const sunCtx = sunCanvas.getContext('2d');
    let cachedSunSize = 1;

    // Only twinkle a subset of bright hero stars each frame for silky mobile performance
    const twinkleIndices = stars
      .map((s, idx) => (s.r >= 1.15 ? idx : -1))
      .filter((idx) => idx >= 0)
      .slice(0, 28);

    const buildStaticBackdrop = () => {
      if (!bgCtx) return;
      bgCanvas.width = Math.round(width * dpr);
      bgCanvas.height = Math.round(height * dpr);
      bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Deep obsidian space background
      const bg = bgCtx.createRadialGradient(
        width * 0.58,
        height * 0.48,
        10,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.85
      );
      bg.addColorStop(0, '#081226');
      bg.addColorStop(0.45, '#03060f');
      bg.addColorStop(1, '#010205');
      bgCtx.fillStyle = bg;
      bgCtx.fillRect(0, 0, width, height);

      // Subtle Milky Way / nebula diagonal haze
      const nebula = bgCtx.createLinearGradient(0, height * 0.9, width, height * 0.1);
      nebula.addColorStop(0, 'rgba(0, 120, 255, 0)');
      nebula.addColorStop(0.42, 'rgba(0, 148, 255, 0.06)');
      nebula.addColorStop(0.58, 'rgba(99, 102, 241, 0.05)');
      nebula.addColorStop(1, 'rgba(0, 120, 255, 0)');
      bgCtx.fillStyle = nebula;
      bgCtx.fillRect(0, 0, width, height);

      // Base starfield (static stars drawn once)
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        bgCtx.globalAlpha = s.alpha * (s.r >= 1.15 ? 0.55 : 0.9);
        bgCtx.fillStyle = s.tint;
        bgCtx.beginPath();
        bgCtx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
        bgCtx.fill();
      }
      bgCtx.globalAlpha = 1;

      // Cache large Sun corona + photosphere sprite once per resize
      const isDesktop = width >= 768;
      const maxRx = isDesktop ? Math.min(width * 0.55, height * 0.94) : Math.min(width * 0.62, height * 0.54);
      const scale = Math.max(0.68, Math.min(1.25, maxRx / 520));
      const sunR = Math.max(32, 54 * scale);
      cachedSunSize = Math.ceil(sunR * 8.6);
      sunCanvas.width = Math.round(cachedSunSize * dpr);
      sunCanvas.height = Math.round(cachedSunSize * dpr);
      if (sunCtx) {
        sunCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const cx = cachedSunSize / 2;
        const cy = cachedSunSize / 2;
        sunCtx.clearRect(0, 0, cachedSunSize, cachedSunSize);

        const outer = sunCtx.createRadialGradient(cx, cy, sunR * 0.35, cx, cy, sunR * 4.2);
        outer.addColorStop(0, 'rgba(255, 206, 102, 0.58)');
        outer.addColorStop(0.24, 'rgba(255, 142, 34, 0.28)');
        outer.addColorStop(0.55, 'rgba(249, 115, 22, 0.08)');
        outer.addColorStop(1, 'rgba(0, 0, 0, 0)');
        sunCtx.fillStyle = outer;
        sunCtx.beginPath();
        sunCtx.arc(cx, cy, sunR * 4.2, 0, Math.PI * 2);
        sunCtx.fill();

        const inner = sunCtx.createRadialGradient(cx, cy, sunR * 0.82, cx, cy, sunR * 1.72);
        inner.addColorStop(0, 'rgba(255, 236, 174, 0.92)');
        inner.addColorStop(0.5, 'rgba(255, 162, 46, 0.36)');
        inner.addColorStop(1, 'rgba(255, 120, 20, 0)');
        sunCtx.fillStyle = inner;
        sunCtx.beginPath();
        sunCtx.arc(cx, cy, sunR * 1.72, 0, Math.PI * 2);
        sunCtx.fill();

        const core = sunCtx.createRadialGradient(
          cx - sunR * 0.16,
          cy - sunR * 0.16,
          sunR * 0.08,
          cx,
          cy,
          sunR
        );
        core.addColorStop(0, '#fffef4');
        core.addColorStop(0.28, '#ffe685');
        core.addColorStop(0.65, '#ff9c24');
        core.addColorStop(0.92, '#e3550b');
        core.addColorStop(1, '#b83204');
        sunCtx.fillStyle = core;
        sunCtx.beginPath();
        sunCtx.arc(cx, cy, sunR, 0, Math.PI * 2);
        sunCtx.fill();
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildStaticBackdrop();
    };

    resize();
    window.addEventListener('resize', resize);

    const drawRingHalf = (
      px: number,
      py: number,
      pr: number,
      rings: NonNullable<PlanetConfig['rings']>,
      front: boolean
    ) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(rings.tilt);
      ctx.beginPath();
      const start = front ? 0 : Math.PI;
      const end = front ? Math.PI : Math.PI * 2;

      const rxOuter = pr * rings.outer;
      const ryOuter = rxOuter * 0.3;
      const rxInner = pr * rings.inner;
      const ryInner = rxInner * 0.3;

      ctx.ellipse(0, 0, rxOuter, ryOuter, 0, start, end, false);
      ctx.ellipse(0, 0, rxInner, ryInner, 0, end, start, true);
      ctx.closePath();

      const grad = ctx.createRadialGradient(0, 0, rxInner * 0.85, 0, 0, rxOuter);
      grad.addColorStop(0, 'rgba(255, 240, 200, 0.12)');
      grad.addColorStop(0.28, rings.color);
      grad.addColorStop(0.62, 'rgba(180, 155, 115, 0.38)');
      grad.addColorStop(0.84, rings.color);
      grad.addColorStop(1, 'rgba(232, 208, 152, 0.06)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    };

    const drawPlanet = (
      p: PlanetConfig,
      px: number,
      py: number,
      sunX: number,
      sunY: number,
      pr: number,
      elapsed: number
    ) => {
      if (p.rings) {
        drawRingHalf(px, py, pr, p.rings, false);
      }

      if (p.glowColor) {
        const halo = ctx.createRadialGradient(px, py, pr * 0.65, px, py, pr * 2.2);
        halo.addColorStop(0, p.glowColor);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(px, py, pr * 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      const dx = sunX - px;
      const dy = sunY - py;
      const dist = Math.hypot(dx, dy) || 1;
      const lx = px + (dx / dist) * pr * 0.48;
      const ly = py + (dy / dist) * pr * 0.48;

      const bodyGrad = ctx.createRadialGradient(lx, ly, pr * 0.08, px, py, pr * 1.15);
      bodyGrad.addColorStop(0, p.colors[0]);
      bodyGrad.addColorStop(0.45, p.colors[1]);
      bodyGrad.addColorStop(1, p.colors[2]);

      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = bodyGrad;
      ctx.fillRect(px - pr - 1, py - pr - 1, pr * 2 + 2, pr * 2 + 2);

      if (p.stripe) {
        ctx.fillStyle = p.stripe;
        ctx.fillRect(px - pr, py - pr * 0.45, pr * 2, pr * 0.22);
        ctx.fillRect(px - pr, py + pr * 0.08, pr * 2, pr * 0.18);
        ctx.fillStyle = 'rgba(255, 245, 224, 0.22)';
        ctx.fillRect(px - pr, py - pr * 0.16, pr * 2, pr * 0.14);
        if (p.name === 'Júpiter') {
          ctx.fillStyle = 'rgba(196, 78, 48, 0.58)';
          ctx.beginPath();
          ctx.ellipse(px + pr * 0.2, py + pr * 0.22, pr * 0.22, pr * 0.12, -0.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (p.name === 'Terra') {
        ctx.fillStyle = 'rgba(46, 178, 108, 0.68)';
        ctx.beginPath();
        ctx.ellipse(px - pr * 0.22, py - pr * 0.15, pr * 0.34, pr * 0.22, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(px + pr * 0.28, py + pr * 0.2, pr * 0.25, pr * 0.18, 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.ellipse(px - pr * 0.05, py - pr * 0.4, pr * 0.48, pr * 0.11, 0.1, 0, Math.PI * 2);
        ctx.fill();
      }

      if (p.iceCap) {
        ctx.fillStyle = 'rgba(241, 245, 249, 0.65)';
        ctx.beginPath();
        ctx.ellipse(px, py - pr * 0.85, pr * 0.38, pr * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const shadowGrad = ctx.createRadialGradient(lx, ly, pr * 0.35, px, py, pr * 1.15);
      shadowGrad.addColorStop(0, 'rgba(0,0,0,0)');
      shadowGrad.addColorStop(1, 'rgba(2, 4, 12, 0.56)');
      ctx.fillStyle = shadowGrad;
      ctx.fillRect(px - pr - 1, py - pr - 1, pr * 2 + 2, pr * 2 + 2);

      ctx.restore();

      if (p.rings) {
        drawRingHalf(px, py, pr, p.rings, true);
      }

      if (p.hasMoon) {
        const moonAngle = elapsed * 2.1;
        const moonDist = pr * 2.1;
        const mx = px + Math.cos(moonAngle) * moonDist;
        const my = py + Math.sin(moonAngle) * moonDist * 0.52;
        const mr = Math.max(1.5, pr * 0.27);
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawSun = (sunX: number, sunY: number, sunR: number, elapsed: number) => {
      const pulse = 1 + Math.sin(elapsed * 1.35) * 0.028;
      const drawSize = cachedSunSize * pulse;
      ctx.drawImage(sunCanvas, sunX - drawSize / 2, sunY - drawSize / 2, drawSize, drawSize);

      // Subtle animated solar surface glow ring for close-up richness
      ctx.save();
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      ctx.clip();
      const flare = ctx.createRadialGradient(
        sunX + Math.cos(elapsed * 0.7) * sunR * 0.24,
        sunY + Math.sin(elapsed * 0.9) * sunR * 0.2,
        sunR * 0.04,
        sunX,
        sunY,
        sunR * 0.92
      );
      flare.addColorStop(0, 'rgba(255, 255, 224, 0.34)');
      flare.addColorStop(0.45, 'rgba(255, 180, 60, 0.1)');
      flare.addColorStop(1, 'rgba(220, 72, 10, 0)');
      ctx.fillStyle = flare;
      ctx.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
      ctx.restore();
    };

    const renderFrame = (elapsed: number, dt: number) => {
      // Single fast blit of cached deep space + nebula + starfield
      ctx.drawImage(bgCanvas, 0, 0, width, height);

      // Gentle twinkle only on hero stars
      for (let i = 0; i < twinkleIndices.length; i++) {
        const s = stars[twinkleIndices[i]];
        const twinkle = 0.25 + 0.75 * Math.abs(Math.sin(elapsed * s.twinkleSpeed + s.phase));
        ctx.globalAlpha = s.alpha * twinkle;
        ctx.fillStyle = s.tint;
        ctx.fillRect(s.x * width - s.r * 0.7, s.y * height - s.r * 0.7, s.r * 1.4, s.r * 1.4);
      }
      ctx.globalAlpha = 1;

      if (!reducedMotion) {
        if (!shootingStar && elapsed >= nextShootAt) {
          shootingStar = {
            x: (0.15 + Math.random() * 0.65) * width,
            y: (0.04 + Math.random() * 0.32) * height,
            vx: 420 + Math.random() * 180,
            vy: 170 + Math.random() * 100,
            life: 0,
            maxLife: 0.72 + Math.random() * 0.35,
            length: 90 + Math.random() * 60,
          };
          nextShootAt = elapsed + 6 + Math.random() * 7;
        }
        if (shootingStar) {
          shootingStar.life += dt;
          shootingStar.x += shootingStar.vx * dt;
          shootingStar.y += shootingStar.vy * dt;
          const progress = shootingStar.life / shootingStar.maxLife;
          if (progress >= 1) {
            shootingStar = null;
          } else {
            const fade = Math.sin(progress * Math.PI);
            const norm = Math.hypot(shootingStar.vx, shootingStar.vy) || 1;
            const tx = shootingStar.x - (shootingStar.vx / norm) * shootingStar.length;
            const ty = shootingStar.y - (shootingStar.vy / norm) * shootingStar.length;
            const shootGrad = ctx.createLinearGradient(shootingStar.x, shootingStar.y, tx, ty);
            shootGrad.addColorStop(0, `rgba(224, 242, 254, ${fade * 0.92})`);
            shootGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.strokeStyle = shootGrad;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(shootingStar.x, shootingStar.y);
            ctx.lineTo(tx, ty);
            ctx.stroke();
          }
        }
      }

      const isDesktop = width >= 768;
      const sunX = isDesktop ? width * 0.59 : width * 0.5;
      const sunY = isDesktop ? height * 0.48 : height * 0.44;
      const maxRx = isDesktop ? Math.min(width * 0.55, height * 0.94) : Math.min(width * 0.62, height * 0.54);
      const tiltRatio = isDesktop ? 0.46 : 0.56;
      const scale = Math.max(0.68, Math.min(1.25, maxRx / 520));
      const sunR = Math.max(32, 54 * scale);

      for (const p of PLANETS) {
        const rx = maxRx * p.orbitFactor;
        const ry = rx * tiltRatio;
        ctx.strokeStyle =
          p.name === 'Terra'
            ? 'rgba(56, 189, 248, 0.24)'
            : 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = p.name === 'Terra' ? 1.1 : 0.85;
        ctx.beginPath();
        ctx.ellipse(sunX, sunY, rx, ry, -0.06, 0, Math.PI * 2);
        ctx.stroke();
      }

      const cosTilt = Math.cos(-0.06);
      const sinTilt = Math.sin(-0.06);
      const projectOrbit = (orbitFactor: number, angle: number) => {
        const rx = maxRx * orbitFactor;
        const ry = rx * tiltRatio;
        const lx = Math.cos(angle) * rx;
        const ly = Math.sin(angle) * ry;
        return {
          x: sunX + lx * cosTilt - ly * sinTilt,
          y: sunY + lx * sinTilt + ly * cosTilt,
          depth: Math.sin(angle),
        };
      };

      const backAsteroids: Array<{x: number; y: number; size: number; alpha: number}> = [];
      const frontAsteroids: Array<{x: number; y: number; size: number; alpha: number}> = [];
      for (let i = 0; i < asteroids.length; i++) {
        const a = asteroids[i];
        const pos = projectOrbit(a.orbitOffset, a.angle + elapsed * a.speed);
        const item = {x: pos.x, y: pos.y, size: a.size * scale, alpha: a.alpha};
        if (pos.depth < 0) backAsteroids.push(item);
        else frontAsteroids.push(item);
      }

      const renderedPlanets = PLANETS.map((p) => {
        const angle = p.initialAngle + elapsed * p.speed;
        const pos = projectOrbit(p.orbitFactor, angle);
        const perspectiveScale = 0.86 + (pos.depth + 1) * 0.12;
        return {
          p,
          x: pos.x,
          y: pos.y,
          depth: pos.depth,
          r: Math.max(2.3, p.radius * scale * perspectiveScale),
        };
      });

      const backPlanets = renderedPlanets
        .filter((item) => item.depth < 0)
        .sort((a, b) => a.depth - b.depth);
      const frontPlanets = renderedPlanets
        .filter((item) => item.depth >= 0)
        .sort((a, b) => a.depth - b.depth);

      for (const a of backAsteroids) {
        ctx.fillStyle = `rgba(186, 200, 224, ${a.alpha * 0.72})`;
        ctx.fillRect(a.x, a.y, a.size * 1.4, a.size * 1.4);
      }

      for (const item of backPlanets) {
        drawPlanet(item.p, item.x, item.y, sunX, sunY, item.r, elapsed);
      }

      drawSun(sunX, sunY, sunR, elapsed);

      for (const a of frontAsteroids) {
        ctx.fillStyle = `rgba(203, 213, 225, ${a.alpha})`;
        ctx.fillRect(a.x, a.y, a.size * 1.4, a.size * 1.4);
      }

      for (const item of frontPlanets) {
        drawPlanet(item.p, item.x, item.y, sunX, sunY, item.r, elapsed);
      }
    };

    if (reducedMotion) {
      renderFrame(2.4, 0.016);
      const onResizeStatic = () => {
        resize();
        renderFrame(2.4, 0.016);
      };
      window.removeEventListener('resize', resize);
      window.addEventListener('resize', onResizeStatic);
      return () => window.removeEventListener('resize', onResizeStatic);
    }

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let paused = document.hidden;

    const onVisibility = () => {
      paused = document.hidden;
      if (!paused) {
        lastTime = performance.now();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    const loop = (now: number) => {
      rafId = window.requestAnimationFrame(loop);
      if (paused) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;
      renderFrame(elapsed, dt);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="solar-system-backdrop"
      aria-hidden="true"
      className="w-full h-full block"
    />
  );
};
