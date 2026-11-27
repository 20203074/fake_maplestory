import { BALANCED_SKILL_SPECS, getJobById } from '../data/jobs';
import { MAPS } from '../data/maps';
import { MONSTERS } from '../data/monsters';
import { generateMonsterDropEquip, GRADE_META } from '../data/items';
import { EffectRenderer } from './EffectRenderer';
import { soundFX } from './SoundFX';
import { useGameStore } from '../store/useGameStore';
import { EquipItem, MapDef, MapId, MonsterTemplate, SkillSlot } from '../types/game';

interface PlayerBody {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: 1 | -1;
  onGround: boolean;
  onLadder: boolean;
  dropThroughTimer: number;
  doubleJumpReady: boolean;
  invulnTimer: number;
  attackAnimTimer: number;
  attackSlot: SkillSlot | null;
  walkCycle: number;
  afterimageTimer: number;
}

interface MonsterInstance {
  uid: number;
  template: MonsterTemplate;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: 1 | -1;
  hp: number;
  maxHp: number;
  patrolMinX: number;
  patrolMaxX: number;
  spawnX: number;
  spawnY: number;
  alive: boolean;
  respawnTimer: number;
  hitFlashTimer: number;
  hopTimer: number;
  // Boss attack telegraph
  bossAttackCooldown: number;
  bossTelegraphTimer: number;
  bossTelegraphX: number;
}

interface LootDrop {
  uid: number;
  kind: 'gold' | 'cube' | 'hp_potion' | 'mp_potion' | 'equip';
  x: number;
  y: number;
  vx: number;
  vy: number;
  amount: number;
  equip?: EquipItem;
  age: number;
  settled: boolean;
}

interface AmbientMote {
  x: number;
  y: number;
  r: number;
  speedY: number;
  drift: number;
  phase: number;
}

