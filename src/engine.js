import {
  MAP_WIDTH, MAP_HEIGHT, MAPS, PATH_RADIUS, MAX_WAVES, MIN_RELOAD_TIME,
  ENEMY_STATS, TOWER_TYPES, UPGRADE_BRANCHES, TARGET_PRIORITIES, DIFFICULTIES,
  clamp, dist, distSq, normalize, vecLen, isOnPath,
} from './constants.js';
import { audioManager } from './audio.js';

let nextId = 1;

const ECONOMY_CONFIG = {
  hpScaleBase: 1.18,
  speedScaleBase: 1.05,
  countScaleRate: 1.5,
  goldCapBase: 200,
  goldCapPerWave: 15,
  goldReductionWaves: [
    { upTo: 5, multiplier: 1.0 },
    { upTo: 10, multiplier: 0.8 },
    { upTo: 15, multiplier: 0.6 },
    { upTo: 20, multiplier: 0.45 },
    { upTo: 999, multiplier: 0.35 },
  ],
  povertyThreshold: 50,
  povertyBonus: 1.5,
  lowGoldThreshold: 100,
  lowGoldBonus: 1.2,
  richThreshold: 300,
  richPenalty: 0.8,
  veryRichThreshold: 500,
  veryRichPenalty: 0.6,
  interestRate: 0.05,
  maxInterest: 200,
  inflationStart: 5,
  inflationRate: 0.04,
  inflationCap: 2.5,
  perfectWaveBonus: 50,
  firstBloodBonus: 15,
  speedKillBonus: 35,
  speedKillTime: 60,
  upkeepCosts: { cannon: 3, frost: 3, sniper: 5, rapid: 4, splash: 5, poison: 4, tesla: 8, mortar: 10, detector: 2 },
};

// ---------------------------------------------------------------------------
// Effect
// ---------------------------------------------------------------------------

export class Effect {
  constructor(pos, color, duration, startRadius, endRadius, filled = false) {
    this.pos = { ...pos };
    this.color = color;
    this.duration = duration;
    this.startRadius = startRadius;
    this.endRadius = endRadius;
    this.filled = filled;
    this.age = 0;
  }
  get alive() { return this.age < this.duration; }
  update(dt) { this.age += dt; }
}

// ---------------------------------------------------------------------------
// Bullet
// ---------------------------------------------------------------------------

export class Bullet {
  constructor(pos, target, damage, speed, color, options = {}) {
    this.pos = { ...pos };
    this.target = target;
    this.damage = damage;
    this.speed = speed;
    this.color = color;
    this.slowAmount = options.slowAmount || 0;
    this.slowDuration = options.slowDuration || 0;
    this.splashRadius = options.splashRadius || 0;
    this.isPoison = options.isPoison || false;
    this.dotDamage = options.dotDamage || 0;
    this.dotDuration = options.dotDuration || 0;
    this.maxStacks = options.maxStacks || 0;
    this.isTesla = options.isTesla || false;
    this.chainCount = options.chainCount || 0;
    this.stunChance = options.stunChance || 0;
    this.armorPierce = options.armorPierce || false;
    this.executeThreshold = options.executeThreshold || 0;
    
    this.radius = this.splashRadius > 0 ? 7 : 5;
    this.alive = true;
    this.life = 3.0;
  }

  update(dt, game) {
    if (!this.alive) return;
    this.life -= dt;
    if (this.life <= 0 || !this.target.alive) { this.alive = false; return; }
    const vp = this.target.visualPos;
    const dx = vp.x - this.pos.x, dy = vp.y - this.pos.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d <= this.target.radius + this.radius) { this.hit(game); return; }
    const step = this.speed * dt;
    if (step >= d) { this.pos = { ...vp }; this.hit(game); return; }
    if (d > 0) { this.pos.x += (dx / d) * step; this.pos.y += (dy / d) * step; }
  }

  hit(game) {
    this.alive = false;
    const killed = [];
    const hitOptions = { 
      pos: this.pos, 
      armorPierce: this.armorPierce,
      executeThreshold: this.executeThreshold
    };
    
    if (this.isTesla) {
      this.handleTeslaHit(game, killed);
    } else {
      if (this.slowAmount) this.target.applySlow(this.slowAmount, this.slowDuration);
      if (this.isPoison) this.target.applyPoison(this.dotDamage, this.dotDuration, this.maxStacks);
      if (this.target.takeDamage(this.damage, game, hitOptions)) killed.push(this.target);
      
      if (this.splashRadius > 0) {
        this.handleSplashHit(game, killed);
      }
    }
    
    for (const e of killed) game.rewardEnemy(e);
  }

  handleSplashHit(game, killed) {
    const rSq = this.splashRadius * this.splashRadius;
    const tp = this.target.visualPos;
    const hitOptions = { 
      pos: this.pos, 
      armorPierce: this.armorPierce,
      executeThreshold: this.executeThreshold 
    };
    for (const e of game.enemies) {
      if (e === this.target || !e.alive) continue;
      if (distSq(e.visualPos, tp) <= rSq) {
        if (e.takeDamage(this.damage * 0.55, game, hitOptions)) killed.push(e);
      }
    }
    game.addEffect(tp, '#ffc15f', 0.35, 14, this.splashRadius, false);
    audioManager.play('impact');
  }

  handleTeslaHit(game, killed) {
    let current = this.target;
    let chained = [current];
    const rSq = 150 * 150;
    const hitOptions = { 
      pos: this.pos, 
      armorPierce: this.armorPierce,
      executeThreshold: this.executeThreshold 
    };
    
    for (let i = 0; i < this.chainCount; i++) {
      if (current.takeDamage(this.damage, game, hitOptions)) killed.push(current);
      if (this.stunChance > 0 && Math.random() < this.stunChance) {
        current.applySlow(0.9, 1.0); // Stun
      }
      
      if (i < this.chainCount - 1) {
        const next = game.enemies.find(e => 
          e.alive && !chained.includes(e) && distSq(e.visualPos, current.visualPos) <= rSq
        );
        if (next) {
          game.addTeslaBeam(current.visualPos, next.visualPos);
          current = next;
          chained.push(current);
        } else break;
      }
    }
    audioManager.play('impact');
  }
}

// ---------------------------------------------------------------------------
// Enemies
// ---------------------------------------------------------------------------

export class Enemy {
  constructor(kind, wave, difficulty, mapPath) {
    this.id = nextId++;
    this.kind = kind;
    this.wave = wave;
    this.difficulty = difficulty;
    this.path = mapPath;
    const s = ENEMY_STATS[kind];
    this.name = s.name;
    this.pos = { ...this.path[0] };
    this.waypointIndex = 1;
    this.distanceTraveled = 0;
    this.laneOffset = Math.random() * 28 - 14;
    this.alive = true;
    this.escaped = false;
    this.rewarded = false;

    const hScale = difficulty.healthMult * (ECONOMY_CONFIG.hpScaleBase ** wave);
    const sScale = difficulty.speedMult * (ECONOMY_CONFIG.speedScaleBase ** wave);
    this.maxHealth = s.health * hScale;
    this.health = this.maxHealth;
    this.speed = s.speed * sScale;
    this.radius = s.radius;
    this.reward = Math.max(1, Math.round(s.reward * difficulty.rewardMult));
    this.scoreValue = Math.max(1, Math.round(s.score * (1 + wave * 0.05)));
    this.resistance = clamp(s.resistance + difficulty.resistBonus, 0, 0.78);
    this.regenRate = s.regen + difficulty.regenBonus;
    this.leakDamage = s.leakDamage;
    this.isShielded = s.isShielded || false;
    this.shieldHitsRemaining = this.isShielded ? 1 : 0;
    this.splits = s.splits || 0;
    this.isInvisible = s.isInvisible || false;
    this.isFlying = s.isFlying || false;
    this.isArmored = s.isArmored || false;

    // Difficulty based traits
    if (difficulty.randomResistance) {
       const resTypes = ['fire', 'ice', 'physical'];
       this.randomResType = resTypes[Math.floor(Math.random() * resTypes.length)];
       this.resistance += 0.25;
    }

    // Boss Type Overrides
    this.bossType = null;
    this._bossInitialized = false;

    this.slowTimer = 0;
    this.slowMult = 1;
    this.boostTimer = 0;
    this.boostMult = 1;
    this.hitFlash = 0;
    this.healFlash = 0;
    
    this.poisonStacks = 0;
    this.poisonTimer = 0;
    this.poisonDamage = 0;

    if (kind === 'healer') { this.healTimer = Math.random() * 0.6 + 0.4; this.healRadius = 112; }
    if (kind === 'boss') {
      this.spawnThresholds = [0.75, 0.5, 0.25];
      this.shockwaveTimer = Math.random() * 1.4 + 5.8;
      this.shockwaveWarningTimer = 0;
      this.shockwaveRadius = 210;
    }
  }

