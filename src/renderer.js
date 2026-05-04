import {
  MAP_WIDTH, MAP_HEIGHT, PATH_WIDTH, PATH_RADIUS,
  COLORS, ENEMY_STATS, TOWER_TYPES, UPGRADE_BRANCHES, clamp, isOnPath,
} from './constants.js';

function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
}

function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

function drawCircle(ctx, x, y, r, fill, stroke, lineWidth) {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, r), 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth || 2; ctx.stroke(); }
}

function drawLine(ctx, x1, y1, x2, y2, color, width) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function drawRoundRect(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
}

function drawText(ctx, text, x, y, color, font, align = 'left', baseline = 'top') {
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(text, x, y);
}

// ---------------------------------------------------------------------------
// Map
// ---------------------------------------------------------------------------

function drawGrid(ctx) {
  ctx.strokeStyle = COLORS.GRID;
  ctx.lineWidth = 1;
  for (let x = 0; x < MAP_WIDTH; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, MAP_HEIGHT); ctx.stroke(); }
  for (let y = 0; y < MAP_HEIGHT; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(MAP_WIDTH, y); ctx.stroke(); }
}

function drawScenery(ctx, game) {
  const scenery = game.currentMap.scenery;
  for (const p of scenery.ponds) {
    ctx.beginPath(); ctx.ellipse(p.x + p.w / 2, p.y + p.h / 2, p.w / 2, p.h / 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#388b9c'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(p.x + p.w / 2, p.y + p.h / 2, (p.w - 22) / 2, (p.h - 16) / 2, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#6fbeb8'; ctx.fill();
  }
  for (const r of scenery.rocks) {
    drawCircle(ctx, r.x, r.y, 12, '#5d6f69');
    drawCircle(ctx, r.x - 4, r.y - 5, 5, '#828f88');
  }
  for (const t of scenery.trees) {
    drawRoundRect(ctx, t.x - 4, t.y + 8, 8, 18, 2, '#5a442c');
    drawCircle(ctx, t.x, t.y, 18, '#2a653d');
    drawCircle(ctx, t.x - 7, t.y - 5, 10, '#40864e');
  }
}

function drawPath(ctx, game) {
  const path = game.currentMap.path;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
  ctx.strokeStyle = COLORS.PATH_EDGE;
  ctx.lineWidth = PATH_WIDTH + 12;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(path[0].x, path[0].y);
  for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
  ctx.strokeStyle = COLORS.PATH;
  ctx.lineWidth = PATH_WIDTH;
  ctx.stroke();

  for (let i = 1; i < path.length - 1; i++) {
    drawCircle(ctx, path[i].x, path[i].y, PATH_RADIUS + 6, COLORS.PATH_EDGE);
    drawCircle(ctx, path[i].x, path[i].y, PATH_RADIUS, COLORS.PATH);
  }

  drawText(ctx, 'START', path[0].x + 16, path[0].y - 32, COLORS.TEXT, '13px sans-serif');
  
  // Base Visualization
  const basePos = path[path.length - 1];
  const isHit = game && game.screenShake > 0;
  
  // Base Structure (Castle/Fort)
  ctx.fillStyle = isHit ? '#ff5c5c' : '#525d65';
  drawRoundRect(ctx, basePos.x - 45, basePos.y - 45, 60, 90, 8, ctx.fillStyle, '#21272c');
  // Battlements
  for (let i = 0; i < 3; i++) {
    drawRoundRect(ctx, basePos.x - 45 + i * 22, basePos.y - 55, 16, 20, 2, ctx.fillStyle, '#21272c');
  }
  // Base Label
  drawText(ctx, 'BASE', basePos.x - 15, basePos.y + 55, COLORS.TEXT, 'bold 14px sans-serif', 'center');

  // Base Health Bar
  if (game) {
    const bw = 80;
    const bx = basePos.x - bw / 2 - 15;
    const by = basePos.y + 75;
    drawRoundRect(ctx, bx, by, bw, 10, 4, '#191f24', '#3d484d');
    const ratio = clamp(game.lives / game.difficulty.startLives, 0, 1);
    const hc = ratio > 0.5 ? COLORS.SUCCESS : ratio > 0.25 ? COLORS.WARNING : COLORS.ERROR;
    drawRoundRect(ctx, bx, by, Math.round(bw * ratio), 10, 4, hc);
  }

  drawCircle(ctx, 8, 120, 11, COLORS.SUCCESS);
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'miter';
}

export function drawMap(ctx, game) {
  ctx.fillStyle = game.currentMap.bgColor || COLORS.BG;
  ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
  drawGrid(ctx);
  drawScenery(ctx, game);
  drawPath(ctx, game);
}

// ---------------------------------------------------------------------------
// Tower preview
// ---------------------------------------------------------------------------

function drawTowerPreview(ctx, game, mousePos) {
  if (!mousePos || mousePos.x >= MAP_WIDTH) return;
  const moving = game.movingTower;
  if (!moving && !game.buildArmed) return;
  if (!moving && game.selectedTower) return;
  
  const kind = moving ? moving.kind : game.selectedTowerType;
  const data = TOWER_TYPES[kind];
  const range = moving ? moving.range : data.range;
  
  const withinMap = mousePos.x >= 35 && mousePos.x <= MAP_WIDTH - 35 && mousePos.y >= 35 && mousePos.y <= MAP_HEIGHT - 35;
  const away = game.towers.every(t => {
    if (t === moving) return true;
    const dx = t.pos.x - mousePos.x, dy = t.pos.y - mousePos.y;
    return Math.sqrt(dx * dx + dy * dy) >= 58;
  });
  
  const legal = withinMap && away && !isOnPath(mousePos, game.currentMap.path, 25);
  const cost = moving ? 0 : game.getTowerCost(kind);
  const canAfford = game.money >= cost;
  
  const isFinalLegal = legal && canAfford;

  // Range Circle - Enhanced visibility
  ctx.setLineDash([8, 4]);
  drawCircle(ctx, mousePos.x, mousePos.y, range, isFinalLegal ? rgba('#8ee0a5', 0.2) : rgba('#e2524b', 0.25));
  drawCircle(ctx, mousePos.x, mousePos.y, range, null, isFinalLegal ? '#8ee0a5' : '#e2524b', 3);
  ctx.setLineDash([]);

  // Tower Ghost
  ctx.globalAlpha = 0.6;
  drawCircle(ctx, mousePos.x, mousePos.y, 18, data.color);
  drawCircle(ctx, mousePos.x, mousePos.y, 10, '#1f242a');
  ctx.globalAlpha = 1.0;
  
  if (!isFinalLegal) {
    drawText(ctx, !canAfford ? 'INSUFFICIENT FUNDS' : 'INVALID POSITION', mousePos.x, mousePos.y - 40, '#ff6b6b', 'bold 14px sans-serif', 'center');
  }
}


// ---------------------------------------------------------------------------
// Enemies
// ---------------------------------------------------------------------------

function drawEnemySprite(ctx, enemy) {
  const vp = enemy.visualPos;
  const s = ENEMY_STATS[enemy.kind];
  const r = s.radius;

  // Shadow for flying
  if (enemy.isFlying) {
    drawCircle(ctx, vp.x, vp.y + 20, r - 2, 'rgba(0,0,0,0.3)');
  }

  ctx.save();
  if (enemy.isInvisible) ctx.globalAlpha = 0.45;
  if (enemy.isFlying) ctx.translate(0, -12 + Math.sin(Date.now() * 0.005) * 5);

  // Body
  drawCircle(ctx, vp.x, vp.y, r, s.color, s.outline || '#000', 2);

  if (enemy.kind === 'fast') {
    ctx.beginPath();
    ctx.moveTo(vp.x - 5, vp.y - r);
    ctx.lineTo(vp.x + 12, vp.y);
    ctx.lineTo(vp.x - 5, vp.y + r);
    ctx.closePath();
    ctx.fillStyle = '#ffeeaa';
    ctx.fill();
  } else if (enemy.kind === 'tank') {
    drawRoundRect(ctx, vp.x - 10, vp.y - 10, 20, 20, 4, '#4b84d6', '#222', 2);
  } else if (enemy.kind === 'healer') {
    drawLine(ctx, vp.x - 10, vp.y, vp.x + 10, vp.y, '#7effa3', 4);
    drawLine(ctx, vp.x, vp.y - 10, vp.x, vp.y + 10, '#7effa3', 4);
  } else if (enemy.isShielded) {
    const dir = enemy.currentDirection();
    const angle = Math.atan2(dir.y, dir.x);
    ctx.save();
    ctx.translate(vp.x, vp.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, -Math.PI / 2, Math.PI / 2);
    ctx.strokeStyle = '#4dbcbf';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  } else if (enemy.isArmored) {
    drawCircle(ctx, vp.x, vp.y, r - 5, '#8d9da6', '#333', 2);
    for (let i = 0; i < 4; i++) {
       const ang = (i / 4) * Math.PI * 2;
       drawCircle(ctx, vp.x + Math.cos(ang) * (r - 2), vp.y + Math.sin(ang) * (r - 2), 3, '#333');
    }
  } else if (enemy.kind === 'boss') {
    // Specialized Boss Visuals
    if (enemy.bossType === 'titan') {
      drawRoundRect(ctx, vp.x - 25, vp.y - 25, 50, 50, 10, '#e05b70', '#333', 4);
    } else if (enemy.bossType === 'ghost') {
       drawCircle(ctx, vp.x, vp.y, r - 10, '#f7ea85', null);
       ctx.globalAlpha *= 0.7;
    } else if (enemy.bossType === 'void') {
       drawCircle(ctx, vp.x, vp.y, r + 5, null, '#a362cc', 4);
       drawCircle(ctx, vp.x, vp.y, r - 8, '#222');
    } else {
      drawCircle(ctx, vp.x, vp.y, r - 9, null, '#ffd26a', 4);
    }
    
    // Crown
    ctx.beginPath();
    ctx.moveTo(vp.x - 16, vp.y - r - 5);
    ctx.lineTo(vp.x - 5, vp.y - r + 5);
    ctx.lineTo(vp.x + 4, vp.y - r - 8);
    ctx.lineTo(vp.x + 14, vp.y - r + 5);
    ctx.lineTo(vp.x + 22, vp.y - r - 4);
    ctx.strokeStyle = '#ffe470';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  ctx.restore();
}

function drawEnemyHealthBar(ctx, enemy) {
  const vp = enemy.visualPos;
  const w = Math.max(32, enemy.radius * 2 + 8);
  const x = vp.x - w / 2;
  const y = vp.y - enemy.radius - 16;
  drawRoundRect(ctx, x, y, w, 6, 2, '#2a2223');
  const ratio = clamp(enemy.health / Math.max(1, enemy.maxHealth), 0, 1);
  const hc = ratio > 0.45 ? COLORS.SUCCESS : ratio > 0.2 ? COLORS.WARNING : COLORS.ERROR;
  drawRoundRect(ctx, x, y, Math.round(w * ratio), 6, 2, hc);
}

function drawEnemyEffects(ctx, enemy) {
  const vp = enemy.visualPos;
  if (enemy.hitFlash > 0) drawCircle(ctx, vp.x, vp.y, enemy.radius + 7, null, 'rgba(255,255,255,0.37)', 2);
  if (enemy.healFlash > 0) drawCircle(ctx, vp.x, vp.y, enemy.radius + 10, null, 'rgba(140,255,175,0.47)', 2);
  if (enemy.boostTimer > 0) drawCircle(ctx, vp.x, vp.y, enemy.radius + 13, null, 'rgba(255,222,94,0.31)', 2);
}

function drawEnemyLabel(ctx, enemy) {
  const vp = enemy.visualPos;
  if (enemy.kind === 'boss' || enemy.kind === 'healer') {
    const label = enemy.kind === 'boss' ? 'BOSS' : 'HEAL';
    drawText(ctx, label, vp.x, vp.y + enemy.radius + 12, COLORS.TEXT, '11px sans-serif', 'center', 'top');
  }
}

export function drawEnemy(ctx, enemy) {
  drawEnemySprite(ctx, enemy);
  drawEnemyEffects(ctx, enemy);
  drawEnemyHealthBar(ctx, enemy);
  drawEnemyLabel(ctx, enemy);
}

// ---------------------------------------------------------------------------
// Towers
// ---------------------------------------------------------------------------

export function drawTower(ctx, tower, selected) {
  const p = tower.pos;
  const data = tower.data;

  if (selected || tower.isMoving) {
    const range = tower.range;
    drawCircle(ctx, p.x, p.y, range, rgba('#ffffff', 0.12));
    drawCircle(ctx, p.x, p.y, range, null, rgba('#ffffff', 0.5), 2);
  }

  // Base Shadow
  drawCircle(ctx, p.x + 2, p.y + 4, 24, 'rgba(16,19,23,0.53)');
  
  // Base Circle
  drawCircle(ctx, p.x, p.y, 23, data.color);
  drawCircle(ctx, p.x, p.y, 15, '#21272c');
  
  // Specific Tower Visuals
  ctx.fillStyle = data.accent;
  if (tower.kind === 'sniper') {
    drawRoundRect(ctx, p.x - 3, p.y - 26, 6, 28, 2, data.accent);
  } else if (tower.kind === 'frost') {
    drawLine(ctx, p.x - 13, p.y - 13, p.x + 13, p.y + 13, data.accent, 4);
    drawLine(ctx, p.x + 13, p.y - 13, p.x - 13, p.y + 13, data.accent, 4);
  } else if (tower.kind === 'rapid') {
    drawRoundRect(ctx, p.x - 8, p.y - 20, 5, 22, 1, data.accent);
    drawRoundRect(ctx, p.x + 3, p.y - 20, 5, 22, 1, data.accent);
  } else if (tower.kind === 'poison') {
    drawCircle(ctx, p.x, p.y, 8, '#7effa3');
    drawCircle(ctx, p.x, p.y - 12, 5, '#7effa3');
  } else if (tower.kind === 'tesla') {
    drawCircle(ctx, p.x, p.y, 10, '#ccd9ff');
    drawLine(ctx, p.x, p.y - 5, p.x, p.y - 25, '#ccd9ff', 3);
    drawCircle(ctx, p.x, p.y - 25, 6, '#ccd9ff');
  } else if (tower.kind === 'mortar') {
    drawRoundRect(ctx, p.x - 7, p.y - 15, 14, 30, 2, '#444');
    drawCircle(ctx, p.x, p.y - 15, 8, '#333');
  } else if (tower.kind === 'detector') {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Date.now() * 0.002);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(20, -10);
    ctx.lineTo(20, 10);
    ctx.closePath();
    ctx.fillStyle = '#ff9c33';
    ctx.fill();
    ctx.restore();
    drawCircle(ctx, p.x, p.y, 5, '#ffcc88');
  } else {
    drawRoundRect(ctx, p.x - 4, p.y - 23, 8, 25, 3, data.accent);
  }

  // Branch Indicators
  if (tower.upgradePath) {
    const col = tower.upgradePath === 'pathA' ? '#8ee0a5' : '#f7ea85';
    drawCircle(ctx, p.x, p.y, 26, null, col, 3);
  }

  // Level Indicators
  for (let i = 0; i < tower.pathLevel; i++) {
    const px = p.x - 10 + i * 10;
    drawCircle(ctx, px, p.y + 28, 3, '#f7ea85');
  }

  if (tower.fireRateDebuffTimer > 0) drawCircle(ctx, p.x, p.y, 31, null, 'rgba(255,184,82,0.43)', 3);
  if (tower.disabledTimer > 0) drawCircle(ctx, p.x, p.y, 34, null, 'rgba(255,92,92,0.53)', 4);

  // Turret Rotation / Barrel (Simple version)
  if (tower.target && tower.target.alive) {
    const tv = tower.target.visualPos;
    const dx = tv.x - p.x, dy = tv.y - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 0) {
      const nx = dx / d, ny = dy / d;
      const len = 33 + (tower.shootTimer > 0 ? 5 : 0);
      const ex = p.x + nx * len, ey = p.y + ny * len;
      drawLine(ctx, p.x, p.y, ex, ey, data.accent, 5);
      drawCircle(ctx, ex, ey, 5, data.accent);
    }
  }
}

