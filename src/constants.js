export const MAP_WIDTH = 800;
export const MAP_HEIGHT = 720;
export const PATH_WIDTH = 72;
export const PATH_RADIUS = PATH_WIDTH / 2;
export const MAX_WAVES = 30;
export const MIN_RELOAD_TIME = 0.2;

export const COLORS = {
  BG: '#2e7754',
  GRID: '#3b8a63',
  PATH: '#948672',
  PATH_EDGE: '#685e52',
  UI_BG: '#1d2226',
  UI_BG2: '#2a3236',
  TEXT: '#ebf0e9',
  MUTED: '#aeb9ae',
  WARNING: '#f2b041',
  ERROR: '#e2524b',
  SUCCESS: '#5ec987',
  FOCUS: '#8ee0a5',
};

export const MAPS = [
  {
    id: 'orbital_ring',
    name: 'Orbital Ring',
    description: 'Space station S-curve, balanced build zones.',
    difficultyHint: 'Beginner',
    unlock: { type: 'none', text: 'Unlocked from start' },
    bgColor: '#0d2a2a',
    path: [
      { x: -70, y: 120 },
      { x: 142, y: 120 },
      { x: 142, y: 318 },
      { x: 360, y: 318 },
      { x: 360, y: 178 },
      { x: 585, y: 178 },
      { x: 585, y: 520 },
      { x: 748, y: 520 },
      { x: 748, y: 360 },
      { x: MAP_WIDTH + 70, y: 360 },
    ],
    scenery: {
      ponds: [{ x: 34, y: 470, w: 92, h: 44 }, { x: 492, y: 40, w: 112, h: 38 }, { x: 668, y: 628, w: 90, h: 36 }],
      rocks: [{ x: 84, y: 66 }, { x: 326, y: 472 }, { x: 560, y: 604 }, { x: 706, y: 238 }, { x: 246, y: 620 }],
      trees: [{ x: 74, y: 360 }, { x: 264, y: 72 }, { x: 498, y: 456 }, { x: 680, y: 80 }, { x: 706, y: 590 }, { x: 304, y: 568 }],
    }
  },
  {
    id: 'twin_gates',
    name: 'Twin Gates',
    description: 'Dual entry lanes that merge near base.',
    difficultyHint: 'Intermediate',
    unlock: { type: 'wave_any', value: 10, text: 'Complete Wave 10 on any difficulty' },
    bgColor: '#2a1a0d',
    path: [
      { x: -70, y: 120 },
      { x: 180, y: 120 },
      { x: 180, y: 360 },
      { x: 420, y: 360 },
      { x: 420, y: 520 },
      { x: 640, y: 520 },
      { x: MAP_WIDTH + 70, y: 360 },
    ],
    scenery: {
      ponds: [{ x: 50, y: 50, w: 80, h: 80 }, { x: 600, y: 100, w: 100, h: 50 }],
      rocks: [{ x: 200, y: 200 }, { x: 500, y: 500 }],
      trees: [{ x: 100, y: 400 }, { x: 700, y: 200 }],
    }
  },
  {
    id: 'gauntlet',
    name: 'The Gauntlet',
    description: 'Tight Z-corridor with deadly choke turns.',
    difficultyHint: 'Intermediate',
    unlock: { type: 'player_level', value: 5, text: 'Reach player level 5' },
    bgColor: '#2a0d0d',
    path: [
      { x: -70, y: 130 },
      { x: 680, y: 130 },
      { x: 680, y: 280 },
      { x: 150, y: 280 },
      { x: 150, y: 520 },
      { x: 700, y: 520 },
      { x: 700, y: 660 },
      { x: MAP_WIDTH + 70, y: 660 },
    ],
    scenery: {
      ponds: [{ x: 300, y: 400, w: 150, h: 100 }],
      rocks: [{ x: 100, y: 100 }, { x: 700, y: 700 }],
      trees: [{ x: 50, y: 50 }, { x: 750, y: 50 }],
    }
  },
  {
    id: 'asteroid_labyrinth',
    name: 'Asteroid Labyrinth',
    description: 'Figure-8-like lanes with parallel coverage points.',
    difficultyHint: 'Advanced',
    unlock: { type: 'wave_difficulty', value: 15, difficulty: 'Medium', text: 'Complete Wave 15 on Medium or higher' },
    bgColor: '#1a0d2a',
    path: [
      { x: -70, y: 360 }, { x: 180, y: 360 }, { x: 180, y: 180 }, { x: 460, y: 180 },
      { x: 460, y: 520 }, { x: 250, y: 520 }, { x: 250, y: 300 }, { x: 600, y: 300 },
      { x: 600, y: 620 }, { x: MAP_WIDTH + 70, y: 620 },
    ],
    scenery: { ponds: [{ x: 500, y: 70, w: 90, h: 45 }], rocks: [{ x: 120, y: 120 }, { x: 340, y: 420 }, { x: 520, y: 600 }], trees: [{ x: 80, y: 600 }, { x: 700, y: 120 }] }
  },
  {
    id: 'mech_graveyard',
    name: 'Mech Graveyard',
    description: 'Open field with unpredictable route pressure.',
    difficultyHint: 'Advanced',
    unlock: { type: 'wave_difficulty', value: 20, difficulty: 'Hard', text: 'Complete Wave 20 on Hard or higher' },
    bgColor: '#141414',
    path: [
      { x: -70, y: 110 }, { x: 210, y: 110 }, { x: 210, y: 360 }, { x: 430, y: 360 },
      { x: 430, y: 580 }, { x: 690, y: 580 }, { x: 690, y: 350 }, { x: MAP_WIDTH + 70, y: 350 },
    ],
    scenery: { ponds: [], rocks: [{ x: 140, y: 260 }, { x: 320, y: 130 }, { x: 570, y: 260 }, { x: 740, y: 640 }], trees: [{ x: 90, y: 640 }, { x: 360, y: 660 }, { x: 610, y: 90 }] }
  },
  {
    id: 'neon_nexus',
    name: 'Neon Nexus',
    description: 'Urban crossing streams requiring split defense.',
    difficultyHint: 'Expert',
    unlock: { type: 'impossible_clear', text: 'Complete Impossible mode' },
    bgColor: '#0a0a1a',
    path: [
      { x: -70, y: 240 }, { x: 320, y: 240 }, { x: 320, y: 120 }, { x: 520, y: 120 },
      { x: 520, y: 500 }, { x: 700, y: 500 }, { x: 700, y: 340 }, { x: MAP_WIDTH + 70, y: 340 },
    ],
    scenery: { ponds: [], rocks: [{ x: 200, y: 520 }, { x: 420, y: 360 }, { x: 620, y: 200 }], trees: [{ x: 120, y: 80 }, { x: 760, y: 120 }] }
  },
  {
    id: 'volcano_core',
    name: 'Volcano Core',
    description: 'Long spiral-like route with hazardous heat pockets.',
    difficultyHint: 'Expert',
    unlock: { type: 'player_level', value: 15, text: 'Reach player level 15' },
    bgColor: '#2a0d00',
    path: [
      { x: -70, y: 80 }, { x: 740, y: 80 }, { x: 740, y: 620 }, { x: 120, y: 620 },
      { x: 120, y: 180 }, { x: 620, y: 180 }, { x: 620, y: 520 }, { x: 220, y: 520 },
      { x: 220, y: 280 }, { x: 500, y: 280 }, { x: MAP_WIDTH + 70, y: 280 },
    ],
    scenery: { ponds: [{ x: 340, y: 340, w: 120, h: 80 }], rocks: [{ x: 80, y: 690 }, { x: 760, y: 690 }, { x: 420, y: 90 }], trees: [{ x: 60, y: 40 }, { x: 760, y: 40 }] }
  },
  {
    id: 'void_station',
    name: 'Void Station',
    description: 'High-risk late-game route with minimal safe builds.',
    difficultyHint: 'Prestige',
    unlock: { type: 'prestige', text: 'Reach level 25 and clear Endless wave 30+' },
    bgColor: '#050508',
    path: [
      { x: -70, y: 360 }, { x: 200, y: 360 }, { x: 200, y: 160 }, { x: 450, y: 160 },
      { x: 450, y: 540 }, { x: 250, y: 540 }, { x: 250, y: 260 }, { x: 650, y: 260 },
      { x: 650, y: 440 }, { x: MAP_WIDTH + 70, y: 440 },
    ],
    scenery: { ponds: [], rocks: [{ x: 140, y: 120 }, { x: 700, y: 120 }, { x: 400, y: 640 }], trees: [{ x: 60, y: 360 }, { x: 760, y: 360 }] }
  }
];

