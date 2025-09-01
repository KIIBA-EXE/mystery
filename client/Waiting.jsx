import React from 'react';

export default function Waiting({ timer }) {
  return (
    <div className="app-container fade-in">
      <div className="timer">⏳ {timer}s</div>
      <h2>En attente du MJ...</h2>
      <div style={{color:'#aaa', marginTop:20}}>
        La partie va commencer sous peu.
      </div>
    </div>
  );
}
