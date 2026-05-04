import React, { useState, useRef, useEffect } from 'react';
import { Game, STATES } from './engine.js';
import { audioManager } from './audio.js';
import GameScreen from './GameScreen.jsx';
import MenuScreen from './MenuScreen.jsx';
import { App as CapApp } from '@capacitor/app';
import './App.css';

export default function App() {
  const gameRef = useRef(null);
  if (!gameRef.current) gameRef.current = new Game();
  const game = gameRef.current;
  const [, forceUpdate] = useState(0);
  const onStateChange = () => forceUpdate(n => n + 1);

  useEffect(() => {
    audioManager.init();
    const handleBackButton = async () => {
      const state = game.state;
      if (state === STATES.MENU) {
        // If on main menu, exit the app
        CapApp.exitApp();
      } else if (state === STATES.PLAYING) {
        // If playing, pause first
        game.state = STATES.PAUSED;
        onStateChange();
      } else if (state === STATES.PAUSED || state === STATES.GAME_OVER || state === STATES.VICTORY) {
        // If paused or game over, go back to main menu
        game.state = STATES.MENU;
        onStateChange();
      } else if (state === STATES.DIFFICULTY || state === STATES.SETTINGS || state === STATES.LEADERBOARD || state === STATES.MAP_SELECT) {
        // If in sub-menus, go back to main menu
        game.state = STATES.MENU;
        onStateChange();
      }
    };

    const listener = CapApp.addListener('backButton', handleBackButton);
    return () => {
      listener.then(l => l.remove());
    };
  }, [game]);

  const isPlaying = game.state === STATES.PLAYING ||
    game.state === STATES.PAUSED ||
    game.state === STATES.GAME_OVER ||
    game.state === STATES.VICTORY;

  return (
    <div className="app">
      {isPlaying
        ? <GameScreen game={game} onStateChange={onStateChange} />
        : <MenuScreen game={game} onStateChange={onStateChange} />
      }
    </div>
  );
}