export const ENEMY_STATS = {
  normal: { name: 'Normal', health: 100, speed: 75, reward: 12, score: 10, color: '#e0e0e0', radius: 14, resistance: 0, regen: 0, leakDamage: 1 },
  fast: { name: 'Fast', health: 65, speed: 135, reward: 14, score: 15, color: '#f7ea85', radius: 11, resistance: 0, regen: 0, leakDamage: 1 },
  tank: { name: 'Tank', health: 420, speed: 42, reward: 35, score: 40, color: '#4b84d6', radius: 19, resistance: 0.15, regen: 0, leakDamage: 2 },
  healer: { name: 'Healer', health: 210, speed: 65, reward: 28, score: 30, color: '#7effa3', radius: 15, resistance: 0.1, regen: 2, leakDamage: 1 },
  shield: { name: 'Shield', health: 250, speed: 55, reward: 30, score: 35, color: '#4dbcbf', radius: 16, resistance: 0.4, regen: 0, leakDamage: 1, isShielded: true },
  split: { name: 'Splitter', health: 300, speed: 60, reward: 32, score: 35, color: '#ffa500', radius: 17, resistance: 0, regen: 0, leakDamage: 2, splits: 2 },
  invisible: { name: 'Ghost', health: 140, speed: 85, reward: 25, score: 30, color: 'rgba(200, 200, 255, 0.4)', radius: 13, resistance: 0, regen: 0, leakDamage: 1, isInvisible: true },
  flying: { name: 'Flyer', health: 120, speed: 110, reward: 22, score: 25, color: '#ff7878', radius: 12, resistance: 0, regen: 0, leakDamage: 1, isFlying: true },
  armored: { name: 'Armored', health: 180, speed: 45, reward: 35, score: 40, color: '#8d9da6', radius: 18, resistance: 0.8, regen: 0, leakDamage: 1, isArmored: true },
  swarm: { name: 'Swarm', health: 5, speed: 120, reward: 3, score: 2, color: '#b5ff88', radius: 7, resistance: 0, regen: 0, leakDamage: 1 },
  tower_breaker: { name: 'Tower Breaker', health: 280, speed: 62, reward: 38, score: 45, color: '#f88e5a', radius: 16, resistance: 0.15, regen: 0, leakDamage: 2 },
  boss: { name: 'Guardian', health: 4500, speed: 30, reward: 250, score: 500, color: '#e05b70', radius: 35, resistance: 0.25, regen: 10, leakDamage: 10 },
};

