const crypto = require('crypto');
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const { wordPacks, mashupWords, bluffPrompts } = require('./word-packs');
const {
    ARTICLES, COMMON_WORDS, guessWords, normalizeAnswer, answerFor, isExactAnswer, isCorrectGuess, isNearMiss,
    isGuessTooClose, containsAnswer, hasPartOfPhrase, hasWholePhrase, partsIn, maskAnswer
} = require('./answers');
const { Album, SHAPE_TYPES, isBlank } = require('./album');
const { Telephone, MAX_STEPS } = require('./telephone');

const app = express();
const server = http.createServer(app);

// Configure allowed origins for CORS - defaults to same-origin if not specified
const allowedOrigins = process.env.ALLOWED_ORIGINS 
    ? process.env.ALLOWED_ORIGINS.split(',').map(origin => origin.trim())
    : undefined;

const io = socketIo(server, {
    cors: allowedOrigins ? {
        origin: allowedOrigins,
        methods: ['GET', 'POST']
    } : undefined
});

app.use(express.static(path.join(__dirname, 'public')));

// Game state
const lobbies = new Map();

// Performance: Server timer tick interval (broadcast authoritative time every N ms)
const TIMER_TICK_INTERVAL = 5000;

const MAX_NAME_LENGTH = 20;
const MAX_DRAWING_ACTIONS = 50000; // Enough for a 300s round drawn non-stop
const MAX_COORDINATE = 5000; // Strokes may run off the 800x600 canvas; clients clip them

// Avatars: one of these faces (the ids in public/ui-fx.js), or a doodle. A doodle is a list of
// strokes, each [colour, brush, x1, y1, x2, y2, ...] in whole numbers, so 5 KB at the very most.
const AVATAR_IDS = ['sunny', 'cyclops', 'cat', 'ghost', 'robot', 'toast', 'frog', 'pirate', 'octopus', 'alien', 'cloud', 'pencil'];
const DOODLE_COLORS = 8;
const DOODLE_BRUSHES = 3;
const DOODLE_GRID = 128; // Coordinates run from 0 to 127
const MAX_DOODLE_STROKES = 40;
const MAX_DOODLE_POINTS = 600;

// Things players throw at the drawing. Never stored: they are not part of it.
const THROW_ITEMS = ['tomato', 'rose', 'confetti'];
const THROWS_PER_TURN = 10;
const THROW_COOLDOWN_MS = 600;

// Sabotage cards, won by guessing the word, for use against those still busy
const SABOTAGE_MS = { wobble: 4000, swap: 1500, fog: 3000 }; // How long each one takes
const SABOTAGE_CARDS = Object.keys(SABOTAGE_MS);
const SABOTAGE_FREE_SECONDS = 10; // The end of a turn is left in peace
// The palette in public/index.html without white, which would look like a broken pen
const SWAP_COLORS = ['#000000', '#FF0000', '#FF6B00', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#9B59B6', '#FF69B4', '#8B4513', '#808080'];

// Chaos rounds: one silly rule for a whole round, so that it is the same for everyone
const CHAOS_SETTINGS = ['off', 'sometimes', 'always']; // Sometimes = every other round, and once in a game of one round
const CHAOS_RULES = ['upsidedown', 'blindfold', 'onecolor'];
const CHAOS_COLORS = ['#E6194B', '#1F77FF', '#1E9E3E', '#9B30D9', '#F032A6', '#8B4513', '#FF8C00', '#00A6A6'];
const BLINDFOLD_SECONDS = 45; // At most: longer is no fun
const MAX_CROWD_THROWS = 3; // Of one thing by one player that count towards an award, per drawing
const MIN_CROWD_THROWS = 2; // To win it
const MASHUP_SETTINGS = ['off', 'sometimes', 'always']; // Sometimes = one of the three choices
const ARTIST_POINTS = 100; // If everyone gets it: otherwise the share of players who did
const MASHUP_POINTS = 1.5;
const MIN_MASHUP_WORDS = 3; // Single custom words needed when only those are used

// Bluff
const TITLE_POINTS = { truth: 100, fooled: 75, artist: 50 }; // Finding the real title, in the vote or by writing it; each player a fake fools; the artist, per player who finds it
const MAX_TITLE_LENGTH = 60;
const MAX_TITLE_TRIES = 4; // Per turn, accepted or not
const MIN_TITLES = 3; // To choose from. The house fills the gaps
const HOUSE_NAME = 'The house';

// Impostor
const IMPOSTOR_POINTS = { spotted: 100, escaped: 200, stolen: 100 }; // Voting for the impostor; the impostor, for getting away; or for guessing the word once caught
const EVERYONE = 1000; // As a number of artists
const TWO_LAPS_UP_TO = 8; // Players in bigger groups have the pen once instead of twice
const GROUP_BRUSH = 14; // The thickest line, so that nobody covers what the others drew
// One for each player, to tell afterwards who drew what
const GROUP_COLORS = ['#E6194B', '#1F77FF', '#1E9E3E', '#FF8C00', '#9B30D9', '#00A6A6', '#F032A6', '#8B4513', '#000000', '#B8A100', '#7A7A7A', '#7FBF00',
    '#000080', '#FF9A8A', '#800000', '#66B2FF'];

const MAX_TIED_WINNERS = 3; // Shown per award

const DIFFICULTIES = ['easy', 'medium', 'hard'];
const CATEGORIES = Object.keys(wordPacks);
const DEFAULT_DIFFICULTIES = ['easy', 'medium'];
const DEFAULT_CATEGORIES = ['general', 'actions', 'cursed'];
const TOPIC_CHOICE_COUNT = 3;
const DEFAULT_ROUNDS = 2;
const MAX_ROUNDS = 10;
const MAX_SKIPPED_TURNS = 2; // Walk out on this many turns in a round and it counts as drawn

// Seconds from an environment variable (tests use short ones), or the default
const secondsFromEnv = (name, fallback) => (Number(process.env[name]) > 0 ? Number(process.env[name]) : fallback);
const CHOICE_SECONDS = secondsFromEnv('CHOICE_SECONDS', 15); // Then a word is picked for the sketcher
const NEXT_TURN_SECONDS = secondsFromEnv('NEXT_TURN_SECONDS', 10); // Break between turns
const VOTE_SECONDS = secondsFromEnv('VOTE_SECONDS', 60); // Favourite drawing, after the game
const SABOTAGE_COOLDOWN_SECONDS = secondsFromEnv('SABOTAGE_COOLDOWN_SECONDS', 5); // After each effect
const WRITE_SECONDS = secondsFromEnv('WRITE_SECONDS', 30); // Bluff: to make up a title
const TITLE_VOTE_SECONDS = secondsFromEnv('TITLE_VOTE_SECONDS', 20); // Bluff: to find the real one
const REVEAL_SECONDS = secondsFromEnv('REVEAL_SECONDS', 11.5); // Bluff: the most a reveal takes
const PEN_SECONDS = secondsFromEnv('PEN_SECONDS', 10); // Tag Team: how long each partner draws at a time
const MIN_PEN_SECONDS = Math.min(3, PEN_SECONDS); // No swap that leaves less of the turn than this
const ROLE_SECONDS = secondsFromEnv('ROLE_SECONDS', 6); // Impostor: to read your card
const GO_SECONDS = secondsFromEnv('GO_SECONDS', 8); // Impostor: how long each player draws at a time
const ACCUSE_SECONDS = secondsFromEnv('ACCUSE_SECONDS', 40); // Impostor: to talk it over and vote
const LAST_GUESS_SECONDS = secondsFromEnv('LAST_GUESS_SECONDS', 20); // Impostor: for the one who was caught
const UNMASK_SECONDS = secondsFromEnv('UNMASK_SECONDS', 9); // Impostor: the result
const PASS_WRITE_SECONDS = secondsFromEnv('PASS_WRITE_SECONDS', 40); // Telephone: to write something, or describe a drawing
const SHOW_TEXT_SECONDS = secondsFromEnv('SHOW_TEXT_SECONDS', 3.5); // Telephone: how long the show rests on a line,
const SHOW_DRAWING_SECONDS = secondsFromEnv('SHOW_DRAWING_SECONDS', 6); // on a drawing,
const SHOW_PAUSE_SECONDS = secondsFromEnv('SHOW_PAUSE_SECONDS', 3); // and besides that at the end of a chain
const PEN_GRACE_MS = 1000; // For the last of a stroke to arrive once the pen is called back

// After a refresh someone is back in a moment, so a turn waits this long for a player who dropped: for
// the artist, and before it goes on without the last guess, title or vote
const ARTIST_RETURN_SECONDS = secondsFromEnv('ARTIST_RETURN_SECONDS', 8);
const MIN_CHOICE_SECONDS = Math.min(5, CHOICE_SECONDS); // Left to pick a word for an artist who is back

// Fault tolerance: how long a dropped player counts as being there. In the lobby they are removed
// after that. During a game their seat stays theirs until it is over, but nothing waits for them.
const AWAY_SECONDS = secondsFromEnv('AWAY_SECONDS', 30);
const KICK_BAN_MS = 5 * 60 * 1000; // Before someone who was kicked can join that lobby again

// Once this share of the guessers have the word, the others get no more than HURRY_SECONDS
const HURRY_SHARE = 0.75;
const HURRY_SECONDS = secondsFromEnv('HURRY_SECONDS', 20);

const PAIRING_ATTEMPTS = 300; // Random ways to pair players up, of which the best is used

// Game modes, in the order the lobby shows them. Players only see a picker once there are two.
//   minPlayers   needed to start a game
//   minToContinue  the game ends when fewer are left
//   artists      how many draw together in a turn, at most. They take turns with the pen: see "Artists and the pen"
//   titles       nobody guesses. After the drawing the others make up titles for it and vote for the
//                one they think is real: see "Titles". Topics come from a list of their own
//   impostor     everyone draws the same thing, except for one who isn't told what it is: see "The
//                impostor". A round is one drawing
//   goSeconds, twoLapsUpTo  how long and how often each of them has the pen, for the same estimate
//   telephone    everybody works at the same time: see "Telephone". There are no turns and no points.
//                Its fields are for the lobby's estimate
//   afterDrawing  seconds a turn goes on besides the drawing, for the lobby's estimate
//   settings     the lobby settings that apply: keys of lobbySettings(), plus 'packs' for the word
//                packs and 'words' for custom words. The lobby hides the others and applies() turns
//                them off.
const GAME_MODES = {
    classic: {
        name: 'Classic',
        blurb: 'One draws, everyone else guesses',
        minPlayers: 2,
        minToContinue: 2,
        artists: 1,
        settings: ['rounds', 'drawTime', 'maxHints', 'throwStuff', 'mashups', 'chaos', 'sabotage', 'packs', 'words']
    },
    tagteam: {
        name: 'Tag Team',
        blurb: 'Two share a drawing and swap the pen',
        minPlayers: 4,
        minToContinue: 3,
        artists: 2,
        settings: ['rounds', 'drawTime', 'maxHints', 'throwStuff', 'mashups', 'chaos', 'sabotage', 'packs', 'words']
    },
    bluff: {
        name: 'Bluff',
        blurb: 'Fake the title, then spot the real one',
        minPlayers: 4,
        minToContinue: 3,
        artists: 1,
        titles: true,
        afterDrawing: Math.round(WRITE_SECONDS + TITLE_VOTE_SECONDS + REVEAL_SECONDS),
        settings: ['rounds', 'drawTime', 'throwStuff', 'words']
    },
    impostor: {
        name: 'Impostor',
        blurb: 'All draw together, but one is faking it',
        minPlayers: 4,
        minToContinue: 3,
        artists: EVERYONE,
        impostor: true,
        goSeconds: GO_SECONDS,
        twoLapsUpTo: TWO_LAPS_UP_TO,
        afterDrawing: Math.round(ROLE_SECONDS + ACCUSE_SECONDS + UNMASK_SECONDS),
        settings: ['rounds', 'packs', 'words']
    },
    telephone: {
        name: 'Telephone',
        blurb: 'Write, draw, describe and pass it on',
        minPlayers: 3,
        minToContinue: 2,
        artists: 1,
        telephone: { maxSteps: MAX_STEPS, writeSeconds: PASS_WRITE_SECONDS, showSeconds: (SHOW_TEXT_SECONDS + SHOW_DRAWING_SECONDS) / 2 },
        settings: ['drawTime']
    }
};
if (process.env.TEST_MODE) {
    // For the tests only: Classic rules with other requirements
    GAME_MODES.test = { name: 'Test mode', blurb: 'Not for players', minPlayers: 3, minToContinue: 2, artists: 1, settings: ['rounds', 'drawTime', 'packs', 'words'] };
}
const DEFAULT_MODE = 'classic';
const publicModes = Object.entries(GAME_MODES).map(([id, mode]) => ({ id, ...mode }));
const modeOf = lobby => GAME_MODES[lobby.mode];
const isImpostorMode = lobby => Boolean(modeOf(lobby).impostor);
const hasGuessers = lobby => !modeOf(lobby).titles && !isImpostorMode(lobby) && !modeOf(lobby).telephone;
const applies = (lobby, setting) => modeOf(lobby).settings.includes(setting);

// The start of a text, without half an emoji at the end
const cutText = (text, length) => Array.from(text).slice(0, length).join('').replace(/\u200D+$/, '');

// Fisher-Yates shuffle, in place
function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
}

function wordPool(lobby) {
    if (modeOf(lobby).telephone) return bluffPrompts;
    if (lobby.useCustomWordsOnly) return lobby.customWords;
    if (modeOf(lobby).titles) return [...bluffPrompts, ...lobby.customWords];
    const packWords = lobby.selectedCategories.flatMap(category =>
        lobby.selectedDifficulties.flatMap(difficulty => wordPacks[category][difficulty]));
    return [...packWords, ...lobby.customWords];
}

// Lists of single words to combine. A mash-up takes its words from two of them, if there are two.
function mashupPools(lobby) {
    if (lobby.useCustomWordsOnly) {
        const single = lobby.customWords.filter(word => /^[\p{L}\p{M}\p{N}]{2,}$/u.test(word) && !ARTICLES.has(normalizeAnswer(word)));
        return single.length >= MIN_MASHUP_WORDS ? [single] : [];
    }
    const selected = Object.keys(mashupWords).filter(category => lobby.selectedCategories.includes(category));
    return (selected.length > 0 ? selected : Object.keys(mashupWords)).map(category => mashupWords[category]);
}

const randomItem = items => items[crypto.randomInt(items.length)];

// Up to count mash-ups ([word, word]) that are new in this game and share no words. Small pools of
// custom words run out: then the first rule goes, then the second.
function pickMashups(lobby, count) {
    const pools = mashupPools(lobby);
    const picked = [];
    if (pools.length === 0) return picked;
    
    const ordinary = new Set(wordPool(lobby).map(normalizeAnswer));
    const keyOf = pair => `mashup:${pair.map(normalizeAnswer).sort().join('+')}`;
    for (let attempt = 0; picked.length < count && attempt < 600; attempt++) {
        const [poolA, poolB] = pools.length > 1 ? shuffle([...pools]) : [pools[0], pools[0]];
        const pair = [randomItem(poolA), randomItem(poolB)];
        const [a, b] = pair.map(normalizeAnswer);
        if (a.includes(b) || b.includes(a)) continue; // "Cake Pancake"
        if (ordinary.has(a + b) || ordinary.has(b + a)) continue; // "Cheese Cake" is a topic of its own
        if (picked.some(other => keyOf(other) === keyOf(pair))) continue;
        if (attempt < 400 && picked.some(other => other.some(word => pair.includes(word)))) continue;
        if (attempt < 200 && lobby.usedWords.has(keyOf(pair))) continue;
        picked.push(pair);
    }
    picked.forEach(pair => lobby.usedWords.add(keyOf(pair)));
    return picked;
}

// The sketcher's choices. lobby.mashups remembers the words of those that are mash-ups.
function pickTopics(lobby) {
    const setting = applies(lobby, 'mashups') ? lobby.mashupSetting : 'off';
    const pairs = pickMashups(lobby, { off: 0, sometimes: 1, always: TOPIC_CHOICE_COUNT }[setting]);
    lobby.mashups = new Map(pairs.map(pair => [pair.join(' '), pair]));
    return [...pickWords(lobby, TOPIC_CHOICE_COUNT - pairs.length), ...lobby.mashups.keys()];
}

// Pick words that have not been offered in this lobby; start over once the pool runs out
function pickWords(lobby, count) {
    const unique = new Map(wordPool(lobby).map(word => [normalizeAnswer(word), word]));
    const keys = shuffle([...unique.keys()]);
    let picked = keys.filter(key => !lobby.usedWords.has(key)).slice(0, count);
    if (picked.length < count) {
        keys.forEach(key => lobby.usedWords.delete(key));
        picked = [...picked, ...keys.filter(key => !picked.includes(key))].slice(0, count);
    }
    picked.forEach(key => lobby.usedWords.add(key));
    return picked.map(key => unique.get(key));
}

