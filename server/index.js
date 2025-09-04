// Point d’entrée du serveur Express + Socket.io
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

app.use(cors());
app.use(express.json());

// État du jeu (MVP, stockage en mémoire)
let gameState = {
  players: [], // {id, name, isMJ}
  currentPuzzle: 0,
  puzzles: [
  // 1 — Prologue: Le plan de Thomings
  { question: "Thomings étale un plan du musée: chaque salle a un nombre de cadres (4), de lampes (3), de plantes (2) et une horloge (1). L’ardoise affiche ‘T+M+R+L’. Entrez le code dans cet ordre.", answer: "4321", hints: ["Ordre exact de l’ardoise: cadres, lampes, plantes, horloge.", "Compte sur le plan, pas dans la pièce."], game: 'lock', type: 'code-4' },
  // 2 — Boussole de Rom1 (logique spatiale)
  { question: "Rom1 pointe une boussole et un tracé 1→3→2→4. Le tiroir porte ‘NESO’. Convertissez ce chemin en chiffres (N=1, E=2, S=3, O=4).", answer: "1324", hints: ["Associe NESO à 1,2,3,4.", "Suis 1→3→2→4."] },
  // 3 — Cryptex de Mike (César durci)
  { question: "Mike trouve ‘KHOOR ZRUOG’ et ‘CÉSAR +3’. La réponse attendue est en minuscule et en anglais, sans espace.", answer: "helloworld", hints: ["Applique -3 sur chaque lettre.", "Supprime les espaces et mets en minuscule."], game: 'cipher', type: 'caesar' },
  // 4 — Laboratoire (atomistique + parité)
  { question: "Fioles: H2O, NaCl, O2, CO2. Code = concat(•atomes) puis ajoutez 1 si le total d’atomes est pair.", answer: "30231", hints: ["3,2,2,3 → total=10 (pair).", "Concat=3023 puis +1 → 30231."] },
  // 5 — Bibliothèque (acrostiche + ordre cardinal)
  { question: "Titres: Nord, Ouest, Sud, Est. Marque dans ‘Est’. Les auteurs: L, U, N, E. Formez un mot selon l’ordre de lecture de la boussole (NESO).", answer: "lune", hints: ["NESO → L U N E."] },
  // 6 — Atelier (somme masquée)
  { question: "Clous(8), Écrous(5), Vis(13). Schéma ▢ ▲ ● = croissant. Code = ▢▲● avec un piège: soustrayez 1 au milieu si total>20.", answer: "8413", hints: ["8+5+13=26>20 → soustrais 1 au milieu: 5→4 → 8 4 13 → 8413."] },
  // 7 — Radio (Morse + inversion)
  { question: "La radio émet '.... . .-.. .-.. ---' puis '--- .-.. .-.. . ....'. Combinez pour un seul mot clair (indice: miroir).", answer: "hellohello", hints: ["Deux fois HELLO, la seconde inversée."] },
  // 8 — Numérique (binaire → ASCII)
  { question: "Écran: 01001000 01001001 00100001. Entrez le texte ASCII en minuscule.", answer: "hi!", hints: ["H I ! → hi!"], game: 'mini', type: 'binary', data: {bits:["01001000","01001001","00100001"]} },
  // 9 — Crypte (acrostiche durci)
  { question: "Inscription: ‘SEUL LE PREMIER DE CHAQUE MOT TE MÈNE’. Phrase: ‘Par Ici L’Entrée Se Trouve’.", answer: "pilst", hints: ["Premières lettres de chaque mot."] },
  // 10 — Porte finale (gestion du temps)
  { question: "Thomings: ‘La clef est le temps qu’il reste’. Saisis le nombre de minutes quand le chrono affichera 25:xx (juste le nombre).", answer: "25", hints: ["Juste les minutes."] }
  ],
  // Chrono global de 30 min (en secondes restantes)
  globalTimeRemaining: 0,
  globalTimerRunning: false,
  hintRequests: [], // {playerId, time}
  mjId: null,
  started: false,
  hintsUsed: 0,
  puzzlesCompleted: 0,
  submissions: [], // [{playerId,name,text}]
  votes: {}, // {voterId: submissionIndex}
  outcome: null, // 'players' | 'mj' | null
  notes: [] // [{id, authorId, authorName, text, ts}]
};

// Timers
let timerInterval = null; // ancien (compat)
let globalTimerInterval = null; // nouveau chrono global
// Helpers: redaction des réponses et émission ciblée
function redactGameStateFor(socketId) {
  const clone = JSON.parse(JSON.stringify(gameState));
  if (socketId !== gameState.mjId) {
    clone.puzzles = clone.puzzles.map(p => {
      const base = { question: p.question, hints: p.hints };
      if (p.game) {
        base.game = p.game;
        base.type = p.type;
        base.data = p.data;
      }
      return base;
    });
  }
  return clone;
}

function emitGameState() {
  for (const p of gameState.players) {
    const s = io.sockets.sockets.get(p.id);
    if (s) s.emit('gameState', redactGameStateFor(p.id));
  }
}