export const TOWER_TYPES = {
  cannon: {
    name: 'Cannon', cost: 75, range: 155, damage: 23, fireRate: 0.82, bulletSpeed: 430,
    color: '#4b84d6', accent: '#8fc2f8', bulletColor: '#97d3ff',
    description: 'Balanced range and damage.', slowAmount: 0, slowDuration: 0,
  },
  frost: {
    name: 'Frost', cost: 95, range: 138, damage: 10, fireRate: 1.15, bulletSpeed: 380,
    color: '#4dbcbf', accent: '#aeeee2', bulletColor: '#acf5f6',
    description: 'Slows enemies for control.', slowAmount: 0.45, slowDuration: 1.45,
  },
  sniper: {
    name: 'Sniper', cost: 125, range: 235, damage: 54, fireRate: 0.42, bulletSpeed: 650,
    color: '#e05b70', accent: '#ffada8', bulletColor: '#ffbeb5',
    description: 'Long range, heavy shots.', slowAmount: 0, slowDuration: 0,
  },
  rapid: {
    name: 'Rapid', cost: 105, range: 140, damage: 12, fireRate: 2.2, bulletSpeed: 450,
    color: '#f7ea85', accent: '#fff8b5', bulletColor: '#fff9cc',
    description: 'Extremely fast fire rate.', slowAmount: 0, slowDuration: 0,
  },
  splash: {
    name: 'Splash', cost: 115, range: 150, damage: 18, fireRate: 0.75, bulletSpeed: 400,
    color: '#ffca68', accent: '#ffe3a8', bulletColor: '#fff0cc',
    description: 'Deals damage in an area.', slowAmount: 0, slowDuration: 0, splashRadius: 45,
  },
  poison: {
    name: 'Poison', cost: 110, range: 145, damage: 8, fireRate: 0.9, bulletSpeed: 350,
    color: '#a362cc', accent: '#d8b5ff', bulletColor: '#e1ccff',
    description: 'Applies stacking poison DOT.', dotDamage: 3, dotDuration: 5, maxStacks: 3,
  },
  tesla: {
    name: 'Tesla', cost: 180, range: 130, damage: 15, fireRate: 1.5, bulletSpeed: 800,
    color: '#5488ff', accent: '#b5ccff', bulletColor: '#ccd9ff',
    description: 'Lightning chains to 3 targets.', chainCount: 3, stunChance: 0.1,
  },
  mortar: {
    name: 'Mortar', cost: 200, range: 280, damage: 45, fireRate: 0.33, bulletSpeed: 300,
    color: '#5a6266', accent: '#a8b0b5', bulletColor: '#bcc4c9',
    description: 'Long range AOE. Hits flying.', splashRadius: 80, canHitFlying: true,
  },
  detector: {
    name: 'Detector', cost: 60, range: 180, damage: 0, fireRate: 0, bulletSpeed: 0,
    color: '#ff9c33', accent: '#ffcc88', bulletColor: '#ffffff',
    description: 'Reveals invisible. Buffs neighbors.', isSupport: true, fireRateBuff: 0.1,
  }
};

