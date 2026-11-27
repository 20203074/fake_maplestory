import { EffectMotif, JobEffectConfig, SkillSlot } from '../types/game';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'spark' | 'shard' | 'ring' | 'square' | 'star' | 'petal' | 'card' | 'skull' | 'cross' | 'dice';
  rotation: number;
  vRot: number;
}

interface ActiveSkillVfx {
  id: number;
  slot: SkillSlot;
  config: JobEffectConfig;
  x: number;
  y: number;
  dir: 1 | -1;
  age: number;
  duration: number;
  rangeX: number;
  rangeY: number;
  seed: number;
}

export interface AfterimageGhost {
  x: number;
  y: number;
  dir: 1 | -1;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface FloatingDamage {
  x: number;
  y: number;
  vy: number;
  amount: number;
  isCrit: boolean;
  isPlayerHit?: boolean;
  isHeal?: boolean;
  textOverride?: string;
  age: number;
  duration: number;
  scale: number;
}

interface ScreenFlash {
  color: string;
  alpha: number;
  duration: number;
  age: number;
}

interface LevelUpEffect {
  x: number;
  y: number;
  age: number;
  duration: number;
  level: number;
}

/**
 * 프로시저럴 2D 스킬 이펙트 & 파티클 렌더러
 * 20개 직업의 effectConfig (주색상/보조색상/강조색상, SLASH|BEAM|EXPLOSION|ORB|RAIN|GLITCH, motif, particleCount, trailLength)를
 * 조합해 20종 모두 완전히 차별화된 화려한 스킬 이펙트와 잔상, 데미지 스킨을 렌더링합니다.
 */
export class EffectRenderer {
  private particles: Particle[] = [];
  private skillEffects: ActiveSkillVfx[] = [];
  private afterimages: AfterimageGhost[] = [];
  private damages: FloatingDamage[] = [];
  private flashes: ScreenFlash[] = [];
  private levelUps: LevelUpEffect[] = [];
  private nextId = 1;

  public clear(): void {
    this.particles = [];
    this.skillEffects = [];
    this.afterimages = [];
    this.damages = [];
    this.flashes = [];
    this.levelUps = [];
  }

  public spawnAfterimage(x: number, y: number, dir: 1 | -1, color: string, trailLength: number): void {
    this.afterimages.push({
      x,
      y,
      dir,
      color,
      alpha: 0.65,
      life: 0,
      maxLife: 0.14 + trailLength * 0.025,
    });
    if (this.afterimages.length > 40) {
      this.afterimages.shift();
    }
  }

  public spawnDamage(
    x: number,
    y: number,
    amount: number,
    isCrit: boolean,
    opts?: { isPlayerHit?: boolean; isHeal?: boolean; textOverride?: string; hitIndex?: number }
  ): void {
    const offsetIndex = opts?.hitIndex ?? 0;
    this.damages.push({
      x: x + (Math.random() - 0.5) * 26,
      y: y - offsetIndex * 24,
      vy: -68 - Math.random() * 18,
      amount: Math.max(1, Math.round(amount)),
      isCrit,
      isPlayerHit: opts?.isPlayerHit,
      isHeal: opts?.isHeal,
      textOverride: opts?.textOverride,
      age: 0,
      duration: isCrit ? 1.05 : 0.85,
      scale: isCrit ? 1.38 : 1.0,
    });
  }

  public spawnLevelUp(x: number, y: number, level: number): void {
    this.levelUps.push({ x, y, age: 0, duration: 2.2, level });
    this.flashes.push({ color: '#fef08a', alpha: 0.45, duration: 0.55, age: 0 });
    for (let i = 0; i < 48; i++) {
      const angle = (Math.PI * 2 * i) / 48;
      const spd = 80 + Math.random() * 240;
      this.particles.push({
        x,
        y: y - 30,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 90,
        size: 4 + Math.random() * 6,
        color: i % 2 === 0 ? '#fde047' : '#ffffff',
        alpha: 1,
        life: 0,
        maxLife: 0.9 + Math.random() * 0.5,
        gravity: 220,
        shape: 'star',
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 8,
      });
    }
  }