// Gestion des connexions Socket.io
io.on('connection', (socket) => {
  const allowedNames = ['Thomings','Mike','Rom1','Louis'];
  socket.on('join', ({ name, isMJ, mjPassword }) => {
    // Empêche le double ajout si déjà présent
    if (gameState.players.find(p => p.id === socket.id)) {
      return;
    }
    let isMJFinal = !!isMJ && mjPassword === 'CacaPipi';
    if (!!isMJ && mjPassword !== 'CacaPipi') {
      socket.emit('joinError', 'Mot de passe MJ incorrect');
      isMJFinal = false;
    }
    const trimmedName = (name || '').toString().trim();
    if (!isMJFinal) {
      if (!allowedNames.includes(trimmedName)) {
        socket.emit('joinError', 'Choisissez un pseudo parmi la liste proposée');
        return;
      }
    }
    // Vérifie si le nom est déjà pris
    if (gameState.players.some(p => p.name === trimmedName)) {
      socket.emit('joinError', 'Pseudo déjà utilisé');
      return;
    }
    gameState.players.push({ id: socket.id, name: trimmedName, isMJ: isMJFinal });
    if (isMJFinal) gameState.mjId = socket.id;
    io.emit('updatePlayers', gameState.players);
    emitGameState();
  });

  socket.on('startGame', () => {
    if (socket.id === gameState.mjId && !gameState.started) {
      gameState.started = true;
      gameState.currentPuzzle = 0;
    // démarre le chrono global 30:00
    gameState.globalTimeRemaining = 1800;
    gameState.globalTimerRunning = true;
      gameState.hintRequests = [];
  gameState.hintsUsed = 0;
  gameState.puzzlesCompleted = 0;
  gameState.submissions = [];
  gameState.votes = {};
  gameState.outcome = null;
  gameState.notes = [];
  emitGameState();
  // Démarre le timer global
    startGlobalTimer();
  io.emit('globalTime', gameState.globalTimeRemaining);
    }
  });

  // Événements legacy conservés (non utilisés)
  socket.on('startTimer', () => {});
  socket.on('stopTimer', () => {});

  socket.on('requestHint', ({ question }) => {
    const author = gameState.players.find(p => p.id === socket.id);
    const req = { playerId: socket.id, name: author?.name || 'Anonyme', ts: Date.now(), question: (question || '').toString().slice(0,300) };
    // Évite doublons pour le même joueur en attente
    if (!gameState.hintRequests.find(r => r.playerId === socket.id)) {
      gameState.hintRequests.push(req);
      emitGameState();
      if (gameState.mjId) io.to(gameState.mjId).emit('hintRequest', req);
      // Expiration après 20s
      setTimeout(() => {
        const before = gameState.hintRequests.length;
        gameState.hintRequests = gameState.hintRequests.filter(r => r.playerId !== socket.id);
        if (gameState.hintRequests.length !== before) {
          emitGameState();
          // Préviens le joueur qu'il peut redemander un indice
          io.to(socket.id).emit('hintWindowReset');
        }
      }, 20000);
    }
  });

  socket.on('giveHint', ({ playerId, hint }) => {
    io.to(playerId).emit('receiveHint', hint);
  // Pénalité: -5s sur le chrono global
  gameState.globalTimeRemaining = Math.max(0, gameState.globalTimeRemaining - 5);
  io.emit('globalTime', gameState.globalTimeRemaining);
  gameState.hintsUsed += 1;
  });

  socket.on('nextPuzzle', () => {
    if (gameState.currentPuzzle < gameState.puzzles.length - 1) {
  gameState.puzzlesCompleted += 1;
      gameState.currentPuzzle++;
      gameState.hintRequests = [];
      gameState.submissions = [];
      gameState.votes = {};
  emitGameState();
  io.emit('hintWindowReset');
    } else {
      // Fin de partie
      gameState.currentPuzzle++;
      gameState.started = false;
  clearInterval(timerInterval);
  clearInterval(globalTimerInterval);
      gameState.outcome = 'players';
  emitGameState();
  io.emit('globalTime', gameState.globalTimeRemaining);
    }
  });
// Soumissions & votes
function canAutoResolve() {
  const voters = gameState.players.filter(p => !p.isMJ).map(p => p.id);
  const votedCount = voters.filter(id => gameState.votes[id] !== undefined).length;
  return gameState.submissions.length > 0 && votedCount === voters.length && voters.length > 0;
}

function resolveVotesAndApply() {
  if (gameState.submissions.length === 0) return;
  // Compte les votes
  const counts = Array(gameState.submissions.length).fill(0);
  for (const voterId of Object.keys(gameState.votes)) {
    const idx = gameState.votes[voterId];
    if (typeof idx === 'number' && idx >= 0 && idx < counts.length) counts[idx]++;
  }
  // Trouve l'indice gagnant (premier en cas d'égalité)
  let topIndex = 0; let topCount = -1;
  counts.forEach((c, i) => { if (c > topCount) { topCount = c; topIndex = i; } });
  const chosen = gameState.submissions[topIndex]?.text || '';
  const answer = (gameState.puzzles[gameState.currentPuzzle]?.answer || '').toString().trim().toLowerCase();
  const chosenNorm = chosen.toString().trim().toLowerCase();
  if (chosenNorm === answer) {
    // Bonne réponse → avance
    if (gameState.currentPuzzle < gameState.puzzles.length - 1) {
      gameState.puzzlesCompleted += 1;
      gameState.currentPuzzle++;
      gameState.hintRequests = [];
      gameState.submissions = [];
      gameState.votes = {};
      emitGameState();
  io.emit('hintWindowReset');
    } else {
      // Dernière énigme résolue
      gameState.currentPuzzle++;
      gameState.started = false;
      gameState.outcome = 'players';
      clearInterval(globalTimerInterval);
      emitGameState();
    }
  } else {
    // Mauvaise réponse → -10s (min 0), reset des soumissions pour retenter
    gameState.globalTimeRemaining = Math.max(0, gameState.globalTimeRemaining - 10);
    io.emit('globalTime', gameState.globalTimeRemaining);
    gameState.submissions = [];
    gameState.votes = {};
    emitGameState();
    if (gameState.globalTimeRemaining <= 0) {
      gameState.started = false;
      gameState.outcome = 'mj';
      clearInterval(globalTimerInterval);
      emitGameState();
    }
  }
}

// Chrono global 30:00 → 0:00
function startGlobalTimer() {
  clearInterval(globalTimerInterval);
  globalTimerInterval = setInterval(() => {
    if (!gameState.started) { clearInterval(globalTimerInterval); return; }
    gameState.globalTimeRemaining = Math.max(0, gameState.globalTimeRemaining - 1);
    io.emit('globalTime', gameState.globalTimeRemaining);
    if (gameState.globalTimeRemaining <= 0) {
      gameState.started = false;
  gameState.outcome = 'mj';
      clearInterval(globalTimerInterval);
      emitGameState();
    }
  }, 1000);
}

  socket.on('disconnect', () => {
    gameState.players = gameState.players.filter(p => p.id !== socket.id);
    if (socket.id === gameState.mjId) gameState.mjId = null;
    io.emit('updatePlayers', gameState.players);
  });

  socket.on('reset', () => {
    if (socket.id === gameState.mjId) {
      // On garde la liste des joueurs, mais on remet tout à zéro
      gameState.started = false;
      gameState.currentPuzzle = 0;
  gameState.globalTimeRemaining = 0;
  gameState.globalTimerRunning = false;
      gameState.hintRequests = [];
      gameState.submissions = [];
      gameState.votes = {};
      gameState.outcome = null;
  gameState.notes = [];
      clearInterval(timerInterval);
  clearInterval(globalTimerInterval);
  emitGameState();
  io.emit('hintWindowReset');
    }
  });

  // Propose une réponse (1 par joueur, remplaçable)
  socket.on('submitAnswer', ({ text }) => {
    if (!gameState.started) return;
    const name = gameState.players.find(p => p.id === socket.id)?.name || 'Anonyme';
    const existing = gameState.submissions.findIndex(s => s.playerId === socket.id);
    const item = { playerId: socket.id, name, text: (text || '').toString() };
    if (existing >= 0) gameState.submissions[existing] = item; else gameState.submissions.push(item);
    emitGameState();
  });

  // Vote pour une réponse
  socket.on('voteAnswer', ({ index }) => {
    if (!gameState.started) return;
    if (typeof index !== 'number') return;
    if (index < 0 || index >= gameState.submissions.length) return;
    gameState.votes[socket.id] = index;
    emitGameState();
    if (canAutoResolve()) resolveVotesAndApply();
  });

  // Le MJ peut forcer le décompte des votes
  socket.on('resolveVotes', () => {
    if (socket.id !== gameState.mjId) return;
    resolveVotesAndApply();
  });

  // Notes collaboratives
  socket.on('addNote', ({ text }) => {
    if (!text || typeof text !== 'string') return;
    const author = gameState.players.find(p => p.id === socket.id);
    const note = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
      authorId: socket.id,
      authorName: author?.name || 'Anonyme',
      text: text.slice(0, 500),
      ts: Date.now()
    };
    gameState.notes.push(note);
    io.emit('notesUpdated', gameState.notes);
  });

  socket.on('deleteNote', ({ id }) => {
    if (socket.id !== gameState.mjId) return; // MJ only
    const before = gameState.notes.length;
    gameState.notes = gameState.notes.filter(n => n.id !== id);
    if (gameState.notes.length !== before) io.emit('notesUpdated', gameState.notes);
  });

  socket.on('clearNotes', () => {
    if (socket.id !== gameState.mjId) return; // MJ only
    gameState.notes = [];
    io.emit('notesUpdated', gameState.notes);
  });
});

app.get('/', (req, res) => {
  res.send('Escape Room Server is running.');
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