export const UPGRADE_BRANCHES = {
  cannon: {
    pathA: {
      name: 'Rapid Cannon', description: 'Double fire rate, lower damage.',
      levels: [
        { cost: 100, damageMult: 1.2, fireRateMult: 1.2 },
        { cost: 180, damageMult: 0.8, fireRateMult: 2.0, label: 'Gatling Mode' }
      ]
    },
    pathB: {
      name: 'Heavy Shell', description: 'Massive damage, pierces armor.',
      levels: [
        { cost: 120, damageMult: 1.5, fireRateMult: 0.9 },
        { cost: 220, damageMult: 2.5, fireRateMult: 0.7, piercesArmor: true, label: 'Anti-Tank' }
      ]
    }
  },
  frost: {
    pathA: {
      name: 'Blizzard', description: 'AOE freeze slows all nearby.',
      levels: [
        { cost: 110, slowMult: 1.2, rangeMult: 1.1 },
        { cost: 190, splashRadius: 60, slowMult: 1.5, label: 'Deep Freeze' }
      ]
    },
    pathB: {
      name: 'Permafrost', description: 'Permanent slow on single target.',
      levels: [
        { cost: 100, slowMult: 1.3, durationMult: 1.5 },
        { cost: 180, isPermanentSlow: true, label: 'Absolute Zero' }
      ]
    }
  },
  sniper: {
    pathA: {
      name: 'Assassin', description: 'Execute low HP enemies.',
      levels: [
        { cost: 150, damageMult: 1.5, fireRateMult: 1.1 },
        { cost: 280, executeThreshold: 0.15, label: 'Cull the Weak' }
      ]
    },
    pathB: {
      name: 'Anti-Air', description: 'Hits flying, massive range.',
      levels: [
        { cost: 130, rangeMult: 1.3, canHitFlying: true },
        { cost: 240, rangeMult: 1.6, damageMult: 1.5, bonusVsFlying: 0.5, label: 'Sky Clearer' }
      ]
    }
  },
  splash: {
    pathA: {
      name: 'Napalm', description: 'Leaves fire DOT zone.',
      levels: [
        { cost: 140, damageMult: 1.2, splashRadiusMult: 1.2 },
        { cost: 260, leavesFireZone: true, zoneDuration: 3, label: 'Inferno' }
      ]
    },
    pathB: {
      name: 'Shockwave', description: 'Knockback effect.',
      levels: [
        { cost: 130, splashRadiusMult: 1.3, damageMult: 1.1 },
        { cost: 250, knockbackPower: 15, label: 'Seismic Blast' }
      ]
    }
  },
  poison: {
    pathA: {
      name: 'Plague', description: 'Poison spreads on kill.',
      levels: [
        { cost: 120, maxStacks: 5, dotDamageMult: 1.2 },
        { cost: 230, spreadsOnKill: true, label: 'Epidemic' }
      ]
    },
    pathB: {
      name: 'Toxic Cloud', description: 'Leaves poison cloud.',
      levels: [
        { cost: 115, dotDuration: 10, rangeMult: 1.1 },
        { cost: 220, leavesCloud: true, cloudDuration: 5, label: 'Nerve Gas' }
      ]
    }
  },
  tesla: {
    pathA: {
      name: 'Overcharge', description: 'Chance for massive damage.',
      levels: [
        { cost: 160, chainCount: 5, damageMult: 1.2 },
        { cost: 300, overchargeEvery: 10, overchargeMult: 5, label: 'Supercell' }
      ]
    },
    pathB: {
      name: 'EMP', description: 'Long stun, but no chain.',
      levels: [
        { cost: 150, stunChance: 0.2, stunDuration: 2 },
        { cost: 280, stunDuration: 3, chainCount: 1, label: 'Blackout' }
      ]
    }
  }
};