  get progressRatio() {
    let total = 0;
    for (let i = 0; i < this.path.length - 1; i++) total += dist(this.path[i], this.path[i + 1]);
    return clamp(this.distanceTraveled / Math.max(1, total), 0, 1);
  }

  get visualPos() {
    const dir = this.currentDirection();
    const perp = { x: -dir.y, y: dir.x };
    let offset = this.laneOffset;
    if (this.kind === 'fast') offset += Math.sin(this.distanceTraveled / 18) * 8;
    return { x: this.pos.x + perp.x * offset, y: this.pos.y + perp.y * offset };
  }

  currentDirection() {
    const prev = this.path[Math.max(0, this.waypointIndex - 1)];
    const tgt = this.path[Math.min(this.waypointIndex, this.path.length - 1)];
    const d = { x: tgt.x - prev.x, y: tgt.y - prev.y };
    const len = vecLen(d);
    return len === 0 ? { x: 1, y: 0 } : { x: d.x / len, y: d.y / len };
  }

  aiSpeedFactor(enemies) {
    if (this.kind === 'tank') return 0.92;
    if (this.kind === 'healer') {
      const frontliners = enemies.filter(e =>
        e !== this && e.alive && e.kind !== 'healer' &&
        e.distanceTraveled - this.distanceTraveled > 20 &&
        e.distanceTraveled - this.distanceTraveled < 180
      );
      if (!frontliners.length) return 0.72;
      const nearest = Math.min(...frontliners.map(e => e.distanceTraveled - this.distanceTraveled));
      return nearest < 55 ? 0.82 : 1.0;
    }

    return 1.0;
  }

  applySlow(amount, duration) {
    this.slowMult = Math.min(this.slowMult, Math.max(0.18, 1 - amount));
    this.slowTimer = Math.max(this.slowTimer, duration);
  }

  applyPoison(damage, duration, maxStacks) {
    this.poisonStacks = Math.min(maxStacks, this.poisonStacks + 1);
    this.poisonTimer = duration;
    this.poisonDamage = damage;
  }

  damageAfterTraits(amount, bulletPos = null) {
    let finalMult = 1.0;
    if (this.kind === 'fast' && Math.random() < 0.12) finalMult *= 0.55;
    
    if (this.isShielded && this.shieldHitsRemaining > 0) return 0;
    if (this.isShielded && bulletPos) {
      const dir = this.currentDirection();
      const dx = this.pos.x - bulletPos.x;
      const dy = this.pos.y - bulletPos.y;
      const dot = dx * dir.x + dy * dir.y;
      if (dot < 0) finalMult *= 0.6;
    }

    return Math.max(1, amount * finalMult * (1 - this.resistance));
  }

  takeDamage(amount, game, options = {}) {
    if (!this.alive) return false;
    if (this.isShielded && this.shieldHitsRemaining > 0) {
      this.shieldHitsRemaining -= 1;
      if (this.shieldHitsRemaining <= 0) this.isShielded = false;
      game.addEffect(this.visualPos, '#7fd5ff', 0.22, this.radius + 4, this.radius + 16, false);
      return false;
    }
    
    let dmg = this.damageAfterTraits(amount, options.pos);
    
    // Armored trait
    if (this.isArmored && !options.armorPierce && !options.isPoison && !options.isTesla) {
      dmg = Math.min(dmg, 1);
    }

    // Execute Threshold
    if (options.executeThreshold > 0) {
       const healthPct = this.health / Math.max(1, this.maxHealth);
       if (healthPct <= options.executeThreshold) {
          dmg = this.health + 10; // Instakill
       }
    }

    this.health -= dmg;
    this.hitFlash = 0.16;
    game.addEffect(this.visualPos, '#fff4b4', 0.18, 2, this.radius + 8, false);
    this.onDamaged(dmg, game);

    if (this.health <= 0) {
      this.health = 0;
      this.alive = false;
      const s = ENEMY_STATS[this.kind];
      game.addEffect(this.visualPos, s.color, 0.45, 8, this.radius + 30, false);
      
      // Split logic
      if (this.splits > 0) {
        for (let i = 0; i < this.splits; i++) {
          game.spawnEnemyNear('swarm', this, 10);
        }
      }
      
      return true;
    }
    return false;
  }

  onDamaged(dmg, game) {
    if (this.kind !== 'boss') return;
    while (this.spawnThresholds.length && this.health / Math.max(1, this.maxHealth) <= this.spawnThresholds[0]) {
      this.spawnThresholds.shift();
      game.flash('Boss spawned reinforcements!');
      for (const k of ['normal', 'fast', 'normal']) game.spawnEnemyNear(k, this);
    }
  }

  initializeBoss() {
    if (this._bossInitialized || this.kind !== 'boss' || !this.bossType) return;
    this._bossInitialized = true;
    
    if (this.bossType === 'titan') {
      this.maxHealth *= 1.8;
      this.health = this.maxHealth;
      this.radius *= 1.2;
    } else if (this.bossType === 'ghost') {
      this.speed *= 1.6;
      this.isInvisible = true;
      this.maxHealth *= 0.6;
      this.health = this.maxHealth;
    } else if (this.bossType === 'swarmer') {
      this.splits = 12;
      this.maxHealth *= 0.8;
      this.health = this.maxHealth;
    } else if (this.bossType === 'void') {
      this.voidTimer = 4.0;
      this.maxHealth *= 1.2;
      this.health = this.maxHealth;
    }
  }

