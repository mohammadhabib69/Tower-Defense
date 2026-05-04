import React, { useEffect, useRef, useState } from 'react';
import { DIFFICULTIES, COLORS, MAPS } from './constants.js';
import { STATES } from './engine.js';

export default function MenuScreen({ game, onStateChange }) {
  function MapThumb({ map }) {
    const ref = useRef(null);
    useEffect(() => {
      const canvas = ref.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = map.bgColor || '#0d1117';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = '#c4a882';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      map.path.forEach((pt, i) => {
        const x = (pt.x / 800) * canvas.width;
        const y = (pt.y / 720) * canvas.height;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.fillStyle = '#00ff88';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('S', 6, 12);
      ctx.fillStyle = '#ff4444';
      ctx.fillText('B', canvas.width - 14, canvas.height - 8);
    }, [map]);
    return <canvas ref={ref} width={200} height={120} className="map-thumb-canvas" />;
  }

  const [, forceUpdate] = useState(0);
  const tick = () => forceUpdate(n => n + 1);
  const state = game.state;

  const handleBack = () => {
    game.state = STATES.MENU;
    onStateChange();
  };

  if (state === STATES.MENU) {
    return (
      <div className="menu-screen">
        <div className="menu-bg" />
        <div className="menu-content">
          <img src="/tower_defence_logo.png" alt="Logo" className="menu-logo" />
          <h1 className="menu-title">Tower Defence</h1>
          <p className="menu-sub">Choose difficulty, select a map, and survive the robotic onslaught.</p>
          <div className="menu-buttons">
            <button className="btn btn-menu active" onClick={() => { game.startNewGame(); onStateChange(); }}>
              <span>Start Game</span>
              <span className="btn-hint">{game.selectedDifficulty} on {game.currentMap.name}</span>
            </button>
            <button className="btn btn-menu" onClick={() => { game.state = STATES.MAP_SELECT; onStateChange(); }}>
              <span>Select Map</span>
              <span className="btn-hint">Current: {game.currentMap.name}</span>
            </button>
            <button className="btn btn-menu" onClick={() => { game.state = STATES.DIFFICULTY; onStateChange(); }}>
              <span>Difficulty</span>
              <span className="btn-hint">{game.selectedDifficulty}</span>
            </button>
            <button className="btn btn-menu" disabled={!game.hasSave()}
              onClick={() => { if (game.loadFromStorage()) { game.flash('Save loaded.'); onStateChange(); } else { game.flash('No save found.'); } }}>
              <span>Load Game</span>
              <span className="btn-hint">Restore progress</span>
            </button>
            <div className="menu-row">
              <button className="btn btn-menu btn-half" onClick={() => { game.state = STATES.SETTINGS; onStateChange(); }}>Settings</button>
              <button className="btn btn-menu btn-half" onClick={() => { game.state = STATES.LEADERBOARD; onStateChange(); }}>Scores</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (state === STATES.MAP_SELECT) {
    return (
      <div className="menu-screen">
        <div className="menu-bg" />
        <div className="menu-content menu-content-scroll map-select-content">
          <h1 className="menu-title">Select Map</h1>
          <p className="menu-sub">Each map demands a different strategy</p>
          <div className="map-grid">
            {MAPS.map(map => (
              <button key={map.id}
                className={`btn btn-map-card ${map.id === game.selectedMapId ? 'active' : ''} ${!game.isMapUnlocked(map.id) ? 'locked' : ''}`}
                onClick={() => {
                  const ok = game.selectMap(map.id);
                  if (!ok) game.flash(map.unlock?.text || 'Locked');
                  tick();
                }}>
                <MapThumb map={map} />
                <span className="map-name">{map.name}</span>
                <span className="map-desc">{map.description}</span>
                <span className={`map-badge badge-${String(map.difficultyHint).toLowerCase()}`}>{map.difficultyHint}</span>
                {!game.isMapUnlocked(map.id) && <span className="map-lock">🔒 {map.unlock?.text || 'Locked'}</span>}
              </button>
            ))}
          </div>
          <button className="btn btn-menu btn-primary map-back-btn" style={{ marginTop: 30 }} onClick={handleBack}>Back to Menu</button>
        </div>
      </div>
    );
  }

  if (state === STATES.DIFFICULTY) {
    const isCustom = game.selectedDifficulty === 'Custom';
    const customCfg = DIFFICULTIES.Custom;

    return (
      <div className="menu-screen">
        <div className="menu-bg" />
        <div className="menu-content">
          <h1 className="menu-title">Difficulty</h1>
          <div className="difficulty-grid-large">
            {Object.entries(DIFFICULTIES).map(([name, cfg]) => (
              <button key={name}
                className={`btn btn-menu-sq ${name === game.selectedDifficulty ? 'active' : ''}`}
                onClick={() => {
                  game.selectedDifficulty = name;
                  game.settings.difficulty = name;
                  game.saveSettings();
                  game.difficulty = DIFFICULTIES[name];
                  tick();
                }}>
                <span className="diff-name">{name}</span>
                <span className="diff-hint">{cfg.desc}</span>
              </button>
            ))}
          </div>

          {isCustom && (
            <div className="custom-sliders">
              <div className="slider-group">
                <label>Enemy Health: {customCfg.healthMult.toFixed(1)}x</label>
                <input type="range" min="0.5" max="20" step="0.5" value={customCfg.healthMult} 
                  onChange={(e) => { customCfg.healthMult = parseFloat(e.target.value); tick(); }} />
              </div>
              <div className="slider-group">
                <label>Enemy Speed: {customCfg.speedMult.toFixed(1)}x</label>
                <input type="range" min="0.5" max="5" step="0.1" value={customCfg.speedMult} 
                  onChange={(e) => { customCfg.speedMult = parseFloat(e.target.value); tick(); }} />
              </div>
              <div className="slider-group">
                <label>Gold Reward: {customCfg.rewardMult.toFixed(1)}x</label>
                <input type="range" min="0.1" max="2" step="0.1" value={customCfg.rewardMult} 
                  onChange={(e) => { customCfg.rewardMult = parseFloat(e.target.value); tick(); }} />
              </div>
            </div>
          )}

          <button className="btn btn-menu btn-primary" style={{ marginTop: 24 }} onClick={handleBack}>Confirm</button>
        </div>
      </div>
    );
  }

  if (state === STATES.SETTINGS) {
    const settings = game.settings;
    return (
      <div className="menu-screen">
        <div className="menu-bg" />
        <div className="menu-content">
          <h1 className="menu-title">Settings</h1>
          <div className="settings-panel">
            <div className="settings-row">
              <label>Sound Effects</label>
              <button className={`btn btn-toggle ${settings.sound ? 'active' : ''}`}
                onClick={() => { settings.sound = !settings.sound; game.saveSettings(); tick(); }}>
                {settings.sound ? 'Enabled' : 'Disabled'}
              </button>
            </div>
            <div className="settings-row">
              <label>Volume</label>
              <div className="volume-control">
                <input type="range" min="0" max="100" value={Math.round(settings.volume * 100)}
                  onChange={(e) => { settings.volume = parseInt(e.target.value) / 100; game.saveSettings(); tick(); }} />
                <span>{Math.round(settings.volume * 100)}%</span>
              </div>
            </div>
            <div className="settings-row">
              <label>Commander Name</label>
              <input type="text" className="name-input" maxLength={16}
                value={settings.playerName}
                onChange={(e) => { settings.playerName = e.target.value.slice(0, 16) || 'Player'; game.saveSettings(); tick(); }} />
            </div>
            <button className="btn btn-menu btn-primary" style={{ marginTop: 30 }} onClick={handleBack}>Back to Menu</button>
          </div>
        </div>
      </div>
    );
  }

  if (state === STATES.LEADERBOARD) {
    const entries = game.leaderboard;
    return (
      <div className="menu-screen">
        <div className="menu-bg" />
        <div className="menu-content">
          <h1 className="menu-title">Leaderboard</h1>
          <div className="leaderboard-container">
            <table className="lb-table">
              <thead>
                <tr>
                  <th>#</th><th>Commander</th><th>Score</th><th>Wave</th><th>Diff</th>
                </tr>
              </thead>
              <tbody>
                {entries.length === 0 ? (
                  <tr><td colSpan="5" className="lb-empty">No scores recorded yet.</td></tr>
                ) : (
                  entries.map((entry, i) => (
                    <tr key={entry.id || i} className={entry.id === game.highlightId ? 'highlight' : ''}>
                      <td>{i + 1}</td>
                      <td>{entry.name}</td>
                      <td>{entry.score.toLocaleString()}</td>
                      <td>{entry.wave}</td>
                      <td>{entry.difficulty}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <button className="btn btn-menu btn-primary" style={{ marginTop: 30 }} onClick={handleBack}>Back to Menu</button>
        </div>
      </div>
    );
  }

  return null;
}