export const TARGET_PRIORITIES = ['Front', 'Closest', 'Lowest HP', 'Strongest'];

export const DIFFICULTIES = {
  Easy: { name: 'Easy', healthMult: 0.72, speedMult: 0.84, spawnMult: 1.25, countMult: 0.82, resistBonus: 0, regenBonus: 0, boostChance: 0, startMoney: 260, startLives: 30, rewardMult: 1.08, desc: 'Low health, slow movement, relaxed spawns.' },
  Medium: { name: 'Medium', healthMult: 1.0, speedMult: 1.0, spawnMult: 1.0, countMult: 1.0, resistBonus: 0, regenBonus: 0, boostChance: 0, startMoney: 220, startLives: 24, rewardMult: 1.0, desc: 'Balanced waves and economy.' },
  Hard: { name: 'Hard', healthMult: 1.25, speedMult: 1.12, spawnMult: 0.82, countMult: 1.16, resistBonus: 0.05, regenBonus: 0, boostChance: 0, startMoney: 210, startLives: 21, rewardMult: 1.03, desc: 'Higher health, faster enemies, tighter spawns.' },
  'Very Hard': { name: 'Very Hard', healthMult: 1.55, speedMult: 1.22, spawnMult: 0.68, countMult: 1.28, resistBonus: 0.12, regenBonus: 0.15, boostChance: 0, startMoney: 225, startLives: 19, rewardMult: 1.08, desc: 'High health, high speed, light damage resistance.' },
  'Extreme Hard': { name: 'Extreme Hard', healthMult: 1.95, speedMult: 1.34, spawnMult: 0.54, countMult: 1.42, resistBonus: 0.2, regenBonus: 0.6, boostChance: 0.035, startMoney: 280, startLives: 20, rewardMult: 1.18, desc: 'Brutal speed, regen, resistance, and surprise boosts.' },
  Nightmare: { name: 'Nightmare', healthMult: 8.0, speedMult: 3.0, spawnMult: 0.5, countMult: 1.0, resistBonus: 0.3, regenBonus: 1.2, boostChance: 0.5, startMoney: 200, startLives: 15, rewardMult: 0.4, hasMiniBosses: true, randomResistance: true, desc: 'Extreme challenge with mini-bosses and high regen.' },
  Omega: { name: 'Omega', healthMult: 12.0, speedMult: 3.5, spawnMult: 0.45, countMult: 1.2, resistBonus: 0.45, regenBonus: 2.5, boostChance: 0.8, startMoney: 150, startLives: 10, rewardMult: 0.25, hasMiniBosses: true, randomResistance: true, towerDecay: 0.02, regenPercent: 0.02, desc: 'The ultimate survival test.' },
  Impossible: { name: 'Impossible', healthMult: 2.2, speedMult: 1.9, spawnMult: 0.68, countMult: 1.4, resistBonus: 0.25, regenBonus: 0, boostChance: 0.12, startMoney: 500, startLives: 1, rewardMult: 1.0, impossibleMode: true, desc: '5-wave survival with brutal mechanics.' },
  Custom: { name: 'Custom', healthMult: 1.0, speedMult: 1.0, spawnMult: 1.0, countMult: 1.0, resistBonus: 0, regenBonus: 0, boostChance: 0, startMoney: 220, startLives: 25, rewardMult: 1.0, desc: 'Fine-tune your own challenge.' },
};


export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

export function dist(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function distSq(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function normalize(v) {
  const len = Math.sqrt(v.x * v.x + v.y * v.y);
  return len === 0 ? { x: 1, y: 0 } : { x: v.x / len, y: v.y / len };
}

export function vecLen(v) { return Math.sqrt(v.x * v.x + v.y * v.y); }

export function distToSegment(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return dist(p, a);
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1);
  return dist(p, { x: a.x + dx * t, y: a.y + dy * t });
}

export function isOnPath(point, path, margin = 0) {
  for (let i = 0; i < path.length - 1; i++) {
    if (distToSegment(point, path[i], path[i + 1]) <= PATH_RADIUS + margin) return true;
  }
  return false;
}
