import React from 'react';

export default function EndScreen({ win, time, onRestart }) {
  const mins = Math.floor((time||0) / 60);
  const secs = (time||0) % 60;
  return (
    <div className="app-container fade-in">
      <h1>{win ? 'Bravo !' : 'Temps écoulé'}</h1>
      <div style={{fontSize:'1.2em', margin:'1em 0'}}>
        {win ? `Vous avez résolu toutes les énigmes en ${mins}m ${secs}s !` : `La partie est terminée.`}
      </div>
      <button className="button" onClick={onRestart}>Rejouer</button>
    </div>
  );
}