  public spawnHitSparks(x: number, y: number, config: JobEffectConfig, isCrit: boolean): void {
    const count = isCrit ? 14 : 7;
    const shape = this.motifToParticleShape(config.motif);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * (isCrit ? 280 : 180);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: isCrit ? 5 + Math.random() * 5 : 3 + Math.random() * 4,
        color: i % 3 === 0 ? config.secondaryColor : i % 3 === 1 ? config.primaryColor : config.accentColor,
        alpha: 1,
        life: 0,
        maxLife: 0.25 + Math.random() * 0.28,
        gravity: 240,
        shape,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 14,
      });
    }
  }

  public spawnSkillEffect(
    slot: SkillSlot,
    config: JobEffectConfig,
    x: number,
    y: number,
    dir: 1 | -1,
    rangeX: number,
    rangeY: number
  ): void {
    const duration = slot === 'Z' ? 0.34 : slot === 'X' ? 0.58 : slot === 'C' ? 1.05 : 0.9;
    this.skillEffects.push({
      id: this.nextId++,
      slot,
      config,
      x,
      y,
      dir,
      age: 0,
      duration,
      rangeX,
      rangeY,
      seed: Math.random() * 1000,
    });

    if (slot === 'C') {
      this.flashes.push({ color: config.primaryColor, alpha: 0.36, duration: 0.45, age: 0 });
    } else if (slot === 'V') {
      this.flashes.push({ color: config.secondaryColor, alpha: 0.28, duration: 0.4, age: 0 });
    }

    const mult = slot === 'Z' ? 0.7 : slot === 'X' ? 1.25 : slot === 'C' ? 2.4 : 1.3;
    const total = Math.round(config.particleCount * mult);
    const pShape = this.motifToParticleShape(config.motif);

    for (let i = 0; i < total; i++) {
      let px = x + dir * 35;
      let py = y - 24;
      let vx = dir * (120 + Math.random() * 280);
      let vy = (Math.random() - 0.5) * 200;
      let gravity = 140;

      if (slot === 'C') {
        if (config.shapeType === 'RAIN') {
          px = x + (Math.random() - 0.5) * 900;
          py = y - 340 - Math.random() * 160;
          vx = dir * (140 + Math.random() * 120);
          vy = 480 + Math.random() * 340;
          gravity = 180;
        } else {
          const ang = Math.random() * Math.PI * 2;
          const dist = 40 + Math.random() * 360;
          px = x + Math.cos(ang) * dist * 0.4;
          py = y - 30 + Math.sin(ang) * dist * 0.25;
          vx = Math.cos(ang) * (180 + Math.random() * 380);
          vy = Math.sin(ang) * (160 + Math.random() * 300);
          gravity = config.shapeType === 'ORB' ? -40 : 90;
        }
      } else if (slot === 'X') {
        px = x + dir * (20 + Math.random() * rangeX * 0.85);
        py = y - 28 + (Math.random() - 0.5) * 60;
        vx = dir * (240 + Math.random() * 340);
        vy = (Math.random() - 0.5) * 110;
        gravity = 40;
      } else if (slot === 'V') {
        const ang = (Math.PI * 2 * i) / total;
        px = x + Math.cos(ang) * 44;
        py = y - 24 + Math.sin(ang) * 44;
        vx = Math.cos(ang) * 90;
        vy = -120 - Math.random() * 140;
        gravity = -60;
      } else {
        // Z 3-hit basic
        px = x + dir * (35 + Math.random() * 95);
        py = y - 28 + (Math.random() - 0.5) * 56;
        vx = dir * (110 + Math.random() * 220);
        vy = (Math.random() - 0.5) * 180;
      }

      const colorPick = i % 3 === 0 ? config.primaryColor : i % 3 === 1 ? config.secondaryColor : config.accentColor;

      this.particles.push({
        x: px,
        y: py,
        vx,
        vy,
        size: slot === 'C' ? 5 + Math.random() * 8 : 3.5 + Math.random() * 5.5,
        color: colorPick,
        alpha: 1,
        life: 0,
        maxLife: duration * (0.6 + Math.random() * 0.7),
        gravity,
        shape: pShape,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 12,
      });
    }
  }

  private motifToParticleShape(motif: EffectMotif): Particle['shape'] {
    switch (motif) {
      case 'frost_crystal':
      case 'dragon_spiral':
      case 'gale_feather':
      case 'rail_pierce':
        return 'shard';
      case 'holy_cross':
        return 'cross';
      case 'star_comet':
      case 'arcane_rune':
      case 'soul_ring':
        return 'star';
      case 'crimson_petals':
        return 'petal';
      case 'phantom_cards':
        return 'card';
      case 'phantom_skull':
        return 'skull';
      case 'cyber_matrix':
        return 'square';
      case 'chaos_dice':
        return 'dice';
      case 'venom_mist':
        return 'ring';
      default:
        return 'spark';
    }
  }

  public update(dt: number): void {
    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= 0.97;
      p.rotation += p.vRot * dt;
      p.alpha = 1 - p.life / p.maxLife;
    }

    // Update active skill geometric effects
    for (let i = this.skillEffects.length - 1; i >= 0; i--) {
      const s = this.skillEffects[i];
      s.age += dt;
      if (s.age >= s.duration) {
        this.skillEffects.splice(i, 1);
      }
    }

    // Update afterimages
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const g = this.afterimages[i];
      g.life += dt;
      if (g.life >= g.maxLife) {
        this.afterimages.splice(i, 1);
        continue;
      }
      g.alpha = 0.65 * (1 - g.life / g.maxLife);
    }

    // Update floating damage skins
    for (let i = this.damages.length - 1; i >= 0; i--) {
      const d = this.damages[i];
      d.age += dt;
      if (d.age >= d.duration) {
        this.damages.splice(i, 1);
        continue;
      }
      d.y += d.vy * dt;
      d.vy *= 0.92;
    }

    // Update screen flashes
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.age += dt;
      if (f.age >= f.duration) {
        this.flashes.splice(i, 1);
      }
    }

    // Update level ups
    for (let i = this.levelUps.length - 1; i >= 0; i--) {
      const l = this.levelUps[i];
      l.age += dt;
      if (l.age >= l.duration) {
        this.levelUps.splice(i, 1);
      }
    }
  }

  public renderWorldEffects(ctx: CanvasRenderingContext2D, cameraX: number, cameraY: number, viewW: number, viewH: number): void {
    ctx.save();
    ctx.translate(-cameraX, -cameraY);

    // 1. Afterimages (residual silhouettes)
    for (const g of this.afterimages) {
      ctx.save();
      ctx.globalAlpha = g.alpha;
      ctx.fillStyle = g.color;
      ctx.shadowColor = g.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.roundRect(g.x - 14, g.y - 48, 28, 46, 10);
      ctx.fill();
      ctx.restore();
    }

    // 2. Skill geometric VFX (additive glow)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const fx of this.skillEffects) {
      this.drawSkillVfx(ctx, fx, cameraX, cameraY, viewW, viewH);
    }
    ctx.restore();

    // 3. Particles
    for (const p of this.particles) {
      this.drawParticle(ctx, p);
    }

    // 4. Level up light pillar
    for (const l of this.levelUps) {
      const t = l.age / l.duration;
      const alpha = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      const grad = ctx.createLinearGradient(l.x, l.y - 420, l.x, l.y + 10);
      grad.addColorStop(0, 'rgba(254, 240, 138, 0)');
      grad.addColorStop(0.5, 'rgba(251, 191, 36, 0.55)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0.85)');
      ctx.fillStyle = grad;
      const pillarW = 70 + Math.sin(t * Math.PI) * 35;
      ctx.fillRect(l.x - pillarW / 2, l.y - 420, pillarW, 430);

      // Floating "LEVEL UP!" text
      ctx.font = '900 32px "Black Han Sans", "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#78350f';
      const textY = l.y - 90 - t * 65;
      ctx.strokeText(`LEVEL UP! Lv.${l.level}`, l.x, textY);
      ctx.fillStyle = '#fef08a';
      ctx.fillText(`LEVEL UP! Lv.${l.level}`, l.x, textY);
      ctx.restore();
    }

    // 5. Maple-style Damage Skins
    for (const d of this.damages) {
      this.drawDamageSkin(ctx, d);
    }

    ctx.restore();

    // 6. Screen-space flash overlay
    for (const f of this.flashes) {
      const remain = 1 - f.age / f.duration;
      ctx.save();
      ctx.globalAlpha = f.alpha * remain;
      ctx.fillStyle = f.color;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }
  }

  /**
   * 버프([V]) 활성 시 캐릭터 주변 오라 렌더링
   */
  public drawBuffAura(ctx: CanvasRenderingContext2D, x: number, y: number, config: JobEffectConfig, time: number): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 1 + Math.sin(time * 9) * 0.12;
    const radius = 38 * pulse;
    const grad = ctx.createRadialGradient(x, y - 24, 6, x, y - 24, radius * 1.4);
    grad.addColorStop(0, `${config.secondaryColor}88`);
    grad.addColorStop(0.55, `${config.primaryColor}55`);
    grad.addColorStop(1, `${config.accentColor}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y - 24, radius * 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting runes / rings
    ctx.strokeStyle = config.primaryColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y - 4, 34 * pulse, 10, 0, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 3; i++) {
      const ang = time * 4.5 + (i * Math.PI * 2) / 3;
      const ox = x + Math.cos(ang) * 32;
      const oy = y - 24 + Math.sin(ang) * 16;
      ctx.fillStyle = config.secondaryColor;
      ctx.beginPath();
      ctx.arc(ox, oy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawSkillVfx(
    ctx: CanvasRenderingContext2D,
    fx: ActiveSkillVfx,
    cameraX: number,
    cameraY: number,
    viewW: number,
    viewH: number
  ): void {
    const t = Math.min(1, fx.age / fx.duration);
    const alpha = Math.max(0, 1 - Math.pow(t, 1.55));
    const { config, slot, dir, x, y } = fx;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.shadowColor = config.primaryColor;
    ctx.shadowBlur = 18 * config.glowIntensity;

    // Buff activation burst [V]
    if (slot === 'V') {
      const ringR = 25 + t * 145;
      ctx.strokeStyle = config.primaryColor;
      ctx.lineWidth = 6 * (1 - t);
      ctx.beginPath();
      ctx.arc(x, y - 26, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = config.secondaryColor;
      ctx.lineWidth = 3 * (1 - t);
      ctx.beginPath();
      ctx.arc(x, y - 26, ringR * 0.72, 0, Math.PI * 2);
      ctx.stroke();

      // Vertical pillar
      const g = ctx.createLinearGradient(x, y - 240, x, y + 10);
      g.addColorStop(0, 'transparent');
      g.addColorStop(0.5, config.primaryColor);
      g.addColorStop(1, config.secondaryColor);
      ctx.fillStyle = g;
      const w = 52 * (1 - t * 0.6);
      ctx.fillRect(x - w / 2, y - 240, w, 250);
      ctx.restore();
      return;
    }

    switch (config.shapeType) {
      case 'SLASH':
        this.drawSlashShape(ctx, fx, t, cameraX, cameraY, viewW, viewH);
        break;
      case 'BEAM':
        this.drawBeamShape(ctx, fx, t, cameraX, cameraY, viewW, viewH);
        break;
      case 'EXPLOSION':
        this.drawExplosionShape(ctx, fx, t, cameraX, cameraY, viewW, viewH);
        break;
      case 'ORB':
        this.drawOrbShape(ctx, fx, t, cameraX, cameraY, viewW, viewH);
        break;
      case 'RAIN':
        this.drawRainShape(ctx, fx, t, cameraX, cameraY, viewW, viewH);
        break;
      case 'GLITCH':
        this.drawGlitchShape(ctx, fx, t, cameraX, cameraY, viewW, viewH);
        break;
    }

    // Motif signature overlay so every single one of the 20 jobs has a unique visual fingerprint
    this.drawMotifAccent(ctx, fx, t);

    ctx.restore();
  }

  private drawSlashShape(
    ctx: CanvasRenderingContext2D,
    fx: ActiveSkillVfx,
    t: number,
    cameraX: number,
    cameraY: number,
    viewW: number,
    viewH: number
  ): void {
    const { config, slot, x, y, dir } = fx;
    if (slot === 'C') {
      // Full-screen multi-angle anime slashes
      const cx = cameraX + viewW / 2;
      const cy = cameraY + viewH / 2;
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2 + fx.seed;
        const dist = 60 + ((i * 83) % 240);
        const sx = cx + Math.cos(ang) * dist * 0.9;
        const sy = cy + Math.sin(ang) * dist * 0.5;
        const len = (240 + (i % 4) * 110) * Math.min(1, t * 3.5);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(ang + t * 0.25);
        ctx.strokeStyle = i % 2 === 0 ? config.primaryColor : config.secondaryColor;
        ctx.lineWidth = (10 - (i % 3) * 2) * (1 - t * 0.65);
        ctx.beginPath();
        ctx.moveTo(-len / 2, 0);
        ctx.quadraticCurveTo(0, -32 * (i % 2 === 0 ? 1 : -1), len / 2, 0);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    const slashCount = slot === 'Z' ? 3 : 5;
    const travel = slot === 'X' ? t * fx.rangeX * 0.78 : 28 + t * 48;
    for (let i = 0; i < slashCount; i++) {
      const localT = Math.max(0, Math.min(1, t * 1.6 - i * 0.14));
      if (localT <= 0) continue;
      const sx = x + dir * (travel + i * (slot === 'X' ? 42 : 16));
      const sy = y - 28 + (i - (slashCount - 1) / 2) * 14;
      const radius = (slot === 'X' ? 88 : 66) + i * 8;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(dir, 1);
      ctx.strokeStyle = i % 2 === 0 ? config.primaryColor : config.secondaryColor;
      ctx.lineWidth = (11 - i * 1.4) * (1 - localT * 0.55);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, radius, -1.25 + localT * 0.35, 1.15 + localT * 0.25);
      ctx.stroke();

      // Inner white core arc
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3 * (1 - localT * 0.6);
      ctx.beginPath();
      ctx.arc(0, 0, radius - 5, -0.95 + localT * 0.3, 0.95 + localT * 0.2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawBeamShape(
    ctx: CanvasRenderingContext2D,
    fx: ActiveSkillVfx,
    t: number,
    cameraX: number,
    cameraY: number,
    viewW: number,
    viewH: number
  ): void {
    const { config, slot, x, y, dir } = fx;
    if (slot === 'C') {
      // Multiple colossal sky-to-ground beams across the screen
      const pillars = 7;
      for (let i = 0; i < pillars; i++) {
        const bx = cameraX + (viewW / (pillars + 1)) * (i + 1) + Math.sin(fx.seed + i) * 35;
        const bw = (68 + (i % 2) * 28) * Math.sin(Math.min(1, t * 1.2) * Math.PI);
        if (bw <= 1) continue;
        const grad = ctx.createLinearGradient(bx - bw, cameraY, bx + bw, cameraY);
        grad.addColorStop(0, 'transparent');
        grad.addColorStop(0.3, config.primaryColor);
        grad.addColorStop(0.5, '#ffffff');
        grad.addColorStop(0.7, config.secondaryColor);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fillRect(bx - bw, cameraY - 20, bw * 2, viewH + 40);
      }
      return;
    }

    const beamLen = (slot === 'X' ? fx.rangeX : 175) * Math.min(1, t * 4.5);
    const beamH = (slot === 'X' ? 44 : 26) * (1 - t * 0.55);
    const startX = x + dir * 24;
    const cy = y - 28;

    const grad = ctx.createLinearGradient(startX, cy - beamH, startX, cy + beamH);
    grad.addColorStop(0, 'transparent');
    grad.addColorStop(0.25, config.primaryColor);
    grad.addColorStop(0.5, '#ffffff');
    grad.addColorStop(0.75, config.secondaryColor);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(dir === 1 ? startX : startX - beamLen, cy - beamH, beamLen, beamH * 2);

    // Lightning/Spiral coils along the beam
    ctx.strokeStyle = config.secondaryColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const px = startX + dir * (beamLen * (i / steps));
      const py = cy + Math.sin(i * 1.15 - t * 18) * (beamH * 0.65);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  private drawExplosionShape(
    ctx: CanvasRenderingContext2D,
    fx: ActiveSkillVfx,
    t: number,
    cameraX: number,
    cameraY: number,
    viewW: number,
    viewH: number
  ): void {
    const { config, slot, x, y, dir } = fx;
    const count = slot === 'Z' ? 2 : slot === 'X' ? 4 : 9;

    for (let i = 0; i < count; i++) {
      let ex = x + dir * (65 + i * (slot === 'X' ? 88 : 42));
      let ey = y - 26 + ((i % 2 === 0 ? -1 : 1) * 14);
      let maxR = slot === 'Z' ? 68 : slot === 'X' ? 96 : 165;

      if (slot === 'C') {
        ex = cameraX + ((i + 0.5) / count) * viewW;
        ey = cameraY + viewH * (0.35 + ((i * 37) % 40) / 100);
      }

      const localT = Math.max(0, Math.min(1, t * 1.45 - i * 0.08));
      if (localT <= 0) continue;
      const r = maxR * Math.pow(localT, 0.45);

      const grad = ctx.createRadialGradient(ex, ey, r * 0.08, ex, ey, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.32, config.secondaryColor);
      grad.addColorStop(0.7, config.primaryColor);
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ex, ey, r, 0, Math.PI * 2);
      ctx.fill();

      // Shockwave ring
      ctx.strokeStyle = config.secondaryColor;
      ctx.lineWidth = 4 * (1 - localT);
      ctx.beginPath();
      ctx.arc(ex, ey, r * 1.15, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawOrbShape(
    ctx: CanvasRenderingContext2D,
    fx: ActiveSkillVfx,
    t: number,
    cameraX: number,
    cameraY: number,
    viewW: number,
    viewH: number
  ): void {
    const { config, slot, x, y, dir } = fx;
    if (slot === 'C') {
      // Giant central collapsing planetary orb + orbiting satellites
      const cx = cameraX + viewW / 2;
      const cy = cameraY + viewH * 0.44;
      const r = 135 * Math.sin(Math.min(1, t * 1.15) * Math.PI);
      if (r > 2) {
        const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r * 1.3);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.35, config.secondaryColor);
        grad.addColorStop(0.72, config.primaryColor);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.3, 0, Math.PI * 2);
        ctx.fill();

        // Spinning rune rings
        for (let k = 0; k < 3; k++) {
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(t * (k % 2 === 0 ? 5 : -4) + k);
          ctx.strokeStyle = k === 0 ? config.secondaryColor : config.primaryColor;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 1.55, r * 0.48, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
      return;
    }

    const orbCount = slot === 'Z' ? 3 : 4;
    for (let i = 0; i < orbCount; i++) {
      const dist = (slot === 'X' ? 40 + t * fx.rangeX * 0.9 : 45 + t * 115) - i * 32;
      if (dist < 0) continue;
      const ox = x + dir * dist;
      const oy = y - 28 + Math.sin(t * 14 + i * 1.8) * (slot === 'X' ? 26 : 18);
      const r = slot === 'X' ? 30 - i * 3 : 19 - i * 2;

      const grad = ctx.createRadialGradient(ox, oy, 2, ox, oy, r * 1.5);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, config.secondaryColor);
      grad.addColorStop(0.8, config.primaryColor);
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ox, oy, r * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawRainShape(
    ctx: CanvasRenderingContext2D,
    fx: ActiveSkillVfx,
    t: number,
    cameraX: number,
    cameraY: number,
    viewW: number,
    viewH: number
  ): void {
    const { config, slot, x, y, dir } = fx;
    const streaks = slot === 'Z' ? 7 : slot === 'X' ? 14 : 34;

    for (let i = 0; i < streaks; i++) {
      let sx: number;
      let sy: number;
      let dx: number;
      let dy: number;
      if (slot === 'C') {
        const progress = (t * 1.8 + (i * 0.13) % 1) % 1;
        sx = cameraX + ((i * 97 + fx.seed * 13) % (viewW + 160)) - 80;
        sy = cameraY - 60 + progress * (viewH + 140);
        dx = dir * 48;
        dy = 96;
      } else {
        const spread = slot === 'X' ? fx.rangeX : 160;
        sx = x + dir * (25 + ((i * 53) % spread) * Math.min(1, t * 2.5));
        sy = y - 120 - (i % 4) * 26 + t * 145;
        dx = dir * (slot === 'X' ? 62 : 42);
        dy = slot === 'X' ? 28 : 48;
      }

      ctx.strokeStyle = i % 2 === 0 ? config.primaryColor : config.secondaryColor;
      ctx.lineWidth = slot === 'C' ? 4.5 : 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + dx, sy + dy);
      ctx.stroke();

      // Glowing tip
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx + dx, sy + dy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawGlitchShape(
    ctx: CanvasRenderingContext2D,
    fx: ActiveSkillVfx,
    t: number,
    cameraX: number,
    cameraY: number,
    viewW: number,
    viewH: number
  ): void {
    const { config, slot, x, y, dir } = fx;
    const bars = slot === 'Z' ? 8 : slot === 'X' ? 16 : 32;

    for (let i = 0; i < bars; i++) {
      const jitter = Math.sin(fx.age * 70 + i * 7.3) * 22;
      let gx: number;
      let gy: number;
      let gw: number;
      let gh: number;

      if (slot === 'C') {
        gx = cameraX + ((i * 131 + Math.floor(fx.age * 18) * 47) % viewW);
        gy = cameraY + ((i * 67) % viewH);
        gw = 90 + (i % 5) * 65;
        gh = 6 + (i % 4) * 8;
      } else {
        const reach = slot === 'X' ? fx.rangeX : 165;
        gx = x + dir * (16 + ((i * 39) % reach)) + jitter;
        gy = y - 55 + ((i * 19) % 72);
        gw = (slot === 'X' ? 85 : 54) * (1 - t * 0.4);
        gh = 4 + (i % 3) * 5;
      }

      // RGB Split chromatic aberration bars
      ctx.fillStyle = config.primaryColor;
      ctx.fillRect(gx - 4, gy, gw, gh);
      ctx.fillStyle = config.secondaryColor;
      ctx.fillRect(gx + 4, gy + 2, gw * 0.85, gh * 0.75);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx, gy + 1, gw * 0.45, Math.max(2, gh * 0.35));
    }

    // Diagonal cyber/chaos slash line
    ctx.strokeStyle = config.secondaryColor;
    ctx.lineWidth = slot === 'C' ? 8 : 5;
    ctx.beginPath();
    if (slot === 'C') {
      ctx.moveTo(cameraX, cameraY + viewH * 0.75);
      ctx.lineTo(cameraX + viewW, cameraY + viewH * 0.25);
    } else {
      ctx.moveTo(x, y - 24);
      ctx.lineTo(x + dir * (slot === 'X' ? fx.rangeX : 160), y - 24 + Math.sin(t * 24) * 18);
    }
    ctx.stroke();
  }

  private drawMotifAccent(ctx: CanvasRenderingContext2D, fx: ActiveSkillVfx, t: number): void {
    const { config, x, y, dir, slot } = fx;
    const cx = x + dir * (slot === 'X' ? 140 * Math.min(1, t * 2) : 75);
    const cy = y - 32;

    if (config.motif === 'holy_cross') {
      const sz = (slot === 'C' ? 95 : 44) * (1 - t * 0.35);
      ctx.fillStyle = config.secondaryColor;
      ctx.fillRect(cx - sz * 0.16, cy - sz, sz * 0.32, sz * 2);
      ctx.fillRect(cx - sz * 0.75, cy - sz * 0.35, sz * 1.5, sz * 0.28);
    } else if (config.motif === 'arcane_rune' || config.motif === 'soul_ring') {
      const r = (slot === 'C' ? 120 : 48) * Math.min(1, t * 2.5);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 5);
      ctx.strokeStyle = config.secondaryColor;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    } else if (config.motif === 'chaos_dice') {
      const sz = slot === 'C' ? 46 : 26;
      ctx.save();
      ctx.translate(cx, cy - t * 30);
      ctx.rotate(t * 10);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
      ctx.fillStyle = '#ec4899';
      ctx.font = `900 ${Math.round(sz * 0.65)}px "Black Han Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('7', 0, 1);
      ctx.restore();
    } else if (config.motif === 'cyber_matrix') {
      ctx.fillStyle = '#00f5d4';
      ctx.font = '700 13px monospace';
      ctx.fillText('01//SLASH_EXE', cx - 35, cy - 30 - t * 20);
    }
  }

  private drawParticle(ctx: CanvasRenderingContext2D, p: Particle): void {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.alpha);
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.color;

    switch (p.shape) {
      case 'spark':
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.8, p.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'shard':
        ctx.beginPath();
        ctx.moveTo(0, -p.size * 1.7);
        ctx.lineTo(p.size * 0.75, 0);
        ctx.lineTo(0, p.size * 1.7);
        ctx.lineTo(-p.size * 0.75, 0);
        ctx.closePath();
        ctx.fill();
        break;
      case 'star':
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 === 0 ? p.size * 1.45 : p.size * 0.5;
          const a = (i * Math.PI) / 4;
          if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
        break;
      case 'petal':
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.8, 0.4, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'card':
        ctx.fillRect(-p.size * 0.75, -p.size * 1.05, p.size * 1.5, p.size * 2.1);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(-p.size * 0.75, -p.size * 1.05, p.size * 1.5, p.size * 2.1);
        break;
      case 'square':
      case 'dice':
        ctx.fillRect(-p.size, -p.size, p.size * 2, p.size * 2);
        break;
      case 'ring':
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 1.2, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'cross':
        ctx.fillRect(-p.size * 0.35, -p.size * 1.3, p.size * 0.7, p.size * 2.6);
        ctx.fillRect(-p.size * 1.1, -p.size * 0.35, p.size * 2.2, p.size * 0.7);
        break;
      case 'skull':
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 1.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-p.size * 0.45, -p.size * 0.2, p.size * 0.3, p.size * 0.3);
        ctx.fillRect(p.size * 0.15, -p.size * 0.2, p.size * 0.3, p.size * 0.3);
        break;
      default:
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
  }

  private drawDamageSkin(ctx: CanvasRenderingContext2D, d: FloatingDamage): void {
    const t = d.age / d.duration;
    const popScale = t < 0.15 ? 0.65 + (t / 0.15) * 0.55 : t < 0.3 ? 1.2 - ((t - 0.15) / 0.15) * 0.2 : 1.0;
    const alpha = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);

    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.scale(d.scale * popScale, d.scale * popScale);
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const label = d.textOverride ?? d.amount.toLocaleString();

    if (d.isHeal) {
      ctx.font = '900 18px "Jua", "Noto Sans KR", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#064e3b';
      ctx.strokeText(`+${label}`, 0, 0);
      ctx.fillStyle = '#4ade80';
      ctx.fillText(`+${label}`, 0, 0);
    } else if (d.isPlayerHit) {
      ctx.font = '900 20px "Jua", "Noto Sans KR", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#450a0a';
      ctx.strokeText(`-${label}`, 0, 0);
      ctx.fillStyle = '#f87171';
      ctx.fillText(`-${label}`, 0, 0);
    } else if (d.isCrit) {
      // Maple-style Critical starburst badge
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 18 : 9;
        const a = (i * Math.PI) / 5;
        const sx = -26 + Math.cos(a) * r;
        const sy = -4 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.fill();

      ctx.font = '900 26px "Black Han Sans", "Noto Sans KR", sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#7c2d12';
      ctx.strokeText(label, 0, 0);
      const grad = ctx.createLinearGradient(0, -14, 0, 14);
      grad.addColorStop(0, '#fef08a');
      grad.addColorStop(0.55, '#fb923c');
      grad.addColorStop(1, '#ef4444');
      ctx.fillStyle = grad;
      ctx.fillText(label, 0, 0);
    } else {
      ctx.font = '900 21px "Jua", "Noto Sans KR", sans-serif';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#431407';
      ctx.strokeText(label, 0, 0);
      const grad = ctx.createLinearGradient(0, -10, 0, 10);
      grad.addColorStop(0, '#fff7ed');
      grad.addColorStop(1, '#fb923c');
      ctx.fillStyle = grad;
      ctx.fillText(label, 0, 0);
    }
    ctx.restore();
  }
}