function createLobby(lobbyId, hostId) {
    const lobby = {
        id: lobbyId,
        hostId: hostId,
        kicked: new Map(), // Client id -> when they may join again
        leavers: new Map(), // Client id -> who left this game. If they join again they carry on: see returnSeat()
        returningHostId: null, // Host who dropped and gets the role back if they reconnect in time
        players: new Map(),
        doodleCount: 0, // Numbers the doodle avatars
        gameState: 'waiting', // waiting, choosing, drawing, (writing, voting, reveal,) (accusing, lastguess, unmasked,) finished. Telephone: passing, showing
        gameActive: false, // True from the first turn until the game ends or returns to the lobby
        // Who draws this turn (or drew the last one), as player objects: those survive a rejoin, and
        // leaving. Ask isArtist() and hasPen() rather than looking here.
        artists: [],
        picker: null, // The artist who picks the word
        tookPart: new Set(), // Artists who were there for some of the drawing
        audience: new Set(), // Guessers who were there when it began
        pen: null, // While drawing: { holder, from, stint, swapsAt, isChanging }. See givePen()
        penTimer: null,
        penQueue: null, // Impostor: who has the pen after this, in order
        telephone: null, // The game of Telephone, during it
        show: null, // Telephone: { chain, shown }, what is on stage
        impostorRound: null, // Impostor: see newImpostorRound()
        currentTopic: null,
        answer: null, // What guesses are checked against: see answerFor()
        topicChoices: [],
        mashups: new Map(), // Choices that are mash-ups -> their two words
        usedWords: new Set(), // Normalized words already offered in this lobby
        drawingData: [],
        undoneActions: [], // Groups of actions the sketcher can redo, latest last
        guesses: [],
        turnStartTime: null,
        turnEndsAt: 0, // When the drawing is over
        titleRound: null, // The titles of this turn, in modes that have them: see startWriting()
        phaseDeadline: 0, // When writing, voting or the reveal is over
        lastTurnEnd: null, // Last roundEnded payload, for players who rejoin between rounds
        // Sabotage
        sabotageActive: null, // { kind, playerName, artistName, color, endsAt }
        sabotageReadyAt: 0, // When the next card may be played
        // Gallery and awards. Everything about players is kept by player object: it survives a
        // rejoin, and leaving.
        album: new Album(),
        galleryPhase: null, // voting, then awards, once the game is over
        votes: new Map(), // Player -> drawing id
        voteTimer: null,
        voteDeadline: 0,
        awards: [],
        fastestGuesses: [], // { player, timeTaken, word }; several only if tied
        nearMisses: new Map(), // Player -> how many
        nearMissesSeen: new Set(), // This turn: the same typo counts once
        wrongGuesses: new Map(), // Player -> their funniest { guess, word, score }
        wrongGuessCount: 0, // This turn
        bluffs: new Map(), // Player -> how many players their titles fooled
        truths: new Map(), // Player -> how many real titles they found
        gullible: new Map(), // Player -> how often they were fooled
        escapes: new Map(), // Impostor: player -> how often they got away with it
        catches: new Map(), // Player -> how often they voted for the impostor
        blames: new Map(), // Player -> votes against them while they were innocent
        // Game settings
        mode: DEFAULT_MODE,
        totalRounds: DEFAULT_ROUNDS, // In one round every player draws once
        currentRound: 0,
        turnInRound: 0,
        turnCount: 0, // Turns started in this lobby, to tell one from another
        drawTime: 90,
        turnTimer: null,
        choiceTimer: null, // Picks a word for an idle sketcher
        choiceDeadline: 0,
        nextTurnTimer: null, // Starts the next turn automatically
        nextTurnAt: 0,
        nextTurnPaused: false, // Host stopped the countdown for this break
        hintTimer: null, // Timer for hint reveals
        currentHint: '', // Current hint state
        revealedIndices: [], // Indices of revealed letters
        maxHints: 3, // Maximum hints per round (0 = no hints)
        throwStuff: true, // Whether guessers may throw things at the drawing
        lastChaosRule: null,
        mashupSetting: 'off',
        chaosSetting: 'off',
        chaos: null, // This round's silly rule: { id, round, color }
        chaosTurn: 0, // For 'sometimes': whether it is the odd or the even rounds
        crowd: { tomato: new Map(), rose: new Map() }, // This turn: player -> how often they threw it
        sabotage: false, // Whether a correct guess earns a sabotage card
        customWords: [], // Custom words added by host
        customWordsBy: null, // The player who added them
        useCustomWordsOnly: false, // Whether to use only custom words
        // Word pack settings
        selectedDifficulties: DEFAULT_DIFFICULTIES,
        selectedCategories: DEFAULT_CATEGORIES,
        // Rate limiting for guesses (player id -> last guess timestamp)
        lastGuessTime: new Map(),
        guessRateLimitMs: 400, // 400ms between guesses
        // Fault tolerance: Track disconnection timeouts
        disconnectionTimeouts: new Map()
    };
    
    lobbies.set(lobbyId, lobby);
    return lobby;
}

// "Bob" joining a lobby that already has a Bob becomes "Bob 2"
function uniquePlayerName(lobby, name) {
    const taken = new Set(Array.from(lobby.players.values()).map(p => p.name.toLowerCase()));
    let candidate = name;
    for (let n = 2; taken.has(candidate.toLowerCase()); n++) {
        const suffix = ` ${n}`;
        candidate = cutText(name, MAX_NAME_LENGTH - suffix.length).trimEnd() + suffix;
    }
    return candidate;
}

// A random id the browser keeps, so that someone who closed the tab can have their seat back. As good
// as a password for that seat: never broadcast.
const parseClientId = id => (typeof id === 'string' && /^[\w-]{16,64}$/.test(id) ? id : null);

function isKicked(lobby, clientId) {
    return Date.now() < (lobby.kicked.get(parseClientId(clientId)) || 0);
}

// A clean avatar from client data: a face id, a list of strokes, or null (the name decides)
function parseAvatar(avatar) {
    if (AVATAR_IDS.includes(avatar)) return avatar;
    if (!Array.isArray(avatar) || avatar.length === 0 || avatar.length > MAX_DOODLE_STROKES) return null;
    
    const isBelow = (value, limit) => Number.isInteger(value) && value >= 0 && value < limit;
    let points = 0;
    for (const stroke of avatar) {
        if (!Array.isArray(stroke) || stroke.length < 4 || stroke.length % 2 !== 0) return null;
        points += (stroke.length - 2) / 2;
        if (points > MAX_DOODLE_POINTS) return null;
        const [color, brush, ...coordinates] = stroke;
        if (!isBelow(color, DOODLE_COLORS) || !isBelow(brush, DOODLE_BRUSHES)) return null;
        if (!coordinates.every(value => isBelow(value, DOODLE_GRID))) return null;
    }
    return avatar;
}

// Player lists only name a doodle ("doodle:3"). Its strokes are sent once to those already in the
// lobby, and to everyone who joins or rejoins later.
function lobbyDoodles(lobby) {
    return Object.fromEntries(Array.from(lobby.players.values())
        .filter(p => p.doodle)
        .map(p => [p.avatar, p.doodle]));
}

// This game, for modes where players draw together
function freshPairingStats() {
    return {
        partners: new Map(), // Player -> turns drawn with them
        fillIns: 0, // Extra turns as the partner of the last one left
        timesImpostor: 0,
        timesPicked: 0, // Words picked
        lastColor: '#000000' // Of their latest stroke before they passed the pen on
    };
}

function addPlayer(lobby, socket, name, { avatar: requestedAvatar, clientId }) {
    const parsed = parseAvatar(requestedAvatar);
    const doodle = Array.isArray(parsed) ? parsed : null;
    const player = {
        id: socket.id,
        rejoinToken: crypto.randomUUID(), // Secret: proves identity on rejoin, never broadcast
        clientId: parseClientId(clientId),
        requestedName: name,
        name: uniquePlayerName(lobby, name),
        avatar: doodle ? `doodle:${++lobby.doodleCount}` : parsed,
        doodle: doodle,
        avatarResetUnseen: false, // The host reset the doodle while this player was away
        throwsLeft: THROWS_PER_TURN,
        sabotageCard: null,
        score: 0,
        hasGuessed: false,
        hasDrawn: false, // This round. The player object survives a rejoin, so this does too
        scoreBefore: 0, // The score at the start of the turn
        skippedTurns: 0, // Turns this round abandoned before drawing
        turnOrder: 1 + Math.max(-1, ...Array.from(lobby.players.values(), p => p.turnOrder)), // Place in this round's shuffled order: a latecomer is last
        ...freshPairingStats(),
        disconnected: false,
        hasReturned: false, // Left this game and joined it again
        isMissing: false, // Dropped, and for longer than a refresh takes
        returnTimer: null, // Until then
        isAway: false // Dropped, and for so long that nothing waits for them
    };
    if (doodle) io.to(lobby.id).emit('avatarDoodle', { avatar: player.avatar, strokes: doodle });
    const seated = returnSeat(lobby, player);
    lobby.players.set(socket.id, seated);
    socket.join(lobby.id);
    socket.lobbyId = lobby.id;
    return seated;
}

// Someone who left this game and joins it again carries on where they were. As a new player they could
// draw or vote a second time, or guess a word they have seen. newcomer: who they would be otherwise
function returnSeat(lobby, newcomer) {
    const former = lobby.leavers.get(newcomer.clientId);
    if (!former) return newcomer;
    lobby.leavers.delete(newcomer.clientId);
    const { player, turn, round } = former;
    const { id, rejoinToken, requestedName, name, avatar, doodle, turnOrder, throwsLeft } = newcomer;
    lobby.guesses.forEach(guess => {
        if (guess.playerId === player.id) guess.playerId = id;
    });
    Object.assign(player, { id, rejoinToken, requestedName, name, avatar, doodle, hasReturned: true, disconnected: false, isMissing: false, isAway: false });
    if (turn !== lobby.turnCount) Object.assign(player, { hasGuessed: false, sabotageCard: null, throwsLeft, scoreBefore: player.score });
    if (round !== lobby.currentRound) Object.assign(player, { hasDrawn: false, skippedTurns: 0, turnOrder });
    return player;
}

// Player list that is safe to send to clients
function publicPlayers(lobby) {
    return Array.from(lobby.players.values()).map((player) => {
        const { id, name, avatar, hasGuessed, disconnected } = player;
        const score = player.score + shownPoints(lobby, player);
        // Ready before the vote has begun: that would tell everyone who wrote the real title
        const isReady = hasHandedIn(lobby, player) && !(lobby.gameState === 'voting' && hasNailedIt(lobby, player));
        return { id, name, avatar, score, hasGuessed, disconnected, isHost: id === lobby.hostId, isArtist: isArtist(lobby, player), isReady };
    });
}

function connectedPlayers(lobby) {
    return Array.from(lobby.players.values()).filter(p => !p.disconnected);
}

function lobbySettings(lobby) {
    return {
        mode: lobby.mode,
        rounds: lobby.totalRounds,
        drawTime: lobby.drawTime,
        maxHints: lobby.maxHints,
        throwStuff: lobby.throwStuff,
        mashups: lobby.mashupSetting,
        chaos: lobby.chaosSetting,
        sabotage: lobby.sabotage,
        difficulties: lobby.selectedDifficulties,
        categories: lobby.selectedCategories,
        customWordsCount: lobby.customWords.length,
        useCustomWordsOnly: lobby.useCustomWordsOnly
    };
}

function applyGameSettings(lobby, data) {
    if (typeof data.mode === 'string' && Object.hasOwn(GAME_MODES, data.mode)) {
        lobby.mode = data.mode;
    }
    if (Number.isInteger(data.rounds)) {
        lobby.totalRounds = Math.min(Math.max(data.rounds, 1), MAX_ROUNDS);
    }
    if (Number.isInteger(data.drawTime)) {
        lobby.drawTime = Math.min(Math.max(data.drawTime, 30), 300);
    }
    if (Number.isInteger(data.maxHints)) {
        lobby.maxHints = Math.min(Math.max(data.maxHints, 0), 10);
    }
    if (typeof data.throwStuff === 'boolean') {
        lobby.throwStuff = data.throwStuff;
    }
    if (MASHUP_SETTINGS.includes(data.mashups)) {
        lobby.mashupSetting = data.mashups;
    }
    if (CHAOS_SETTINGS.includes(data.chaos)) {
        lobby.chaosSetting = data.chaos;
    }
    if (typeof data.sabotage === 'boolean') {
        lobby.sabotage = data.sabotage;
    }
}

function isTurnActive(lobby) {
    return lobby.gameState === 'choosing' || lobby.gameState === 'drawing' || isTitlePhase(lobby) || isImpostorPhase(lobby) || lobby.telephone !== null;
}

// Artists and the pen. A turn has one artist or more, depending on the mode. All of them know the
// word (except for an impostor: ask knowsWord()) and none of them guess; only the one with the pen can change the drawing. With one artist
// the pen never moves.
const isArtist = (lobby, player) => isTurnActive(lobby) && lobby.artists.includes(player);
const hasPen = (lobby, player) => lobby.gameState === 'drawing' && lobby.pen.holder === player;
const isPresent = (lobby, player) => lobby.players.get(player.id) === player && !player.disconnected;
// There, or gone for so short a time that they may just have refreshed
const isExpected = (lobby, player) => lobby.players.get(player.id) === player && !player.isMissing && !player.isAway;
const expectedPlayers = lobby => [...lobby.players.values()].filter(player => isExpected(lobby, player));
const expectedArtists = lobby => lobby.artists.filter(player => isExpected(lobby, player));
const presentArtists = lobby => lobby.artists.filter(player => isPresent(lobby, player));
const joinNames = players => players.map(player => player.name).join(' & ');
const artistNames = players => (players.length > 2 ? 'Everyone' : joinNames(players));

// Whose work the drawing is: not someone who dropped before it was started and never came back
const creditedArtists = lobby => (lobby.gameState === 'choosing' ? lobby.artists : lobby.artists.filter(p => lobby.tookPart.has(p)));

// Who gets the pen next, if there is anyone
function nextWithPen(lobby) {
    if (lobby.penQueue) return lobby.penQueue.find(player => isPresent(lobby, player)) || null;
    return presentArtists(lobby).find(player => player !== lobby.pen.holder) || null;
}

// Hand over the pen. Undo, redo and Clear only reach back to this moment (pen.from), so partners
// can't wipe each other's work.
function givePen(lobby, player) {
    if (lobby.pen) {
        const last = lobby.drawingData.length > lobby.pen.from ? lobby.drawingData[lobby.drawingData.length - 1] : null;
        if (last && last.color) lobby.pen.holder.lastColor = last.color;
    }
    lobby.pen = {
        holder: player,
        from: lobby.drawingData.length, // Actions before this are out of their reach
        stint: lobby.pen ? lobby.pen.stint + 1 : 1,
        swapsAt: 0, // 0 = no swap planned
        isChanging: false // The holder was told to finish their stroke
    };
    lobby.undoneActions = [];
    planPenSwap(lobby);
}

function planPenSwap(lobby) {
    clearTimeout(lobby.penTimer);
    lobby.penTimer = null;
    lobby.pen.swapsAt = 0;
    lobby.pen.isChanging = false;
    // In a queue everyone's time is limited, the last one's too
    if (!lobby.penQueue && (!nextWithPen(lobby) || drawTimeRemaining(lobby) < PEN_SECONDS + MIN_PEN_SECONDS)) return;
    const seconds = lobby.penQueue ? GO_SECONDS : PEN_SECONDS;
    lobby.pen.swapsAt = Date.now() + seconds * 1000;
    lobby.penTimer = setTimeout(() => callPenBack(lobby), seconds * 1000);
}

// Time to swap. The holder finishes their stroke, sends what is left of it and answers "penDown".
// Everything they drew is then here, and everyone has the same picture.
function callPenBack(lobby) {
    lobby.pen.isChanging = true;
    lobby.penTimer = setTimeout(() => swapPen(lobby, true), PEN_GRACE_MS);
    io.to(lobby.pen.holder.id).emit('penUp', { stint: lobby.pen.stint });
}

function swapPen(lobby, isOverdue = false) {
    const { holder, from } = lobby.pen;
    // No answer in time: whatever is still on its way is lost, so their canvas has to follow ours
    if (isOverdue) io.to(holder.id).emit('drawingResync', { from, actions: lobby.drawingData.slice(from) });
    // With nobody else left in the queue, someone who just refreshed has the length of their go to return
    const next = nextWithPen(lobby) || (lobby.penQueue && lobby.penQueue.find(player => isExpected(lobby, player)));
    if (!next) {
        finishDrawing(lobby); // The queue is empty
        return;
    }
    if (lobby.penQueue) lobby.penQueue.splice(0, lobby.penQueue.indexOf(next) + 1);
    givePen(lobby, next);
    sendPen(lobby);
}

// null in modes where the pen never moves
function penStatus(lobby) {
    if (modeOf(lobby).artists < 2 || lobby.gameState !== 'drawing') return null;
    const { holder, from, swapsAt } = lobby.pen;
    const next = nextWithPen(lobby);
    return {
        holderId: holder.id,
        nextId: next ? next.id : null,
        swapsInMs: swapsAt ? Math.max(0, swapsAt - Date.now()) : null,
        from,
        queue: lobby.penQueue && lobby.penQueue.filter(player => isPresent(lobby, player)).map(player => player.id),
        colors: lobby.impostorRound && Object.fromEntries(lobby.artists.map(player => [player.id, groupColor(lobby, player)]))
    };
}

function sendPen(lobby) {
    const status = penStatus(lobby);
    if (status) io.to(lobby.id).emit('pen', status);
}

// Every artist is gone in the middle of the drawing
function endAbandonedDrawing(lobby, player) {
    if (modeOf(lobby).titles && isBlank(lobby.drawingData)) {
        player.hasDrawn = false; // They may try again
        skipTurn(lobby, `${joinNames(lobby.artists)} left before drawing anything`);
    } else {
        finishDrawing(lobby);
    }
}

// An artist dropped or left. Whoever is still there carries on.
function handleArtistGone(lobby, player) {
    if (isTitlePhase(lobby) || isImpostorPhase(lobby)) return; // Their work is done
    const [remaining] = presentArtists(lobby);
    if (lobby.gameState === 'choosing') {
        if (!remaining) {
            if (expectedArtists(lobby).length === 0) {
                skipTurn(lobby);
                return;
            }
            lobby.artists = lobby.artists.filter(p => lobby.players.has(p.id));
            if (!lobby.artistTimer) lobby.artistTimer = setTimeout(() => skipTurn(lobby), ARTIST_RETURN_SECONDS * 1000);
            return;
        }
        if (!lobby.players.has(player.id)) lobby.artists = lobby.artists.filter(p => p !== player);
        if (lobby.picker === player) {
            lobby.picker = remaining;
            if (!isImpostorMode(lobby)) sendTopicChoices(lobby);
        }
        return;
    }
    if (!remaining) {
        // After a refresh they are back in a moment
        if (!lobby.players.has(player.id)) endAbandonedDrawing(lobby, player);
        else if (!lobby.artistTimer) {
            lobby.artistTimer = setTimeout(() => endAbandonedDrawing(lobby, player), ARTIST_RETURN_SECONDS * 1000);
        }
        return;
    }
    if (lobby.penQueue) {
        if (lobby.pen.holder !== player) {
            sendPen(lobby);
            return;
        }
        if (lobby.drawingData.length <= lobby.pen.from) lobby.penQueue.push(player); // Their go is not lost if they return
        swapPen(lobby);
        return;
    }
    if (lobby.pen.holder === player) givePen(lobby, remaining);
    else planPenSwap(lobby); // Nobody to swap with: this cancels it
    sendPen(lobby);
}