  specialUpdate(dt, enemies, game) {
    if (!this._bossInitialized) this.initializeBoss();
    
    if (this.poisonTimer > 0) {
      this.poisonTimer -= dt;
      const dmg = this.poisonDamage * this.poisonStacks * dt;
      if (this.takeDamage(dmg, game)) game.rewardEnemy(this);
      if (this.poisonTimer <= 0) {
        this.poisonStacks = 0;
      }
    }

    if (this.kind === 'healer') {
      this.healTimer -= dt;
      if (this.healTimer <= 0) {
        this.healTimer = 1.25;
        const rSq = this.healRadius * this.healRadius;
        const vp = this.visualPos;
        const wounded = enemies.filter(e =>
          e !== this && e.alive && e.health < e.maxHealth &&
          distSq(e.visualPos, vp) <= rSq
        );
        if (wounded.length) {
          const target = wounded.reduce((a, b) => (a.health / a.maxHealth < b.health / b.maxHealth ? a : b));
          const amount = 9 + this.wave * 0.8;
          target.health = Math.min(target.maxHealth, target.health + amount);
          target.healFlash = 0.35;
          game.addEffect(target.visualPos, '#7effa3', 0.28, 5, target.radius + 16, false);
        }
      }
    }
    if (this.kind === 'tower_breaker') {
      this.breakerTimer = (this.breakerTimer || 0) - dt;
      if (this.breakerTimer <= 0) {
        this.breakerTimer = 1.3;
        const nearby = game.towers.filter(t => distSq(t.pos, this.visualPos) <= 95 * 95);
        if (nearby.length) {
          const target = nearby[Math.floor(Math.random() * nearby.length)];
          target.disabledTimer = Math.max(target.disabledTimer, 1.4);
          target.fireRateDebuffMult = Math.min(target.fireRateDebuffMult, 0.75);
          target.fireRateDebuffTimer = Math.max(target.fireRateDebuffTimer, 2.5);
          game.addEffect(target.pos, '#ff875f', 0.4, 8, 36, false);
        }
      }
    }

    if (this.kind === 'boss') {
      if (this.pos.x < 0 || this.pos.x > MAP_WIDTH) return;
      
      // Basic Boss Shockwave
      this.shockwaveTimer -= dt;
      if (this.shockwaveTimer > 0 && this.shockwaveTimer <= 0.85 && this.shockwaveWarningTimer <= 0) {
        this.shockwaveWarningTimer = 0.85;
        game.warnBossShockwave(this);
      }
      if (this.shockwaveWarningTimer > 0) this.shockwaveWarningTimer = Math.max(0, this.shockwaveWarningTimer - dt);
      if (this.shockwaveTimer <= 0) {
        this.shockwaveTimer = Math.random() * 1.6 + 5.8;
        this.shockwaveWarningTimer = 0;
        game.applyBossShockwave(this);
      }

      // Void Boss Disable Logic
      if (this.bossType === 'void') {
        this.voidTimer -= dt;
        if (this.voidTimer <= 0) {
          this.voidTimer = 6.0;
          const rSq = 300 * 300;
          const nearbyTowers = game.towers.filter(t => distSq(t.pos, this.visualPos) <= rSq);
          if (nearbyTowers.length) {
             const targetTower = nearbyTowers[Math.floor(Math.random() * nearbyTowers.length)];
             targetTower.disabledTimer = 3.5;
             game.addEffect(targetTower.pos, '#a362cc', 0.6, 5, 45, true);
             game.flash('Boss disabled a tower!');
          }
        }
      }
    }
  }

  update(dt, enemies, game) {
    if (!this.alive) return;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.healFlash = Math.max(0, this.healFlash - dt);
    
    // Regeneration
    let totalRegen = this.regenRate;
    if (this.difficulty.regenPercent) {
      totalRegen += this.maxHealth * this.difficulty.regenPercent;
    }

    if (totalRegen > 0 && this.health < this.maxHealth) {
      this.health = Math.min(this.maxHealth, this.health + totalRegen * dt);
    }

    if (this.slowTimer > 0) { this.slowTimer -= dt; if (this.slowTimer <= 0) { this.slowTimer = 0; this.slowMult = 1; } }
    if (this.boostTimer > 0) { this.boostTimer -= dt; if (this.boostTimer <= 0) { this.boostTimer = 0; this.boostMult = 1; } }
    else if (this.difficulty.boostChance > 0 && Math.random() < this.difficulty.boostChance * dt) {
      this.boostTimer = Math.random() * 0.7 + 0.7;
      this.boostMult = Math.random() * 0.3 + 1.35;
    }
    this.specialUpdate(dt, enemies, game);
    const move = this.speed * this.slowMult * this.boostMult * this.aiSpeedFactor(enemies) * dt;
    this.moveAlongPath(move);
  }

  moveAlongPath(movement) {
    while (movement > 0 && this.waypointIndex < this.path.length) {
      const tgt = this.path[this.waypointIndex];
      const dx = tgt.x - this.pos.x, dy = tgt.y - this.pos.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d === 0) { this.waypointIndex++; continue; }
      if (d <= movement) {
        this.pos = { ...tgt };
        this.distanceTraveled += d;
        movement -= d;
        this.waypointIndex++;
      } else {
        this.pos.x += (dx / d) * movement;
        this.pos.y += (dy / d) * movement;
        this.distanceTraveled += movement;
        movement = 0;
      }
    }
    if (this.waypointIndex >= this.path.length) { this.alive = false; this.escaped = true; }
  }
}

// ---------------------------------------------------------------------------
// Tower
// ---------------------------------------------------------------------------

export class Tower {
  constructor(kind, pos) {
    this.id = nextId++;
    this.kind = kind;
    this.data = TOWER_TYPES[kind];
    this.pos = { ...pos };
    this.upgradePath = null; // 'pathA' or 'pathB'
    this.pathLevel = 0; // 0, 1, 2
    this.totalInvested = this.data.cost;
    this.cooldown = 0;
    this.shootTimer = 0;
    this.target = null;
    this.targetPriority = 'Front';
    this.disabledTimer = 0;
    this.fireRateDebuffMult = 1;
    this.fireRateDebuffTimer = 0;
    this.supportBuffMult = 1;
    this.shotCount = 0;
  }

  statsFor(path, level) {
    const p = path !== undefined ? path : this.upgradePath;
    const l = level !== undefined ? level : this.pathLevel;
    
    const stats = {
      range: this.data.range,
      damage: this.data.damage,
      fireRate: this.data.fireRate,
      reload: 1 / Math.max(0.1, this.data.fireRate),
      splashRadius: this.data.splashRadius || 0,
      slowAmount: this.data.slowAmount || 0,
      slowDuration: this.data.slowDuration || 0,
      armorPierce: false,
      executeThreshold: 0,
      dotDamage: this.data.dotDamage || 0,
      dotDuration: this.data.dotDuration || 0,
      maxStacks: this.data.maxStacks || 0,
      chainCount: this.data.chainCount || 0,
      stunChance: this.data.stunChance || 0,
      stunDuration: 1,
      canHitFlying: this.data.canHitFlying || false,
      overchargeEvery: 0,
      overchargeMult: 0,
      isPoison: this.kind === 'poison',
      isTesla: this.kind === 'tesla',
    };

    if (p && l > 0) {
      const branches = UPGRADE_BRANCHES[this.kind];
      if (branches && branches[p]) {
        for (let i = 0; i < l; i++) {
          const lv = branches[p].levels[i];
          if (lv.damageMult) stats.damage *= lv.damageMult;
          if (lv.rangeMult) stats.range *= lv.rangeMult;
          if (lv.fireRateMult) stats.fireRate *= lv.fireRateMult;
          if (lv.splashRadius) stats.splashRadius = lv.splashRadius;
          if (lv.slowMult) stats.slowAmount *= lv.slowMult;
          if (lv.durationMult) stats.slowDuration *= lv.durationMult;
          if (lv.piercesArmor) stats.armorPierce = true;
          if (lv.executeThreshold) stats.executeThreshold = lv.executeThreshold;
          if (lv.dotDamageMult) stats.dotDamage *= lv.dotDamageMult;
          if (lv.dotDuration) stats.dotDuration = lv.dotDuration;
          if (lv.maxStacks) stats.maxStacks = lv.maxStacks;
          if (lv.chainCount) stats.chainCount = lv.chainCount;
          if (lv.stunChance) stats.stunChance = lv.stunChance;
          if (lv.stunDuration) stats.stunDuration = lv.stunDuration;
          if (lv.canHitFlying) stats.canHitFlying = true;
          if (lv.overchargeEvery) stats.overchargeEvery = lv.overchargeEvery;
          if (lv.overchargeMult) stats.overchargeMult = lv.overchargeMult;
        }
        stats.reload = 1 / Math.max(0.1, stats.fireRate);
      }
    }

    // Apply external buffs
    stats.fireRate *= this.fireRateDebuffMult * this.supportBuffMult;
    stats.reload = 1 / Math.max(0.1, stats.fireRate);

    return stats;
  }

  get range() { return this.statsFor().range; }
  get damage() { return this.statsFor().damage; }
  get fireRate() { return this.statsFor().fireRate; }
  get reloadTime() { return this.statsFor().reload; }
  get splashRadius() { return this.statsFor().splashRadius; }
  get sellValue() { return Math.floor(this.totalInvested * 0.65); }