// ---------------------------------------------------------------------------
// Bullets
// ---------------------------------------------------------------------------

export function drawBullet(ctx, bullet) {
  drawCircle(ctx, bullet.pos.x, bullet.pos.y, bullet.radius + 2, '#191f24');
  drawCircle(ctx, bullet.pos.x, bullet.pos.y, bullet.radius, bullet.color);
}

// ---------------------------------------------------------------------------
// Effects
// ---------------------------------------------------------------------------

export function drawEffect(ctx, effect) {
  const t = clamp(effect.age / effect.duration, 0, 1);
  const r = effect.startRadius + (effect.endRadius - effect.startRadius) * t;
  const alpha = (200 * (1 - t)) / 255;
  const [cr, cg, cb] = hexToRgb(effect.color);
  const col = `rgba(${cr},${cg},${cb},${alpha.toFixed(2)})`;
  if (effect.filled) {
    drawCircle(ctx, effect.pos.x, effect.pos.y, r, col);
  } else {
    drawCircle(ctx, effect.pos.x, effect.pos.y, r, null, col, 3);
  }
}

// ---------------------------------------------------------------------------
// Boss warning
// ---------------------------------------------------------------------------

export function drawBossWarning(ctx, game, time) {
  const showWarning = game.waveManager.bossWarningTimer > 0;
  if (!showWarning) return;
  
  const pulse = (Math.sin(time * 0.012) + 1) / 2;
  const alpha = (110 + pulse * 90) / 255;
  
  let bossText = 'BOSS INCOMING!';
  if (game.waveManager.currentConfig && game.waveManager.currentConfig.entries) {
     const b = game.waveManager.currentConfig.entries.find(e => e.kind === 'boss');
     if (b && b.bossType) {
        bossText = `${b.bossType.toUpperCase()} BOSS INCOMING!`;
     }
  }

  ctx.fillStyle = `rgba(180,36,60,${alpha.toFixed(2)})`;
  ctx.fillRect(0, 18, MAP_WIDTH, 70);
  drawText(ctx, bossText, MAP_WIDTH / 2, 53, '#fff6dc', 'bold 26px sans-serif', 'center', 'middle');
}

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------