// An artist is back in time to choose or to draw
function handleArtistBack(lobby, player) {
    if ((lobby.gameState !== 'choosing' && lobby.gameState !== 'drawing') || !isArtist(lobby, player)) return;
    clearTimeout(lobby.artistTimer);
    lobby.artistTimer = null;
    if (lobby.gameState === 'choosing') {
        if (!isPresent(lobby, lobby.picker)) lobby.picker = player;
        const isAlone = presentArtists(lobby).length === 1; // So the choice had to wait for them
        if (isAlone && lobby.choiceDeadline - Date.now() < MIN_CHOICE_SECONDS * 1000) startChoiceTimer(lobby, MIN_CHOICE_SECONDS);
        return;
    }
    player.hasDrawn = true;
    lobby.tookPart.add(player);
    if (lobby.penQueue) {
        const { holder, from } = lobby.pen;
        if (isPresent(lobby, holder) || !nextWithPen(lobby)) return;
        if (isExpected(lobby, holder) && lobby.drawingData.length <= from) lobby.penQueue.push(holder); // We were waiting for them
        swapPen(lobby);
    } else if (!isPresent(lobby, lobby.pen.holder)) givePen(lobby, player); // Their partner had it, and is gone too
    else if (!lobby.pen.swapsAt) planPenSwap(lobby);
}

function clearTurnTimers(lobby) {
    clearTimeout(lobby.turnTimer);
    clearInterval(lobby.hintTimer);
    clearTimeout(lobby.choiceTimer);
    clearTimeout(lobby.nextTurnTimer);
    clearTimeout(lobby.voteTimer);
    clearTimeout(lobby.penTimer);
    clearTimeout(lobby.artistTimer);
    lobby.artistTimer = null;
    lobby.penTimer = null;
    lobby.turnTimer = null;
    lobby.hintTimer = null;
    lobby.choiceTimer = null;
    lobby.nextTurnTimer = null;
}

// Rounds and turns. A turn is one drawing, by one player or a pair; a round is over once every connected player has
// had a turn. (The events roundStarted, roundEnded and roundSkipped are about turns: their names
// predate rounds of several turns.)
function waitingToDraw(lobby) {
    return connectedPlayers(lobby).filter(p => !p.hasDrawn).sort((a, b) => a.turnOrder - b.turnOrder);
}

function startRound(lobby) {
    lobby.currentRound++;
    lobby.turnInRound = 0;
    shuffle([...lobby.players.values()]).forEach((player, i) => {
        player.hasDrawn = false;
        player.skippedTurns = 0;
        player.turnOrder = i;
    });
}

// What follows the current turn: another turn, a new round, or the end of the game
function whatIsNext(lobby) {
    if (isImpostorMode(lobby) ? lobby.turnInRound === 0 : waitingToDraw(lobby).length > 0) return 'turn';
    return lobby.currentRound < lobby.totalRounds ? 'round' : 'end';
}

// Someone who dropped may still be back for their turn before the break is over
const isTurnOwed = lobby => !isImpostorMode(lobby) && [...lobby.players.values()].some(p => p.disconnected && !p.isAway && !p.hasDrawn);

function advanceGame(lobby) {
    const next = whatIsNext(lobby);
    if (next === 'end') {
        endGame(lobby);
        return;
    }
    if (next === 'round') startRound(lobby);
    startTurn(lobby);
}

// Position in the game, for the players' screens
function roundProgress(lobby) {
    const stillToDraw = isImpostorMode(lobby) ? 0 : waitingToDraw(lobby).filter(p => !isArtist(lobby, p)).length;
    return {
        currentRound: lobby.currentRound,
        totalRounds: lobby.totalRounds,
        turn: lobby.turnInRound,
        turnsInRound: lobby.turnInRound + Math.ceil(stillToDraw / modeOf(lobby).artists)
    };
}

// Who draws next. lobby.artists still holds the previous turn's.
function chooseArtists(lobby) {
    // Nobody draws twice in a row while someone else can
    const waiting = waitingToDraw(lobby);
    const first = waiting.find(p => !lobby.artists.includes(p)) || waiting[0];
    if (modeOf(lobby).artists < 2) return [first];
    return [first, waiting.length > 1 ? choosePartner(lobby, first, waiting) : chooseFillIn(lobby, first)];
}

const timesPaired = (a, b) => a.partners.get(b) || 0;

// Someone else who still has to draw. Looks ahead to the rest of the round: a new partner for this
// player is no use if it leaves two others with only each other again.
function choosePartner(lobby, first, waiting) {
    const others = waiting.filter(p => p !== first);
    let best = null;
    for (let attempt = 0; attempt < PAIRING_ATTEMPTS && (!best || best.cost > 0); attempt++) {
        const [partner, ...rest] = shuffle([...others]);
        let repeats = timesPaired(first, partner);
        for (let i = 0; i + 1 < rest.length; i += 2) repeats += timesPaired(rest[i], rest[i + 1]);
        const cost = repeats * 10 + (lobby.artists.includes(partner) ? 1 : 0);
        if (!best || cost < best.cost) best = { partner, cost };
    }
    return best.partner;
}

// The last player of an odd number draws with someone who has already had their turn: whoever has
// done that least, then the least familiar face
function chooseFillIn(lobby, last) {
    const cost = p => p.fillIns * 1000 + timesPaired(p, last) * 10 + (lobby.artists.includes(p) ? 1 : 0);
    return shuffle(connectedPlayers(lobby).filter(p => p !== last)).sort((a, b) => cost(a) - cost(b))[0];
}

// Remember who drew together
function noteTeam(lobby) {
    if (modeOf(lobby).artists !== 2) return;
    const [a, b] = creditedArtists(lobby);
    if (!b) return;
    a.partners.set(b, timesPaired(a, b) + 1);
    b.partners.set(a, timesPaired(b, a) + 1);
}

// The rule stays for the round. A turn that is repeated because it was skipped keeps it too.
function chooseChaos(lobby) {
    const { currentRound: round, chaos: last } = lobby;
    if (last && last.round === round) return;
    const setting = applies(lobby, 'chaos') ? lobby.chaosSetting : 'off';
    if (round === 1) lobby.chaosTurn = Math.floor(Math.random() * 2);
    const isDue = setting === 'always' || (setting === 'sometimes' && (lobby.totalRounds === 1 || round % 2 === lobby.chaosTurn));
    const id = isDue ? randomItem(CHAOS_RULES.filter(rule => rule !== lobby.lastChaosRule)) : null;
    if (id) lobby.lastChaosRule = id;
    lobby.chaos = { id, round, color: id === 'onecolor' ? randomItem(CHAOS_COLORS) : null };
}

const hasRule = (lobby, id) => lobby.chaos !== null && lobby.chaos.id === id;
const publicChaos = ({ chaos }) => (chaos && chaos.id ? { id: chaos.id, color: chaos.color } : null);
const turnSeconds = lobby => (hasRule(lobby, 'blindfold') ? Math.min(BLINDFOLD_SECONDS, lobby.drawTime) : lobby.drawTime);

function startTurn(lobby) {
    clearTurnTimers(lobby);
    chooseChaos(lobby);
    for (const throwers of Object.values(lobby.crowd)) throwers.clear();
    
    lobby.impostorRound = isImpostorMode(lobby) ? newImpostorRound(lobby) : null;
    lobby.penQueue = null;
    const artists = lobby.impostorRound ? lobby.impostorRound.order : chooseArtists(lobby);
    const fillIn = artists.find(p => p.hasDrawn);
    if (fillIn) fillIn.fillIns++;
    
    lobby.gameActive = true;
    lobby.turnCount++;
    lobby.turnInRound++;
    lobby.gameState = 'choosing';
    lobby.artists = artists;
    lobby.picker = lobby.impostorRound ? artists[0] : artists.reduce((a, b) => (b.timesPicked < a.timesPicked ? b : a));
    lobby.tookPart.clear();
    lobby.audience.clear();
    for (const player of lobby.players.values()) player.scoreBefore = player.score;
    lobby.pen = null;
    lobby.currentTopic = null;
    // Nobody picks when one of the artists must not know. The others may chat from now on
    lobby.answer = lobby.impostorRound ? answerFor(lobby.impostorRound.word) : null;
    lobby.topicChoices = lobby.impostorRound ? [] : pickTopics(lobby);
    lobby.mashups = lobby.impostorRound ? new Map() : lobby.mashups;
    lobby.nextTurnPaused = false;
    lobby.drawingData = [];
    lobby.undoneActions = [];
    lobby.guesses = [];
    lobby.titleRound = null;
    lobby.lastTurnEnd = null;
    lobby.revealedIndices = [];
    lobby.currentHint = '';
    lobby.lastGuessTime.clear();
    lobby.nearMissesSeen.clear();
    lobby.wrongGuessCount = 0;
    clearSabotage(lobby);
    lobby.players.forEach(player => {
        player.hasGuessed = false;
        player.throwsLeft = THROWS_PER_TURN;
    });
    
    const choiceTime = lobby.impostorRound ? ROLE_SECONDS : CHOICE_SECONDS;
    startChoiceTimer(lobby, choiceTime);
    
    io.to(lobby.id).emit('roundStarted', {
        sketcherId: lobby.picker.id, // Picks the word; players[].isArtist says who draws
        sketcherName: artistNames(lobby.artists),
        gameState: lobby.gameState,
        ...roundProgress(lobby),
        choiceTime,
        chaos: publicChaos(lobby),
        players: publicPlayers(lobby),
        difficulties: lobby.selectedDifficulties,
        categories: lobby.selectedCategories
    });
    
    if (lobby.impostorRound) lobby.artists.forEach(player => io.to(player.id).emit('role', roleFor(lobby, player)));
    else sendTopicChoices(lobby);
}

// Then the drawing begins, with a word picked for the artist if need be
function startChoiceTimer(lobby, seconds) {
    clearTimeout(lobby.choiceTimer);
    lobby.choiceDeadline = Date.now() + seconds * 1000;
    lobby.choiceTimer = setTimeout(() => {
        const topics = lobby.topicChoices;
        if (presentArtists(lobby).length === 0) return; // They may be back in a moment: see handleArtistGone()
        if (lobby.impostorRound) beginDrawing(lobby, lobby.impostorRound.word);
        else beginDrawing(lobby, topics[Math.floor(Math.random() * topics.length)], true);
    }, seconds * 1000);
}

// Only artists see the choices, and only one of them can pick
function topicChoicesFor(lobby, player) {
    const partner = lobby.artists.find(p => p !== player);
    return {
        topics: lobby.topicChoices,
        mashups: [...lobby.mashups.keys()],
        canPick: lobby.picker === player,
        partnerName: partner ? partner.name : null
    };
}

function sendTopicChoices(lobby) {
    for (const player of presentArtists(lobby)) io.to(player.id).emit('topicChoices', topicChoicesFor(lobby, player));
}

const isMashupTurn = lobby => lobby.mashups.has(lobby.currentTopic);
const canThrowThings = lobby => lobby.throwStuff && applies(lobby, 'throwStuff');

// The word is chosen, by an artist or for them: start the clock
function beginDrawing(lobby, topic, autoPicked = false) {
    clearTurnTimers(lobby);
    lobby.picker.timesPicked++;
    for (const player of lobby.artists) {
        if (isPresent(lobby, player)) {
            player.hasDrawn = true;
            lobby.tookPart.add(player);
        } else {
            postponeTurn(lobby, player);
        }
    }
    for (const player of expectedPlayers(lobby)) if (!isArtist(lobby, player)) lobby.audience.add(player);
    lobby.currentTopic = topic;
    lobby.answer = answerFor(topic, lobby.mashups.get(topic));
    if (modeOf(lobby).titles) lobby.titleRound = newTitleRound();
    lobby.gameState = 'drawing';
    lobby.turnStartTime = Date.now();
    lobby.turnEndsAt = lobby.turnStartTime + turnSeconds(lobby) * 1000;
    lobby.currentHint = hasGuessers(lobby) ? generateHint(topic, []) : ''; // Even its length is a secret there
    if (lobby.impostorRound) {
        if (isExpected(lobby, lobby.impostorRound.impostor)) beginGroupDrawing(lobby);
        else loseImpostor(lobby);
        return;
    }
    givePen(lobby, lobby.picker);
    
    const artistIds = lobby.artists.map(p => p.id);
    const payload = {
        gameState: lobby.gameState,
        sketcherName: joinNames(lobby.artists),
        pen: penStatus(lobby),
        wordHint: lobby.currentHint,
        isMashup: isMashupTurn(lobby),
        drawTime: turnSeconds(lobby)
    };
    io.to(lobby.id).except(artistIds).emit('topicSelected', {
        ...payload,
        throwsLeft: canThrowThings(lobby) ? THROWS_PER_TURN : null,
        draft: lobby.titleRound ? { title: null, triesLeft: MAX_TITLE_TRIES, nailed: null } : null
    });
    io.to(artistIds).emit('topicSelected', { ...payload, topic, autoPicked });
    
    startHintTimer(lobby);
    lobby.turnTimer = setTimeout(() => finishDrawing(lobby), turnSeconds(lobby) * 1000);
}

// Time is up, or there is nobody left to draw
function finishDrawing(lobby) {
    if (modeOf(lobby).titles) startWriting(lobby);
    else if (isImpostorMode(lobby)) startAccusing(lobby);
    else endTurn(lobby);
}

// What players see of the break between turns
function nextTurnStatus(lobby) {
    return {
        next: whatIsNext(lobby),
        nextRound: lobby.currentRound + 1,
        secondsLeft: lobby.nextTurnTimer ? Math.max(0, (lobby.nextTurnAt - Date.now()) / 1000) : null,
        paused: lobby.nextTurnPaused
    };
}

// Start, stop or leave alone the countdown to the next turn, whichever the lobby now needs
function updateNextTurnTimer(lobby) {
    if (!lobby.gameActive || lobby.gameState !== 'finished') return;
    const shouldRun = !lobby.nextTurnPaused && connectedPlayers(lobby).length >= modeOf(lobby).minToContinue;
    if (shouldRun && !lobby.nextTurnTimer) {
        lobby.nextTurnAt = Date.now() + NEXT_TURN_SECONDS * 1000;
        lobby.nextTurnTimer = setTimeout(() => advanceGame(lobby), NEXT_TURN_SECONDS * 1000);
    } else if (!shouldRun) {
        clearTimeout(lobby.nextTurnTimer);
        lobby.nextTurnTimer = null;
    }
    io.to(lobby.id).emit('nextTurnStatus', nextTurnStatus(lobby));
}

// Spaces and punctuation are part of the hint ("______-___"); everything else has to be guessed
function hiddenIndices(topic) {
    const chars = Array.from(topic);
    const indices = chars.map((_, i) => i).filter(i => !/[\s\p{P}]/u.test(chars[i]));
    // A custom word of nothing but punctuation is still a secret
    return indices.length > 0 ? indices : chars.map((_, i) => i).filter(i => chars[i] !== ' ');
}

// Generate hint string with revealed letters
function generateHint(topic, revealedIndices) {
    const hidden = new Set(hiddenIndices(topic).filter(i => !revealedIndices.includes(i)));
    return Array.from(topic).map((char, i) => (hidden.has(i) ? '_' : char)).join('');
}

// Reveal a random unrevealed letter
function revealRandomLetter(lobby) {
    const unrevealedIndices = hiddenIndices(lobby.currentTopic).filter(i => !lobby.revealedIndices.includes(i));
    
    // Never reveal the last hidden letter: that would hand out the whole word
    if (unrevealedIndices.length <= 1) return;
    
    const randomIdx = unrevealedIndices[Math.floor(Math.random() * unrevealedIndices.length)];
    lobby.revealedIndices.push(randomIdx);
    lobby.currentHint = generateHint(lobby.currentTopic, lobby.revealedIndices);
    
    io.to(lobby.id).emit('hintUpdate', {
        wordHint: lobby.currentHint
    });
}

// Seconds left in the drawing phase (fractional)
function drawTimeRemaining(lobby) {
    if (lobby.gameState !== 'drawing') return turnSeconds(lobby);
    if (lobby.penQueue) return Math.max(0, (lobby.pen.swapsAt - Date.now()) / 1000); // Of this player's go
    return Math.max(0, (lobby.turnEndsAt - Date.now()) / 1000);
}

// Start hint timer - reveals letters progressively during drawing time
// Performance: Also sends authoritative timer ticks to clients
function startHintTimer(lobby) {
    const totalTime = turnSeconds(lobby);
    const maxHints = applies(lobby, 'maxHints') ? lobby.maxHints : 0;
    const hintTimes = []; // Elapsed seconds at which to reveal a letter, latest first
    if (maxHints >= 1) hintTimes.push(totalTime * 0.67);
    if (maxHints >= 2 && totalTime >= 45) hintTimes.push(totalTime * 0.5);
    if (maxHints >= 3 && totalTime >= 60) hintTimes.push(totalTime * 0.33);
    
    let lastTickTime = Date.now();
    lobby.hintTimer = setInterval(() => {
        const remaining = drawTimeRemaining(lobby);
        
        const now = Date.now();
        if (now - lastTickTime >= TIMER_TICK_INTERVAL) {
            lastTickTime = now;
            io.to(lobby.id).emit('timerTick', { timeRemaining: remaining });
        }
        
        while (hintTimes.length > 0 && (now - lobby.turnStartTime) / 1000 >= hintTimes[hintTimes.length - 1]) {
            hintTimes.pop();
            revealRandomLetter(lobby);
        }
    }, 1000);
}

// What correct guesses are multiplied by, for the guesser and the sketcher
const pointsFactor = lobby => (isMashupTurn(lobby) ? MASHUP_POINTS : 1);

function calculatePoints(position, timeTaken) {
    // Guessers: first place gets more points
    const basePoints = Math.max(100 - (position * 20), 10);
    
    // Bonus for quick guesses (within 30 seconds)
    const timeBonus = timeTaken < 30000 ? 20 : 0;
    
    return basePoints + timeBonus;
}

// Everyone's arm counts, but nobody's for more than a few throws
const crowdThrows = (lobby, item) => [...lobby.crowd[item].values()].reduce((sum, count) => sum + Math.min(count, MAX_CROWD_THROWS), 0);

// The same in a small group as in a big one. Players who came late or left without an answer don't
// count against the artists.
function artistPoints(lobby) {
    const solved = lobby.guesses.length;
    const missed = [...lobby.audience].filter(player => isPresent(lobby, player) && !player.hasGuessed).length;
    return solved === 0 ? 0 : Math.round(ARTIST_POINTS * solved / (solved + missed) * pointsFactor(lobby));
}