  canUpgrade(path) {
    if (this.upgradePath !== null && this.upgradePath !== path) return false;
    const branches = UPGRADE_BRANCHES[this.kind];
    if (!branches || !branches[path]) return false;
    return this.pathLevel < branches[path].levels.length;
  }

  upgradeCost(path) {
    if (!this.canUpgrade(path)) return 0;
    return UPGRADE_BRANCHES[this.kind][path].levels[this.pathLevel].cost;
  }

  upgrade(path) {
    if (!this.canUpgrade(path)) return 0;
    const cost = this.upgradeCost(path);
    this.upgradePath = path;
    this.pathLevel++;
    this.totalInvested += cost;
    return cost;
  }

  nextStatsText(path) {
    if (!this.canUpgrade(path)) return this.upgradePath !== path ? 'Locked' : 'Max level';
    const cur = this.statsFor();
    const next = this.statsFor(path, this.pathLevel + 1);
    return `D ${cur.damage.toFixed(0)}->${next.damage.toFixed(0)} R ${cur.range.toFixed(0)}->${next.range.toFixed(0)}`;
  }

  cyclePriority() {
    const i = TARGET_PRIORITIES.indexOf(this.targetPriority);
    this.targetPriority = TARGET_PRIORITIES[(i + 1) % TARGET_PRIORITIES.length];
  }

  chooseTarget(enemies, game) {
    if (this.data.isSupport) return null;
    const rSq = (this.range + 10) ** 2;
    const candidates = enemies.filter(e => e.alive && distSq(e.visualPos, this.pos) <= rSq);
    if (!candidates.length) return null;

    // Detectors check for invisibility
    const detectors = game.towers.filter(t => t.kind === 'detector');
    
    // Mortar and Anti-Air Sniper check
    const canHitFlying = this.statsFor().canHitFlying || (this.kind === 'sniper' && this.upgradePath === 'pathB');
    
    const filtered = candidates.filter(e => {
      // Flying check
      if (e.isFlying && !canHitFlying) return false;
      // Invisibility check
      if (e.isInvisible) {
        const revealed = detectors.some(d => distSq(e.visualPos, d.pos) <= d.range * d.range);
        if (!revealed) return false;
      }
      return true;
    });

    if (!filtered.length) return null;

    const healer = filtered.find(e => e.kind === 'healer');
    if (healer) return healer;
    if (this.targetPriority === 'Closest')
      return filtered.reduce((a, b) => distSq(a.visualPos, this.pos) < distSq(b.visualPos, this.pos) ? a : b);
    if (this.targetPriority === 'Lowest HP')
      return filtered.reduce((a, b) => a.health / Math.max(1, a.maxHealth) < b.health / Math.max(1, b.maxHealth) ? a : b);
    if (this.targetPriority === 'Strongest')
      return filtered.reduce((a, b) => a.maxHealth * (1 + a.resistance) > b.maxHealth * (1 + b.resistance) ? a : b);
    return filtered.reduce((a, b) => a.distanceTraveled > b.distanceTraveled ? a : b);
  }

  update(dt, enemies, bullets, maxBullets, game) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.shootTimer = Math.max(0, this.shootTimer - dt);
    this.disabledTimer = Math.max(0, this.disabledTimer - dt);
    if (this.fireRateDebuffTimer > 0) {
      this.fireRateDebuffTimer -= dt;
      if (this.fireRateDebuffTimer <= 0) { this.fireRateDebuffTimer = 0; this.fireRateDebuffMult = 1; }
    }

    if (this.data.isSupport) {
      this.applySupportBuffs(game);
      return;
    }

    this.target = this.chooseTarget(enemies, game);
    if (!this.target || this.cooldown > 0 || this.disabledTimer > 0) return;
    if (bullets.length >= maxBullets) return;

