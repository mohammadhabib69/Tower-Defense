import React, { useRef, useEffect, useCallback, useState } from 'react';
import { MAP_WIDTH, MAP_HEIGHT, TOWER_TYPES, UPGRADE_BRANCHES, COLORS, DIFFICULTIES } from './constants.js';
import { STATES } from './engine.js';
import { renderFrame } from './renderer.js';

export default function GameScreen({ game, onStateChange }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const mousePosRef = useRef(null);
  const rafRef = useRef(null);
  const lastTimeRef = useRef(0);
  const dragTowerRef = useRef(null);
  const dragStartRef = useRef(null);
  const hasDraggedRef = useRef(false);
  const [, forceUpdate] = useState(0);
  const tick = useCallback(() => forceUpdate(n => n + 1), []);

  const canvasToGame = useCallback((clientX, clientY) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = MAP_WIDTH / rect.width;
    const scaleY = MAP_HEIGHT / rect.height;
    return { x: (clientX - rect.left) * scaleX, y: (clientY - rect.top) * scaleY };
  }, []);

  useEffect(() => {
    game.onStateChange = tick;
    return () => { game.onStateChange = null; };
  }, [game, tick]);

  useEffect(() => {
    const loop = (timestamp) => {
      const dt = Math.min((timestamp - lastTimeRef.current) / 1000, 0.05);
      lastTimeRef.current = timestamp;
      game.update(dt);
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        renderFrame(ctx, game, mousePosRef.current, timestamp);
      }
      tick();
      rafRef.current = requestAnimationFrame(loop);
    };
    lastTimeRef.current = performance.now();
    rafRef.current = requestAnimationFrame(loop);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [game, tick]);

  useEffect(() => {
    const handleKey = (e) => {
      if (game.state === STATES.PLAYING) {
        if (e.key === 'Escape' || e.key === 'p') { game.state = STATES.PAUSED; tick(); }
        else if (e.key === ' ') { e.preventDefault(); game.waveManager.startNextWave(game); tick(); }
        else if (e.key === '1') game.selectTowerType('cannon');
        else if (e.key === '2') game.selectTowerType('frost');
        else if (e.key === '3') game.selectTowerType('sniper');
        else if (e.key === '4') game.selectTowerType('rapid');
        else if (e.key === '5') game.selectTowerType('splash');
        else if (e.key === '6') game.selectTowerType('poison');
        else if (e.key === '7') game.selectTowerType('tesla');
        else if (e.key === '8') game.selectTowerType('mortar');
        else if (e.key === '9') game.selectTowerType('detector');
        else if (e.key === 't' && game.selectedTower) { game.selectedTower.cyclePriority(); tick(); }
        else if (e.key === 's' && game.selectedTower) { game.sellSelectedTower(); }
        else if (e.key === 'm' && game.selectedTower) { game.startMovingTower(); tick(); }
      } else if (game.state === STATES.PAUSED) {
        if (e.key === 'Escape' || e.key === 'p') { game.state = STATES.PLAYING; tick(); }
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [game, tick, onStateChange]);

  const handleCanvasPointerDown = useCallback((e) => {
    if (game.state !== STATES.PLAYING) return;
    const pos = canvasToGame(e.clientX, e.clientY);
    if (!pos || pos.x < 0 || pos.x > MAP_WIDTH || pos.y < 0 || pos.y > MAP_HEIGHT) return;
    const tower = game.findTowerAt(pos);
    if (tower) {
      // Prevent dragging towers during active wave
      if (game.waveManager.active) {
        game.selectedTower = tower;
        tick();
        return;
      }
      dragTowerRef.current = tower;
      dragStartRef.current = pos;
      hasDraggedRef.current = false;
      game.movingTower = tower;
      game.selectedTower = tower;
      tick();
      return;
    }
    if (!game.movingTower) game.handleMapClick(pos);
  }, [game, canvasToGame]);

  const handleCanvasPointerUp = useCallback((e) => {
    if (game.state !== STATES.PLAYING) return;
    const pos = canvasToGame(e.clientX, e.clientY);
    if (!pos || pos.x < 0 || pos.x > MAP_WIDTH || pos.y < 0 || pos.y > MAP_HEIGHT) return;
    if (dragTowerRef.current) {
      if (hasDraggedRef.current) game.commitTowerMove(pos);
      else game.movingTower = null;
      dragTowerRef.current = null;
      dragStartRef.current = null;
      hasDraggedRef.current = false;
      tick();
      return;
    }
  }, [game, canvasToGame]);

  const handleCanvasMove = useCallback((e) => {
    const pos = canvasToGame(e.clientX, e.clientY);
    mousePosRef.current = pos;
    if (dragTowerRef.current && dragStartRef.current && pos) {
      const dx = pos.x - dragStartRef.current.x;
      const dy = pos.y - dragStartRef.current.y;
      if (Math.sqrt(dx * dx + dy * dy) > 8) hasDraggedRef.current = true;
    }
  }, [canvasToGame]);

  const wm = game.waveManager;
  const st = game.selectedTower;
  const goldCap = game.currentGoldCap || game.getGoldCap?.(Math.max(1, wm.wave + 1)) || 0;
  const upkeep = game.nextWaveUpkeep || game.getNextWaveUpkeep?.() || 0;

  return (
    <div className="game-screen" ref={containerRef}>
      <div className="game-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={MAP_WIDTH}
          height={MAP_HEIGHT}
          onPointerDown={handleCanvasPointerDown}
          onPointerUp={handleCanvasPointerUp}
          onPointerMove={handleCanvasMove}
          onPointerLeave={() => { mousePosRef.current = null; }}
          style={{ touchAction: 'none' }}
        />
        
        {/* Wave Control Panel */}
        <div className="wave-control-overlay">
          {!wm.active && (
            <div className="next-wave-panel">
              <div className="countdown-label">Next wave in: <span className="countdown-value">{wm.nextWaveCountDown.toFixed(0)}s</span></div>
              <button className="btn btn-primary btn-skip" onClick={() => { wm.startNextWave(game); tick(); }}>
                START WAVE
              </button>
            </div>
          )}
          {wm.active && (
            <div className="speed-controls">
              {[1, 2, 4].map(s => (
                <button key={s} 
                  className={`btn btn-speed ${game.gameSpeed === s ? 'active' : ''}`}
                  disabled={s === 4 && wm.wave < 4}
                  title={s === 4 && wm.wave < 4 ? 'Unlocks after Wave 4' : ''}
                  onClick={() => { game.gameSpeed = s; tick(); }}>
                  x{s}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Top Bar with Pause and Wave Preview */}
        <div className="top-bar">
          <button 
            className="btn btn-pause-menu" 
            onClick={() => { game.state = STATES.PAUSED; tick(); }}
            title="Pause (P or Esc)"
          >
            <span className="hamburger-icon">☰</span>
          </button>
          {!wm.active && wm.nextWaveCountDown > 0 && (
            <div className="wave-preview-banner">
              <span className="preview-label">Wave {wm.wave + 1} Preview:</span>
              <div className="preview-icons">
                 <span className="preview-info">{wm.previewText()}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="ui-panel">
        <div className="hud-left">
          <div className="stats-row">
            <div className="stat-item">
              <div className="stat-label">LIVES</div>
              <div className="stat-value" style={{ color: game.lives <= 5 ? COLORS.ERROR : COLORS.SUCCESS }}>{game.lives}</div>
            </div>
            <div className="stat-item">
              <div className="stat-label">MONEY</div>
              <div className="stat-value" style={{ color: '#ffd43b' }}>${game.money} / ${goldCap}</div>
              <div className="stat-sub">Upkeep next: ${upkeep}</div>
            </div>
            <div className="stat-item">
              <div className="stat-label">WAVE</div>
              <div className="stat-value">{wm.wave}</div>
            </div>
          </div>
        </div>

        <div className="hud-right">
          <div className="shop-grid">
            {Object.entries(TOWER_TYPES).map(([kind, data]) => (
              <button key={kind}
                className={`shop-item ${game.selectedTowerType === kind && game.buildArmed && !st ? 'active' : ''}`}
                disabled={game.money < game.getTowerCost(kind)}
                onClick={() => game.selectTowerType(kind)}>
                <div className="shop-item-icon" style={{ backgroundColor: data.color }}></div>
                <div className="shop-item-name">{data.name}</div>
                <div className="shop-item-cost">${game.getTowerCost(kind)}</div>
              </button>
            ))}
          </div>

          {st ? (
            <div className="selection-panel">
              <div className="selection-header">
                <span className="selection-title">{st.data.name} (Lv {st.pathLevel})</span>
                <button className="btn btn-sm" onClick={() => game.selectedTower = null}>CLOSE</button>
              </div>
              
              <div className="selection-stats">
                <div className="stat-bar">
                  <span>Dmg: {st.damage.toFixed(0)} | Rng: {st.range.toFixed(0)} | Rate: {st.fireRate.toFixed(1)}/s</span>
                  <span>Value: ${st.sellValue}</span>
                </div>
              </div>

              <div className="upgrade-branches">
                {['pathA', 'pathB'].map(pKey => {
                  const branches = UPGRADE_BRANCHES[st.kind];
                  if (!branches || !branches[pKey]) return null;
                  const branch = branches[pKey];
                  const cost = st.upgradeCost(pKey);
                  const isMax = st.upgradePath === pKey && st.pathLevel >= branch.levels.length;
                  const isLocked = st.upgradePath !== null && st.upgradePath !== pKey;
                  
                  let desc = branch.description;
                  const nextLv = branch.levels[st.pathLevel];
                  const nextLabel = nextLv ? nextLv.label : null;

                  return (
                    <button key={pKey} 
                      className={`upgrade-branch ${st.upgradePath === pKey ? 'active' : ''}`}
                      disabled={isLocked || isMax || game.money < cost}
                      onClick={() => { game.upgradeSelectedTower(pKey); tick(); }}>
                      <span className="branch-name">{branch.name}</span>
                      {!isMax && !isLocked && <span className="branch-cost">${cost}</span>}
                      <div className="branch-desc">
                        {isMax ? 'MAX LEVEL' : isLocked ? 'LOCKED' : (nextLabel ? `Next: ${nextLabel}` : desc)}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="action-row">
                <button className="btn" onClick={() => { st.cyclePriority(); tick(); }}>{st.targetPriority}</button>
                <button className="btn" onClick={() => { game.startMovingTower(); tick(); }}>MOVE</button>
                <button className="btn btn-sell" onClick={() => { game.sellSelectedTower(); tick(); }}>SELL</button>
              </div>
            </div>
          ) : (
            <div className="build-instructions">
              Select a tower to build. [Space] starts wave.
            </div>
          )}
        </div>
      </div>

      {game.state === STATES.PAUSED && (
        <div className="overlay">
          <div className="overlay-box">
            <h2>PAUSED</h2>
            <button className="btn btn-overlay" onClick={() => { game.state = STATES.PLAYING; tick(); }}>RESUME</button>
            <button className="btn btn-overlay" onClick={() => { game.startNewGame(); onStateChange(); }}>RESTART</button>
            <button className="btn btn-overlay" onClick={() => { game.state = STATES.MENU; onStateChange(); }}>QUIT</button>
          </div>
        </div>
      )}

      {(game.state === STATES.GAME_OVER || game.state === STATES.VICTORY) && (
        <div className="overlay">
          <div className="overlay-box">
            <h2>{game.state === STATES.VICTORY ? 'VICTORY' : 'DEFEAT'}</h2>
            <div className="final-score">Score: {game.score}</div>
            <button className="btn btn-overlay" onClick={() => { game.startNewGame(); onStateChange(); }}>PLAY AGAIN</button>
            <button className="btn btn-overlay" onClick={() => { game.state = STATES.MENU; onStateChange(); }}>MENU</button>
          </div>
        </div>
      )}
    </div>
  );
}