function endTurn(lobby, forceEnd = false) {
    if (!isTurnActive(lobby)) return;
    clearTurnTimers(lobby);
    if (lobby.telephone) {
        endTelephone(lobby);
        return;
    }
    
    const artists = creditedArtists(lobby);
    const forArtists = artistPoints(lobby);
    for (const player of artists) player.score += forArtists;
    
    const reveal = lobby.gameState === 'reveal' ? lobby.titleRound.reveal : null;
    if (reveal) settleTitles(lobby, reveal);
    else payNailers(lobby);
    
    if (lobby.gameState !== 'choosing') {
        noteTeam(lobby);
        lobby.album.add(lobby.drawingData, {
            word: lobby.currentTopic,
            isMashup: isMashupTurn(lobby),
            artists: artists,
            solved: lobby.guesses.length > 0,
            wrongGuesses: lobby.wrongGuessCount,
            ranOut: hasGuessers(lobby) && drawTimeRemaining(lobby) < 1,
            bestFake: reveal ? reveal.bestFake : null,
            impostor: impostorOutcome(lobby),
            tomatoes: crowdThrows(lobby, 'tomato'),
            roses: crowdThrows(lobby, 'rose')
        });
    }
    clearSabotage(lobby);
    
    lobby.gameState = 'finished';
    lobby.lastTurnEnd = {
        topic: lobby.currentTopic,
        isMashup: isMashupTurn(lobby),
        sketcherName: artistNames(artists),
        guesses: lobby.guesses,
        bestFake: publicFake(reveal && reveal.bestFake),
        impostor: publicOutcome(impostorOutcome(lobby)),
        ...roundProgress(lobby),
        replayData: lobby.drawingData
    };
    publishTurnEnd(lobby, forceEnd || (whatIsNext(lobby) === 'end' && !isTurnOwed(lobby)));
}

function publishTurnEnd(lobby, gameEnded) {
    lobby.gameActive = !gameEnded;
    lobby.lastTurnEnd.gameEnded = gameEnded;
    lobby.lastTurnEnd.scores = Array.from(lobby.players.values())
        .map(p => ({ id: p.id, name: p.name, avatar: p.avatar, score: p.score, gained: p.score - p.scoreBefore }))
        .sort((a, b) => b.score - a.score);
    io.to(lobby.id).emit('roundEnded', lobby.lastTurnEnd);
    if (gameEnded) openGallery(lobby);
    updateNextTurnTimer(lobby);
}

// Titles, in modes where nobody guesses. Once the drawing is done the game goes through three more
// states: writing (everyone but the artist makes up a title), voting (they look for the real one
// among them) and reveal. Each has a time limit, and the first two end once every player who is there,
// or has only just dropped, has handed something in. Titles are welcome from the start of the drawing; the writing phase is for
// those who aren't done by then. Whoever writes the real title by accident has found it: they get
// their points and sit out the vote.
const TITLE_PHASES = ['writing', 'voting', 'reveal'];
const isTitlePhase = lobby => TITLE_PHASES.includes(lobby.gameState);
const phaseTimeRemaining = lobby => Math.max(0, (lobby.phaseDeadline - Date.now()) / 1000);
const triesLeft = (lobby, player) => MAX_TITLE_TRIES - (lobby.titleRound.tries.get(player) || 0);

