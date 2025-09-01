import React, { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';
import Lobby from './Lobby';
import Puzzle from './Puzzle';
import EndScreen from './EndScreen';
import Waiting from './Waiting';

const socket = io('http://localhost:4000');
window.socket = socket;

function App() {
  const [name, setName] = useState('');
  const [isMJ, setIsMJ] = useState(false);
  const [joined, setJoined] = useState(false);
  const [players, setPlayers] = useState([]);
  const [gameState, setGameState] = useState(null);
  const [timer, setTimer] = useState(0);
  const [globalTime, setGlobalTime] = useState(0);
  const [hintRequested, setHintRequested] = useState(false);
  const [hintCooldown, setHintCooldown] = useState(0);
  const hintCdTimerRef = useRef(null);
  const [puzzleTimer, setPuzzleTimer] = useState(0); // deprecated visually
  const [hint, setHint] = useState('');
  const [pendingHints, setPendingHints] = useState([]);
  const [step, setStep] = useState('lobby'); // lobby, waiting, puzzle, end

  useEffect(() => {
    socket.on('updatePlayers', setPlayers);
    socket.on('gameState', (gs) => {
      setGameState(gs);
      // Synchronise les demandes d'indices avec l'état serveur pour le MJ
      if (isMJ && gs?.mjId === socket.id) {
        setPendingHints(gs.hintRequests || []);
      } else {
        setPendingHints([]);
      }
      if (gs.started && gs.currentPuzzle < gs.puzzles.length) setStep('puzzle');
      else if (gs.started && gs.currentPuzzle >= gs.puzzles.length) setStep('end');
      else if (!gs.started) setStep('waiting');
    });
  socket.on('timer', setTimer); // legacy
  socket.on('globalTime', setGlobalTime);
  socket.on('puzzleTimer', setPuzzleTimer); // kept for compatibility but not displayed
    socket.on('receiveHint', (h) => setHint(h));
    socket.on('hintRequest', (req) => setPendingHints((h) => [...h, req]));
  socket.on('hintWindowReset', () => setHintRequested(false));
    socket.on('hintWindowReset', () => {
      // stop local cooldown early when server resets (advance, reset, or 20s elapsed)
      setHintCooldown(0);
      if (hintCdTimerRef.current) {
        clearInterval(hintCdTimerRef.current);
        hintCdTimerRef.current = null;
      }
    });
    return () => socket.disconnect();
  }, []);

  const join = () => {
    // Lobby handles the actual socket emit; just mark as joined here.
    setJoined(true);
  };
  const startGame = () => socket.emit('startGame');
  const startTimer = () => socket.emit('startTimer');
  const stopTimer = () => socket.emit('stopTimer');
  const requestHint = () => {
    const q = window.prompt('Formule ta question au MJ (optionnel) :', '');
    socket.emit('requestHint', { question: q || '' });
    setHintRequested(true); // se réactivera quand 'hintWindowReset' est reçu
    setHintCooldown(20);
    if (hintCdTimerRef.current) clearInterval(hintCdTimerRef.current);
    hintCdTimerRef.current = setInterval(() => {
      setHintCooldown((t) => {
        const next = Math.max(0, t - 1);
        if (next === 0) {
          // On laisse le serveur envoyer hintWindowReset pour réactiver officiellement,
          // mais on stoppe le timer local pour l'affichage.
          clearInterval(hintCdTimerRef.current);
          hintCdTimerRef.current = null;
        }
        return next;
      });
    }, 1000);
  };
  const giveHint = (playerId, hint) => {
    socket.emit('giveHint', { playerId, hint });
    setPendingHints((h) => h.filter(req => req.playerId !== playerId));
  };
  const nextPuzzle = () => socket.emit('nextPuzzle');
  const restart = () => window.location.reload();

  // Nouvelle fonction pour gérer le nom et le rôle MJ
  const handleNameChange = (newName, mjChecked) => {
    setName(newName);
    if (typeof mjChecked === 'boolean') setIsMJ(mjChecked);
  };


  if (!joined)
    return <Lobby players={players} isMJ={isMJ} onStart={startGame} onNameChange={handleNameChange} name={name} onJoin={join} joined={joined} gameState={gameState} mySocketId={socket.id} />;

  if (!gameState) return <div className="app-container">Chargement...</div>;

  // Affiche toujours le lobby tant que la partie n'est pas démarrée
  if (!gameState.started)
    return <Lobby players={players} isMJ={isMJ} onStart={startGame} onNameChange={handleNameChange} name={name} onJoin={join} joined={joined} gameState={gameState} mySocketId={socket.id} />;

  if (step === 'end')
    return <EndScreen win={gameState.outcome === 'players'} time={1800 - (globalTime||0)} onRestart={restart} />;

  // step === 'puzzle'
  const currentPuzzle = gameState.puzzles[gameState.currentPuzzle];
  const isCurrentMJ = isMJ && gameState.mjId === socket.id;

  const header = (
    <div className="header">
      <span className="brand">Escape Room Narratif</span>
    </div>
  );
  const footer = (
    <div className="footer">By KIIBA</div>
  );

  return (
    <>
      {header}
      <Puzzle
      puzzle={currentPuzzle}
  timer={timer}
  globalTime={globalTime}
      puzzleTimer={puzzleTimer}
      onRequestHint={requestHint}
      hint={hint}
      hintRequested={hintRequested}
  hintCooldown={hintCooldown}
      isMJ={isCurrentMJ}
      onNext={nextPuzzle}
      onStartTimer={startTimer}
      onStopTimer={stopTimer}
      pendingHints={pendingHints}
      onGiveHint={giveHint}
      players={players}
      current={gameState.currentPuzzle}
      total={gameState.puzzles.length}
        gameState={gameState}
      />
      {footer}
    </>
  );
}

export default App;