export function drawToast(ctx, game) {
  if (game.toastTimer <= 0 || !game.toast) return;
  ctx.font = '14px sans-serif';
  const w = ctx.measureText(game.toast).width + 30;
  const x = MAP_WIDTH / 2 - w / 2;
  const y = MAP_HEIGHT - 48;
  drawRoundRect(ctx, x, y, w, 32, 8, COLORS.UI_BG, COLORS.FOCUS);
  drawText(ctx, game.toast, MAP_WIDTH / 2, y + 16, COLORS.TEXT, '14px sans-serif', 'center', 'middle');
}

// ---------------------------------------------------------------------------
// Full frame render
// ---------------------------------------------------------------------------

export function renderFrame(ctx, game, mousePos, time) {
  ctx.save();
  if (game.screenShake > 0) {
    const intensity = game.screenShake * 10;
    const sx = (Math.random() - 0.5) * intensity;
    const sy = (Math.random() - 0.5) * intensity;
    ctx.translate(sx, sy);
  }

  ctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
  drawMap(ctx, game);

  if (game.state === 'playing') drawTowerPreview(ctx, game, mousePos);

  for (const tower of game.towers) drawTower(ctx, tower, tower === game.selectedTower);
  for (const bullet of game.bullets) drawBullet(ctx, bullet);
  for (const enemy of game.enemies) drawEnemy(ctx, enemy);
  for (const effect of game.effects) drawEffect(ctx, effect);
  
  // Draw Tesla beams
  for (const beam of game.teslaBeams) {
    ctx.beginPath();
    ctx.moveTo(beam.from.x, beam.from.y);
    ctx.lineTo(beam.to.x, beam.to.y);
    ctx.strokeStyle = '#ccd9ff';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Glow effect
    ctx.strokeStyle = 'rgba(181, 204, 255, 0.5)';
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  drawBossWarning(ctx, game, time);
  drawToast(ctx, game);

  if (game.placementError && game.placementErrorTimer > 0) {
    drawText(ctx, game.placementError, 10, MAP_HEIGHT - 28, COLORS.ERROR, '12px sans-serif');
  }
  
  ctx.restore();
}
