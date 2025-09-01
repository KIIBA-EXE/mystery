import React, { useState } from 'react';

export default function Lobby({ players, isMJ, onStart, onNameChange, name, onJoin, joined, gameState, mySocketId }) {
  const handleReset = () => {
    window.socket && window.socket.emit('reset');
  };
  // Local state pour la gestion du pseudo et du rôle MJ avant de rejoindre
  const [localName, setLocalName] = useState(name || '');
  const [localMJ, setLocalMJ] = useState(isMJ || false);
  const [mjPass, setMjPass] = useState('');
  const [error, setError] = useState('');

  // écoute les erreurs de join (mdp)
  React.useEffect(()=>{
    const handler = (msg)=> setError(msg||'');
    window.socket?.on('joinError', handler);
    return ()=> window.socket?.off('joinError', handler);
  },[]);

  const handleNameChange = (e) => {
    // Si MJ → libre, sinon on ignore la saisie pour forcer les presets
    if (!localMJ) return;
    setLocalName(e.target.value);
    onNameChange(e.target.value, localMJ);
  };
  const handleMJChange = (e) => {
    setLocalMJ(e.target.checked);
    onNameChange(localName, e.target.checked);
  };
  const pickName = (preset) => {
    setLocalName(preset);
    onNameChange(preset, localMJ);
  }

  const handleJoin = () => {
    setError('');
    window.socket?.emit('join', { name: localName, isMJ: localMJ, mjPassword: localMJ ? mjPass : undefined });
    if (typeof onJoin === 'function') onJoin();
  }

  // Affiche le bouton uniquement pour le vrai MJ
  let isRealMJ = false;
  if (gameState && gameState.mjId && mySocketId) {
    isRealMJ = gameState.mjId === mySocketId;
  }

  return (
    <div className="app-container fade-in">
      <div className="header"><span className="brand">Escape Room Narratif</span></div>
  <h3>Salon d’attente</h3>
      <div style={{color:'#bbb', marginTop:-8, marginBottom:10}}>
        Choisissez vos rôles, puis le MJ lance l'aventure. Chrono global: 30:00. Chaque joueur propose une réponse, tout le monde vote ; si la réponse choisie est fausse: -10s.
      </div>
      <ul className="lobby-list">
        {players.map(p => (
          <li key={p.id}>
            {p.name} {p.isMJ ? <span className="badge mj">MJ</span> : <span className="badge">Joueur</span>}
          </li>
        ))}
      </ul>
      {!joined && (
        <div style={{marginTop:20}}>
          <input className="input" placeholder="Pseudo" value={localName} onChange={handleNameChange} disabled={!localMJ} />
          <label style={{marginLeft:10, fontSize:'1em'}}>
            <input type="checkbox" style={{marginRight:6}} checked={localMJ} onChange={handleMJChange} /> MJ ?
          </label>
          {localMJ && (
            <div style={{marginTop:8}}>
              <input className="input" type="password" placeholder="Mot de passe MJ" value={mjPass} onChange={e=>setMjPass(e.target.value)} />
            </div>
          )}
          <div style={{marginTop:8}}>
            <span style={{color:'#aaa', marginRight:8}}>Pseudos rapides:</span>
            {['Thomings','Mike','Rom1','Louis'].map(p => (
              <button key={p} className="button" style={{padding:'6px 12px', fontSize:'0.95em', marginRight:6}} onClick={()=>pickName(p)}>{p}</button>
            ))}
          </div>
          {error && <div style={{color:'#ff6b6b', marginTop:8}}>{error}</div>}
          <button className="button" onClick={handleJoin} disabled={!localName}>Rejoindre</button>
        </div>
      )}
      {isRealMJ && (
        <div style={{marginTop:30}}>
          <button className="button" onClick={onStart}>Démarrer la partie</button>
          <button className="button" style={{marginLeft:10, background:'#444', color:'#fff'}} onClick={handleReset}>Réinitialiser la partie</button>
        </div>
      )}
  <div style={{marginTop:30, fontSize:'0.9em', color:'#aaa'}}>
        En attente du MJ pour commencer...
      </div>
  <div className="footer">By KIIBA</div>
    </div>
  );
}
