import React from 'react';
import MiniGame from './MiniGame';

import { useState, useEffect } from 'react';

export default function Puzzle({
  puzzle, timer, globalTime, puzzleTimer, onRequestHint, hint, hintRequested, hintCooldown, isMJ, onNext, onStartTimer, onStopTimer, pendingHints, onGiveHint, players, current, total, gameState
}) {
  const [myAnswer, setMyAnswer] = useState('');
  const submit = () => {
    window.socket.emit('submitAnswer', { text: myAnswer });
    setMyAnswer('');
  };
  const vote = (index) => window.socket.emit('voteAnswer', { index });
  const forceResolve = () => window.socket.emit('resolveVotes');
  const myId = window.socket?.id;
  const votersFor = (idx) => Object.entries(gameState?.votes || {})
    .filter(([, v]) => v === idx)
    .map(([voterId]) => players.find(p => p.id === voterId)?.name || voterId);

  // Notes collaboratives
  const [notes, setNotes] = useState(gameState?.notes || []);
  const [noteText, setNoteText] = useState('');
  useEffect(()=>{
  const handler = (n)=> setNotes((n||[]).slice().sort((a,b)=> b.ts - a.ts));
    window.socket?.on('notesUpdated', handler);
  // init local with current state (newest first)
  setNotes((gameState?.notes || []).slice().sort((a,b)=> b.ts - a.ts));
    return ()=> window.socket?.off('notesUpdated', handler);
  }, [gameState?.notes]);
  const addNote = () => {
    if (!noteText.trim()) return;
    window.socket.emit('addNote', { text: noteText.trim() });
    setNoteText('');
  };
  const deleteNote = (id) => window.socket.emit('deleteNote', { id });
  const clearNotes = () => window.socket.emit('clearNotes');
  return (
    <div className="app-container fade-in">
      <div className="timer" style={{textAlign:'right'}}>⏳ Global: {Math.floor((globalTime||0)/60).toString().padStart(2,'0')}:{((globalTime||0)%60).toString().padStart(2,'0')}</div>
      <div style={{marginBottom:16, color:'#aaa'}}>Énigme {current+1} / {total}</div>
      <div className="puzzle-box">
        <h2>Énigme</h2>
        <div style={{fontSize:'1.2em', margin:'1em 0', lineHeight:1.5}}>{puzzle.question}</div>
  {/* Optional embedded helper for metadata-driven puzzles */}
  <MiniGame puzzle={puzzle} onPrefill={(val)=> setMyAnswer(val)} />
        {isMJ && puzzle.answer && (
          <div style={{marginTop:12, color:'#8fd18f'}}>
            Réponse (MJ): <b>{puzzle.answer}</b>
          </div>
        )}
      </div>
      {hint && <div className="hint-box fade-in">Indice reçu : {hint}</div>}
      {!isMJ && (
        <button className="button" onClick={onRequestHint} disabled={hintRequested}>
          {hintRequested && hintCooldown > 0 ? `Réessayer dans ${hintCooldown}s` : 'Demander un indice (-5s global)'}
        </button>
      )}
      {/* Soumission de réponse (1 par joueur) */}
      {!isMJ && (
        <div style={{marginTop:20}}>
          <input className="input" placeholder="Votre proposition" value={myAnswer} onChange={e=>setMyAnswer(e.target.value)} />
          <button className="button" onClick={submit} disabled={!myAnswer.trim()}>Proposer</button>
        </div>
      )}
      {/* Liste des propositions et votes */}
      <div style={{marginTop:24}}>
        <b>Propositions des joueurs</b>
        {(gameState?.submissions?.length ?? 0) === 0 && <div style={{color:'#aaa'}}>Aucune proposition pour l'instant.</div>}
        {(gameState?.submissions ?? []).map((s, idx) => {
          const voters = votersFor(idx);
          const iVotedThis = (gameState?.votes?.[myId] === idx);
          return (
            <div key={s.playerId + idx} style={{marginTop:10}}>
              <div style={{display:'flex', alignItems:'center', gap:8}}>
                <div style={{flex:1}}>
                  <span style={{color:'#ffb347'}}>{s.name}</span> : {s.text}
                </div>
                {!isMJ && <button className="button" onClick={()=>vote(idx)}>{iVotedThis ? 'Votre vote' : 'Voter'}</button>}
                <span className="badge">{voters.length} vote(s)</span>
              </div>
              {voters.length > 0 && (
                <div style={{color:'#bbb', marginTop:6, marginLeft:4, fontSize:'0.95em'}}>
                  Votants: {voters.map(n => (n === (players.find(p=>p.id===myId)?.name)) ? `${n} (vous)` : n).join(', ')}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {isMJ && (
        <div style={{marginTop:30}}>
          <button className="button" onClick={forceResolve}>Compter les votes</button>
          <div style={{marginTop:24}}>
            <b>Demandes d’indices :</b>
            {pendingHints.length === 0 && <div style={{color:'#aaa'}}>Aucune (expire auto en 20s)</div>}
            {pendingHints.map(req => (
              <div key={req.playerId} style={{marginTop: 8}}>
                <div>
                  <span style={{color:'#ffb347'}}>{players.find(p=>p.id===req.playerId)?.name || req.name || req.playerId}</span>
                  {req.question && <span style={{color:'#bbb'}}> demande: “{req.question}”</span>}
                </div>
                <input className="input" placeholder="Réponse / indice à donner" onBlur={e => onGiveHint(req.playerId, e.target.value)} />
              </div>
            ))}
          </div>
        </div>
      )}
      {isMJ && (
        <div className="side-panel">
          <h4>Contrôle MJ</h4>
          <div className="stat">Indices utilisés : {gameState?.hintsUsed ?? 0}</div>
          <div className="stat">Énigmes complétées : {gameState?.puzzlesCompleted ?? 0}</div>
          <div className="stat">Joueurs : {players.length}</div>
          <div className="stat">Propositions : {gameState?.submissions?.length ?? 0}</div>
          <div style={{marginTop:10}}>
            <button className="button" onClick={() => window.socket.emit('reset')}>Réinitialiser</button>
          </div>
          <div style={{marginTop:14}}>
            <h4>Notes</h4>
            <div style={{maxHeight:380, overflow:'auto', border:'1px solid #333', borderRadius:8, padding:8}}>
              {notes.length === 0 && <div style={{color:'#888'}}>Aucune note.</div>}
              {notes.map(n => (
                <div key={n.id} style={{borderBottom:'1px solid #333', padding:'6px 0'}}>
                  <div style={{fontSize:'0.9em', color:'#aaa'}}>{n.authorName} — {new Date(n.ts).toLocaleTimeString()}</div>
                  <div>{n.text}</div>
                  {isMJ && <button className="button" style={{marginTop:6, padding:'4px 8px'}} onClick={()=>deleteNote(n.id)}>Supprimer</button>}
                </div>
              ))}
            </div>
            <div style={{marginTop:8, display:'flex', gap:6}}>
              <input className="input" placeholder="Ajouter une note..." value={noteText} onChange={e=>setNoteText(e.target.value)} />
              <button className="button" onClick={addNote}>Ajouter</button>
            </div>
            {isMJ && <button className="button" style={{marginTop:8}} onClick={clearNotes}>Vider le carnet</button>}
          </div>
        </div>
      )}
      {/* Notes panel for players on the right */}
      {!isMJ && (
        <div className="notes-panel">
          <h4 style={{marginTop:0}}>Carnet de notes (partagé)</h4>
          <div className="notes-list">
            {notes.length === 0 && <div style={{color:'#888'}}>Aucune note.</div>}
            {notes.map(n => (
              <div key={n.id} className="note-item">
                <div style={{fontSize:'0.9em', color:'#aaa'}}>{n.authorName} — {new Date(n.ts).toLocaleTimeString()}</div>
                <div>{n.text}</div>
              </div>
            ))}
          </div>
          <div style={{marginTop:8, display:'flex', gap:6}}>
            <input className="input" placeholder="Ajouter une note..." value={noteText} onChange={e=>setNoteText(e.target.value)} />
            <button className="button" onClick={addNote}>Ajouter</button>
          </div>
        </div>
      )}
    </div>
  );
}