    this.fire(bullets, game);
  }

  fire(bullets, game) {
    const s = this.statsFor();
    this.shotCount += 1;
    let finalDamage = s.damage;
    if (this.kind === 'tesla' && s.overchargeEvery > 0 && this.shotCount % s.overchargeEvery === 0) {
      finalDamage *= (s.overchargeMult || 5);
    }
    const options = {
      slowAmount: s.slowAmount,
      slowDuration: s.slowDuration,
      splashRadius: s.splashRadius,
      isPoison: s.isPoison,
      dotDamage: s.dotDamage,
      dotDuration: s.dotDuration,
      maxStacks: s.maxStacks,
      isTesla: s.isTesla,
      chainCount: s.chainCount,
      stunChance: s.stunChance,
      armorPierce: s.armorPierce,
      executeThreshold: s.executeThreshold,
    };

    bullets.push(new Bullet(
      this.pos, this.target, finalDamage, this.data.bulletSpeed, this.data.bulletColor, options
    ));
    
    this.cooldown = s.reload;
    this.shootTimer = 0.12;
    audioManager.play('shoot');
  }

  applySupportBuffs(game) {
    const rangeSq = this.range * this.range;
    for (const t of game.towers) {
      if (t === this) continue;
      if (distSq(t.pos, this.pos) <= rangeSq) {
        t.supportBuffMult = 1 + this.data.fireRateBuff;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Wave Manager
// ---------------------------------------------------------------------------

export class WaveManager {
  constructor(difficulty) {
    this.difficulty = difficulty;
    this.wave = 0;
    this.active = false;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.spawnInterval = 0.9;
    this.breakTimer = 0;
    this.bossWarningTimer = 0;
    this.currentConfig = null;
    this.nextWaveCountDown = 15;
  }

  buildConfig(wave) {
    if (this.difficulty.impossibleMode) return this.buildImpossibleConfig(wave);
    const cm = this.difficulty.countMult;
    const entries = [];
    
    // Core mix
    const normal = Math.max(3, Math.round((5 + wave * ECONOMY_CONFIG.countScaleRate) * cm));
    entries.push({ kind: 'normal', count: normal });
    
    if (wave >= 2) entries.push({ kind: 'shield', count: Math.max(1, Math.round(wave * 0.4 * cm)) });
    if (wave >= 3) entries.push({ kind: 'split', count: Math.max(1, Math.round(wave * 0.3 * cm)) });
    if (wave >= 4) entries.push({ kind: 'flying', count: Math.max(2, Math.round(wave * 0.6 * cm)) });
    if (wave >= 5) entries.push({ kind: 'fast', count: Math.max(2, Math.round(wave * 0.8 * cm)) });
    if (wave >= 6) entries.push({ kind: 'armored', count: Math.max(1, Math.round(wave * 0.4 * cm)) });
    if (wave >= 7) entries.push({ kind: 'tank', count: Math.max(1, Math.round(wave * 0.5 * cm)) });
    if (wave >= 8) entries.push({ kind: 'invisible', count: Math.max(1, Math.round(wave * 0.3 * cm)) });
    if (wave >= 9) entries.push({ kind: 'healer', count: Math.max(1, Math.round(wave * 0.2 * cm)) });
    if (wave >= 10) entries.push({ kind: 'swarm', count: Math.max(4, Math.round(wave * 1.5 * cm)) });
    if (wave >= 12) entries.push({ kind: 'tower_breaker', count: Math.max(1, Math.round(wave * 0.25 * cm)) });

    if (this.difficulty.hasMiniBosses && wave > 1) {
       entries.push({ kind: 'tank', count: 1, isMiniBoss: true });
    }

    const bossWave = wave % 5 === 0;
    if (bossWave) {
      const bossTypes = ['titan', 'ghost', 'swarmer', 'void'];
      const bossKind = bossTypes[(wave / 5 - 1) % bossTypes.length];
      entries.push({ kind: 'boss', count: 1, bossType: bossKind });
      if (wave >= 20) entries.push({ kind: 'boss', count: 1, bossType: bossKind });
    }

    let reward = Math.round((30 + wave * 8) * this.difficulty.rewardMult);
    if (bossWave) reward += Math.round(100 * this.difficulty.rewardMult);
    return { wave, entries, bossWave, reward, breakTime: 15 };
  }

  buildImpossibleConfig(wave) {
    const w = Math.min(5, wave);
    const entries = [{ kind: 'normal', count: 8 + w * 3 }];
    if (w >= 2) entries.push({ kind: 'shield', count: 10 });
    if (w >= 3) entries.push({ kind: 'split', count: 12 });
    if (w === 4) entries.push({ kind: 'boss', count: 3, bossType: 'void' });
    if (w === 5) entries.push({ kind: 'flying', count: 12 }, { kind: 'armored', count: 10 }, { kind: 'healer', count: 6 });
    return { wave, entries, bossWave: w >= 4, reward: 100 + w * 75, breakTime: 15 };
  }

  expandQueue(config) {
    const normal = config.entries.filter(e => e.kind !== 'boss');
    const bosses = config.entries.filter(e => e.kind === 'boss');
    const queue = [];
    const maxCount = Math.max(...normal.map(e => e.count), 0);
    
    for (let i = 0; i < maxCount; i++) {
      for (const entry of normal) {
        if (i < entry.count) {
           queue.push({ kind: entry.kind, isMiniBoss: entry.isMiniBoss });
        }
      }
    }
    
    if (bosses.length) {
      let insertAt = Math.max(2, Math.floor(queue.length / 2));
      for (const bEntry of bosses) {
        for (let i = 0; i < bEntry.count; i++) {
           queue.splice(insertAt, 0, { kind: 'boss', bossType: bEntry.bossType });
           insertAt += 3;
        }
      }
    }
    return queue;
  }

  startNextWave(game) {
    if (this.active) return false;
    this.wave++;
    game.applyWaveStartEconomy();
    game.waveLeakCount = 0;
    game.waveStartTime = performance.now();
    game.waveFirstBloodAwarded = false;
    this.currentConfig = this.buildConfig(this.wave);
    this.spawnQueue = this.expandQueue(this.currentConfig);
    this.spawnInterval = Math.max(0.23, 0.92 * this.difficulty.spawnMult * (0.965 ** Math.max(0, this.wave - 1)));
    this.spawnTimer = 0;
    this.active = true;
    this.breakTimer = 0;
    this.nextWaveCountDown = 0;
    this.bossWarningTimer = this.currentConfig.bossWave ? 3 : 0;
    if (this.currentConfig.bossWave) game.flash('BOSS INCOMING!');
    return true;
  }

  update(dt, game) {
    if (this.bossWarningTimer > 0) this.bossWarningTimer -= dt;
    if (!this.active) { 
      this.breakTimer = Math.max(0, this.breakTimer - dt); 
      this.nextWaveCountDown = Math.max(0, this.nextWaveCountDown - dt);
      if (this.nextWaveCountDown <= 0 && this.wave > 0 && this.wave < MAX_WAVES && !this.active) {
        this.startNextWave(game);
      }
      return; 
    }
    if (game.enemies.length >= 150) { this.spawnTimer = Math.min(this.spawnTimer, 0.25); return; }
    this.spawnTimer -= dt;
    if (this.spawnQueue.length && this.spawnTimer <= 0) {
      const entry = this.spawnQueue.shift();
      game.spawnEnemy(entry.kind, entry.bossType, entry.isMiniBoss);
      this.spawnTimer = Math.max(0.15, this.spawnInterval + (Math.random() * 0.18 - 0.08));
    }
  }

  maybeCompleteWave(game) {
    if (!this.active || this.spawnQueue.length || game.enemies.length) return;
    this.active = false;
    const reward = this.currentConfig ? this.currentConfig.reward : 30;
    const waveBonus = Math.floor(this.wave * 15);
    const totalBonus = reward + waveBonus;
    game.money += totalBonus;
    if (game.waveLeakCount === 0) {
      game.money += ECONOMY_CONFIG.perfectWaveBonus;
      game.flash(`PERFECT WAVE! +$${ECONOMY_CONFIG.perfectWaveBonus}`);
    }
    const waveTime = (performance.now() - (game.waveStartTime || performance.now())) / 1000;
    if (waveTime <= ECONOMY_CONFIG.speedKillTime) {
      game.money += ECONOMY_CONFIG.speedKillBonus;
      game.flash(`SPEED CLEAR! +$${ECONOMY_CONFIG.speedKillBonus}`);
    }
    const interest = game.applyInterest();
    if (interest > 0) game.flash(`+$${interest} interest`);
    game.score += this.wave * 50;
    this.breakTimer = this.currentConfig ? this.currentConfig.breakTime : 15;
    this.nextWaveCountDown = 15;
    game.flash(`Wave ${this.wave} Cleared! Bonus: $${reward} + $${waveBonus}`);
    audioManager.play('wave_clear');
    
    // Visual celebration effects
    for (let i = 0; i < 5; i++) {
      const px = Math.random() * MAP_WIDTH, py = Math.random() * MAP_HEIGHT;
      game.addEffect({x: px, y: py}, '#8ee0a5', 0.8, 5, 60, false);
    }

    game.meta.bestWaveAny = Math.max(game.meta.bestWaveAny, this.wave);
    game.bestWaveByDifficulty[game.difficulty.name] = Math.max(game.bestWaveByDifficulty[game.difficulty.name] || 0, this.wave);
    if (game.difficulty.impossibleMode && this.wave >= 5) game.meta.impossibleCleared = true;
    game.saveBestWaveByDifficulty();
    game.saveMetaProgress();
    if (this.wave >= MAX_WAVES || (game.difficulty.impossibleMode && this.wave >= 5)) game.winGame();
    else game.saveToStorage();
  }

  previewText() {
    const cfg = this.buildConfig(this.wave + 1);
    const parts = cfg.entries
      .filter(e => e.kind !== 'boss')
      .slice(0, 4)
      .map(e => `${e.count} ${e.kind}`);
    const bossIn = (5 - ((this.wave + 1) % 5)) % 5;
    const bossText = bossIn === 0 ? 'Boss this wave' : `Boss in ${bossIn} wave${bossIn > 1 ? 's' : ''}`;
    return `Wave ${this.wave + 1}: ${parts.join(' + ')} - ${bossText}`;
  }
}

// ---------------------------------------------------------------------------
// Game Controller
// ---------------------------------------------------------------------------

export const STATES = {
  MENU: 'menu', DIFFICULTY: 'difficulty', MAP_SELECT: 'map_select', SETTINGS: 'settings',
  LEADERBOARD: 'leaderboard', PLAYING: 'playing', PAUSED: 'paused',
  GAME_OVER: 'game_over', VICTORY: 'victory',
};

export class Game {
  constructor() {
    this.state = STATES.MENU;
    this.settings = this.loadSettings();
    this.selectedDifficulty = this.settings.difficulty;
    this.difficulty = DIFFICULTIES[this.selectedDifficulty];
    this.selectedMapId = localStorage.getItem('td_selected_map') || MAPS[0].id;
    this.leaderboard = this.loadLeaderboard();
    this.highlightId = null;
    this.toast = '';
    this.toastTimer = 0;
    this.placementError = '';
    this.placementErrorTimer = 0;
    this.leaderboardRecorded = false;
    this.onStateChange = null;
    this.movingTower = null;
    this.lastClickTime = 0;
    this.gameSpeed = 1;
    this.teslaBeams = [];
    this.screenShake = 0;
    this.resetGameplay();
    this.syncAudio();
  }

  get currentMap() {
    return MAPS.find(m => m.id === this.selectedMapId) || MAPS[0];
  }

  syncAudio() {
    audioManager.setEnabled(this.settings.sound);
    audioManager.setVolume(this.settings.volume);
  }

  resetGameplay() {
    this.towers = [];
    this.enemies = [];
    this.bullets = [];
    this.effects = [];
    this.teslaBeams = [];
    this.waveManager = new WaveManager(this.difficulty);
    this.money = this.difficulty.startMoney;
    this.lives = this.difficulty.startLives;
    this.score = 0;
    this.selectedTowerType = 'cannon';
    this.buildArmed = false;
    this.selectedTower = null;
    this.leaderboardRecorded = false;
    this.gameSpeed = 1;
    this.screenShake = 0;
    this.decayTimer = 0;
    this.killsInWindow = [];
    this.comboMult = 1;
    this.comboKillsLeft = 0;
    this.waveLeakCount = 0;
    this.meta = this.loadMetaProgress();
    this.bestWaveByDifficulty = this.loadBestWaveByDifficulty();
    this.nextWaveUpkeep = 0;
    this.currentGoldCap = this.getGoldCap(1);
    this.waveStartTime = 0;
    this.waveFirstBloodAwarded = false;
  }

  addTeslaBeam(from, to) {
    this.teslaBeams.push({ from: { ...from }, to: { ...to }, life: 0.2 });
  }

  notify() { if (this.onStateChange) this.onStateChange(); }

  // --- persistence ---
  loadSettings() {
    try {
      const data = JSON.parse(localStorage.getItem('td_settings'));
      if (!data || typeof data !== 'object') throw 0;
      return {
        sound: !!data.sound,
        volume: clamp(parseFloat(data.volume) || 0.55, 0, 1),
        difficulty: DIFFICULTIES[data.difficulty] ? data.difficulty : 'Medium',
        playerName: (String(data.playerName || 'Player')).slice(0, 16) || 'Player',
      };
    } catch { return { sound: true, volume: 0.55, difficulty: 'Medium', playerName: 'Player' }; }
  }

  saveSettings() { 
    localStorage.setItem('td_settings', JSON.stringify(this.settings)); 
    localStorage.setItem('td_selected_map', this.selectedMapId);
    this.syncAudio();
  }

  loadMetaProgress() {
    try {
      const raw = JSON.parse(localStorage.getItem('td_meta_progress'));
      return {
        playerLevel: raw?.playerLevel || 1,
        bestWaveAny: raw?.bestWaveAny || 0,
        impossibleCleared: !!raw?.impossibleCleared,
        endlessBest: raw?.endlessBest || 0,
      };
    } catch {
      return { playerLevel: 1, bestWaveAny: 0, impossibleCleared: false, endlessBest: 0 };
    }
  }

  saveMetaProgress() {
    localStorage.setItem('td_meta_progress', JSON.stringify(this.meta));
  }

  loadBestWaveByDifficulty() {
    try {
      return JSON.parse(localStorage.getItem('td_best_wave_by_difficulty')) || {};
    } catch {
      return {};
    }
  }

  saveBestWaveByDifficulty() {
    localStorage.setItem('td_best_wave_by_difficulty', JSON.stringify(this.bestWaveByDifficulty));
  }

  isMapUnlocked(mapId) {
    const map = MAPS.find(m => m.id === mapId);
    if (!map || !map.unlock || map.unlock.type === 'none') return true;
    const u = map.unlock;
    if (u.type === 'wave_any') return this.meta.bestWaveAny >= u.value;
    if (u.type === 'player_level') return this.meta.playerLevel >= u.value;
    if (u.type === 'impossible_clear') return this.meta.impossibleCleared;
    if (u.type === 'prestige') return this.meta.playerLevel >= 25 && this.meta.endlessBest >= 30;
    if (u.type === 'wave_difficulty') return (this.bestWaveByDifficulty[u.difficulty] || 0) >= u.value;
    return false;
  }

  selectMap(mapId) {
    if (!this.isMapUnlocked(mapId)) return false;
    this.selectedMapId = mapId;
    localStorage.setItem('td_selected_map', mapId);
    return true;
  }

  loadLeaderboard() {
    try {
      const data = JSON.parse(localStorage.getItem('td_leaderboard'));
      const entries = Array.isArray(data?.entries) ? data.entries : [];
      return entries.sort((a, b) => (b.score || 0) - (a.score || 0)).slice(0, 10);
    } catch { return []; }
  }

  saveLeaderboard() { localStorage.setItem('td_leaderboard', JSON.stringify({ entries: this.leaderboard })); }

  addScore(name, score, wave, difficulty) {
    const entry = {
      id: `${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`,
      name: (name || 'Player').slice(0, 16), score, wave, difficulty,
      timestamp: Math.floor(Date.now() / 1000),
    };
    this.leaderboard.push(entry);
    this.leaderboard.sort((a, b) => (b.score || 0) - (a.score || 0));
    this.leaderboard = this.leaderboard.slice(0, 10);
    this.highlightId = this.leaderboard.includes(entry) ? entry.id : null;
    this.saveLeaderboard();
  }

  saveToStorage() {
    try {
      const data = {
        version: 3, difficulty: this.difficulty.name, selectedMapId: this.selectedMapId, money: this.money, lives: this.lives,
        score: this.score, selectedTowerType: this.selectedTowerType,
        wave: this.waveManager.wave, waveActive: this.waveManager.active,
        spawnQueue: this.waveManager.spawnQueue, breakTimer: this.waveManager.breakTimer,
        towers: this.towers.map(t => ({
          kind: t.kind, pos: [t.pos.x, t.pos.y], upgradePath: t.upgradePath,
          pathLevel: t.pathLevel, totalInvested: t.totalInvested, targetPriority: t.targetPriority,
        })),
        enemies: this.enemies.filter(e => e.alive).map(e => ({
          kind: e.kind, wave: e.wave, pos: [e.pos.x, e.pos.y],
          waypointIndex: e.waypointIndex, distanceTraveled: e.distanceTraveled,
          laneOffset: e.laneOffset, health: e.health, maxHealth: e.maxHealth,
          bossType: e.bossType, isMiniBoss: e.isMiniBoss,
        })),
      };
      localStorage.setItem('td_save', JSON.stringify(data));
    } catch { /* ignore */ }
  }

  loadFromStorage() {
    try {
      const data = JSON.parse(localStorage.getItem('td_save'));
      if (!data || (data.version !== 2 && data.version !== 3)) return false;
      const diffName = data.difficulty;
      if (!DIFFICULTIES[diffName]) return false;
      this.selectedDifficulty = diffName;
      this.difficulty = DIFFICULTIES[diffName];
      if (data.selectedMapId && MAPS.some(m => m.id === data.selectedMapId)) this.selectedMapId = data.selectedMapId;
      this.resetGameplay();
      this.money = data.money || this.money;
      this.lives = data.lives || this.lives;
      this.score = data.score || 0;
      this.selectedTowerType = TOWER_TYPES[data.selectedTowerType] ? data.selectedTowerType : 'cannon';
      this.waveManager.wave = data.wave || 0;
      this.waveManager.active = !!data.waveActive;
      this.waveManager.spawnQueue = Array.isArray(data.spawnQueue) ? data.spawnQueue.filter(e => e && ENEMY_STATS[e.kind]) : [];
      this.waveManager.breakTimer = data.breakTimer || 0;
      if (this.waveManager.wave) this.waveManager.currentConfig = this.waveManager.buildConfig(this.waveManager.wave);
      this.towers = (data.towers || []).map(d => {
        if (!TOWER_TYPES[d.kind]) return null;
        const t = new Tower(d.kind, { x: d.pos[0], y: d.pos[1] });
        if (d.upgradePath && UPGRADE_BRANCHES[t.kind] && UPGRADE_BRANCHES[t.kind][d.upgradePath]) {
          t.upgradePath = d.upgradePath;
          t.pathLevel = d.pathLevel || 0;
        }
        t.totalInvested = d.totalInvested || t.data.cost;
        t.targetPriority = TARGET_PRIORITIES.includes(d.targetPriority) ? d.targetPriority : 'Front';
        return t;
      }).filter(Boolean);
      this.enemies = (data.enemies || []).map(d => {
        if (!ENEMY_STATS[d.kind]) return null;
        const e = new Enemy(d.kind, d.wave || 1, this.difficulty, this.currentMap.path);
        e.pos = { x: d.pos[0], y: d.pos[1] };
        e.waypointIndex = d.waypointIndex || 1;
        e.distanceTraveled = d.distanceTraveled || 0;
        e.laneOffset = d.laneOffset ?? Math.random() * 28 - 14;
        e.maxHealth = d.maxHealth || e.maxHealth;
        e.health = clamp(d.health || e.maxHealth, 0, e.maxHealth);
        e.bossType = d.bossType || null;
        e.isMiniBoss = !!d.isMiniBoss;
        return e;
      }).filter(Boolean);
      this.state = STATES.PLAYING;
      return true;
    } catch { return false; }
  }

  hasSave() {
    try {
      const d = JSON.parse(localStorage.getItem('td_save'));
      return d && (d.version === 2 || d.version === 3);
    } catch { return false; }
  }

  // --- actions ---
  startNewGame() {
    this.difficulty = DIFFICULTIES[this.selectedDifficulty];
    if (!this.isMapUnlocked(this.selectedMapId)) this.selectedMapId = MAPS[0].id;
    this.resetGameplay();
    this.state = STATES.PLAYING;
    this.flash(`${this.difficulty.name} mode. Prepare your defense.`);
    this.notify();
  }

  selectTowerType(kind) {
    this.selectedTowerType = kind;
    this.buildArmed = true;
    this.selectedTower = null;
    this.movingTower = null;
    this.notify();
  }

  findTowerAt(pos) {
    return this.towers.find(t => dist(t.pos, pos) <= 29) || null;
  }

  placeTower(pos) {
    if (!this.buildArmed || !this.selectedTowerType || !TOWER_TYPES[this.selectedTowerType]) return;
    const data = TOWER_TYPES[this.selectedTowerType];
    const cost = this.getTowerCost(this.selectedTowerType);
    if (pos.x < 34 || pos.x > MAP_WIDTH - 34 || pos.y < 34 || pos.y > MAP_HEIGHT - 34) {
      this.flashError('Build inside the map.'); return;
    }
    if (this.money < cost) {
      this.flashError(`Need $${cost} for ${data.name}.`);
      this.buildArmed = false;
      this.notify();
      return;
    }
    if (isOnPath(pos, this.currentMap.path, 25)) { this.flashError('Towers cannot block the road.'); return; }
    if (this.towers.some(t => dist(t.pos, pos) < 58)) { this.flashError('Too close to another tower.'); return; }
    const tower = new Tower(this.selectedTowerType, pos);
    this.towers.push(tower);
    this.money -= cost;
    this.selectedTower = null;
    audioManager.play('build');
    this.flashError('');
    this.notify();
  }

  upgradeSelectedTower(path) {
    if (!this.selectedTower) return;
    if (this.selectedTower.upgradePath !== null && this.selectedTower.upgradePath !== path) return;
    const cost = this.selectedTower.upgradeCost(path);
    if (this.money < cost) { this.flashError('Insufficient funds.'); audioManager.play('error'); return; }
    this.money -= this.selectedTower.upgrade(path);
    audioManager.play('upgrade');
    this.notify();
  }

  sellSelectedTower() {
    if (!this.selectedTower) return;
    this.money += this.selectedTower.sellValue;
    this.towers = this.towers.filter(t => t !== this.selectedTower);
    this.selectedTower = null;
    this.movingTower = null;
    audioManager.play('sell');
    this.notify();
  }

  spawnEnemy(kind, bossType = null, isMiniBoss = false) {
    const e = new Enemy(kind, Math.max(1, this.waveManager.wave), this.difficulty, this.currentMap.path);
    if (bossType) e.bossType = bossType;
    if (isMiniBoss) {
       e.maxHealth *= 3.5;
       e.health = e.maxHealth;
       e.reward *= 4;
       e.isMiniBoss = true;
       e.radius *= 1.35;
    }
    this.enemies.push(e);
  }

  spawnEnemyNear(kind, source, offsetRange = 35) {
    const e = new Enemy(kind, Math.max(1, this.waveManager.wave), this.difficulty, this.currentMap.path);
    e.pos = { ...source.pos };
    e.waypointIndex = source.waypointIndex;
    e.distanceTraveled = Math.max(0, source.distanceTraveled - Math.random() * offsetRange - 20);
    e.laneOffset = Math.random() * 36 - 18;
    this.enemies.push(e);
  }

  rewardEnemy(enemy) {
    if (enemy.rewarded) return;
    enemy.rewarded = true;
    let reward = enemy.reward;
    if (enemy.kind === 'boss') {
      reward += Math.floor(100 + this.waveManager.wave * 10);
      this.flash(`Boss defeated! Bonus $${reward}`);
    }
    reward = this.getKillGold(reward);
    if (!this.waveFirstBloodAwarded) {
      reward += ECONOMY_CONFIG.firstBloodBonus;
      this.waveFirstBloodAwarded = true;
      this.flash(`First Blood! +$${ECONOMY_CONFIG.firstBloodBonus}`);
    }
    reward = Math.round(reward * this.comboMult);
    this.money += reward;
    const maxGold = this.getGoldCap(this.waveManager.wave);
    if (this.money > maxGold) this.money = maxGold;
    this.score += enemy.scoreValue;
    const now = performance.now();
    this.killsInWindow.push(now);
    this.killsInWindow = this.killsInWindow.filter(t => now - t <= 8000);
    if (this.killsInWindow.length >= 20) {
      this.comboMult = 5;
      this.comboKillsLeft = Math.max(this.comboKillsLeft, 10);
      this.flash('COMBO x5!');
    } else if (this.killsInWindow.length >= 10) {
      this.comboMult = 3;
      this.comboKillsLeft = Math.max(this.comboKillsLeft, 8);
      this.flash('COMBO x3!');
    } else if (this.killsInWindow.filter(t => now - t <= 3000).length >= 5) {
      this.comboMult = 2;
      this.comboKillsLeft = Math.max(this.comboKillsLeft, 5);
      this.flash('COMBO x2!');
    }
    if (this.comboKillsLeft > 0) {
      this.comboKillsLeft -= 1;
      if (this.comboKillsLeft <= 0) this.comboMult = 1;
    }
  }

  warnBossShockwave(boss) {
    this.flash('Boss shockwave charging!', 1.2);
    this.addEffect(boss.visualPos, '#ffaa54', 0.8, 30, boss.shockwaveRadius, false);
  }

  applyBossShockwave(boss) {
    const center = boss.visualPos;
    const rSq = boss.shockwaveRadius * boss.shockwaveRadius;
    let affected = 0;
    for (const t of this.towers) {
      if (distSq(t.pos, center) <= rSq) {
        t.disabledTimer = Math.max(t.disabledTimer, 1.25);
        t.fireRateDebuffMult = Math.min(t.fireRateDebuffMult, 0.6);
        t.fireRateDebuffTimer = Math.max(t.fireRateDebuffTimer, 4);
        t.cooldown = Math.max(t.cooldown, 0.55);
        affected++;
        this.addEffect(t.pos, '#ff7878', 0.5, 18, 44, false);
      }
    }
    for (const b of this.bullets) {
      if (distSq(b.pos, center) <= rSq) {
        const ox = b.pos.x - center.x, oy = b.pos.y - center.y;
        const ol = Math.sqrt(ox * ox + oy * oy);
        if (ol > 0) { b.pos.x += (ox / ol) * 26; b.pos.y += (oy / ol) * 26; }
      }
    }
    this.addEffect(center, '#ff6767', 0.55, 24, boss.shockwaveRadius + 22, false);
    this.addEffect(center, '#ffce7a', 0.4, 10, boss.shockwaveRadius * 0.7, false);
    this.flash(affected ? `Boss shockwave hit ${affected} tower${affected !== 1 ? 's' : ''}!` : 'Boss shockwave disrupted your defenses!', 1.6);
  }

  damageLives(amount) {
    this.lives = Math.max(0, this.lives - amount);
    this.screenShake = 0.5;
    audioManager.play('impact');
    if (this.lives <= 0) this.finishGame(false);
  }

  flashError(msg) { this.placementError = msg; this.placementErrorTimer = msg ? 2.2 : 0; }
  flash(msg, sec = 2.4) { this.toast = msg; this.toastTimer = sec; }

  addEffect(pos, color, duration, startRadius, endRadius, filled = false) {
    this.effects.push(new Effect(pos, color, duration, startRadius, endRadius, filled));
    if (this.effects.length > 120) this.effects = this.effects.slice(-120);
  }

  applyWaveStartEconomy() {
    const wave = Math.max(1, this.waveManager.wave + 1);
    const cap = this.getGoldCap(wave);
    if (this.money > cap) {
      const taxed = this.money - cap;
      this.money = cap;
      this.flash(`War Tax: -$${taxed}`);
    }
    const upkeep = this.getNextWaveUpkeep();
    this.nextWaveUpkeep = upkeep;
    this.currentGoldCap = cap;
    if (this.money >= upkeep) {
      this.money -= upkeep;
    } else {
      const deficit = upkeep - this.money;
      this.money = 0;
      let disabled = 0;
      const sorted = [...this.towers].sort((a, b) => this.getTowerUpkeep(b) - this.getTowerUpkeep(a));
      let covered = 0;
      for (const t of sorted) {
        t.disabledTimer = Math.max(t.disabledTimer, 8);
        covered += this.getTowerUpkeep(t);
        disabled += 1;
        if (covered >= deficit) break;
      }
      if (disabled > 0) this.flash(`Upkeep deficit! ${disabled} tower offline`);
    }
  }

  getTowerCost(kind) {
    if (!kind || !TOWER_TYPES[kind]) return 0;
    const baseCost = TOWER_TYPES[kind].cost;
    const wave = Math.max(1, this.waveManager.wave);
    if (wave <= ECONOMY_CONFIG.inflationStart) return baseCost;
    const wavesPast = wave - ECONOMY_CONFIG.inflationStart;
    const multiplier = Math.min(ECONOMY_CONFIG.inflationCap, 1 + ECONOMY_CONFIG.inflationRate * wavesPast);
    return Math.floor(baseCost * multiplier);
  }

  getGoldCap(wave) {
    return ECONOMY_CONFIG.goldCapBase + wave * ECONOMY_CONFIG.goldCapPerWave;
  }

  getTowerUpkeep(tower) {
    const base = ECONOMY_CONFIG.upkeepCosts[tower.kind] || 2;
    const levelMult = tower.pathLevel >= 2 ? 2.5 : tower.pathLevel === 1 ? 1.5 : 1;
    return Math.ceil(base * levelMult);
  }

  getNextWaveUpkeep() {
    return this.towers.reduce((sum, t) => sum + this.getTowerUpkeep(t), 0);
  }

  getKillGold(baseGold) {
    const wave = Math.max(1, this.waveManager.wave);
    const row = ECONOMY_CONFIG.goldReductionWaves.find(r => wave <= r.upTo) || ECONOMY_CONFIG.goldReductionWaves.at(-1);
    let mult = row.multiplier;
    if (this.money < ECONOMY_CONFIG.povertyThreshold) mult *= ECONOMY_CONFIG.povertyBonus;
    else if (this.money < ECONOMY_CONFIG.lowGoldThreshold) mult *= ECONOMY_CONFIG.lowGoldBonus;
    if (this.money > ECONOMY_CONFIG.veryRichThreshold) mult *= ECONOMY_CONFIG.veryRichPenalty;
    else if (this.money > ECONOMY_CONFIG.richThreshold) mult *= ECONOMY_CONFIG.richPenalty;
    return Math.max(1, Math.floor(baseGold * mult));
  }

  applyInterest() {
    const interest = Math.min(ECONOMY_CONFIG.maxInterest, Math.floor(this.money * ECONOMY_CONFIG.interestRate));
    this.money += interest;
    const cap = this.getGoldCap(this.waveManager.wave);
    if (this.money > cap) this.money = cap;
    return interest;
  }

  handleMapClick(pos) {
    const now = Date.now();
    if (now - this.lastClickTime < 200) return; // Prevent double-fire
    this.lastClickTime = now;

    if (this.movingTower) {
      this.commitTowerMove(pos);
      return;
    }
    const tower = this.findTowerAt(pos);
    if (tower) { this.selectedTower = tower; this.notify(); return; }
    if (this.buildArmed) this.placeTower(pos);
  }

  commitTowerMove(pos) {
    if (!this.movingTower) return;
    if (isOnPath(pos, this.currentMap.path, 25)) { this.flashError('Cannot move to path.'); audioManager.play('error'); return; }
    if (this.towers.some(t => t !== this.movingTower && dist(t.pos, pos) < 58)) { 
      this.flashError('Too close to another tower.'); audioManager.play('error'); return; 
    }
    this.movingTower.pos = { ...pos };
    this.movingTower = null;
    audioManager.play('build');
    this.notify();
  }


  startMovingTower() {
    if (!this.selectedTower || this.waveManager.active) return;
    this.movingTower = this.selectedTower;
    this.notify();
  }

  // --- game loop ---
  update(dt) {
    if (this.state !== STATES.PLAYING) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      return;
    }

    const gameDt = dt * this.gameSpeed;
    this.toastTimer = Math.max(0, this.toastTimer - gameDt);
    this.screenShake = Math.max(0, this.screenShake - gameDt);

    if (this.placementErrorTimer > 0) {
      this.placementErrorTimer -= gameDt;
      if (this.placementErrorTimer <= 0) this.placementError = '';
    }
    if (this.buildArmed && this.getTowerCost(this.selectedTowerType) > this.money) {
      this.buildArmed = false;
    }

    for (const t of this.towers) t.supportBuffMult = 1;

    // Omega difficulty: Tower Decay
    if (this.difficulty.towerDecay) {
       this.decayTimer = (this.decayTimer || 0) + gameDt;
       if (this.decayTimer >= 10) {
          this.decayTimer = 0;
          if (this.towers.length) {
             const t = this.towers[Math.floor(Math.random() * this.towers.length)];
             t.disabledTimer = 3.0;
             this.addEffect(t.pos, '#ff6b6b', 0.6, 5, 45, true);
             this.flash('A tower has malfunctioned!');
          }
       }
    }

    this.waveManager.update(gameDt, this);
    for (const enemy of [...this.enemies]) {
      enemy.update(gameDt, this.enemies, this);
      if (enemy.escaped) { enemy.escaped = false; this.waveLeakCount += 1; this.damageLives(enemy.leakDamage); }
    }
    for (const tower of this.towers) tower.update(gameDt, this.enemies, this.bullets, 220, this);
    for (const bullet of [...this.bullets]) bullet.update(gameDt, this);
    for (const effect of this.effects) effect.update(gameDt);
    for (const beam of this.teslaBeams) beam.life -= gameDt;

    this.enemies = this.enemies.filter(e => e.alive);
    this.bullets = this.bullets.filter(b => b.alive);
    this.effects = this.effects.filter(e => e.alive);
    this.teslaBeams = this.teslaBeams.filter(b => b.life > 0);

    this.waveManager.maybeCompleteWave(this);
    if (this.lives <= 0 && this.state === STATES.PLAYING) {
      audioManager.play('game_over');
      this.finishGame(false);
    }
  }

  finishGame(victory) {
    this.state = victory ? STATES.VICTORY : STATES.GAME_OVER;
    if (!this.leaderboardRecorded) {
      this.addScore(this.settings.playerName, this.score, this.waveManager.wave, this.difficulty.name);
      this.leaderboardRecorded = true;
    }
    this.notify();
  }

  winGame() { this.finishGame(true); }
}