// One look for all titles, the real one included, so that the way they are typed gives nothing away:
// plain quotes, no capitals but the first, no "A" or "The" in front, nothing but words at the ends
function tidyTitle(text) {
    const plain = text.normalize('NFC')
        .replace(/[\p{Cc}\s]+/gu, ' ').replace(/\p{C}/gu, '') // Line breaks, then what can't be seen
        .replace(/(\p{M}{2})\p{M}+/gu, '$1')
        .replace(/[‘’ʼ`´]/g, "'").replace(/[“”„«»]/g, '"').replace(/[‐-―]/g, '-').trim();
    const words = Array.from(plain).slice(0, MAX_TITLE_LENGTH).join('')
        .replace(/^[^\p{L}\p{N}]+/u, '').replace(/[^\p{L}\p{M}\p{N}%)]+$/u, '').replace(/ {2,}/g, ' ')
        .toLowerCase()
        .replace(/^(?:an?|the) (?=.* )/, '')
        .replace(/(?<![\p{L}\p{N}])i(?![\p{L}\p{N}])/gu, 'I');
    const [first = '', ...rest] = Array.from(words);
    return first.toUpperCase() + rest.join('');
}

// Whether a title is the real one, or so nearly that both on the list would make no sense
function isTitleTooClose(title, topic, answer) {
    const normalized = normalizeAnswer(title);
    if (isExactAnswer(title, answer) || answer.accepted.some(real => real.length >= 5 && isNearMiss(normalized, real))) return true;
    // One word turns up in many innocent titles: only longer topics are looked for inside them
    if (guessWords(topic).length < 2) return false;
    if (isGuessTooClose(title, answer.accepted) || containsAnswer(title, answer.accepted)) return true;
    const sorted = text => guessWords(text).filter(w => !ARTICLES.has(w) && !COMMON_WORDS.has(w)).sort().join('');
    return sorted(title) !== '' && (sorted(title) === sorted(topic) || isNearMiss(sorted(title), sorted(topic)));
}

function startTitlePhase(lobby, phase, seconds, next) {
    clearTurnTimers(lobby);
    lobby.gameState = phase;
    lobby.phaseDeadline = Date.now() + seconds * 1000;
    // The clients hand in what was typed when their clock reaches zero
    lobby.turnTimer = setTimeout(() => next(lobby), seconds * 1000 + (phase === 'writing' ? PEN_GRACE_MS : 0));
    for (const player of lobby.players.values()) io.to(player.id).emit('titlePhase', titlePhaseFor(lobby, player));
}

function newTitleRound() {
    return {
        titles: new Map(), // Player -> what they made up
        tries: new Map(), // Player -> titles sent in
        nailed: new Set(), // Players who wrote the real title
        options: [], // What there is to choose from: { id, title, isReal, isHouse, isRemoved, authors }
        votes: new Map(), // Player -> option
        reveal: null
    };
}

const isWritingOpen = lobby => lobby.titleRound !== null && (lobby.gameState === 'drawing' || lobby.gameState === 'writing');
const hasNailedIt = (lobby, player) => lobby.titleRound !== null && lobby.titleRound.nailed.has(player);

function startWriting(lobby) {
    if (titleMakers(lobby).length > 0 && waitingForTitles(lobby) === 0) startTitleVote(lobby);
    else startTitlePhase(lobby, 'writing', WRITE_SECONDS, startTitleVote);
}

function submitTitle(lobby, player, text) {
    const round = lobby.titleRound;
    const title = tidyTitle(text);
    const reject = message => io.to(player.id).emit('titleRejected', { message, triesLeft: triesLeft(lobby, player) });
    if (!/[\p{L}\p{N}]/u.test(title)) return reject('Write a few words first');
    if (title !== round.titles.get(player)) {
        if (triesLeft(lobby, player) <= 0) return reject('No more changes this turn');
        round.tries.set(player, (round.tries.get(player) || 0) + 1);
        if (isTitleTooClose(title, lobby.currentTopic, lobby.answer)) {
            round.nailed.add(player);
            round.titles.delete(player); // No fooling anyone as well
            io.to(player.id).emit('titleNailed', { topic: lobby.currentTopic, points: TITLE_POINTS.truth });
            updateTitlePhase(lobby);
            return;
        }
        round.titles.set(player, title);
    }
    io.to(player.id).emit('titleAccepted', { title, triesLeft: triesLeft(lobby, player) });
    updateTitlePhase(lobby);
}

// All titles in random order. The same idea twice is one title with several authors.
function gatherTitles(lobby) {
    const real = { title: tidyTitle(lobby.currentTopic) || lobby.currentTopic, isReal: true, isHouse: false, authors: [] };
    const fakes = new Map();
    for (const [player, title] of lobby.titleRound.titles) {
        const key = normalizeAnswer(title);
        if (fakes.has(key)) fakes.get(key).authors.push(player);
        else fakes.set(key, { title, isReal: false, isHouse: false, authors: [player] });
    }
    const missing = MIN_TITLES - 1 - fakes.size;
    if (missing > 0) {
        // Never offered in this game, and not again: someone would remember
        const isNew = word => !fakes.has(normalizeAnswer(word)) && !isTitleTooClose(word, lobby.currentTopic, lobby.answer);
        const unused = words => shuffle(words.filter(word => isNew(word) && !lobby.usedWords.has(normalizeAnswer(word))));
        const spare = shuffle(bluffPrompts.filter(isNew));
        for (const word of new Set([...unused(wordPool(lobby)), ...unused(bluffPrompts), ...spare])) {
            const title = tidyTitle(word);
            const key = normalizeAnswer(title);
            if (!title || fakes.has(key)) continue;
            fakes.set(key, { title, isReal: false, isHouse: true, authors: [] });
            lobby.usedWords.add(normalizeAnswer(word));
            if (fakes.size >= MIN_TITLES - 1) break;
        }
    }
    return shuffle([real, ...fakes.values()]).map((option, i) => ({ ...option, id: i + 1, isRemoved: false }));
}

function startTitleVote(lobby) {
    lobby.titleRound.options = gatherTitles(lobby);
    const makers = titleMakers(lobby);
    if (makers.length > 0 && makers.every(player => hasNailedIt(lobby, player))) startReveal(lobby); // Nobody left to vote
    else startTitlePhase(lobby, 'voting', TITLE_VOTE_SECONDS, startReveal);
}

// Whether a player has done their part of this phase
function hasHandedIn(lobby, player) {
    if (lobby.gameState === 'accusing') return lobby.impostorRound.votes.has(player);
    if (lobby.telephone) return lobby.telephone.done.has(player);
    if (isArtist(lobby, player)) return false;
    if (isWritingOpen(lobby)) return lobby.titleRound.titles.has(player) || hasNailedIt(lobby, player) || triesLeft(lobby, player) <= 0;
    return lobby.gameState === 'voting' && (lobby.titleRound.votes.has(player) || hasNailedIt(lobby, player));
}

const titleMakers = lobby => expectedPlayers(lobby).filter(player => !isArtist(lobby, player));
const waitingForTitles = lobby => titleMakers(lobby).filter(player => !hasHandedIn(lobby, player)).length;

// After a title, a vote or a departure
function updateTitlePhase(lobby) {
    if (!isWritingOpen(lobby) && lobby.gameState !== 'voting') return;
    const waitingFor = waitingForTitles(lobby);
    // The drawing is the artist's to finish. With everyone gone the time limit applies: someone may
    // be back before it is over
    if (lobby.gameState === 'drawing' || waitingFor > 0 || titleMakers(lobby).length === 0) {
        io.to(lobby.id).emit('titleProgress', { waitingFor, players: publicPlayers(lobby) });
    } else if (lobby.gameState === 'writing') {
        startTitleVote(lobby);
    } else {
        startReveal(lobby);
    }
}

// A player's own title so far
function draftFor(lobby, player) {
    return {
        title: lobby.titleRound.titles.get(player) || null,
        triesLeft: triesLeft(lobby, player),
        nailed: hasNailedIt(lobby, player) ? lobby.currentTopic : null
    };
}

// What a player may know of the current phase
function titlePhaseFor(lobby, player) {
    const { gameState: phase, titleRound: round } = lobby;
    const status = {
        phase,
        secondsLeft: phaseTimeRemaining(lobby),
        drawn: lobby.drawingData.length, // Lets the artist drop what came too late
        players: publicPlayers(lobby),
        waitingFor: waitingForTitles(lobby)
    };
    if (phase === 'writing') return { ...status, ...draftFor(lobby, player) };
    if (phase === 'reveal') return { ...status, reveal: publicReveal(lobby) };
    const vote = round.votes.get(player);
    return {
        ...status,
        options: round.options.map(option => ({
            id: option.id,
            title: option.isRemoved ? null : option.title,
            isMine: option.authors.includes(player)
        })),
        vote: vote ? vote.id : null,
        nailed: hasNailedIt(lobby, player) ? lobby.currentTopic : null
    };
}

// Work out the result, and when each part of it is shown: the fakes one by one, the most successful
// last, then the real title, then the points. Points are only added once the reveal is over.
function startReveal(lobby) {
    const { options, votes, nailed } = lobby.titleRound;
    const voters = Array.from(votes.keys()).filter(player => isStillIn(lobby, player));
    const nailers = Array.from(nailed).filter(player => isStillIn(lobby, player));
    const shown = shuffle(options.map(option => ({ ...option, voters: voters.filter(player => votes.get(player) === option) })));
    const real = shown.find(option => option.isReal);
    const fakes = shown.filter(option => !option.isReal).sort((a, b) => a.voters.length - b.voters.length);
    
    const points = new Map();
    const give = (player, amount) => points.set(player, (points.get(player) || 0) + amount);
    const finders = [...real.voters, ...nailers];
    finders.forEach(player => give(player, TITLE_POINTS.truth));
    for (const { authors, voters: fooled, isRemoved } of fakes) {
        if (fooled.length > 0 && !isRemoved) authors.forEach(player => give(player, fooled.length * TITLE_POINTS.fooled));
    }
    // Too easy or too hard to tell is no good drawing
    const found = finders.length;
    const couldFind = new Set([...voters, ...nailers, ...titleMakers(lobby)]).size; // Also those who didn't vote
    if (found > 0 && found < couldFind) creditedArtists(lobby).forEach(player => give(player, found * TITLE_POINTS.artist));
    
    // In milliseconds: at most 11.5 seconds, however many fakes there are
    const lengthOf = fake => (fake.voters.length > 0 ? 1700 : 900);
    const total = fakes.reduce((sum, fake) => sum + lengthOf(fake), 0);
    const scale = REVEAL_SECONDS / 11.5;
    const pace = Math.min(1, 5500 / total) * scale;
    let at = 700 * scale;
    for (const fake of fakes) {
        fake.at = Math.round(at);
        at += lengthOf(fake) * pace;
    }
    real.at = Math.round(at + 900 * scale);
    const pointsAt = Math.round(real.at + 2200 * scale);
    
    const successful = fakes.filter(fake => fake.voters.length > 0 && !fake.isRemoved);
    const best = successful.sort((a, b) => b.voters.length - a.voters.length || a.isHouse - b.isHouse)[0];
    lobby.titleRound.reveal = {
        options: options.map(({ id }) => shown.find(option => option.id === id)),
        nailers,
        points,
        pointsAt,
        startedAt: Date.now(),
        bestFake: best ? { title: best.title, authors: best.authors, fooled: best.voters.length } : null
    };
    startTitlePhase(lobby, 'reveal', (pointsAt + 2200 * scale) / 1000, endTurn);
}

function publicReveal(lobby) {
    const { options, nailers, points, pointsAt, startedAt } = lobby.titleRound.reveal;
    const person = ({ id, name, avatar }) => ({ id, name, avatar });
    return {
        options: options.map(({ id, title, isReal, isHouse, isRemoved, authors, voters, at }) => ({
            id, isReal, isHouse, isRemoved, at,
            title: isRemoved && !isReal ? null : title,
            authors: isHouse ? [{ id: null, name: HOUSE_NAME, avatar: null }] : authors.map(person),
            voters: voters.map(person)
        })),
        nailers: nailers.map(person),
        pointsAt,
        points: Array.from(points, ([player, amount]) => ({ ...person(player), points: amount, score: player.score + amount }))
            .sort((a, b) => b.points - a.points),
        elapsed: Date.now() - startedAt
    };
}

// Points that have been shown in the reveal but not added yet
function shownPoints(lobby, player) {
    if (lobby.gameState !== 'reveal') return 0;
    const { points, pointsAt, startedAt } = lobby.titleRound.reveal;
    return Date.now() - startedAt >= pointsAt ? points.get(player) || 0 : 0;
}

function settleTitles(lobby, { points, options, nailers }) {
    const count = (counts, player, by) => counts.set(player, (counts.get(player) || 0) + by);
    points.forEach((amount, player) => {
        player.score += amount;
    });
    nailers.forEach(player => count(lobby.truths, player, 1));
    for (const { isReal, isRemoved, authors, voters } of options) {
        voters.forEach(player => count(isReal ? lobby.truths : lobby.gullible, player, 1));
        if (voters.length > 0 && !isRemoved) authors.forEach(player => count(lobby.bluffs, player, voters.length));
    }
}

// Cut short before the reveal: whoever wrote the real title was promised their points
function payNailers(lobby) {
    if (!lobby.titleRound) return;
    for (const player of lobby.titleRound.nailed) {
        player.score += TITLE_POINTS.truth;
        lobby.truths.set(player, (lobby.truths.get(player) || 0) + 1);
    }
}

// The best fake of a turn, for the captions
function publicFake(fake) {
    if (!fake) return null;
    const { title, authors, fooled } = fake;
    return { title, fooled, by: joinNames(authors) || HOUSE_NAME, playerIds: authors.map(player => player.id) };
}

// Kicked, perhaps for what they wrote. Titles that others came up with too stay.
function hideTitlesOf(lobby, player) {
    const isTheirs = ({ authors }) => authors.length === 1 && authors[0] === player;
    if (isWritingOpen(lobby)) lobby.titleRound.titles.delete(player);
    if (lobby.gameState === 'voting') lobby.titleRound.options.filter(isTheirs).forEach(option => removeTitle(lobby, option));
    const reveal = isTitlePhase(lobby) ? lobby.titleRound.reveal : null;
    for (const drawing of reveal ? [reveal, ...lobby.album.drawings] : lobby.album.drawings) {
        if (drawing.bestFake && isTheirs(drawing.bestFake)) drawing.bestFake = null;
    }
}

// The words go, the option stays: nobody but the artist knows whether it was the real one, and
// turning the host down for that one would tell
function removeTitle(lobby, option) {
    option.isRemoved = true;
    io.to(lobby.id).emit('titleRemoved', { id: option.id });
}

// The impostor. Everyone draws the same word on one sheet, one after the other, except for one who only
// knows what kind of thing it is. Roles are handed out while the state is 'choosing'. After the drawing
// come accusing (they talk and vote), lastguess (only if the impostor was caught: they may name the
// word) and unmasked, the result. Latecomers watch until the next drawing. The answer is only ever sent
// to players who knowsWord(), and who the impostor is to nobody else before lastguess.
const IMPOSTOR_PHASES = ['accusing', 'lastguess', 'unmasked'];
const isImpostorPhase = lobby => IMPOSTOR_PHASES.includes(lobby.gameState);
const isImpostor = (lobby, player) => lobby.impostorRound !== null && lobby.impostorRound.impostor === player;
const knowsWord = (lobby, player) => isArtist(lobby, player) && !isImpostor(lobby, player);

function newImpostorRound(lobby) {
    const players = connectedPlayers(lobby);
    // Less likely for those who have been it, but never impossible: nobody can be ruled out
    const tickets = players.flatMap(player => Array(Math.max(1, 8 >> Math.min(player.timesImpostor, 3))).fill(player));
    const impostor = randomItem(tickets);
    impostor.timesImpostor++;
    // Going first without a clue is hard, so it is rare. If it never happened, that would give it away too
    let order = shuffle([...players]);
    if (order[0] === impostor) order = shuffle(order);
    
    const [word] = pickWords(lobby, 1);
    const category = lobby.useCustomWordsOnly ? undefined
        : lobby.selectedCategories.find(id => lobby.selectedDifficulties.some(difficulty => wordPacks[id][difficulty].includes(word)));
    return {
        impostor,
        order,
        word,
        category: category || null, // null: one of the host's own words
        colors: new Map(players.map((player, i) => [player, GROUP_COLORS[i % GROUP_COLORS.length]])),
        votes: new Map(), // Player -> who they think it is
        guess: null, // The impostor's
        result: null, // { caught, guessedIt, points, startedAt } once it is all over
        hasLeft: false // The impostor walked out
    };
}

const groupColor = (lobby, player) => lobby.impostorRound.colors.get(player);

// What a player may know: null if they came too late for this drawing
function roleFor(lobby, player) {
    if (!lobby.impostorRound || !isArtist(lobby, player)) return null;
    return {
        isImpostor: isImpostor(lobby, player),
        word: knowsWord(lobby, player) ? lobby.impostorRound.word : null,
        category: lobby.impostorRound.category,
        color: groupColor(lobby, player),
        maxSize: GROUP_BRUSH
    };
}

function beginGroupDrawing(lobby) {
    const { artists } = lobby;
    lobby.penQueue = artists.length <= TWO_LAPS_UP_TO ? [...artists, ...artists] : [...artists];
    const first = nextWithPen(lobby);
    lobby.penQueue.splice(0, lobby.penQueue.indexOf(first) + 1);
    givePen(lobby, first);
    for (const player of lobby.players.values()) {
        io.to(player.id).emit('topicSelected', {
            gameState: lobby.gameState,
            sketcherName: artistNames(artists),
            pen: penStatus(lobby),
            wordHint: '',
            isMashup: false,
            drawTime: GO_SECONDS,
            role: roleFor(lobby, player)
        });
    }
}

// On the shared sheet everyone has a colour of their own and no way to cover what others drew
function asGroupAction(lobby, action) {
    if (action.type !== 'line' && action.type !== 'shape') return null;
    return { ...action, color: groupColor(lobby, lobby.pen.holder), size: Math.min(action.size, GROUP_BRUSH), opacity: 1 };
}

// What an artist's action comes down to in this turn; null if it is not allowed
function withinRules(lobby, action) {
    if (lobby.penQueue) return asGroupAction(lobby, action);
    const isErasing = !action.color || action.color.toUpperCase() === '#FFFFFF';
    return hasRule(lobby, 'onecolor') && !isErasing ? { ...action, color: lobby.chaos.color } : action;
}

function startImpostorPhase(lobby, phase, seconds, next) {
    clearTurnTimers(lobby);
    lobby.gameState = phase;
    lobby.phaseDeadline = Date.now() + seconds * 1000;
    // The impostor's screen hands in what was typed when its clock reaches zero
    lobby.turnTimer = setTimeout(() => next(lobby), seconds * 1000 + (phase === 'lastguess' ? PEN_GRACE_MS : 0));
    sendImpostorPhase(lobby);
}

function sendImpostorPhase(lobby) {
    for (const player of lobby.players.values()) io.to(player.id).emit('impostorPhase', impostorPhaseFor(lobby, player));
}

function startAccusing(lobby) {
    if (lobby.tookPart.has(lobby.impostorRound.impostor)) startImpostorPhase(lobby, 'accusing', ACCUSE_SECONDS, settleAccusation);
    else loseImpostor(lobby); // Nobody could vote for them
}

// There is no impostor to look for: they left, or dropped while the cards were read and did not return.
// The turn ends without points, or is repeated if there is no drawing yet.
function loseImpostor(lobby) {
    lobby.impostorRound.hasLeft = true;
    if (isBlank(lobby.drawingData)) skipTurn(lobby, `The impostor, ${lobby.impostorRound.impostor.name}, ran off. New cards for everyone`);
    else endTurn(lobby);
}

const isStillIn = (lobby, player) => lobby.players.get(player.id) === player;
// An impostor who was caught can't escape by leaving
const isCaught = (lobby, player) => isImpostor(lobby, player) && (lobby.gameState === 'lastguess' || lobby.gameState === 'unmasked');
const suspectsOf = lobby => creditedArtists(lobby).filter(player => isStillIn(lobby, player) || isCaught(lobby, player));
// Votes for or by someone who left are void
const accusations = lobby => Array.from(lobby.impostorRound.votes)
    .filter(([voter, target]) => isStillIn(lobby, voter) && (isStillIn(lobby, target) || isCaught(lobby, target)));

function accuse(lobby, player, suspectId) {
    const target = lobby.artists[suspectId];
    if (!isArtist(lobby, player) || !target || target === player || !suspectsOf(lobby).includes(target)) return;
    lobby.impostorRound.votes.set(player, target);
    io.to(player.id).emit('accusationCounted', { id: suspectId });
    updateAccusing(lobby);
}

const waitingForAccusers = lobby => expectedArtists(lobby).filter(player => !lobby.impostorRound.votes.has(player)).length;

// Someone left for good: there is one suspect less, and whoever voted for them has to vote again
function dropSuspect(lobby, player) {
    if (lobby.gameState !== 'accusing' || isStillIn(lobby, player)) return;
    const { votes } = lobby.impostorRound;
    votes.delete(player);
    for (const [voter, target] of votes) if (target === player) votes.delete(voter);
    sendImpostorPhase(lobby);
}

// After a vote or a departure
function updateAccusing(lobby) {
    if (lobby.gameState !== 'accusing') return;
    const waitingFor = waitingForAccusers(lobby);
    if (waitingFor === 0 && expectedArtists(lobby).length > 0) settleAccusation(lobby);
    else io.to(lobby.id).emit('accusationProgress', { waitingFor, players: publicPlayers(lobby) });
}

// The impostor is caught if they have more votes than anyone else. A tie is not enough.
function settleAccusation(lobby) {
    const { impostor } = lobby.impostorRound;
    const counts = new Map();
    for (const [, target] of accusations(lobby)) counts.set(target, (counts.get(target) || 0) + 1);
    const against = counts.get(impostor) || 0;
    counts.delete(impostor);
    const caught = against > Math.max(0, ...counts.values());
    if (caught && isPresent(lobby, impostor)) {
        startImpostorPhase(lobby, 'lastguess', LAST_GUESS_SECONDS, () => unmask(lobby, true));
    } else {
        unmask(lobby, caught);
    }
}

function unmask(lobby, caught) {
    const round = lobby.impostorRound;
    const { impostor, guess } = round;
    const guessedIt = guess !== null && isCorrectGuess(guess, lobby.answer);
    const points = new Map();
    const count = (counts, player) => counts.set(player, (counts.get(player) || 0) + 1);
    for (const [player, target] of accusations(lobby)) {
        if (target !== impostor) count(lobby.blames, target);
        else {
            points.set(player, IMPOSTOR_POINTS.spotted);
            count(lobby.catches, player);
        }
    }
    if (!caught) {
        points.set(impostor, IMPOSTOR_POINTS.escaped);
        count(lobby.escapes, impostor);
    } else if (guessedIt) {
        points.set(impostor, IMPOSTOR_POINTS.stolen);
    }
    points.forEach((amount, player) => {
        player.score += amount;
    });
    round.result = { caught, guessedIt, points, startedAt: Date.now() };
    startImpostorPhase(lobby, 'unmasked', UNMASK_SECONDS, endTurn);
}

function impostorPhaseFor(lobby, player) {
    const { gameState: phase, impostorRound: round } = lobby;
    const vote = round.votes.get(player);
    const person = p => ({ id: p.id, name: p.name, avatar: p.avatar });
    const status = {
        phase,
        secondsLeft: phaseTimeRemaining(lobby),
        drawn: lobby.drawingData.length,
        players: publicPlayers(lobby),
        role: roleFor(lobby, player),
        waitingFor: phase === 'accusing' ? waitingForAccusers(lobby) : 0,
        vote: vote ? lobby.artists.indexOf(vote) : null,
        suspects: suspectsOf(lobby).map(p => ({ ...person(p), playerId: p.id, id: lobby.artists.indexOf(p), color: groupColor(lobby, p) }))
    };
    if (phase === 'accusing') return status;
    status.impostor = person(round.impostor);
    if (phase === 'lastguess') return status;
    const { caught, guessedIt, points, startedAt } = round.result;
    return {
        ...status,
        result: {
            impostorId: lobby.artists.indexOf(round.impostor),
            caught,
            guess: round.guess,
            guessedIt,
            word: round.word,
            votes: accusations(lobby).map(([voter, target]) => ({ voter: person(voter), targetId: lobby.artists.indexOf(target) })),
            points: Array.from(points, ([p, amount]) => ({ ...person(p), points: amount })).sort((a, b) => b.points - a.points),
            elapsed: Date.now() - startedAt
        }
    };
}

// For the captions after the turn. Players are kept as objects.
function impostorOutcome(lobby) {
    if (!lobby.impostorRound) return null;
    const { impostor, result, hasLeft } = lobby.impostorRound;
    return { player: impostor, caught: result ? result.caught : null, guessedIt: Boolean(result && result.guessedIt), hasLeft };
}

const publicOutcome = outcome => outcome && { name: outcome.player.name, caught: outcome.caught, guessedIt: outcome.guessedIt, hasLeft: outcome.hasLeft };

// Telephone: see telephone.js for who does what. While the state is 'passing' everyone writes or draws
// in private; then all chains are shown to everyone, one entry at a time ('showing'). What a player
// made, and who made what they were given, stays secret until the show.
const MAX_LINE_LENGTH = 80;
// Everyone has a sheet at the same time, so not as many as one drawing for all may have. Fast scribbling
// takes some 200 a second.
const sheetLimit = drawTime => Math.min(200 * drawTime, MAX_DRAWING_ACTIONS);
const HIDDEN_LINE = '(hidden by the host)';

function startTelephone(lobby) {
    clearTurnTimers(lobby);
    Object.assign(lobby, {
        gameActive: true, artists: [], picker: null, pen: null, penQueue: null, currentTopic: null, answer: null, currentHint: '',
        drawingData: [], undoneActions: [], guesses: [], titleRound: null, impostorRound: null, lastTurnEnd: null, show: null
    });
    lobby.players.forEach(player => {
        player.hasGuessed = false;
        player.scoreBefore = 0;
    });
    lobby.telephone = new Telephone(shuffle(connectedPlayers(lobby)), () => pickWords(lobby, 1)[0], sheetLimit(lobby.drawTime));
    startStep(lobby);
}

function startStep(lobby) {
    clearTurnTimers(lobby);
    lobby.gameState = 'passing';
    const seconds = lobby.telephone.kind === 'draw' ? lobby.drawTime : PASS_WRITE_SECONDS;
    lobby.phaseDeadline = Date.now() + seconds * 1000;
    // The clients hand in what they have when their clock reaches zero
    lobby.turnTimer = setTimeout(() => closeStep(lobby), seconds * 1000 + PEN_GRACE_MS);
    for (const player of lobby.players.values()) io.to(player.id).emit('passTask', passTaskFor(lobby, player));
}

// Someone who dropped may be back in a moment, so they count until they have been away for a while
const waitingForPasses = lobby => [...lobby.players.values()].filter(player => !player.isAway && lobby.telephone.isWaitingFor(player)).length;

function passTaskFor(lobby, player) {
    const { telephone } = lobby;
    const status = {
        step: telephone.step,
        steps: telephone.steps,
        secondsLeft: phaseTimeRemaining(lobby),
        waitingFor: waitingForPasses(lobby),
        players: publicPlayers(lobby)
    };
    if (!telephone.isPlaying(player)) return { ...status, kind: 'watch' };
    const { prompt, sheet, ...task } = telephone.taskOf(player);
    return {
        ...status,
        ...task,
        prompt: prompt && { type: prompt.type, text: prompt.text, data: prompt.type === 'drawing' ? drawingOf(prompt) : undefined },
        sheet: sheet && sheet.drawingData,
        maxActions: sheet ? sheet.maxActions : undefined
    };
}

// The packed drawing; of a sheet that was left blank, or has gone from the album, an empty one
const drawingOf = entry => (entry.drawing ? entry.drawing.data : '[]');

// After someone handed something in, took it back, or left
function updatePassing(lobby) {
    if (lobby.gameState !== 'passing') return;
    const waitingFor = waitingForPasses(lobby);
    if (waitingFor === 0 && connectedPlayers(lobby).some(player => lobby.telephone.isPlaying(player))) closeStep(lobby);
    else io.to(lobby.id).emit('passProgress', { waitingFor, players: publicPlayers(lobby) });
}

// Adds what everyone made in this step to the chains, and drawings to the gallery
function keepWork({ telephone, album }) {
    telephone.closeStep((actions, player, word) => album.add(actions, {
        word, isMashup: false, artists: [player], solved: true, wrongGuesses: 0, ranOut: false, bestFake: null, impostor: null, tomatoes: 0, roses: 0
    }));
}

function closeStep(lobby) {
    keepWork(lobby);
    if (lobby.telephone.isOver) startShow(lobby);
    else startStep(lobby);
}

function startShow(lobby) {
    lobby.gameState = 'showing';
    lobby.show = { chain: 0, shown: 0 };
    io.to(lobby.id).emit('passShow', showFor(lobby));
    showNext(lobby);
}

// The next entry of the chain, or the first of the next one
function showNext(lobby) {
    clearTurnTimers(lobby);
    const { show, telephone: { chains } } = lobby;
    if (show.shown === chains[show.chain].entries.length) {
        if (show.chain === chains.length - 1) {
            endTelephone(lobby);
            return;
        }
        show.chain++;
        show.shown = 0;
    }
    const { entries } = chains[show.chain];
    const entry = entries[show.shown++];
    const isChainOver = show.shown === entries.length;
    const seconds = (entry.type === 'drawing' ? SHOW_DRAWING_SECONDS : SHOW_TEXT_SECONDS) + (isChainOver ? SHOW_PAUSE_SECONDS : 0);
    lobby.turnTimer = setTimeout(() => showNext(lobby), seconds * 1000);
    io.to(lobby.id).emit('passEntry', { ...showStatus(lobby), entry: publicEntry(entry) });
}

const publicEntry = entry => ({
    type: entry.type,
    text: entry.text,
    data: entry.type === 'drawing' ? drawingOf(entry) : undefined,
    by: entry.by && { id: entry.by.id, name: entry.by.name, avatar: entry.by.avatar }
});

function showStatus(lobby) {
    const { show, telephone: { chains } } = lobby;
    const { starter, entries } = chains[show.chain];
    return {
        chain: show.chain,
        chains: chains.length,
        starter: starter.name,
        shown: show.shown,
        isChainOver: show.shown === entries.length,
        isLastChain: show.chain === chains.length - 1
    };
}

// For someone who joins in the middle of it
const showFor = lobby => ({
    ...showStatus(lobby),
    entries: lobby.telephone.chains[lobby.show.chain].entries.slice(0, lobby.show.shown).map(publicEntry),
    players: publicPlayers(lobby)
});

function endTelephone(lobby) {
    const { telephone, album } = lobby;
    if (lobby.gameState === 'passing' && telephone.kind === 'draw') keepWork(lobby); // Ended in the middle of it
    // In the gallery: chain by chain, with what the next player made of it
    const inOrder = telephone.chains.flatMap(({ entries }) => entries.map((entry, i) => {
        if (!entry.drawing) return null;
        entry.drawing.word = entries[i - 1].text;
        entry.drawing.became = entries[i + 1] ? entries[i + 1].text : null;
        return entry.drawing;
    }));
    album.drawings.sort((a, b) => inOrder.indexOf(a) - inOrder.indexOf(b));
    lobby.telephone = null;
    lobby.show = null;
    lobby.gameState = 'finished';
    lobby.lastTurnEnd = { topic: null, sketcherName: '', guesses: [], ...roundProgress(lobby), replayData: [] };
    publishTurnEnd(lobby, true);
}

// Sabotage. A correct guess earns a card for the rest of the turn. Effects are only ever shown:
// nothing here touches the drawing.
function clearSabotage(lobby) {
    lobby.sabotageActive = null;
    lobby.sabotageReadyAt = 0;
    lobby.players.forEach(player => {
        player.sabotageCard = null;
    });
}

const canSabotage = lobby => lobby.gameState === 'drawing' && lobby.sabotage && applies(lobby, 'sabotage') &&
    drawTimeRemaining(lobby) > SABOTAGE_FREE_SECONDS;

// A turn is over once nobody is left to guess, so while it lasts every card has a victim
function giveSabotageCard(lobby, player) {
    if (!canSabotage(lobby)) return;
    // Another colour changes nothing in One Colour, nor does a shaking canvas under a blindfold
    const useless = hasRule(lobby, 'onecolor') ? 'swap' : hasRule(lobby, 'blindfold') ? 'wobble' : null;
    player.sabotageCard = randomItem(SABOTAGE_CARDS.filter(card => card !== useless));
    sendSabotageCard(lobby, player);
}

const sabotageWait = lobby => Math.max(0, lobby.sabotageReadyAt - Date.now());

function sendSabotageCard(lobby, player) {
    io.to(player.id).emit('sabotageCard', { card: player.sabotageCard, readyInMs: sabotageWait(lobby) });
}

function playSabotageCard(lobby, player) {
    if (!player.sabotageCard || !player.hasGuessed || !canSabotage(lobby)) return;
    if (sabotageWait(lobby) > 0) {
        sendSabotageCard(lobby, player); // Someone else was first: the card stays
        return;
    }
    const kind = player.sabotageCard;
    // Whoever has the pen, or is about to
    const { holder, from, isChanging } = lobby.pen;
    const target = isChanging ? nextWithPen(lobby) : holder;
    const lastColor = target === holder && lobby.drawingData.length > from ? lobby.drawingData[lobby.drawingData.length - 1].color : target.lastColor;
    player.sabotageCard = null;
    lobby.sabotageActive = {
        kind,
        playerName: player.name,
        artistName: target.name,
        color: kind === 'swap' ? randomItem(SWAP_COLORS.filter(color => color !== String(lastColor).toUpperCase())) : null,
        endsAt: Date.now() + SABOTAGE_MS[kind]
    };
    lobby.sabotageReadyAt = lobby.sabotageActive.endsAt + SABOTAGE_COOLDOWN_SECONDS * 1000;
    io.to(lobby.id).emit('sabotage', { ...sabotageStatus(lobby), playerId: player.id, targetId: target.id });
}

// The effect under way, if any, and the time until the next one
function sabotageStatus(lobby) {
    const active = lobby.sabotageActive;
    const lastsMs = active ? Math.max(0, active.endsAt - Date.now()) : 0;
    return {
        kind: lastsMs > 0 ? active.kind : null,
        color: lastsMs > 0 ? active.color : null,
        playerName: lastsMs > 0 ? active.playerName : null,
        artistName: lastsMs > 0 ? active.artistName : null,
        lastsMs,
        readyInMs: sabotageWait(lobby)
    };
}

// Gallery and awards, once the game is over
function clearGallery(lobby) {
    clearTimeout(lobby.voteTimer);
    lobby.galleryPhase = null;
    lobby.album.clear();
    lobby.votes.clear();
    lobby.awards = [];
    lobby.fastestGuesses = [];
    lobby.nearMisses.clear();
    lobby.wrongGuesses.clear();
    lobby.bluffs.clear();
    lobby.truths.clear();
    lobby.gullible.clear();
    lobby.escapes.clear();
    lobby.catches.clear();
    lobby.blames.clear();
}

// Nobody votes for themselves. What everyone drew together belongs to nobody
const isOwnDrawing = ({ artists }, player) => artists.length <= 2 && artists.includes(player);

// Players with something to vote for who haven't. Someone who dropped may be back in a moment, so
// they count until they have been away for a while.
function waitingToVote(lobby) {
    return Array.from(lobby.players.values())
        .filter(player => !player.isAway && !lobby.votes.has(player) && lobby.album.drawings.some(drawing => !isOwnDrawing(drawing, player)));
}

function openGallery(lobby) {
    lobby.votes.clear();
    lobby.galleryPhase = 'voting';
    if (waitingToVote(lobby).length === 0) {
        lobby.galleryPhase = 'awards';
        lobby.awards = chooseAwards(lobby);
    } else {
        lobby.voteDeadline = Date.now() + VOTE_SECONDS * 1000;
        lobby.voteTimer = setTimeout(() => finishVoting(lobby), VOTE_SECONDS * 1000);
    }
    connectedPlayers(lobby).forEach(player => sendGallery(lobby, player));
}

// Everything but the drawings themselves: those are sent one at a time, when asked for
function sendGallery(lobby, player) {
    io.to(player.id).emit('gallery', {
        phase: lobby.galleryPhase,
        secondsLeft: Math.max(0, (lobby.voteDeadline - Date.now()) / 1000),
        waitingFor: waitingToVote(lobby).length,
        vote: lobby.votes.get(player) || null,
        drawings: lobby.album.drawings.map(({ id, word, isMashup, artists, bestFake, impostor, became }) => ({
            id, word, isMashup, became: became || null, bestFake: publicFake(bestFake), impostor: publicOutcome(impostor), artist: artistNames(artists), isMine: isOwnDrawing({ artists }, player),
            artists: artists.map(artist => ({ name: artist.name, avatar: artist.avatar, isMe: artist === player }))
        })),
        ...awardsPayload(lobby)
    });
}

function voteCounts(lobby) {
    const counts = {};
    for (const id of lobby.votes.values()) counts[id] = (counts[id] || 0) + 1;
    return counts;
}

// Votes stay secret until everyone's are in
function awardsPayload(lobby) {
    return lobby.galleryPhase === 'awards' ? { awards: lobby.awards, votes: voteCounts(lobby) } : { awards: [], votes: {} };
}

function finishVoting(lobby) {
    clearTimeout(lobby.voteTimer);
    lobby.galleryPhase = 'awards';
    lobby.awards = chooseAwards(lobby);
    io.to(lobby.id).emit('galleryAwards', awardsPayload(lobby));
}

// After a vote or a departure
function updateVoting(lobby) {
    if (lobby.galleryPhase !== 'voting') return;
    const waitingFor = waitingToVote(lobby).length;
    if (waitingFor === 0) finishVoting(lobby);
    else io.to(lobby.id).emit('galleryVoting', { waitingFor });
}

// The entries with the highest score; none if nobody scored
function topScorers(entries, scoreOf) {
    const top = Math.max(0, ...entries.map(scoreOf));
    return top > 0 ? entries.filter(entry => scoreOf(entry) === top) : [];
}

function chooseAwards(lobby) {
    const { drawings } = lobby.album;
    const counts = voteCounts(lobby);
    const award = (id, winners) => ({
        id,
        winners: winners.slice(0, MAX_TIED_WINNERS).map(({ player, players = [player], ...details }) => ({
            name: artistNames(players), faces: players.slice(0, 4).map(({ name, avatar }) => ({ name, avatar })), playerId: players[0].id, ...details
        })),
        more: Math.max(0, winners.length - MAX_TIED_WINNERS)
    });
    const ofDrawing = drawing => ({ players: drawing.artists, drawingId: drawing.id, word: drawing.word });
    
    // A turn cut short is no failure, unless someone had a go
    const unsolved = drawings.filter(drawing => !drawing.solved && (drawing.ranOut || drawing.wrongGuesses > 0));
    const wrongGuesses = Array.from(lobby.wrongGuesses, ([player, best]) => ({ player, ...best }));
    const most = counts => topScorers(Array.from(counts, ([player, count]) => ({ player, count })), entry => entry.count);
    const crowdFavorites = item => topScorers(drawings.filter(drawing => drawing[item] >= MIN_CROWD_THROWS), drawing => drawing[item])
        .map(drawing => ({ ...ofDrawing(drawing), count: drawing[item] }));
    // Those that rely on guessing, on made-up titles or on an impostor have no winners in the other modes
    return [
        award('picasso', topScorers(drawings, d => counts[d.id] || 0).map(d => ({ ...ofDrawing(d), votes: counts[d.id] }))),
        award('pelted', crowdFavorites('tomatoes')),
        award('roses', crowdFavorites('roses')),
        award('speed', lobby.fastestGuesses),
        award('close', most(lobby.nearMisses)),
        award('nobody', topScorers(unsolved, d => d.wrongGuesses + 1).map(ofDrawing)),
        award('wrong', topScorers(wrongGuesses, entry => entry.score).slice(0, 1).map(({ score, ...entry }) => entry)),
        award('bluffer', most(lobby.bluffs)),
        award('detector', most(lobby.truths)),
        award('gullible', most(lobby.gullible)),
        award('escape', most(lobby.escapes)),
        award('sleuth', most(lobby.catches)),
        award('blamed', most(lobby.blames))
    ].filter(({ winners }) => winners.length > 0);
}

function noteCorrectGuess(lobby, player, timeTaken) {
    const [fastest] = lobby.fastestGuesses;
    if (fastest && (fastest.timeTaken < timeTaken || (fastest.timeTaken === timeTaken && fastest.player === player))) return;
    if (fastest && fastest.timeTaken > timeTaken) lobby.fastestGuesses = [];
    lobby.fastestGuesses.push({ player, timeTaken, word: lobby.currentTopic });
}

function noteNearMiss(lobby, player, guess) {
    lobby.wrongGuessCount++;
    const key = `${player.rejoinToken} ${normalizeAnswer(guess)}`;
    if (lobby.nearMissesSeen.has(key)) return;
    lobby.nearMissesSeen.add(key);
    lobby.nearMisses.set(player, (lobby.nearMisses.get(player) || 0) + 1);
}

function noteWrongGuess(lobby, player, guess) {
    lobby.wrongGuessCount++;
    const score = funniness(guess);
    const best = lobby.wrongGuesses.get(player);
    if (score > (best ? best.score : 0)) lobby.wrongGuesses.set(player, { guess, word: lobby.currentTopic, score });
}

// Words that give away that a "guess" is really chat
const CHATTER = new Set(`hi hello hey yo lol lmao rofl haha idk wtf omg bruh bro brb afk gg pls please yes yeah no nope ok okay what why
    how who where when help hurry wait nice good bad great cool draw drawing guess guessing word hint letter letters this that these
    it its is are was am i im me my you your youre u he she they we us can cant dont do does did not know time come go going`.split(/\s+/));
const KNOWN_TOPICS = new Set(Object.values(wordPacks).flatMap(Object.values).flat().map(normalizeAnswer));

// How funny a wrong guess is likely to look next to the word: longer and more specific is funnier.
// 0 for chat, links and keyboard mashing.
function funniness(guess) {
    const words = guessWords(guess);
    const letters = words.join('');
    if (letters.length < 3 || guess.length > 60 || !/\p{L}/u.test(letters)) return 0;
    if (words.some(word => CHATTER.has(word)) || /[/@\\]|\w\.\w/.test(guess)) return 0;
    if (/(.)\1{3}/u.test(letters) || /[bcdfghjklmnpqrstvwxz]{6}/.test(letters)) return 0;
    if (/^[a-z]+$/.test(letters) && !/[aeiouy]/.test(letters)) return 0;
    return Math.min(words.length, 4) * 3 + Math.min(letters.length, 20) / 4 + (KNOWN_TOPICS.has(normalizeAnswer(guess)) ? 3 : 0);
}

// End the whole game now, whether a turn is running or we are between turns
function endGame(lobby) {
    if (isTurnActive(lobby)) {
        endTurn(lobby, true);
        return;
    }
    if (!lobby.gameActive) return;
    clearTurnTimers(lobby);
    lobby.lastTurnEnd = lobby.lastTurnEnd || {
        topic: null,
        sketcherName: '',
        guesses: [],
        ...roundProgress(lobby),
        replayData: []
    };
    publishTurnEnd(lobby, true);
}

// After a correct guess or a departure: end the turn once every guesser has the word, or hurry the last
// few along. Someone who dropped counts until they have had the time to come back from a refresh.
function updateGuessing(lobby) {
    if (lobby.gameState !== 'drawing') return;
    const guessers = expectedPlayers(lobby).filter(p => !isArtist(lobby, p));
    const done = guessers.filter(p => p.hasGuessed).length;
    if (done === 0) return;
    if (done === guessers.length) endTurn(lobby);
    else if (done >= guessers.length * HURRY_SHARE && drawTimeRemaining(lobby) > HURRY_SECONDS) hurryUp(lobby);
}

function hurryUp(lobby) {
    clearTimeout(lobby.turnTimer);
    lobby.turnEndsAt = Date.now() + HURRY_SECONDS * 1000;
    lobby.turnTimer = setTimeout(() => finishDrawing(lobby), HURRY_SECONDS * 1000);
    io.to(lobby.id).emit('hurryUp', { timeRemaining: HURRY_SECONDS });
}

// An artist who was gone before the drawing began may try again after everyone else, if they come
// back in time
function postponeTurn(lobby, player) {
    player.skippedTurns++;
    player.turnOrder += lobby.players.size + 1;
    if (player.skippedTurns >= MAX_SKIPPED_TURNS) player.hasDrawn = true;
}

// Fault tolerance: Every artist is gone and nothing was drawn
function skipTurn(lobby, reason = `${joinNames(lobby.artists)} left before choosing a word`) {
    const { artists } = lobby;
    clearTurnTimers(lobby);
    payNailers(lobby);
    lobby.titleRound = null;
    lobby.gameState = 'finished';
    lobby.turnInRound--;
    artists.forEach(player => postponeTurn(lobby, player));
    
    // A dropped player gets the break to come back; one who left for good does not hold up the end
    if (!artists.some(player => lobby.players.has(player.id)) && whatIsNext(lobby) === 'end') {
        endGame(lobby);
        return;
    }
    io.to(lobby.id).emit('roundSkipped', {
        reason,
        ...roundProgress(lobby)
    });
    updateNextTurnTimer(lobby);
}

// For the host's screen; null while a word on the list may be one they have to find. Whoever typed
// them in knows them anyway.
const mayListWords = (lobby, player) => !lobby.gameActive || lobby.customWords.length === 0 || lobby.customWordsBy === player;
const customWordsFor = (lobby, player) => (mayListWords(lobby, player) ? lobby.customWords : null);

function setHost(lobby, player) {
    lobby.hostId = player.id;
    io.to(player.id).emit('becameHost', { customWords: customWordsFor(lobby, player) });
    io.to(lobby.id).emit('hostChanged', {
        newHostId: player.id,
        newHostName: player.name
    });
}

// Hand the host role to the earliest-joined connected player, if there is one
function transferHost(lobby) {
    const newHost = connectedPlayers(lobby).find(p => p.id !== lobby.hostId);
    if (newHost) setHost(lobby, newHost);
}

// Those who dropped a moment ago count: they may be back
const hasEnoughPlayers = lobby => [...lobby.players.values()].filter(p => !p.isAway).length >= modeOf(lobby).minToContinue;

// Keep the game moving after a player disconnected or was removed
function settleAfterDeparture(lobby, player) {
    const hasImpostorLeft = isImpostor(lobby, player) && !isStillIn(lobby, player) && isTurnActive(lobby) && lobby.gameState !== 'unmasked';
    const wasCaught = hasImpostorLeft && lobby.gameState === 'lastguess';
    if (wasCaught) unmask(lobby, true);
    else if (hasImpostorLeft) lobby.impostorRound.hasLeft = true;
    if (!hasEnoughPlayers(lobby)) {
        endGame(lobby);
    } else if (hasImpostorLeft && !wasCaught) {
        loseImpostor(lobby);
    } else if (isArtist(lobby, player)) {
        handleArtistGone(lobby, player);
    } else {
        updateGuessing(lobby);
    }
    updateNextTurnTimer(lobby);
    dropSuspect(lobby, player);
    updateTitlePhase(lobby);
    updatePassing(lobby);
    updateAccusing(lobby);
    updateVoting(lobby);
}

// A lobby goes once nobody is there or likely to be back
function closeIfDeserted(lobby) {
    if ([...lobby.players.values()].some(player => !player.isAway)) return false;
    clearTurnTimers(lobby);
    lobbies.delete(lobby.id);
    return true;
}

// Remove a player for good (left, kicked, or did not come back)
function removePlayer(lobby, playerId, event = 'playerLeft') {
    const player = lobby.players.get(playerId);
    if (!player) return;
    
    clearTimeout(lobby.disconnectionTimeouts.get(playerId));
    clearTimeout(player.returnTimer);
    lobby.disconnectionTimeouts.delete(playerId);
    lobby.players.delete(playerId);
    if (player.clientId && event === 'playerLeft' && lobby.gameState !== 'waiting') {
        lobby.leavers.set(player.clientId, { player, turn: lobby.turnCount, round: lobby.currentRound });
    }
    lobby.lastGuessTime.delete(playerId);
    if (lobby.returningHostId === playerId) lobby.returningHostId = null;
    
    const playerSocket = io.sockets.sockets.get(playerId);
    if (playerSocket) {
        playerSocket.leave(lobby.id);
        playerSocket.lobbyId = null;
    }
    
    if (closeIfDeserted(lobby)) return;
    
    if (lobby.hostId === playerId) {
        transferHost(lobby);
    }
    if (event === 'playerKicked') {
        if (player.clientId) lobby.kicked.set(player.clientId, Date.now() + KICK_BAN_MS);
        lobby.wrongGuesses.delete(player); // Perhaps the very reason
        hideTitlesOf(lobby, player);
    }
    io.to(lobby.id).emit(event, {
        playerName: player.name,
        players: publicPlayers(lobby),
        progress: roundProgress(lobby)
    });
    settleAfterDeparture(lobby, player);
}

// Fault tolerance: Give a dropped player time to reconnect before removing them
function handlePlayerDisconnection(lobby, player) {
    player.disconnected = true;
    
    const wasHost = lobby.hostId === player.id;
    if (wasHost) {
        lobby.returningHostId = lobby.returningHostId || player.id;
        transferHost(lobby);
    }
    
    io.to(lobby.id).emit('playerDisconnected', {
        playerId: player.id,
        playerName: player.name,
        players: publicPlayers(lobby),
        progress: roundProgress(lobby),
        wasHost: wasHost,
        wasSketcher: isArtist(lobby, player)
    });
    
    lobby.disconnectionTimeouts.set(player.id, setTimeout(() => handleLongAbsence(lobby, player), AWAY_SECONDS * 1000));
    player.returnTimer = setTimeout(() => handleMissing(lobby, player), ARTIST_RETURN_SECONDS * 1000);
    
    settleAfterDeparture(lobby, player);
}

// It was no refresh: the turn goes on without them
function handleMissing(lobby, player) {
    if (lobbies.get(lobby.id) !== lobby) return;
    player.isMissing = true;
    if (isImpostor(lobby, player) && lobby.gameState === 'drawing' && !lobby.tookPart.has(player)) loseImpostor(lobby);
    goOnWithout(lobby);
}

function goOnWithout(lobby) {
    updateGuessing(lobby);
    updateTitlePhase(lobby);
    updateAccusing(lobby);
}

// Nothing waits for them from now on. During a game, and while its gallery is open, their seat and
// their score are still there when they return.
function handleLongAbsence(lobby, player) {
    if (lobby.gameState === 'waiting') {
        removePlayer(lobby, player.id);
        return;
    }
    lobby.disconnectionTimeouts.delete(player.id);
    player.isAway = true;
    if (lobby.returningHostId === player.id) lobby.returningHostId = null;
    if (closeIfDeserted(lobby)) return;
    if (!hasEnoughPlayers(lobby)) endGame(lobby);
    goOnWithout(lobby);
    updatePassing(lobby);
    updateVoting(lobby);
}

// The game is over and done with: give up the seats of those who never came back
function clearAbandonedSeats(lobby) {
    [...lobby.players.values()].filter(player => player.isAway).forEach(player => removePlayer(lobby, player.id));
}

// Return a clean copy of a line, shape, fill or clear, or null if it is malformed
function sanitizeDrawAction(data) {
    if (!data || typeof data !== 'object') return null;
    if (data.type === 'clear') {
        return Number.isSafeInteger(data.strokeId) ? { type: 'clear', strokeId: data.strokeId } : { type: 'clear' };
    }
    if (typeof data.color !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(data.color)) return null;
    
    const action = { type: data.type, color: data.color };
    // Segments of one stroke share a strokeId, so undo removes the whole stroke everywhere
    if (Number.isSafeInteger(data.strokeId)) action.strokeId = data.strokeId;
    
    if (data.type === 'fill') {
        if (!Number.isFinite(data.x) || !Number.isFinite(data.y)) return null;
        if (data.x < 0 || data.x >= 800 || data.y < 0 || data.y >= 600) return null;
        action.x = data.x;
        action.y = data.y;
        return action;
    }
    
    if (data.type === 'shape') {
        if (!SHAPE_TYPES.includes(data.shapeType)) return null;
        action.shapeType = data.shapeType;
    } else if (data.type !== 'line') {
        return null;
    }
    
    for (const key of ['x1', 'y1', 'x2', 'y2']) {
        if (!Number.isFinite(data[key]) || Math.abs(data[key]) > MAX_COORDINATE) return null;
        action[key] = data[key];
    }
    if (!Number.isFinite(data.size) || data.size < 1 || data.size > 50) return null;
    action.size = data.size;
    
    const opacity = data.opacity === undefined ? 1 : data.opacity;
    if (!Number.isFinite(opacity) || opacity <= 0 || opacity > 1) return null;
    action.opacity = opacity;
    return action;
}

// Remove the last stroke, shape, fill or clear and return its actions. The first ones, up to from,
// always stay.
function undoLastAction(drawingData, from) {
    if (drawingData.length <= from) return [];
    const last = drawingData.pop();
    const undone = [last];
    while (last.strokeId !== undefined && drawingData.length > from &&
           drawingData[drawingData.length - 1].strokeId === last.strokeId) {
        undone.push(drawingData.pop());
    }
    return undone.reverse();
}

// Empty if there is nothing to see
function parsePlayerName(name) {
    if (typeof name !== 'string') return '';
    const clean = name.substring(0, 200).normalize('NFC')
        .replace(/[\p{Cc}\s]+/gu, ' ')
        .replace(/[\u115F\u1160\u2800\u3164\uFFA0]/g, '') // Letters and symbols that are blank
        // Everything else that is invisible or turns the text around, but not what joins two emoji
        .replace(/(?<![\p{Extended_Pictographic}\p{Emoji_Modifier}\uFE0F])\u200D|\u200D(?!\p{Extended_Pictographic})|(?!\u200D)\p{C}/gu, '')
        .replace(/(\p{M}{2})\p{M}+/gu, '$1')
        .trim();
    return /[\p{L}\p{N}\p{P}\p{S}]/u.test(clean) ? cutText(clean, MAX_NAME_LENGTH).trim() : '';
}

io.on('connection', (socket) => {
    console.log('New client connected:', socket.id);
    
    // Register a handler that always receives an object, whatever the client sent
    const on = (event, handler) => {
        socket.on(event, (data) => handler(data && typeof data === 'object' ? data : {}));
    };
    
    // The sender's lobby if they are its host; otherwise reports the error and returns null
    const hostedLobby = (action) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby) return null;
        if (lobby.hostId !== socket.id) {
            socket.emit('error', { message: `Only the host can ${action}` });
            return null;
        }
        return lobby;
    };
    
    // The sender's lobby if drawing is under way and they have the pen
    const sketchingLobby = () => {
        const lobby = lobbies.get(socket.lobbyId);
        return lobby && hasPen(lobby, lobby.players.get(socket.id)) ? lobby : null;
    };
    
    // What this player may draw on now, and send() to pass it on to those who are watching. null if
    // there is nothing. Actions before "from" are not theirs to undo.
    const openSheet = () => {
        const lobby = lobbies.get(socket.lobbyId);
        const player = lobby && lobby.players.get(socket.id);
        if (!player) return null;
        if (lobby.telephone) {
            const sheet = lobby.telephone.openSheet(player);
            return sheet && { ...sheet, lobby, send: () => {} };
        }
        if (!hasPen(lobby, player)) return null;
        const { drawingData, undoneActions, pen } = lobby;
        return { lobby, drawingData, undoneActions, from: pen.from, maxActions: MAX_DRAWING_ACTIONS, send: (...message) => socket.broadcast.to(lobby.id).emit(...message) };
    };
    
    const leaveCurrentLobby = () => {
        const lobby = lobbies.get(socket.lobbyId);
        if (lobby) removePlayer(lobby, socket.id);
    };
    
    on('createLobby', (data) => {
        const playerName = parsePlayerName(data.playerName);
        if (!playerName) {
            socket.emit('error', { message: 'Player name cannot be empty' });
            return;
        }
        leaveCurrentLobby();
        
        let lobbyId;
        do {
            lobbyId = Math.random().toString(36).substring(2, 8).toUpperCase();
        } while (lobbyId.length !== 6 || lobbies.has(lobbyId));
        
        const lobby = createLobby(lobbyId, socket.id);
        const player = addPlayer(lobby, socket, playerName, data);
        
        socket.emit('lobbyCreated', {
            lobbyId: lobbyId,
            rejoinToken: player.rejoinToken,
            modes: publicModes,
            doodles: lobbyDoodles(lobby),
            players: publicPlayers(lobby)
        });
    });
    
    on('joinLobby', (data) => {
        if (typeof data.lobbyId !== 'string' || !/^[A-Z0-9]{6}$/.test(data.lobbyId)) {
            socket.emit('error', { message: 'Lobby codes are 6 letters and numbers' });
            return;
        }
        const playerName = parsePlayerName(data.playerName);
        if (!playerName) {
            socket.emit('error', { message: 'Player name cannot be empty' });
            return;
        }
        
        const lobby = lobbies.get(data.lobbyId);
        if (!lobby) {
            socket.emit('error', { message: 'No lobby with that code. Check it with your host' });
            return;
        }
        if (socket.lobbyId === lobby.id) return; // Double click
        if (isKicked(lobby, data.clientId)) {
            socket.emit('error', { message: 'The host removed you from that lobby. Try again in a few minutes' });
            return;
        }
        leaveCurrentLobby();
        
        // They closed the tab, perhaps, and their seat is still there
        const clientId = parseClientId(data.clientId);
        const seat = clientId && [...lobby.players.values()]
            .find(p => p.disconnected && p.clientId === clientId && p.requestedName === playerName);
        if (seat) takeSeatAgain(lobby, seat);
        else joinAsNewPlayer(lobby, addPlayer(lobby, socket, playerName, data));
    });
    
    on('startGame', (data) => {
        const lobby = hostedLobby('start the game');
        if (!lobby || isTurnActive(lobby)) return;
        
        if (!lobby.gameActive) applyGameSettings(lobby, data);
        const minPlayers = modeOf(lobby)[lobby.gameActive ? 'minToContinue' : 'minPlayers'];
        if (connectedPlayers(lobby).length < minPlayers) {
            socket.emit('error', { message: `Need at least ${minPlayers} players to start` });
            return;
        }
        
        // First turn of a new game
        if (!lobby.gameActive) {
            clearGallery(lobby);
            clearAbandonedSeats(lobby);
            lobby.leavers.clear();
            lobby.currentRound = 0;
            lobby.chaos = null;
            lobby.players.forEach(player => {
                player.score = 0;
                Object.assign(player, freshPairingStats());
            });
            startRound(lobby);
        }
        
        if (modeOf(lobby).telephone) startTelephone(lobby);
        else advanceGame(lobby);
    });
    
    // Cuts the break after a turn short. Unlike startGame it never starts a new game, so a second click
    // is harmless.
    on('nextTurn', () => {
        const lobby = hostedLobby('start the next turn');
        if (!lobby || !lobby.gameActive || lobby.gameState !== 'finished') return;
        const { minToContinue } = modeOf(lobby);
        if (connectedPlayers(lobby).length < minToContinue) {
            socket.emit('error', { message: `Need at least ${minToContinue} players to go on` });
            return;
        }
        advanceGame(lobby);
    });
    
    on('selectTopic', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby || lobby.gameState !== 'choosing' || lobby.picker !== lobby.players.get(socket.id)) return;
        
        // Validate topic is one of the provided choices
        if (!lobby.topicChoices.includes(data.topic)) {
            socket.emit('error', { message: 'Invalid topic selection' });
            return;
        }
        
        beginDrawing(lobby, data.topic);
    });
    
    on('endGame', () => {
        const lobby = hostedLobby('end the game');
        if (lobby) endGame(lobby);
    });
    
    // Pause or resume the countdown to the next turn
    on('pauseNextTurn', (data) => {
        const lobby = hostedLobby('pause the game');
        if (!lobby || !lobby.gameActive || lobby.gameState !== 'finished') return;
        lobby.nextTurnPaused = Boolean(data.paused);
        updateNextTurnTimer(lobby);
    });
    
    // Return all players to lobby after game ends
    on('returnToLobby', () => {
        const lobby = hostedLobby('return to lobby');
        if (!lobby) return;
        
        clearTurnTimers(lobby);
        lobby.gameState = 'waiting';
        lobby.gameActive = false;
        lobby.currentTopic = null;
        lobby.answer = null;
        lobby.currentHint = '';
        lobby.drawingData = [];
        lobby.undoneActions = [];
        lobby.titleRound = null;
        lobby.impostorRound = null;
        lobby.telephone = null;
        lobby.show = null;
        lobby.penQueue = null;
        lobby.lastTurnEnd = null;
        clearSabotage(lobby);
        clearGallery(lobby);
        lobby.leavers.clear();
        
        io.to(lobby.id).emit('returnedToLobby');
        clearAbandonedSeats(lobby);
        socket.emit('customWords', { words: lobby.customWords }); // A new host may not have seen them yet
    });
    
    on('draw', (data) => {
        const sheet = openSheet();
        if (!sheet) return;
        
        const { lobby, drawingData, undoneActions, from, maxActions, send } = sheet;
        if (data.type === 'undo') {
            const undone = undoLastAction(drawingData, from);
            if (undone.length === 0) return;
            undoneActions.push(undone);
            send('drawing', { type: 'undo' });
        } else if (data.type === 'clear' && modeOf(lobby).artists > 1) {
            // Only what was drawn since the pen changed hands. Redo brings it back in one go.
            if (drawingData.length <= from) return;
            undoneActions.push(drawingData.splice(from));
            send('drawing', { type: 'undo', to: from });
        } else if (data.type === 'redo') {
            const redone = undoneActions.pop();
            if (!redone) return;
            for (const action of redone) drawingData.push(action);
            // Sent as ordinary actions, so players who missed the undo stay in step
            send('drawingBatch', { strokes: redone });
        } else {
            const clean = sanitizeDrawAction(data);
            const action = clean && withinRules(lobby, clean);
            if (!action) return;
            if (drawingData.length >= maxActions) {
                if (action.type !== 'clear') return;
                // The sheet is full: Clear makes room, instead of keeping everything for undo
                drawingData.length = 0;
                send('drawing', { type: 'undo', to: 0 });
            }
            drawingData.push(action);
            undoneActions.length = 0;
            send('drawing', action);
        }
    });
    
    // Performance: Handle batched stroke data
    on('drawBatch', (data) => {
        const sheet = openSheet();
        if (!sheet || !Array.isArray(data.strokes)) return;
        
        const { lobby, drawingData, undoneActions, maxActions, send } = sheet;
        const strokes = data.strokes
            .map(sanitizeDrawAction)
            .filter(action => action && action.type === 'line')
            .map(action => withinRules(lobby, action))
            .slice(0, maxActions - drawingData.length);
        if (strokes.length === 0) return;
        
        for (const stroke of strokes) drawingData.push(stroke);
        undoneActions.length = 0;
        send('drawingBatch', { strokes: strokes });
    });
    
    // The stroke under way when the pen was called back is finished, and all of it is here
    on('penDown', (data) => {
        const lobby = sketchingLobby();
        if (lobby && lobby.pen.isChanging && data.stint === lobby.pen.stint) swapPen(lobby);
    });
    
    // Performance: Round-trip measurement via acknowledgement
    socket.on('latency', (ack) => {
        if (typeof ack === 'function') ack();
    });
    
    // Fault tolerance: Request timer resync from server
    on('requestTimerResync', () => {
        const lobby = lobbies.get(socket.lobbyId);
        const isPhase = lobby && (isTitlePhase(lobby) || isImpostorPhase(lobby) || lobby.gameState === 'passing');
        if (!lobby || (lobby.gameState !== 'drawing' && !isPhase)) return;
        socket.emit('timerResync', { timeRemaining: isPhase ? phaseTimeRemaining(lobby) : drawTimeRemaining(lobby) });
    });
    
    // State a rejoining or resyncing player needs. The topic is only included if they know it.
    const gameStateFor = (lobby) => {
        const player = lobby.players.get(socket.id);
        const isSketcher = isArtist(lobby, player);
        const choices = isSketcher && lobby.gameState === 'choosing' && !lobby.impostorRound ? topicChoicesFor(lobby, player) : null;
        return {
            gameState: lobby.gameState,
            ...roundProgress(lobby),
            players: publicPlayers(lobby),
            isSketcher: isSketcher,
            sketcherName: artistNames(lobby.artists),
            hasGuessed: player.hasGuessed,
            choiceTimeRemaining: Math.max(0, (lobby.choiceDeadline - Date.now()) / 1000),
            topicChoices: choices ? choices.topics : null,
            mashups: choices ? choices.mashups : [],
            canPick: choices ? choices.canPick : false,
            partnerName: choices ? choices.partnerName : null,
            pen: penStatus(lobby),
            isMashup: isMashupTurn(lobby),
            currentTopic: knowsWord(lobby, player) || player.hasGuessed || hasNailedIt(lobby, player) ? lobby.currentTopic : null,
            wordHint: lobby.currentHint,
            difficulties: lobby.selectedDifficulties,
            categories: lobby.selectedCategories,
            drawingData: lobby.drawingData,
            drawTimeRemaining: drawTimeRemaining(lobby),
            throwsLeft: canThrowThings(lobby) && !isSketcher ? player.throwsLeft : null,
            sabotage: { card: player.sabotageCard, ...sabotageStatus(lobby) },
            titles: isTitlePhase(lobby) ? titlePhaseFor(lobby, player) : null,
            chaos: publicChaos(lobby),
            role: roleFor(lobby, player),
            impostor: isImpostorPhase(lobby) ? impostorPhaseFor(lobby, player) : null,
            passTask: lobby.gameState === 'passing' ? passTaskFor(lobby, player) : null,
            passShow: lobby.gameState === 'showing' ? showFor(lobby) : null,
            draft: lobby.gameState === 'drawing' && lobby.titleRound && !isSketcher ? draftFor(lobby, player) : null
        };
    };
    
    // Everything someone who just sat down needs, whatever the lobby is doing
    const sendWelcome = (event, lobby, player) => {
        const isHost = lobby.hostId === player.id;
        socket.emit(event, {
            lobbyId: lobby.id,
            rejoinToken: player.rejoinToken,
            modes: publicModes,
            isHost: isHost,
            doodles: lobbyDoodles(lobby),
            avatarReset: player.avatarResetUnseen ? player.avatar : null,
            settings: lobbySettings(lobby),
            customWords: isHost ? customWordsFor(lobby, player) : undefined,
            ...gameStateFor(lobby)
        });
        player.avatarResetUnseen = false;
        if (lobby.gameState === 'finished' && lobby.lastTurnEnd) {
            socket.emit('roundEnded', lobby.lastTurnEnd);
            if (lobby.galleryPhase) sendGallery(lobby, player);
        }
        updateNextTurnTimer(lobby);
    };
    
    // Also in the middle of a game: they can guess, vote and so on at once, and draw this round
    const joinAsNewPlayer = (lobby, player, event = 'lobbyJoined') => {
        const host = lobby.players.get(lobby.hostId);
        handleArtistBack(lobby, player); // They left in the middle of their turn
        sendWelcome(event, lobby, player);
        if (isArtist(lobby, player)) sendPen(lobby);
        if (!host || host.disconnected) setHost(lobby, player); // Everyone else may be gone, the host included
        io.to(lobby.id).emit('playerJoined', {
            playerId: player.id,
            playerName: player.name,
            isBack: player.hasReturned,
            players: publicPlayers(lobby),
            progress: lobby.gameActive ? roundProgress(lobby) : null
        });
        updateTitlePhase(lobby);
        updateAccusing(lobby);
        updatePassing(lobby);
        updateVoting(lobby);
    };
    
    // Fault tolerance: Request full game state resync
    on('requestGameStateResync', () => {
        const lobby = lobbies.get(socket.lobbyId);
        if (lobby) socket.emit('gameStateResync', gameStateFor(lobby));
    });
    
    const handleGuess = (text) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby || lobby.gameState !== 'drawing' || !hasGuessers(lobby)) return;
        
        const player = lobby.players.get(socket.id);
        if (!player || isArtist(lobby, player) || player.hasGuessed || typeof text !== 'string') return;
        
        const guess = text.trim().replace(/\s+/g, ' ').substring(0, 200);
        if (!guess) return;
        
        // Rate limiting - check if guessing too fast
        const now = Date.now();
        const lastGuess = lobby.lastGuessTime.get(socket.id) || 0;
        if (now - lastGuess < lobby.guessRateLimitMs) {
            socket.emit('rateLimited', { 
                message: 'Slow down! Wait a moment before guessing again.',
                waitMs: lobby.guessRateLimitMs - (now - lastGuess),
                guess: guess // Lets the client put the rejected text back in the input
            });
            return;
        }
        lobby.lastGuessTime.set(socket.id, now);
        
        const { answer } = lobby;
        if (isCorrectGuess(guess, answer)) {
            player.hasGuessed = true;
            const timeTaken = now - lobby.turnStartTime;
            const points = Math.round(calculatePoints(lobby.guesses.length, timeTaken) * pointsFactor(lobby));
            player.score += points;
            noteCorrectGuess(lobby, player, timeTaken);
            
            lobby.guesses.push({
                playerId: socket.id,
                playerName: player.name,
                timeTaken: timeTaken,
                points: points
            });
            
            const payload = {
                playerId: socket.id,
                playerName: player.name,
                points: points,
                guessCount: lobby.guesses.length,
                players: publicPlayers(lobby)
            };
            // Reveal the word only to the person who guessed it
            socket.emit('correctGuess', { ...payload, topic: lobby.currentTopic });
            socket.broadcast.to(lobby.id).emit('correctGuess', payload);
            
            updateGuessing(lobby);
            giveSabotageCard(lobby, player);
            return;
        }
        
        // A near miss stays between the server and the guesser: seeing it would help the others
        const isPart = answer.partNames.flat().includes(normalizeAnswer(guess));
        if (!isPart && isGuessTooClose(guess, answer.accepted)) {
            noteNearMiss(lobby, player, guess);
            socket.emit('closeGuess', { guess: guess });
            return;
        }
        const parts = partsIn(guess, answer);
        if (parts === 0 && isGuessTooClose(guess, answer.partNames.flat())) {
            noteNearMiss(lobby, player, guess);
            socket.emit('partialGuess', { guess: guess, isExact: false });
            return;
        }
        
        // Wrong guess: show it in chat. If it spells out the answer, players who are still
        // guessing must not see it.
        const isSpoiler = parts > 0 || containsAnswer(guess, answer.accepted) || hasWholePhrase(guess, answer);
        if (isSpoiler) noteNearMiss(lobby, player, guess);
        else noteWrongGuess(lobby, player, guess);
        for (const [playerId, p] of lobby.players) {
            if (isSpoiler && !p.hasGuessed && p !== player && !isArtist(lobby, p)) continue;
            io.to(playerId).emit('guessAttempt', {
                playerId: socket.id,
                playerName: player.name,
                guess: guess
            });
        }
        
        if (parts === 1) socket.emit('partialGuess', { guess: guess, isExact: true });
        else if (isSpoiler) socket.emit('closeGuess', { guess: guess });
        else if (hasPartOfPhrase(guess, answer)) socket.emit('partialGuess', { guess: guess, isPhrase: true });
    };
    
    on('guess', (data) => handleGuess(data.guess));
    
    // Custom words management
    on('updateCustomWords', (data) => {
        const lobby = hostedLobby('update custom words');
        if (!lobby || !mayListWords(lobby, lobby.players.get(socket.id))) return;
        
        if (!Array.isArray(data.words)) {
            socket.emit('error', { message: 'Invalid words format' });
            return;
        }
        
        // Sanitize, drop duplicates (words that count as the same answer) and limit to 100 words
        const unique = new Map();
        for (const word of data.words) {
            if (typeof word !== 'string') continue;
            const clean = cutText(word.substring(0, 500).trim().replace(/\s+/g, ' '), 50).trim();
            if (clean && !unique.has(normalizeAnswer(clean))) unique.set(normalizeAnswer(clean), clean);
            if (unique.size === 100) break;
        }
        lobby.customWords = Array.from(unique.values());
        lobby.customWordsBy = lobby.players.get(socket.id);
        lobby.useCustomWordsOnly = Boolean(data.useCustomWordsOnly) && lobby.customWords.length >= TOPIC_CHOICE_COUNT;
        
        socket.emit('customWordsUpdated', {
            words: lobby.customWords,
            useCustomWordsOnly: lobby.useCustomWordsOnly
        });
        io.to(lobby.id).emit('settingsChanged', { settings: lobbySettings(lobby) });
    });
    
    // Update game settings (rounds, draw time, hints)
    on('updateGameSettings', (data) => {
        const lobby = hostedLobby('update settings');
        if (!lobby || lobby.gameActive) return; // Fixed once the game is running
        
        applyGameSettings(lobby, data);
        // change: the host's number for this update, so that they can tell an outdated answer
        const change = Number.isSafeInteger(data.change) ? data.change : undefined;
        io.to(lobby.id).emit('settingsChanged', { settings: lobbySettings(lobby), change });
    });
    
    // Update word pack settings
    on('updateWordPacks', (data) => {
        const lobby = hostedLobby('update word packs');
        if (!lobby) return;
        
        if (Array.isArray(data.difficulties)) {
            lobby.selectedDifficulties = DIFFICULTIES.filter(d => data.difficulties.includes(d));
            if (lobby.selectedDifficulties.length === 0) {
                lobby.selectedDifficulties = DEFAULT_DIFFICULTIES;
            }
        }
        
        if (Array.isArray(data.categories)) {
            lobby.selectedCategories = CATEGORIES.filter(c => data.categories.includes(c));
            if (lobby.selectedCategories.length === 0) {
                lobby.selectedCategories = DEFAULT_CATEGORIES;
            }
        }
        
        socket.emit('wordPacksUpdated', {
            difficulties: lobby.selectedDifficulties,
            categories: lobby.selectedCategories
        });
        io.to(lobby.id).emit('settingsChanged', { settings: lobbySettings(lobby) });
    });
    
    // Kick player (host only)
    on('kickPlayer', (data) => {
        const lobby = hostedLobby('kick players');
        if (!lobby) return;
        
        if (data.playerId === socket.id) {
            socket.emit('error', { message: 'Cannot kick yourself' });
            return;
        }
        if (!lobby.players.has(data.playerId)) {
            socket.emit('error', { message: 'Player not found' });
            return;
        }
        
        io.to(data.playerId).emit('kicked', { 
            message: 'You have been kicked from the lobby by the host.' 
        });
        removePlayer(lobby, data.playerId, 'playerKicked');
    });
    
    // Swap a rude doodle for one of the ordinary faces (host only)
    on('resetAvatar', (data) => {
        const lobby = hostedLobby('reset avatars');
        const player = lobby && lobby.players.get(data.playerId);
        if (!player || !player.doodle) return;
        
        const previous = player.avatar;
        player.avatar = AVATAR_IDS[crypto.randomInt(AVATAR_IDS.length)];
        player.doodle = null;
        player.avatarResetUnseen = player.disconnected;
        const scores = lobby.lastTurnEnd ? lobby.lastTurnEnd.scores : [];
        for (const row of scores) {
            if (row.avatar === previous) row.avatar = player.avatar;
        }
        
        io.to(player.id).emit('avatarReset', { avatar: player.avatar });
        io.to(lobby.id).emit('avatarChanged', {
            previous: previous,
            avatar: player.avatar,
            players: publicPlayers(lobby)
        });
    });
    
    // Chat message
    on('chatMessage', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        const player = lobby && lobby.players.get(socket.id);
        if (!player || typeof data.message !== 'string') return;
        
        let message = data.message.trim().substring(0, 200);
        if (message.length === 0) return;
        
        const { titles } = modeOf(lobby);
        const isSketcher = isArtist(lobby, player);
        if (lobby.impostorRound) {
            if (lobby.gameState === 'lastguess') return; // No whispering
            // Only for those who know it: a mask would tell the impostor that they are right
            if (lobby.gameState !== 'unmasked' && knowsWord(lobby, player)) message = maskAnswer(message, lobby.answer, true);
        } else if (lobby.gameState === 'choosing' && isSketcher) {
            // Any of these may be the word in a moment
            for (const topic of lobby.topicChoices) message = maskAnswer(message, answerFor(topic, lobby.mashups.get(topic)), true);
        } else if (lobby.gameState === 'drawing') {
            // Anything said by a player who is still guessing is a guess
            if (!player.hasGuessed && !isSketcher && !titles) {
                handleGuess(message);
                return;
            }
            // Players who know the word must not reveal it to those still guessing
            // Only for those who do: for others the mask would confirm a hunch
            if (isSketcher || !titles || hasNailedIt(lobby, player)) message = maskAnswer(message, lobby.answer, titles);
        } else if (lobby.gameState === 'writing' || lobby.gameState === 'voting') {
            if (isSketcher || hasNailedIt(lobby, player)) return; // Any comment on the titles would be a hint
        }
        
        io.to(lobby.id).emit('chatMessage', {
            id: Date.now(),
            playerId: socket.id,
            playerName: player.name,
            message: message,
            timestamp: Date.now()
        });
    });
    
    // Emoji reaction
    on('emojiReaction', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        const player = lobby && lobby.players.get(socket.id);
        if (!player) return;
        
        // Validate emoji - allow only specific emojis
        const allowedEmojis = ['👍', '😂', '😮', '🔥', '❤️', '👏'];
        if (!allowedEmojis.includes(data.emoji)) return;
        
        // Rate limiting for reactions (500ms between reactions)
        const now = Date.now();
        if (now - (player.lastReactionTime || 0) < 500) return;
        player.lastReactionTime = now;
        
        io.to(lobby.id).emit('emojiReaction', {
            playerId: socket.id,
            playerName: player.name,
            emoji: data.emoji
        });
    });
    
    // Throw something at the drawing. Only passed on, so replays and rejoins never see it.
    on('throwItem', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        const player = lobby && lobby.players.get(socket.id);
        if (!player || !canThrowThings(lobby)) return;
        if (lobby.gameState !== 'drawing' || isArtist(lobby, player)) return;
        
        if (!THROW_ITEMS.includes(data.item)) return;
        if (!Number.isFinite(data.x) || !Number.isFinite(data.y)) return;
        if (data.x < 0 || data.x > 800 || data.y < 0 || data.y > 600) return;
        
        const now = Date.now();
        if (player.throwsLeft <= 0 || now - (player.lastThrowTime || 0) < THROW_COOLDOWN_MS) return;
        player.lastThrowTime = now;
        player.throwsLeft--;
        const throwers = lobby.crowd[data.item];
        if (throwers) throwers.set(player, (throwers.get(player) || 0) + 1);
        
        const payload = {
            playerId: socket.id,
            playerName: player.name,
            item: data.item,
            x: Math.round(data.x),
            y: Math.round(data.y)
        };
        socket.broadcast.to(lobby.id).emit('itemThrown', payload);
        socket.emit('itemThrown', { ...payload, throwsLeft: player.throwsLeft });
    });
    
    // Bluff and Impostor: the artist has finished before the time is up
    on('finishDrawing', () => {
        const lobby = sketchingLobby();
        if (!lobby || hasGuessers(lobby)) return;
        if (lobby.penQueue ? lobby.drawingData.length <= lobby.pen.from : isBlank(lobby.drawingData)) {
            socket.emit('error', { message: 'Draw something first!' });
            return;
        }
        if (lobby.penQueue) swapPen(lobby);
        else finishDrawing(lobby);
    });
    
    // Impostor: vote for who it is. It can be changed until everyone has voted.
    on('accuse', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        const player = lobby && lobby.players.get(socket.id);
        if (player && lobby.gameState === 'accusing' && Number.isInteger(data.id)) accuse(lobby, player, data.id);
    });
    
    // Impostor: their one guess at the word, after they were caught
    on('impostorGuess', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        const player = lobby && lobby.players.get(socket.id);
        if (!player || lobby.gameState !== 'lastguess' || !isImpostor(lobby, player) || typeof data.guess !== 'string') return;
        const guess = data.guess.trim().replace(/\s+/g, ' ').substring(0, 60);
        if (!guess) return;
        lobby.impostorRound.guess = guess;
        unmask(lobby, true);
    });
    
    // Bluff: a made-up title
    on('submitTitle', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        const player = lobby && lobby.players.get(socket.id);
        if (!player || !isWritingOpen(lobby) || isArtist(lobby, player) || hasNailedIt(lobby, player) || typeof data.title !== 'string') return;
        submitTitle(lobby, player, data.title.substring(0, 200));
    });
    
    // Bluff: vote for the title that looks real. It can be changed until the vote is over.
    on('voteTitle', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        const player = lobby && lobby.players.get(socket.id);
        if (!player || lobby.gameState !== 'voting' || isArtist(lobby, player) || hasNailedIt(lobby, player)) return;
        const option = lobby.titleRound.options.find(({ id }) => id === data.id);
        if (!option || option.authors.includes(player)) return;
        
        lobby.titleRound.votes.set(player, option);
        socket.emit('titleVoteCounted', { id: option.id });
        updateTitlePhase(lobby);
    });
    
    // Bluff: blot out a rude title (host only)
    on('removeTitle', (data) => {
        const lobby = hostedLobby('remove titles');
        if (!lobby || lobby.gameState !== 'voting') return;
        const option = lobby.titleRound.options.find(({ id }) => id === data.id);
        if (option && !option.isRemoved) removeTitle(lobby, option);
    });
    
    // Telephone. step says which one this was meant for: it may be over by the time it gets here
    const passingLobby = (step) => {
        const lobby = lobbies.get(socket.lobbyId);
        const player = lobby && lobby.players.get(socket.id);
        return player && lobby.gameState === 'passing' && lobby.telephone.step === step && lobby.telephone.isPlaying(player) ? { lobby, player } : {};
    };
    
    // Our line. isFinal: we pressed the button; otherwise it is what we have typed so far
    on('passText', (data) => {
        const { lobby, player } = passingLobby(data.step);
        if (!lobby || typeof data.text !== 'string') return;
        // Cut first: normalize() takes seconds for a long text that is all accents
        const text = Array.from(data.text.substring(0, 400).normalize('NFC').replace(/[\p{Cc}\s]+/gu, ' ').replace(/\p{C}/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').trim())
            .slice(0, MAX_LINE_LENGTH).join('').trim();
        const wasDone = lobby.telephone.done.has(player);
        if (!lobby.telephone.write(player, text, data.isFinal === true)) return;
        const isDone = lobby.telephone.done.has(player);
        if (data.isFinal === true) socket.emit('passAccepted', { text, isDone });
        if (isDone || wasDone) updatePassing(lobby);
    });
    
    // Our drawing is finished, or we want to go on with it
    on('passDrawing', (data) => {
        const { lobby, player } = passingLobby(data.step);
        if (!lobby || lobby.telephone.kind !== 'draw') return;
        if (data.isDone === true && isBlank(lobby.telephone.sheets.get(player).drawingData)) {
            socket.emit('error', { message: 'Draw something first!' });
            return;
        }
        lobby.telephone.setDone(player, data.isDone === true);
        socket.emit('passAccepted', { isDone: lobby.telephone.done.has(player) });
        updatePassing(lobby);
    });
    
    // The next entry of the show (host only). shown: what was on stage, so that two clicks don't skip one
    on('showNext', (data) => {
        const lobby = hostedLobby('move the show along');
        if (lobby && lobby.gameState === 'showing' && data.chain === lobby.show.chain && data.shown === lobby.show.shown) showNext(lobby);
    });
    
    // Take a rude line off the stage, and out of the gallery (host only)
    on('hideLine', (data) => {
        const lobby = hostedLobby('hide a line');
        if (!lobby || lobby.gameState !== 'showing' || data.chain !== lobby.show.chain) return;
        const entry = Number.isInteger(data.index) && data.index < lobby.show.shown && lobby.telephone.chains[data.chain].entries[data.index];
        if (!entry || entry.type !== 'text') return;
        entry.text = HIDDEN_LINE;
        io.to(lobby.id).emit('lineHidden', { chain: data.chain, index: data.index, text: HIDDEN_LINE });
    });
    
    // Bluff and Impostor: on to the scores (host only)
    on('skipReveal', () => {
        const lobby = hostedLobby('skip the reveal');
        if (lobby && (lobby.gameState === 'reveal' || lobby.gameState === 'unmasked')) endTurn(lobby);
    });
    
    // Take a made-up title out of the gallery (host only)
    on('hideFake', (data) => {
        const lobby = hostedLobby('hide titles');
        const drawing = lobby && lobby.galleryPhase && lobby.album.find(data.id);
        if (!drawing || !drawing.bestFake) return;
        drawing.bestFake = null;
        io.to(lobby.id).emit('fakeHidden', { id: drawing.id });
    });
    
    // Use the sabotage card. The server knows which one it is.
    on('playSabotage', () => {
        const lobby = lobbies.get(socket.lobbyId);
        const player = lobby && lobby.players.get(socket.id);
        if (player) playSabotageCard(lobby, player);
    });
    
    // One drawing for the gallery
    on('requestDrawing', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        const drawing = lobby && lobby.galleryPhase && lobby.album.find(data.id);
        if (drawing) socket.emit('galleryDrawing', { id: drawing.id, data: drawing.data });
    });
    
    // Vote for a favourite drawing. It can be changed until voting is over.
    on('voteDrawing', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        const player = lobby && lobby.players.get(socket.id);
        const drawing = player && lobby.galleryPhase === 'voting' && lobby.album.find(data.id);
        if (!drawing || isOwnDrawing(drawing, player)) return;
        
        lobby.votes.set(player, drawing.id);
        socket.emit('voteCounted', { id: drawing.id });
        updateVoting(lobby);
    });
    
    // Hide the best wrong guess, if it is best forgotten (host only)
    on('hideWrongGuess', () => {
        const lobby = hostedLobby('hide awards');
        if (!lobby || lobby.galleryPhase !== 'awards') return;
        lobby.awards = lobby.awards.filter(award => award.id !== 'wrong');
        io.to(lobby.id).emit('galleryAwards', awardsPayload(lobby));
    });
    
    // Leave lobby
    on('leaveLobby', () => {
        leaveCurrentLobby();
        socket.emit('leftLobby');
    });
    
    // Reconnection support
    on('rejoinLobby', (data) => {
        if (socket.lobbyId) return;
        
        const lobby = lobbies.get(data.lobbyId);
        if (!lobby) {
            socket.emit('rejoinFailed', { message: 'That lobby no longer exists' });
            return;
        }
        
        const player = Array.from(lobby.players.values()).find(p => p.rejoinToken === data.rejoinToken);
        if (player) {
            takeSeatAgain(lobby, player);
            return;
        }
        
        // Their seat is gone: join again as a new player
        const playerName = parsePlayerName(data.playerName);
        if (!playerName || isKicked(lobby, data.clientId)) {
            socket.emit('rejoinFailed', { message: 'You are no longer in that lobby' });
            return;
        }
        joinAsNewPlayer(lobby, addPlayer(lobby, socket, playerName, data), 'rejoinSuccess');
    });
    
    // A player is back, on this connection
    const takeSeatAgain = (lobby, player) => {
        const previousId = player.id;
        clearTimeout(lobby.disconnectionTimeouts.get(previousId));
        lobby.disconnectionTimeouts.delete(previousId);
        
        // The old connection may still look alive (duplicated tab, or a drop we have not noticed yet)
        const oldSocket = io.sockets.sockets.get(previousId);
        if (oldSocket) {
            oldSocket.leave(lobby.id);
            oldSocket.lobbyId = null;
            oldSocket.emit('kicked', { message: 'You joined this lobby from another tab.' });
        }
        
        // Everything keyed by socket id moves to the new id; join order is kept
        const remap = id => (id === previousId ? socket.id : id);
        player.id = socket.id;
        clearTimeout(player.returnTimer);
        player.disconnected = false;
        player.isMissing = false;
        player.isAway = false;
        lobby.players = new Map(Array.from(lobby.players.values()).map(p => [p.id, p]));
        lobby.hostId = remap(lobby.hostId);
        lobby.returningHostId = remap(lobby.returningHostId);
        lobby.guesses.forEach(g => {
            g.playerId = remap(g.playerId);
        });
        socket.join(lobby.id);
        socket.lobbyId = lobby.id;
        handleArtistBack(lobby, player);
        
        // The original host gets the role back; anyone takes over from a host who is still gone
        const host = lobby.players.get(lobby.hostId);
        const isReturningHost = lobby.returningHostId === socket.id;
        if (isReturningHost) lobby.returningHostId = null;
        if (lobby.hostId !== socket.id && (isReturningHost || !host || host.disconnected)) {
            setHost(lobby, player);
        }
        sendWelcome('rejoinSuccess', lobby, player);
        
        // Notify other players about reconnection
        io.to(lobby.id).emit('playerReconnected', {
            playerId: socket.id,
            previousId: previousId,
            playerName: player.name,
            players: publicPlayers(lobby),
            progress: roundProgress(lobby)
        });
        sendPen(lobby);
        updateTitlePhase(lobby);
        updateAccusing(lobby);
        updatePassing(lobby);
        updateVoting(lobby);
    };
    
    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
        
        const lobby = lobbies.get(socket.lobbyId);
        const player = lobby && lobby.players.get(socket.id);
        if (player) handlePlayerDisconnection(lobby, player);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