const FIXED_DT = 1 / 60;
const GRAVITY = 1520;
const MOVE_SPEED = 315;
const JUMP_VELOCITY = -620;
const DOUBLE_JUMP_VELOCITY = -560;
const LADDER_SPEED = 230;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private effects = new EffectRenderer();

  private rafId: number | null = null;
  private lastTime = 0;
  private accumulator = 0;
  private worldTime = 0;

  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;

  private currentMapId: MapId = 'town';
  private map: MapDef = MAPS.town;

  private player: PlayerBody = {
    x: 520,
    y: 600,
    vx: 0,
    vy: 0,
    dir: 1,
    onGround: false,
    onLadder: false,
    dropThroughTimer: 0,
    doubleJumpReady: true,
    invulnTimer: 0,
    attackAnimTimer: 0,
    attackSlot: null,
    walkCycle: 0,
    afterimageTimer: 0,
  };

  private cameraX = 0;
  private cameraY = 0;

  private monsters: MonsterInstance[] = [];
  private drops: LootDrop[] = [];
  private ambient: AmbientMote[] = [];
  private nextUid = 1;

  private keys = new Set<string>();
  private justPressed = new Set<string>();
  private portalCooldown = 0;
  private lastInteractKey = '';

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.loadMap(useGameStore.getState().currentMap);
  }

  public start(): void {
    this.lastTime = performance.now();
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    window.addEventListener('jjaple:trigger-skill', this.handleCustomSkill as EventListener);
    window.addEventListener('jjaple:loot', this.handleCustomLoot);
    this.rafId = requestAnimationFrame(this.loop);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    window.removeEventListener('jjaple:trigger-skill', this.handleCustomSkill as EventListener);
    window.removeEventListener('jjaple:loot', this.handleCustomLoot);
  }

  private handleBlur = (): void => {
    this.keys.clear();
    this.justPressed.clear();
  };

  private handleCustomSkill = (e: CustomEvent<SkillSlot>): void => {
    this.castSkill(e.detail);
  };

  private handleCustomLoot = (): void => {
    this.vacuumLoot(240);
  };

  private isTypingInInput(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    const tag = target.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.isTypingInInput(e.target)) return;
    const store = useGameStore.getState();

    // Global shortcut modals
    const code = e.code;
    if (code === 'Escape') {
      if (store.activeModal) {
        store.setActiveModal(null);
      }
      return;
    }

    if (!store.hasChosenJob) return;

    if (code === 'KeyI') {
      e.preventDefault();
      store.toggleModal('inventory');
      return;
    }
    if (code === 'KeyS' && !e.ctrlKey) {
      e.preventDefault();
      store.toggleModal('stats');
      return;
    }
    if (code === 'KeyU') {
      e.preventDefault();
      store.toggleModal('cube');
      return;
    }

    // Pause gameplay keys while a modal is open
    if (store.activeModal !== null) return;

    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'AltLeft', 'AltRight'].includes(code)) {
      e.preventDefault();
    }

    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);

    // Quick hotkeys
    if (code === 'KeyZ') this.castSkill('Z');
    else if (code === 'KeyX') this.castSkill('X');
    else if (code === 'KeyC') this.castSkill('C');
    else if (code === 'KeyV') this.castSkill('V');
    else if (code === 'Digit1') {
      if (store.usePotion('hp')) {
        this.effects.spawnDamage(this.player.x, this.player.y - 54, Math.round(store.getComputedStats().maxHp * 0.48), false, {
          isHeal: true,
        });
      }
    } else if (code === 'Digit2') {
      if (store.usePotion('mp')) {
        this.effects.spawnDamage(this.player.x, this.player.y - 54, Math.round(store.getComputedStats().maxMp * 0.55), false, {
          isHeal: true,
          textOverride: 'MP 회복!',
        });
      }
    } else if (code === 'KeyE') {
      this.vacuumLoot(220);
    } else if (code === 'KeyF') {
      this.tryInteract();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private loadMap(mapId: MapId, spawnX?: number, spawnY?: number): void {
    this.currentMapId = mapId;
    this.map = MAPS[mapId];
    this.effects.clear();
    this.drops = [];
    this.portalCooldown = 0.55;

    this.player.x = spawnX ?? this.map.spawnX;
    this.player.y = spawnY ?? this.map.spawnY;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onLadder = false;
    this.player.onGround = false;

    // Spawn monsters for this map
    this.monsters = this.map.spawns.map((sp) => {
      const tpl = MONSTERS[sp.monsterId] ?? MONSTERS.slime;
      return {
        uid: this.nextUid++,
        template: tpl,
        x: sp.x,
        y: sp.y,
        vx: 0,
        vy: 0,
        dir: Math.random() < 0.5 ? 1 : -1,
        hp: tpl.maxHp,
        maxHp: tpl.maxHp,
        patrolMinX: sp.patrolMinX,
        patrolMaxX: sp.patrolMaxX,
        spawnX: sp.x,
        spawnY: sp.y,
        alive: true,
        respawnTimer: 0,
        hitFlashTimer: 0,
        hopTimer: Math.random() * 2,
        bossAttackCooldown: 3.5,
        bossTelegraphTimer: 0,
        bossTelegraphX: sp.x,
      };
    });

    // Ambient floating sparkles
    this.ambient = Array.from({ length: 34 }, () => ({
      x: Math.random() * this.map.width,
      y: Math.random() * this.map.height,
      r: 1.5 + Math.random() * 2.5,
      speedY: -8 - Math.random() * 14,
      drift: 12 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
    }));

    this.syncBossBar();
  }

  private loop = (now: number): void => {
    const rawDt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;

    // Sync map switches initiated from UI (e.g., quick teleport or death respawn)
    const store = useGameStore.getState();
    if (store.currentMap !== this.currentMapId) {
      const pending = store.pendingSpawnPos;
      this.loadMap(store.currentMap, pending?.x, pending?.y);
      if (pending) store.clearPendingSpawn();
    }

    this.accumulator += rawDt;
    while (this.accumulator >= FIXED_DT) {
      this.fixedUpdate(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private fixedUpdate(dt: number): void {
    const store = useGameStore.getState();
    this.worldTime += dt;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    // Hitstop freezes combat/physics briefly for ultra-punchy impact feel
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.effects.update(dt * 0.35);
      this.justPressed.clear();
      return;
    }

    store.tickTimers(dt);
    this.effects.update(dt);

    if (this.portalCooldown > 0) {
      this.portalCooldown = Math.max(0, this.portalCooldown - dt);
    }

    if (store.hasChosenJob && store.activeModal === null) {
      this.updatePlayer(dt);
    }
    this.updateMonsters(dt);
    this.updateDrops(dt);
    this.updateAmbient(dt);
    this.updateCamera(dt);
    this.checkInteractables();

    this.justPressed.clear();
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const store = useGameStore.getState();
    const job = getJobById(store.jobId);

    const left = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const right = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    const up = this.keys.has('ArrowUp') || this.keys.has('KeyW');
    const down = this.keys.has('ArrowDown');
    const jumpPressed =
      this.justPressed.has('Space') || this.justPressed.has('AltLeft') || this.justPressed.has('AltRight');

    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.attackAnimTimer > 0) p.attackAnimTimer = Math.max(0, p.attackAnimTimer - dt);
    if (p.dropThroughTimer > 0) p.dropThroughTimer = Math.max(0, p.dropThroughTimer - dt);

    // Check ladder overlap
    const overlappingLadder = this.map.ladders.find(
      (lad) => Math.abs(p.x - lad.x) < 22 && p.y >= lad.topY - 8 && p.y <= lad.bottomY + 12
    );

    if (!p.onLadder && overlappingLadder && (up || (down && p.y < overlappingLadder.bottomY - 12))) {
      p.onLadder = true;
      p.x = overlappingLadder.x;
      p.vx = 0;
      p.vy = 0;
      p.onGround = false;
      p.doubleJumpReady = true;
    }

    if (p.onLadder) {
      if (!overlappingLadder) {
        p.onLadder = false;
      } else {
        p.vx = 0;
        p.vy = up ? -LADDER_SPEED : down ? LADDER_SPEED : 0;
        p.y += p.vy * dt;

        if (jumpPressed) {
          p.onLadder = false;
          p.vy = JUMP_VELOCITY * 0.88;
          if (left) p.vx = -MOVE_SPEED;
          else if (right) p.vx = MOVE_SPEED;
          soundFX.jump();
        } else if (p.y <= overlappingLadder.topY) {
          p.y = overlappingLadder.topY;
          p.onLadder = false;
          p.onGround = true;
        } else if (p.y >= overlappingLadder.bottomY) {
          p.y = overlappingLadder.bottomY;
          p.onLadder = false;
          p.onGround = true;
        }
        return;
      }
    }

    // Horizontal movement
    if (left && !right) {
      p.vx = -MOVE_SPEED;
      p.dir = -1;
      p.walkCycle += dt * 11;
    } else if (right && !left) {
      p.vx = MOVE_SPEED;
      p.dir = 1;
      p.walkCycle += dt * 11;
    } else {
      p.vx *= 0.72;
      if (Math.abs(p.vx) < 8) p.vx = 0;
    }

    // Down-jump (ArrowDown + Space/Alt) on non-ground platform
    const standingPlatform = this.findSupportingPlatform(p.x, p.y);
    if (jumpPressed) {
      if (down && p.onGround && standingPlatform && !standingPlatform.isGround) {
        p.dropThroughTimer = 0.24;
        p.y += 6;
        p.vy = 110;
        p.onGround = false;
        soundFX.jump();
      } else if (p.onGround) {
        p.vy = JUMP_VELOCITY;
        p.onGround = false;
        p.doubleJumpReady = true;
        soundFX.jump();
      } else if (p.doubleJumpReady) {
        // Maple-style Flash/Double Jump with job afterimage trail!
        p.vy = DOUBLE_JUMP_VELOCITY;
        p.vx = p.dir * (MOVE_SPEED * 1.38);
        p.doubleJumpReady = false;
        soundFX.jump();
        this.effects.spawnAfterimage(p.x, p.y, p.dir, job.effectConfig.afterimageColor, job.effectConfig.trailLength);
      }
    }

    // Up arrow triggers portal if standing directly inside one
    if (this.justPressed.has('ArrowUp') && this.portalCooldown <= 0) {
      const portal = this.map.portals.find((pt) => Math.abs(p.x - pt.x) < 48 && Math.abs(p.y - pt.y) < 52);
      if (portal) {
        this.usePortal(portal.targetMap, portal.targetX, portal.targetY);
        return;
      }
    }

    // Gravity & Integration
    const prevY = p.y;
    p.vy = Math.min(980, p.vy + GRAVITY * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // World horizontal bounds
    p.x = Math.max(24, Math.min(this.map.width - 24, p.x));

    // One-way & ground platform landing resolution
    p.onGround = false;
    if (p.vy >= 0) {
      for (const plat of this.map.platforms) {
        if (!plat.isGround && p.dropThroughTimer > 0) continue;
        if (p.x >= plat.x - 14 && p.x <= plat.x + plat.width + 14) {
          if (prevY <= plat.y + 8 && p.y >= plat.y) {
            p.y = plat.y;
            p.vy = 0;
            p.onGround = true;
            p.doubleJumpReady = true;
            break;
          }
        }
      }
    }

    // Safety floor clamp
    const groundY = this.map.platforms.find((pl) => pl.isGround)?.y ?? 640;
    if (p.y > groundY) {
      p.y = groundY;
      p.vy = 0;
      p.onGround = true;
      p.doubleJumpReady = true;
    }

    // Afterimage trail when buffed or moving fast in air
    if (store.buffRemaining > 0 || (!p.onGround && Math.abs(p.vx) > MOVE_SPEED * 1.1)) {
      p.afterimageTimer += dt;
      if (p.afterimageTimer >= 0.055) {
        p.afterimageTimer = 0;
        this.effects.spawnAfterimage(p.x, p.y, p.dir, job.effectConfig.afterimageColor, job.effectConfig.trailLength);
      }
    }
  }

  private findSupportingPlatform(x: number, y: number) {
    return this.map.platforms.find(
      (plat) => x >= plat.x - 14 && x <= plat.x + plat.width + 14 && Math.abs(y - plat.y) < 10
    );
  }

  private tryInteract(): void {
    const p = this.player;
    const store = useGameStore.getState();

    // Check NPC first
    const npc = this.map.npcs.find((n) => Math.abs(p.x - n.x) < 72 && Math.abs(p.y - n.y) < 60);
    if (npc) {
      store.openNpcDialog(npc.id);
      return;
    }

    // Check Portal
    const portal = this.map.portals.find((pt) => Math.abs(p.x - pt.x) < 55 && Math.abs(p.y - pt.y) < 55);
    if (portal && this.portalCooldown <= 0) {
      this.usePortal(portal.targetMap, portal.targetX, portal.targetY);
    }
  }

  private usePortal(targetMap: MapId, targetX: number, targetY: number): void {
    soundFX.jump();
    useGameStore.getState().changeMap(targetMap, targetX, targetY);
  }

  private checkInteractables(): void {
    const p = this.player;
    const npc = this.map.npcs.find((n) => Math.abs(p.x - n.x) < 76 && Math.abs(p.y - n.y) < 60);
    let next: { kind: 'portal' | 'npc'; label: string; id: string } | null = null;
    if (npc) {
      next = { kind: 'npc', label: `[F] ${npc.name}에게 말 걸기`, id: npc.id };
    } else {
      const portal = this.map.portals.find((pt) => Math.abs(p.x - pt.x) < 55 && Math.abs(p.y - pt.y) < 55);
      if (portal) {
        next = { kind: 'portal', label: `[↑ / F] ${portal.label}`, id: portal.id };
      }
    }

    const key = next ? `${next.kind}:${next.id}` : '';
    if (key !== this.lastInteractKey) {
      this.lastInteractKey = key;
      useGameStore.getState().setNearbyInteractable(next);
    }
  }

  public castSkill(slot: SkillSlot): void {
    const store = useGameStore.getState();
    if (!store.hasChosenJob || store.activeModal !== null) return;
    if (store.skillCooldowns[slot] > 0) return;

    const spec = BALANCED_SKILL_SPECS[slot];
    if (spec.mpCost > 0 && !store.spendMp(spec.mpCost)) {
      return;
    }

    const job = getJobById(store.jobId);
    const p = this.player;
    store.triggerSkillCooldown(slot);

    p.attackAnimTimer = slot === 'Z' ? 0.24 : slot === 'X' ? 0.36 : 0.45;
    p.attackSlot = slot;
    soundFX.skill(slot);

    this.effects.spawnSkillEffect(slot, job.effectConfig, p.x, p.y, p.dir, spec.rangeX, spec.rangeY);
    this.effects.spawnAfterimage(p.x, p.y, p.dir, job.effectConfig.afterimageColor, job.effectConfig.trailLength);

    if (spec.isBuff) {
      this.shakeTimer = 0.2;
      this.shakeIntensity = 5;
      store.pushToast(`[${job.skills.V.name}] 발동! 15초간 공격력 +35%, 크리티컬 대폭 증가!`, 'epic');
      return;
    }

    // Combat damage evaluation (100% balanced across all 20 jobs!)
    const computed = store.getComputedStats();
    let hitAny = false;
    let anyCrit = false;

    for (const m of this.monsters) {
      if (!m.alive) continue;
      const inRange = spec.isFullScreen
        ? Math.abs(m.x - p.x) <= spec.rangeX * 0.65 && Math.abs(m.y - p.y) <= spec.rangeY * 0.7
        : (p.dir === 1 ? m.x >= p.x - 32 && m.x <= p.x + spec.rangeX : m.x <= p.x + 32 && m.x >= p.x - spec.rangeX) &&
          Math.abs(m.y - m.template.height / 2 - (p.y - 26)) <= spec.rangeY;

      if (!inRange) continue;
      hitAny = true;

      let totalDmg = 0;
      const bossMult = m.template.isBoss ? 1 + computed.bossDmgPct / 100 : 1;
      const defFactor = m.template.isBoss ? Math.min(1, 0.72 + computed.ignoreDef / 250) : 1;

      for (let h = 0; h < spec.hits; h++) {
        const isCrit = Math.random() * 100 < computed.critRate;
        if (isCrit) anyCrit = true;
        const variance = 0.92 + Math.random() * 0.16;
        const critMult = isCrit ? 1 + computed.critDmg / 100 : 1;
        const dmg = Math.max(
          1,
          Math.round(computed.totalAtk * spec.multiplierPerHit * bossMult * defFactor * critMult * variance)
        );
        totalDmg += dmg;

        this.effects.spawnDamage(m.x, m.y - m.template.height - 8, dmg, isCrit, { hitIndex: h });
      }

      m.hp -= totalDmg;
      m.hitFlashTimer = 0.14;
      // Knockback (reduced on boss)
      const kbDir = m.x >= p.x ? 1 : -1;
      const kbForce = m.template.isBoss ? 55 : slot === 'C' ? 220 : slot === 'X' ? 185 : 130;
      m.vx = kbDir * kbForce;
      if (!m.template.isBoss) {
        m.vy = -120;
      }

      this.effects.spawnHitSparks(m.x, m.y - m.template.height * 0.5, job.effectConfig, anyCrit);

      if (m.hp <= 0) {
        this.killMonster(m);
      }
    }

    if (hitAny) {
      soundFX.hit(anyCrit);
      this.hitstopTimer = slot === 'C' ? 0.055 : slot === 'X' ? 0.032 : 0.018;
      this.shakeTimer = slot === 'C' ? 0.32 : slot === 'X' ? 0.16 : 0.09;
      this.shakeIntensity = slot === 'C' ? 11 : slot === 'X' ? 6 : 3.5;
      this.syncBossBar();
    } else if (slot === 'C') {
      this.shakeTimer = 0.25;
      this.shakeIntensity = 7;
    }
  }

  private killMonster(m: MonsterInstance): void {
    m.alive = false;
    m.hp = 0;
    m.respawnTimer = m.template.respawnTime;

    const store = useGameStore.getState();
    const job = getJobById(store.jobId);

    // EXP gain & Level Up check
    const leveledUp = store.gainRewards({ exp: m.template.exp });
    if (leveledUp) {
      this.effects.spawnLevelUp(this.player.x, this.player.y, useGameStore.getState().level);
    }

    store.recordMonsterKill(m.template.id, !!m.template.isBoss);

    // Drop gold
    const goldAmt =
      Math.floor(Math.random() * (m.template.goldMax - m.template.goldMin + 1)) + m.template.goldMin;
    this.spawnDrop('gold', m.x, m.y - 20, goldAmt);

    // Drop Generous Cubes! (Boss rains 5 cubes!)
    if (m.template.isBoss) {
      for (let i = 0; i < 5; i++) {
        this.spawnDrop('cube', m.x + (i - 2) * 24, m.y - 45, 1);
      }
      store.pushToast('[BOSS] 크림슨 발록 처치!! 혜자 큐브 5개 + 고등급 보스 장비 폭발 드랍!', 'gold');
    } else if (Math.random() < m.template.cubeDropChance) {
      this.spawnDrop('cube', m.x, m.y - 24, 1);
    }

    // Drop Equipment
    if (Math.random() < m.template.equipDropChance) {
      const equip = generateMonsterDropEquip(m.template.level, !!m.template.isBoss, job.mainStat);
      this.spawnDrop('equip', m.x, m.y - 30, 1, equip);
    }

    // Drop Potion
    if (Math.random() < m.template.potionDropChance) {
      this.spawnDrop(Math.random() < 0.55 ? 'hp_potion' : 'mp_potion', m.x, m.y - 22, 1);
    }
  }

  private spawnDrop(kind: LootDrop['kind'], x: number, y: number, amount: number, equip?: EquipItem): void {
    this.drops.push({
      uid: this.nextUid++,
      kind,
      x,
      y,
      vx: (Math.random() - 0.5) * 190,
      vy: -260 - Math.random() * 140,
      amount,
      equip,
      age: 0,
      settled: false,
    });
  }

  private updateMonsters(dt: number): void {
    const p = this.player;
    const store = useGameStore.getState();

    for (const m of this.monsters) {
      if (!m.alive) {
        m.respawnTimer -= dt;
        if (m.respawnTimer <= 0) {
          m.alive = true;
          m.hp = m.maxHp;
          m.x = m.spawnX;
          m.y = m.spawnY;
          m.vx = 0;
          m.vy = 0;
          m.bossTelegraphTimer = 0;
          this.syncBossBar();
        }
        continue;
      }

      if (m.hitFlashTimer > 0) m.hitFlashTimer = Math.max(0, m.hitFlashTimer - dt);

      // Boss special telegraph shockwave attack
      if (m.template.isBoss) {
        if (m.bossTelegraphTimer > 0) {
          m.bossTelegraphTimer -= dt;
          if (m.bossTelegraphTimer <= 0) {
            // Detonate shockwave at telegraph zone
            this.shakeTimer = 0.25;
            this.shakeIntensity = 9;
            if (Math.abs(p.x - m.bossTelegraphX) < 110 && Math.abs(p.y - m.y) < 90 && p.invulnTimer <= 0) {
              const dmg = Math.round(m.template.atk * 1.35);
              store.takeDamage(dmg);
              p.invulnTimer = 0.9;
              p.vx = (p.x >= m.bossTelegraphX ? 1 : -1) * 280;
              p.vy = -280;
              this.effects.spawnDamage(p.x, p.y - 55, dmg, false, { isPlayerHit: true });
            }
          }
        } else {
          m.bossAttackCooldown -= dt;
          if (m.bossAttackCooldown <= 0 && Math.abs(p.x - m.x) < 520) {
            m.bossTelegraphTimer = 1.15;
            m.bossTelegraphX = p.x;
            m.bossAttackCooldown = 4.2;
          }
        }
      }

      // Patrol / Chase AI
      const distToPlayer = Math.abs(p.x - m.x);
      const sameTier = Math.abs(p.y - m.y) < 70;
      if (m.hitFlashTimer <= 0) {
        if (sameTier && distToPlayer < (m.template.isBoss ? 480 : 230)) {
          m.dir = p.x >= m.x ? 1 : -1;
          m.vx = m.dir * m.template.speed * 1.1;
        } else {
          m.vx = m.dir * m.template.speed;
          if (m.x <= m.patrolMinX) m.dir = 1;
          else if (m.x >= m.patrolMaxX) m.dir = -1;
        }
      } else {
        m.vx *= 0.88;
      }

      // Cute hopping for slimes & mushrooms
      if ((m.template.shape === 'slime' || m.template.shape === 'mushroom') && m.y >= m.spawnY - 1) {
        m.hopTimer -= dt;
        if (m.hopTimer <= 0) {
          m.vy = -210;
          m.hopTimer = 1.1 + Math.random() * 1.2;
        }
      }

      m.vy = Math.min(820, m.vy + GRAVITY * dt);
      m.x += m.vx * dt;
      m.y += m.vy * dt;

      // Keep monster on its home platform tier
      if (m.y >= m.spawnY) {
        m.y = m.spawnY;
        m.vy = 0;
      }
      m.x = Math.max(m.patrolMinX - 40, Math.min(m.patrolMaxX + 40, m.x));

      // Contact damage to player
      if (
        store.activeModal === null &&
        p.invulnTimer <= 0 &&
        Math.abs(p.x - m.x) < m.template.width * 0.45 + 14 &&
        Math.abs(p.y - m.y) < m.template.height * 0.65
      ) {
        const dmg = Math.max(4, Math.round(m.template.atk * (0.9 + Math.random() * 0.2)));
        store.takeDamage(dmg);
        p.invulnTimer = 0.85;
        p.vx = (p.x >= m.x ? 1 : -1) * 230;
        p.vy = -240;
        this.effects.spawnDamage(p.x, p.y - 52, dmg, false, { isPlayerHit: true });
      }
    }
  }

  private updateDrops(dt: number): void {
    const p = this.player;
    const autoLoot = useGameStore.getState().autoLoot;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      if (d.age > 45) {
        this.drops.splice(i, 1);
        continue;
      }

      if (!d.settled) {
        const prevY = d.y;
        d.vy += GRAVITY * 0.85 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vx *= 0.96;

        for (const plat of this.map.platforms) {
          if (d.x >= plat.x && d.x <= plat.x + plat.width && prevY <= plat.y + 6 && d.y >= plat.y) {
            d.y = plat.y;
            d.vy = 0;
            d.vx = 0;
            d.settled = true;
            break;
          }
        }
        const groundY = this.map.platforms.find((pl) => pl.isGround)?.y ?? 640;
        if (d.y > groundY) {
          d.y = groundY;
          d.vy = 0;
          d.vx = 0;
          d.settled = true;
        }
      }

      // Auto-loot magnet pull when close
      if (autoLoot && d.age > 0.35) {
        const dx = p.x - d.x;
        const dy = p.y - 24 - d.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 135) {
          d.x += (dx / Math.max(1, dist)) * 420 * dt;
          d.y += (dy / Math.max(1, dist)) * 420 * dt;
          if (dist < 28) {
            this.collectDrop(i);
          }
        }
      }
    }
  }

  private vacuumLoot(radius: number): void {
    const p = this.player;
    let picked = 0;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (Math.hypot(p.x - d.x, p.y - d.y) <= radius) {
        this.collectDrop(i);
        picked++;
      }
    }
    if (picked > 0) {
      soundFX.loot();
    }
  }

  private collectDrop(index: number): void {
    const d = this.drops[index];
    this.drops.splice(index, 1);
    const store = useGameStore.getState();
    soundFX.loot();

    if (d.kind === 'gold') {
      store.gainRewards({ gold: d.amount });
      this.effects.spawnDamage(d.x, d.y - 24, d.amount, false, {
        isHeal: true,
        textOverride: `${d.amount.toLocaleString()} G`,
      });
    } else if (d.kind === 'cube') {
      store.gainRewards({ cubes: d.amount });
      this.effects.spawnDamage(d.x, d.y - 28, d.amount, true, {
        textOverride: `혜자 큐브 +${d.amount}!`,
      });
    } else if (d.kind === 'hp_potion') {
      store.gainRewards({ hpPotions: 1 });
      this.effects.spawnDamage(d.x, d.y - 22, 1, false, { isHeal: true, textOverride: 'HP 포션 +1' });
    } else if (d.kind === 'mp_potion') {
      store.gainRewards({ mpPotions: 1 });
      this.effects.spawnDamage(d.x, d.y - 22, 1, false, { isHeal: true, textOverride: 'MP 포션 +1' });
    } else if (d.kind === 'equip' && d.equip) {
      store.gainRewards({ equip: d.equip });
      const gm = GRADE_META[d.equip.grade];
      store.pushToast(`[${gm.label}] ${d.equip.name} 획득! ([I] 인벤토리에서 확인)`, d.equip.grade === 'legendary' || d.equip.grade === 'unique' ? 'gold' : 'epic');
    }
  }

  private updateAmbient(dt: number): void {
    for (const m of this.ambient) {
      m.y += m.speedY * dt;
      m.x += Math.sin(this.worldTime * 1.4 + m.phase) * m.drift * dt;
      if (m.y < -10) {
        m.y = this.map.height + 10;
        m.x = Math.random() * this.map.width;
      }
    }
  }

  private updateCamera(dt: number): void {
    const viewW = this.canvas.width;
    const viewH = this.canvas.height;
    const targetX = Math.max(0, Math.min(Math.max(0, this.map.width - viewW), this.player.x - viewW / 2));
    const targetY = Math.max(0, Math.min(Math.max(0, this.map.height - viewH), this.player.y - viewH * 0.62));

    this.cameraX += (targetX - this.cameraX) * Math.min(1, dt * 8);
    this.cameraY += (targetY - this.cameraY) * Math.min(1, dt * 8);
  }

  private syncBossBar(): void {
    const boss = this.monsters.find((m) => m.template.isBoss && m.alive);
    useGameStore.getState().setBossStatus(
      boss ? { name: boss.template.name, hp: Math.max(0, boss.hp), maxHp: boss.maxHp } : null
    );
  }

  // ===================== RENDERING =====================
  private render(): void {
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    if (W === 0 || H === 0) return;

    const shakeX = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const shakeY = this.shakeTimer > 0 ? (Math.random() - 0.5) * this.shakeIntensity * 2 : 0;
    const camX = this.cameraX + shakeX;
    const camY = this.cameraY + shakeY;

    // 1. Sky Gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
    skyGrad.addColorStop(0, this.map.skyTop);
    skyGrad.addColorStop(1, this.map.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // 2. Parallax Hills & Stars/Moon
    this.renderParallaxBackground(ctx, W, H, camX);

    // World Space
    ctx.save();
    ctx.translate(-camX, -camY);

    // 3. Ambient Motes
    ctx.fillStyle = this.map.ambientParticleColor;
    for (const a of this.ambient) {
      ctx.globalAlpha = 0.25 + 0.35 * Math.sin(this.worldTime * 2 + a.phase);
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 4. Platforms
    for (const plat of this.map.platforms) {
      this.drawPlatform(ctx, plat.x, plat.y, plat.width, !!plat.isGround);
    }

    // 5. Ladders
    for (const lad of this.map.ladders) {
      this.drawLadder(ctx, lad.x, lad.topY, lad.bottomY);
    }

    // 6. Portals
    for (const pt of this.map.portals) {
      this.drawPortal(ctx, pt.x, pt.y, pt.label, pt.color);
    }

    // 7. Town AI NPCs
    for (const npc of this.map.npcs) {
      this.drawNpc(ctx, npc);
    }

    // 8. Monsters & Boss Telegraphs
    for (const m of this.monsters) {
      if (m.alive) {
        this.drawMonster(ctx, m);
      }
    }

    // 9. Loot Drops
    for (const d of this.drops) {
      this.drawDrop(ctx, d);
    }

    // 10. Player Character (+ Buff Aura)
    const store = useGameStore.getState();
    const job = getJobById(store.jobId);
    if (store.buffRemaining > 0) {
      this.effects.drawBuffAura(ctx, this.player.x, this.player.y, job.effectConfig, this.worldTime);
    }
    this.drawPlayer(ctx);

    ctx.restore();

    // 11. World & Screen-space VFX (Skills, Particles, Damage Skins, Flashes)
    this.effects.renderWorldEffects(ctx, camX, camY, W, H);
  }

  private renderParallaxBackground(ctx: CanvasRenderingContext2D, W: number, H: number, camX: number): void {
    // Twinkling sky stars / moon
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 197) % W + W) % W;
      const sy = (i * 73) % (H * 0.45);
      const r = (i % 3 === 0 ? 2 : 1.2) * (0.7 + 0.3 * Math.sin(this.worldTime * 3 + i));
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Far mountains
    ctx.fillStyle = this.map.hillColorFar;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = -100; x <= W + 200; x += 180) {
      const worldX = x - (camX * 0.18) % 360;
      ctx.quadraticCurveTo(worldX + 90, H * 0.42, worldX + 180, H * 0.68);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    // Near rolling hills
    ctx.fillStyle = this.map.hillColorNear;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = -120; x <= W + 240; x += 220) {
      const worldX = x - (camX * 0.35) % 440;
      ctx.quadraticCurveTo(worldX + 110, H * 0.62, worldX + 220, H * 0.8);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawPlatform(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, isGround: boolean): void {
    const h = isGround ? 180 : 22;
    // Body
    ctx.fillStyle = this.map.platformBodyColor;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, isGround ? 0 : 8);
    ctx.fill();

    // Decorative rock/brick lines
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 8, w - 2, Math.min(h - 10, 14));

    // Top turf / luminous trim
    ctx.fillStyle = this.map.platformTopColor;
    ctx.beginPath();
    ctx.roundRect(x - 2, y - 3, w + 4, 10, 5);
    ctx.fill();

    // Top glossy highlight
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x + 4, y - 1, w - 8, 3);
  }

  private drawLadder(ctx: CanvasRenderingContext2D, x: number, topY: number, bottomY: number): void {
    ctx.save();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x - 13, topY);
    ctx.lineTo(x - 13, bottomY);
    ctx.moveTo(x + 13, topY);
    ctx.lineTo(x + 13, bottomY);
    ctx.stroke();

    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 3;
    for (let ry = topY + 14; ry < bottomY - 4; ry += 20) {
      ctx.beginPath();
      ctx.moveTo(x - 13, ry);
      ctx.lineTo(x + 13, ry);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPortal(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, color: string): void {
    ctx.save();
    const pulse = 1 + Math.sin(this.worldTime * 4) * 0.08;
    const grad = ctx.createRadialGradient(x, y - 42, 6, x, y - 42, 46 * pulse);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, color);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y - 42, 34 * pulse, 52 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotating magic rings
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y - 6, 32 * pulse, 9, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Label pill
    ctx.font = '700 13px "Noto Sans KR", sans-serif';
    const tw = ctx.measureText(label).width + 18;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.roundRect(x - tw / 2, y - 114, tw, 24, 12);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y - 97);
    ctx.restore();
  }

  private drawNpc(ctx: CanvasRenderingContext2D, npc: MapDef['npcs'][number]): void {
    const bob = Math.sin(this.worldTime * 3 + npc.x) * 3;
    ctx.save();
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(npc.x, npc.y, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body cloak
    ctx.fillStyle = npc.primaryColor;
    ctx.beginPath();
    ctx.roundRect(npc.x - 16, npc.y - 38 + bob, 32, 34, 10);
    ctx.fill();

    // Head
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(npc.x, npc.y - 50 + bob, 16, 0, Math.PI * 2);
    ctx.fill();

    // Hair / Crown / Hat
    ctx.fillStyle = npc.accentColor;
    ctx.beginPath();
    ctx.arc(npc.x, npc.y - 55 + bob, 16, Math.PI, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(npc.x - 7, npc.y - 51 + bob, 3.5, 4.5);
    ctx.fillRect(npc.x + 3.5, npc.y - 51 + bob, 3.5, 4.5);

    // Floating AI Badge
    const badgeY = npc.y - 88 + Math.sin(this.worldTime * 4) * 3;
    ctx.fillStyle = 'rgba(15,23,42,0.9)';
    ctx.beginPath();
    ctx.roundRect(npc.x - 56, badgeY - 14, 112, 22, 11);
    ctx.fill();
    ctx.strokeStyle = npc.accentColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = npc.accentColor;
    ctx.font = '700 11px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`✦ ${npc.name} (AI)`, npc.x, badgeY + 1);

    ctx.fillStyle = 'rgba(226,232,240,0.85)';
    ctx.font = '600 10px "Noto Sans KR", sans-serif';
    ctx.fillText(npc.greetingHint, npc.x, badgeY + 18);
    ctx.restore();
  }

  private drawPlayer(ctx: CanvasRenderingContext2D): void {
    const p = this.player;
    const store = useGameStore.getState();
    const job = getJobById(store.jobId);
    const vis = job.visual;

    ctx.save();
    if (p.invulnTimer > 0 && Math.floor(this.worldTime * 16) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 18, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const walkBob = p.onGround && Math.abs(p.vx) > 20 ? Math.abs(Math.sin(p.walkCycle)) * 4 : 0;

    ctx.translate(p.x, p.y - walkBob);
    ctx.scale(p.dir, 1);

    // Cape / Scarf fluttering behind
    ctx.fillStyle = vis.auraColor;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(-6, -34);
    ctx.quadraticCurveTo(-24 - Math.sin(this.worldTime * 10) * 5, -22, -18, -6);
    ctx.lineTo(-4, -12);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Legs
    const legSwing = Math.abs(p.vx) > 20 ? Math.sin(p.walkCycle) * 6 : 0;
    ctx.fillStyle = vis.outfitSecondary;
    ctx.beginPath();
    ctx.roundRect(-9 + legSwing * 0.4, -13, 7, 13, 3);
    ctx.roundRect(2 - legSwing * 0.4, -13, 7, 13, 3);
    ctx.fill();

    // Outfit torso
    ctx.fillStyle = vis.outfitPrimary;
    ctx.beginPath();
    ctx.roundRect(-13, -34, 26, 24, 8);
    ctx.fill();
    ctx.fillStyle = vis.outfitSecondary;
    ctx.fillRect(-10, -24, 20, 5);

    // Cute Chibi Head (Maple proportions!)
    ctx.fillStyle = '#ffedd5';
    ctx.beginPath();
    ctx.arc(0, -47, 16, 0, Math.PI * 2);
    ctx.fill();

    // Hair
    ctx.fillStyle = vis.hairColor;
    ctx.beginPath();
    ctx.arc(0, -51, 16.5, Math.PI * 0.92, Math.PI * 2.08);
    ctx.fill();
    // Side bang
    ctx.beginPath();
    ctx.moveTo(-16, -50);
    ctx.lineTo(-12, -38);
    ctx.lineTo(-6, -47);
    ctx.closePath();
    ctx.fill();

    // Expressive eyes
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(5, -46, 2.3, 3.6, 0, 0, Math.PI * 2);
    ctx.ellipse(-4, -46, 2.3, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(4.5, -48.5, 1.5, 1.8);
    ctx.fillRect(-4.5, -48.5, 1.5, 1.8);

    // Weapon in hand with swing angle
    const swingAngle = p.attackAnimTimer > 0 ? Math.sin((p.attackAnimTimer / 0.3) * Math.PI) * 1.45 - 0.5 : -0.25;
    ctx.save();
    ctx.translate(10, -24);
    ctx.rotate(swingAngle);
    ctx.strokeStyle = job.effectConfig.primaryColor;
    ctx.fillStyle = job.effectConfig.secondaryColor;
    ctx.shadowColor = job.effectConfig.primaryColor;
    ctx.shadowBlur = 10;

    if (vis.weaponType === 'staff' || vis.weaponType === 'wand') {
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-2, -26, 4, 34);
      ctx.fillStyle = job.effectConfig.primaryColor;
      ctx.beginPath();
      ctx.arc(0, -29, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (vis.weaponType === 'bow' || vis.weaponType === 'crossbow') {
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(4, -6, 16, -Math.PI * 0.6, Math.PI * 0.6);
      ctx.stroke();
    } else if (vis.weaponType === 'gun') {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, -6, 20, 8);
      ctx.fillStyle = job.effectConfig.primaryColor;
      ctx.fillRect(16, -5, 6, 4);
    } else if (vis.weaponType === 'cards') {
      ctx.fillStyle = job.effectConfig.primaryColor;
      ctx.fillRect(4, -14, 10, 14);
      ctx.fillStyle = job.effectConfig.secondaryColor;
      ctx.fillRect(9, -10, 10, 14);
    } else {
      // Sword / Greatsword / Spear / Katana / Dagger / Hammer
      const len = vis.weaponType === 'spear' ? 40 : vis.weaponType === 'greatsword' ? 36 : 28;
      const w = vis.weaponType === 'greatsword' || vis.weaponType === 'hammer' ? 8 : 5;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-w / 2, -len, w, len);
      ctx.fillStyle = job.effectConfig.primaryColor;
      ctx.fillRect(-w / 2 + 1, -len + 2, Math.max(2, w - 2), len - 6);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-6, -2, 12, 4);
    }
    ctx.restore();
    ctx.restore();

    // Nameplate below player (classic Maple style!)
    ctx.save();
    ctx.font = '700 12px "Noto Sans KR", sans-serif';
    const label = `[${job.name}] ${store.playerName}`;
    const tw = ctx.measureText(label).width + 14;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.beginPath();
    ctx.roundRect(p.x - tw / 2, p.y + 6, tw, 20, 6);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.fillText(label, p.x, p.y + 20);
    ctx.restore();
  }

  private drawMonster(ctx: CanvasRenderingContext2D, m: MonsterInstance): void {
    const t = m.template;
    ctx.save();

    // Boss Telegraph Danger Zone
    if (t.isBoss && m.bossTelegraphTimer > 0) {
      const pulse = 0.3 + 0.3 * Math.sin(this.worldTime * 24);
      ctx.fillStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.fillRect(m.bossTelegraphX - 110, m.y - 16, 220, 20);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.strokeRect(m.bossTelegraphX - 110, m.y - 16, 220, 20);
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 13px "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⚠ 파멸 충격파 경고! 회피하세요!', m.bossTelegraphX, m.y - 26);
    }

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, t.width * 0.45, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(m.x, m.y);
    if (m.hitFlashTimer > 0) {
      ctx.filter = 'brightness(2.4)';
    }

    const squash = 1 + Math.sin(this.worldTime * 6 + m.uid) * 0.05;
    ctx.scale(m.dir * (2 - squash), squash);

    if (t.shape === 'slime') {
      ctx.fillStyle = t.bodyColor;
      ctx.beginPath();
      ctx.arc(0, -16, 21, Math.PI, Math.PI * 2);
      ctx.lineTo(21, 0);
      ctx.lineTo(-21, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = t.accentColor;
      ctx.beginPath();
      ctx.arc(-6, -24, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.eyeColor;
      ctx.fillRect(4, -18, 4, 5);
      ctx.fillRect(-5, -18, 4, 5);
    } else if (t.shape === 'mushroom') {
      // Stalk
      ctx.fillStyle = t.accentColor;
      ctx.beginPath();
      ctx.roundRect(-14, -22, 28, 22, 8);
      ctx.fill();
      // Iconic Orange Cap
      ctx.fillStyle = t.bodyColor;
      ctx.beginPath();
      ctx.arc(0, -22, 24, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      // Cap spots
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(-10, -34, 4.5, 0, Math.PI * 2);
      ctx.arc(8, -32, 3.5, 0, Math.PI * 2);
      ctx.fill();
      // Cute face
      ctx.fillStyle = t.eyeColor;
      ctx.fillRect(4, -14, 3.5, 4.5);
      ctx.fillRect(-6, -14, 3.5, 4.5);
    } else if (t.shape === 'stump') {
      ctx.fillStyle = t.bodyColor;
      ctx.beginPath();
      ctx.roundRect(-22, -46, 44, 46, 8);
      ctx.fill();
      ctx.fillStyle = t.accentColor;
      ctx.beginPath();
      ctx.ellipse(10, -52, 10, 5, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = t.eyeColor;
      ctx.fillRect(3, -32, 6, 6);
      ctx.fillRect(-10, -32, 6, 6);
    } else if (t.shape === 'balrog') {
      // Huge Demon Wings
      ctx.fillStyle = '#450a0a';
      ctx.beginPath();
      ctx.moveTo(-20, -75);
      ctx.lineTo(-96, -135 + Math.sin(this.worldTime * 6) * 14);
      ctx.lineTo(-68, -42);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(20, -75);
      ctx.lineTo(96, -135 + Math.sin(this.worldTime * 6) * 14);
      ctx.lineTo(68, -42);
      ctx.closePath();
      ctx.fill();

      // Torso
      ctx.fillStyle = t.bodyColor;
      ctx.beginPath();
      ctx.roundRect(-48, -110, 96, 106, 22);
      ctx.fill();
      // Horns
      ctx.fillStyle = t.accentColor;
      ctx.beginPath();
      ctx.moveTo(-26, -106);
      ctx.lineTo(-46, -142);
      ctx.lineTo(-10, -110);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(26, -106);
      ctx.lineTo(46, -142);
      ctx.lineTo(10, -110);
      ctx.fill();
      // Glowing eyes
      ctx.fillStyle = t.eyeColor;
      ctx.shadowColor = '#fef08a';
      ctx.shadowBlur = 12;
      ctx.fillRect(-20, -86, 12, 8);
      ctx.fillRect(8, -86, 12, 8);
    } else {
      // Abyss Knight / Shadow Golem / Neon Reaper
      ctx.fillStyle = t.bodyColor;
      ctx.beginPath();
      ctx.roundRect(-t.width * 0.42, -t.height, t.width * 0.84, t.height - 2, 12);
      ctx.fill();
      ctx.strokeStyle = t.accentColor;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = t.eyeColor;
      ctx.shadowColor = t.eyeColor;
      ctx.shadowBlur = 8;
      ctx.fillRect(4, -t.height * 0.68, 7, 5);
      ctx.fillRect(-9, -t.height * 0.68, 7, 5);
    }
    ctx.restore();

    // Overhead Name + HP Bar (non-boss; boss also has top giant bar)
    const barW = t.isBoss ? 120 : 54;
    const barY = m.y - t.height - 16;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(m.x - barW / 2, barY, barW, 6);
    ctx.fillStyle = t.isBoss ? '#ef4444' : '#22c55e';
    ctx.fillRect(m.x - barW / 2, barY, barW * Math.max(0, m.hp / m.maxHp), 6);

    ctx.font = '700 11px "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = t.isBoss ? '#fde047' : '#e2e8f0';
    ctx.fillText(`Lv.${t.level} ${t.name}`, m.x, barY - 4);
    ctx.restore();
  }

  private drawDrop(ctx: CanvasRenderingContext2D, d: LootDrop): void {
    const floatY = d.settled ? Math.sin(this.worldTime * 5 + d.uid) * 4 : 0;
    const x = d.x;
    const y = d.y - 12 + floatY;

    ctx.save();
    if (d.kind === 'gold') {
      ctx.fillStyle = '#fbbf24';
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.font = '900 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('G', x, y + 3.5);
    } else if (d.kind === 'cube') {
      // Glowing Black Cube pillar
      const grad = ctx.createLinearGradient(x, y - 55, x, y + 10);
      grad.addColorStop(0, 'transparent');
      grad.addColorStop(1, 'rgba(192, 132, 252, 0.45)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - 10, y - 55, 20, 65);

      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#a855f7';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.roundRect(x - 10, y - 10, 20, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.kind === 'equip' && d.equip) {
      const gm = GRADE_META[d.equip.grade];
      const grad = ctx.createLinearGradient(x, y - 80, x, y + 10);
      grad.addColorStop(0, 'transparent');
      grad.addColorStop(1, `${gm.color}77`);
      ctx.fillStyle = grad;
      ctx.fillRect(x - 13, y - 80, 26, 90);

      ctx.fillStyle = gm.color;
      ctx.shadowColor = gm.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.roundRect(x - 11, y - 11, 22, 22, 5);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = '900 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('★', x, y + 4);
    } else {
      ctx.fillStyle = d.kind === 'hp_potion' ? '#ef4444' : '#3b82f6';
      ctx.beginPath();
      ctx.arc(x, y, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 2, y - 11, 4, 4);
    }
    ctx.restore();
  }
}
