const crypto = require('crypto');
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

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

// Fault tolerance: Reconnection grace period in milliseconds (time to reconnect before full removal)
const RECONNECTION_GRACE_PERIOD_MS = 30000;

// Anti-spoiler: Minimum word length to consider for censoring (shorter words are too common)
const MIN_WORD_LENGTH_FOR_CENSORING = 3;

const MAX_NAME_LENGTH = 20;
const MAX_DRAWING_ACTIONS = 50000; // Enough for a 300s round drawn non-stop
const MAX_COORDINATE = 5000; // Strokes may run off the 800x600 canvas; clients clip them
const SHAPE_TYPES = ['rectangle', 'circle', 'line', 'triangle', 'arrow', 'star'];

// Word packs system with difficulty and categories
const wordPacks = {
    easy: {
        general: ['House', 'Tree', 'Car', 'Sun', 'Moon', 'Book', 'Cup', 'Hat', 'Chair', 'Table', 'Bed', 'Door', 'Box', 'Key', 'Lamp', 'Bridge', 'Boat', 'Clock', 'Flag', 'Cloud', 'Rain', 'Snow', 'Leaf', 'Flower', 'Mountain', 'River', 'Window', 'Ladder', 'Tent', 'Gift'],
        animals: ['Cat', 'Dog', 'Fish', 'Bird', 'Bear', 'Duck', 'Frog', 'Pig', 'Cow', 'Bee', 'Mouse', 'Horse', 'Sheep', 'Goat', 'Chicken', 'Snake', 'Ant', 'Crab', 'Snail', 'Bat', 'Fox', 'Wolf', 'Lion', 'Tiger', 'Zebra', 'Monkey', 'Seal', 'Deer', 'Bunny', 'Worm'],
        food: ['Apple', 'Banana', 'Pizza', 'Cake', 'Bread', 'Cheese', 'Cookie', 'Ice Cream', 'Hot Dog', 'Grapes', 'Orange', 'Lemon', 'Carrot', 'Corn', 'Tomato', 'Potato', 'Milk', 'Juice', 'Candy', 'Pie', 'Soup', 'Salad', 'Bacon', 'Rice', 'Noodles', 'Melon', 'Cherry', 'Peach', 'Muffin', 'Toast'],
        gaming: ['Coin', 'Gem', 'Chest', 'Bomb', 'Boss', 'Loot', 'HP Bar', 'Mana', 'Potion', 'Armor', 'Helmet', 'Boots', 'Gloves', 'Ring', 'Level Up', 'Game Over', 'Start Menu', 'Loading', 'Save', 'Pause', 'Player', 'NPC', 'Map', 'Mini Map', 'Quest Log', 'Gold', 'Exp', 'Attack', 'Block', 'Jump'],
        anime: ['Ramen', 'Bento', 'Onigiri', 'Katana', 'Kimono', 'Sakura', 'Sensei', 'School Girl', 'School Boy', 'Hair Bow', 'Cat Ears', 'Fox Tail', 'Chibi', 'Manga', 'Speech Bubble', 'Sweat Drop', 'Blush', 'Sparkles', 'Speed Lines', 'Mecha', 'Giant Robot', 'Transformation', 'Power Up', 'Aura', 'Training Arc', 'Flashback', 'Beach Episode', 'Hot Spring', 'Festival', 'Fireworks']
    },
    medium: {
        general: ['Lighthouse', 'Volcano', 'Waterfall', 'Desert', 'Jungle', 'Castle', 'Robot', 'Rocket', 'Guitar', 'Piano', 'Camera', 'Telescope', 'Compass', 'Hourglass', 'Anchor', 'Windmill', 'Scarecrow', 'Fountain', 'Cactus', 'Igloo', 'Pyramid', 'Ferris Wheel', 'Hot Air Balloon', 'Submarine', 'Helicopter', 'Treehouse', 'Campfire', 'Treasure Map', 'Crown', 'Throne'],
        animals: ['Elephant', 'Giraffe', 'Penguin', 'Dolphin', 'Turtle', 'Squirrel', 'Owl', 'Shark', 'Octopus', 'Kangaroo', 'Koala', 'Flamingo', 'Parrot', 'Peacock', 'Crocodile', 'Gorilla', 'Cheetah', 'Panda', 'Rhino', 'Hippo', 'Moose', 'Eagle', 'Hawk', 'Stingray', 'Lobster', 'Scorpion', 'Hedgehog', 'Otter', 'Beaver', 'Raccoon'],
        food: ['Hamburger', 'Spaghetti', 'Pancake', 'Sandwich', 'Cupcake', 'Donut', 'Popcorn', 'Taco', 'Sushi', 'Waffle', 'Pretzel', 'Burrito', 'Nachos', 'French Fries', 'Onion Rings', 'Fried Chicken', 'Steak', 'Lobster Roll', 'Cinnamon Roll', 'Cheesecake', 'Brownie', 'Popsicle', 'Smoothie', 'Milkshake', 'Lemonade', 'Fried Egg', 'Omelette', 'Lasagna', 'Ravioli', 'Dim Sum'],
        gaming: ['Controller', 'Console', 'Joystick', 'Headset', 'Trophy', 'Boss Fight', 'Final Boss', 'Dungeon', 'Dragon', 'Castle Door', 'Treasure Chest', 'Magic Spell', 'Critical Hit', 'Combo Attack', 'Power Shield', 'Double Jump', 'Wall Jump', 'Grapple Hook', 'Rocket Launcher', 'Sniper Rifle', 'Health Pack', 'Ammo Box', 'Spawn Point', 'Checkpoint Flag', 'Racing Line', 'Drift', 'Nitro Boost', 'Pit Stop', 'Victory Lap', 'Podium'],
        anime: ['Senpai', 'Kohai', 'Yandere', 'Tsundere', 'Kuudere', 'Protagonist', 'Rival', 'Villain', 'Sidekick', 'Love Interest', 'Transfer Student', 'Class President', 'Delinquent', 'Idol Singer', 'Magical Girl', 'Sailor Outfit', 'School Rooftop', 'Cherry Blossom', 'Shrine Gate', 'Lantern Festival', 'Demon Slayer', 'Spirit World', 'Soul Reaper', 'Ninja Village', 'Hidden Leaf', 'Pirate Ship', 'Treasure Hunter', 'Bounty Hunter', 'Guild Hall', 'Training Ground']
    },
    hard: {
        general: ['Architecture', 'Constellation', 'Microscope', 'Hieroglyphics', 'Archaeology', 'Renaissance', 'Symphony', 'Kaleidoscope', 'Bioluminescence', 'Aurora Borealis', 'Fibonacci Spiral', 'DNA Helix', 'Electromagnetic', 'Photosynthesis', 'Palindrome', 'Pangolin', 'Zeppelin', 'Archipelago', 'Labyrinth', 'Silhouette', 'Ventriloquist', 'Camouflage', 'Origami Crane', 'Matryoshka', 'Dreamcatcher', 'Weathervane', 'Sundial', 'Abacus', 'Periscope', 'Metronome'],
        animals: ['Chameleon', 'Platypus', 'Orangutan', 'Armadillo', 'Porcupine', 'Salamander', 'Hippopotamus', 'Tarantula', 'Narwhal', 'Axolotl', 'Capybara', 'Pangolin', 'Anteater', 'Manatee', 'Komodo Dragon', 'Poison Dart Frog', 'Mantis Shrimp', 'Leafy Sea Dragon', 'Blue Ringed Octopus', 'Portuguese Man O War', 'Hummingbird', 'Albatross', 'Cassowary', 'Secretary Bird', 'Shoebill Stork', 'Thorny Devil', 'Okapi', 'Blobfish', 'Proboscis Monkey', 'Star Nosed Mole'],
        food: ['Croissant', 'Bruschetta', 'Ratatouille', 'Tiramisu', 'Guacamole', 'Quesadilla', 'Stroganoff', 'Bouillabaisse', 'Chimichanga', 'Fettuccine Alfredo', 'Beef Wellington', 'Eggs Benedict', 'Creme Brulee', 'Bananas Foster', 'Baked Alaska', 'Beef Bourguignon', 'Chicken Cordon Bleu', 'Duck Confit', 'Lobster Thermidor', 'Vichyssoise', 'Gazpacho', 'Minestrone', 'Shakshuka', 'Bibimbap', 'Pad Thai', 'Pho', 'Katsu Curry', 'Tonkotsu Ramen', 'Okonomiyaki', 'Takoyaki'],
        gaming: ['Permadeath', 'Roguelike', 'Metroidvania', 'Speedrun Split', 'Frame Perfect', 'Pixel Perfect', 'RNG Manipulation', 'Sequence Break', 'Out of Bounds', 'Glitch Exploit', 'Tool Assisted', 'World Record', 'Hardcore Mode', 'Ironman Run', 'No Hit Run', 'Pacifist Route', 'Genocide Route', 'New Game Plus', 'Secret Ending', 'True Final Boss', 'Hidden Character', 'Easter Egg', 'Achievement Hunter', 'Platinum Trophy', 'Completionist', 'Skill Tree', 'Talent Build', 'Min Maxing', 'Theorycrafting', 'Meta Gaming'],
        anime: ['Shinigami', 'Bankai', 'Shikai', 'Hollow Mask', 'Zanpakuto', 'Rasengan', 'Chidori', 'Sharingan', 'Byakugan', 'Nine Tails', 'Titan Shifter', 'Survey Corps', 'ODM Gear', 'Colossal Titan', 'Founding Titan', 'Devil Fruit', 'Haki', 'Gear Fourth', 'One For All', 'Quirk Awakening', 'Domain Expansion', 'Cursed Energy', 'Reverse Cursed', 'Breathing Style', 'Demon Art', 'Hashira', 'Nichirin Blade', 'Total Concentration', 'Nen Ability', 'Hunter Exam']
    }
};

// Default topics for backwards compatibility
const defaultTopics = [
    ...wordPacks.easy.general,
    ...wordPacks.medium.general
];

// Calculate Levenshtein distance for anti-cheese
function levenshteinDistance(str1, str2) {
    const m = str1.length;
    const n = str2.length;
    const dp = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));
    
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    
    for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
            if (str1[i - 1] === str2[j - 1]) {
                dp[i][j] = dp[i - 1][j - 1];
            } else {
                dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
            }
        }
    }
    return dp[m][n];
}

// Normalize a guess or answer for comparison: case, spacing and punctuation never matter
function normalizeAnswer(text) {
    const lower = text.toLowerCase().trim();
    return lower.replace(/[\s\p{P}]+/gu, '') || lower;
}

// Check if guess is too close to answer without being right (anti-cheese)
function isGuessTooClose(guess, answer) {
    const normalizedGuess = normalizeAnswer(guess);
    const normalizedAnswer = normalizeAnswer(answer);
    const threshold = Math.max(1, Math.floor(normalizedAnswer.length * 0.2)); // 20% of word length
    const distance = levenshteinDistance(normalizedGuess, normalizedAnswer);
    return distance > 0 && distance <= threshold && distance < normalizedAnswer.length;
}

// Check if a wrong guess spells out the whole answer, e.g. "is it a cat"
function containsAnswer(guess, answer) {
    const spaced = text => ` ${text.toLowerCase().replace(/[\s\p{P}]+/gu, ' ').trim()} `;
    return spaced(guess).includes(spaced(answer));
}

// Mask the answer in chat sent by someone who already knows it. Whole tokens are masked so
// the surrounding letters don't give the word away.
function maskAnswer(message, answer) {
    const normalizedAnswer = normalizeAnswer(answer);
    const answerWords = answer.toLowerCase().split(/\s+/).filter(w => w.length >= MIN_WORD_LENGTH_FOR_CENSORING);
    const masked = message.replace(/\S+/g, token => {
        const lower = token.toLowerCase();
        const leaks = normalizeAnswer(token) === normalizedAnswer || answerWords.some(w => lower.includes(w));
        return leaks ? '#'.repeat(token.length) : token;
    });
    
    // Spelled out across tokens ("c a t", "c.a.t"): mask everything
    if (normalizedAnswer.length >= MIN_WORD_LENGTH_FOR_CENSORING && normalizeAnswer(masked).includes(normalizedAnswer)) {
        return masked.replace(/\S/g, '#');
    }
    return masked;
}

function getRandomTopics(count = 3, lobby = null) {
    // Build word pool based on selected packs
    let wordPool = [];
    
    if (lobby && lobby.customWords && lobby.customWords.length > 0) {
        if (lobby.useCustomWordsOnly && lobby.customWords.length >= count) {
            wordPool = [...lobby.customWords];
        } else {
            wordPool = [...getWordPoolFromPacks(lobby), ...lobby.customWords];
        }
    } else if (lobby && (lobby.selectedDifficulties.length > 0 || lobby.selectedCategories.length > 0)) {
        wordPool = getWordPoolFromPacks(lobby);
    } else {
        wordPool = [...defaultTopics];
    }
    
    // Ensure we have at least some words
    if (wordPool.length < count) {
        wordPool = [...defaultTopics];
    }
    
    // Fisher-Yates shuffle for uniform distribution
    const shuffled = [...wordPool];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, count);
}

function getWordPoolFromPacks(lobby) {
    const wordPool = [];
    const difficulties = lobby.selectedDifficulties || ['easy', 'medium'];
    const categories = lobby.selectedCategories || ['general'];
    
    for (const difficulty of difficulties) {
        if (wordPacks[difficulty]) {
            for (const category of categories) {
                if (wordPacks[difficulty][category]) {
                    wordPool.push(...wordPacks[difficulty][category]);
                }
            }
        }
    }
    
    // Remove duplicates
    return [...new Set(wordPool)];
}

function createLobby(lobbyId, hostId) {
    const lobby = {
        id: lobbyId,
        hostId: hostId,
        returningHostId: null, // Host who dropped and gets the role back if they reconnect in time
        players: new Map(),
        gameState: 'waiting', // waiting, choosing, drawing, finished
        gameActive: false, // True from the first round until the game ends or returns to the lobby
        currentSketcherId: null,
        currentTopic: null,
        topicChoices: [],
        drawingData: [],
        guesses: [],
        roundStartTime: null,
        lastRoundEnd: null, // Last roundEnded payload, for players who rejoin between rounds
        // Game settings
        totalRounds: 3,
        currentRound: 0,
        drawTime: 90,
        roundTimer: null,
        hintTimer: null, // Timer for hint reveals
        currentHint: '', // Current hint state
        revealedIndices: [], // Indices of revealed letters
        maxHints: 3, // Maximum hints per round (0 = no hints)
        sketcherOrder: [],
        customWords: [], // Custom words added by host
        useCustomWordsOnly: false, // Whether to use only custom words
        // Word pack settings
        selectedDifficulties: ['easy', 'medium'],
        selectedCategories: ['general'],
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
        candidate = name.substring(0, MAX_NAME_LENGTH - suffix.length).trimEnd() + suffix;
    }
    return candidate;
}

function addPlayer(lobby, socket, name) {
    const player = {
        id: socket.id,
        rejoinToken: crypto.randomUUID(), // Secret: proves identity on rejoin, never broadcast
        name: uniquePlayerName(lobby, name),
        score: 0,
        hasGuessed: false,
        disconnected: false
    };
    lobby.players.set(socket.id, player);
    socket.join(lobby.id);
    socket.lobbyId = lobby.id;
    return player;
}

// Player list that is safe to send to clients
function publicPlayers(lobby) {
    return Array.from(lobby.players.values()).map(({ id, name, score, hasGuessed, disconnected }) => ({
        id, name, score, hasGuessed, disconnected
    }));
}

function connectedPlayers(lobby) {
    return Array.from(lobby.players.values()).filter(p => !p.disconnected);
}

function lobbySettings(lobby) {
    return {
        rounds: lobby.totalRounds,
        drawTime: lobby.drawTime,
        maxHints: lobby.maxHints,
        difficulties: lobby.selectedDifficulties,
        categories: lobby.selectedCategories,
        customWordsCount: lobby.customWords.length,
        useCustomWordsOnly: lobby.useCustomWordsOnly
    };
}

function applyGameSettings(lobby, data) {
    if (Number.isInteger(data.rounds)) {
        lobby.totalRounds = Math.min(Math.max(data.rounds, 1), 20);
    }
    if (Number.isInteger(data.drawTime)) {
        lobby.drawTime = Math.min(Math.max(data.drawTime, 30), 300);
    }
    if (Number.isInteger(data.maxHints)) {
        lobby.maxHints = Math.min(Math.max(data.maxHints, 0), 10);
    }
}

function isRoundActive(lobby) {
    return lobby.gameState === 'choosing' || lobby.gameState === 'drawing';
}

function clearRoundTimers(lobby) {
    clearTimeout(lobby.roundTimer);
    clearInterval(lobby.hintTimer);
    lobby.roundTimer = null;
    lobby.hintTimer = null;
}

function selectNextSketcher(lobby) {
    while (lobby.sketcherOrder.length > 0) {
        const next = lobby.players.get(lobby.sketcherOrder.shift());
        if (next && !next.disconnected) return next.id;
    }
    
    // Everyone has had a turn: start a new shuffled rotation (Fisher-Yates)
    const order = connectedPlayers(lobby).map(p => p.id);
    for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
    }
    // Nobody draws twice in a row across rotations
    if (order.length > 1 && order[0] === lobby.currentSketcherId) {
        order.push(order.shift());
    }
    lobby.sketcherOrder = order;
    return order.shift();
}

function startRound(lobby) {
    clearRoundTimers(lobby);
    
    lobby.gameActive = true;
    lobby.currentRound++;
    lobby.gameState = 'choosing';
    lobby.currentSketcherId = selectNextSketcher(lobby);
    lobby.currentTopic = null;
    lobby.topicChoices = getRandomTopics(3, lobby);
    lobby.drawingData = [];
    lobby.guesses = [];
    lobby.lastRoundEnd = null;
    lobby.revealedIndices = [];
    lobby.currentHint = '';
    lobby.lastGuessTime.clear();
    lobby.players.forEach(player => {
        player.hasGuessed = false;
    });
}

// Generate hint string with revealed letters
function generateHint(topic, revealedIndices) {
    return Array.from(topic).map((char, idx) => {
        if (char === ' ') return ' ';
        if (revealedIndices.includes(idx)) return char;
        return '_';
    }).join('');
}

// Reveal a random unrevealed letter
function revealRandomLetter(lobby) {
    const unrevealedIndices = [];
    Array.from(lobby.currentTopic).forEach((char, i) => {
        if (char !== ' ' && !lobby.revealedIndices.includes(i)) {
            unrevealedIndices.push(i);
        }
    });
    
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
    if (lobby.gameState !== 'drawing') return lobby.drawTime;
    return Math.max(0, lobby.drawTime - (Date.now() - lobby.roundStartTime) / 1000);
}

// Start hint timer - reveals letters progressively during drawing time
// Performance: Also sends authoritative timer ticks to clients
function startHintTimer(lobby) {
    const totalTime = lobby.drawTime;
    const hintTimes = []; // Elapsed seconds at which to reveal a letter, latest first
    if (lobby.maxHints >= 1) hintTimes.push(totalTime * 0.67);
    if (lobby.maxHints >= 2 && totalTime >= 45) hintTimes.push(totalTime * 0.5);
    if (lobby.maxHints >= 3 && totalTime >= 60) hintTimes.push(totalTime * 0.33);
    
    let lastTickTime = Date.now();
    lobby.hintTimer = setInterval(() => {
        const remaining = drawTimeRemaining(lobby);
        
        const now = Date.now();
        if (now - lastTickTime >= TIMER_TICK_INTERVAL) {
            lastTickTime = now;
            io.to(lobby.id).emit('timerTick', { timeRemaining: remaining });
        }
        
        while (hintTimes.length > 0 && totalTime - remaining >= hintTimes[hintTimes.length - 1]) {
            hintTimes.pop();
            revealRandomLetter(lobby);
        }
    }, 1000);
}

function calculatePoints(position, timeTaken) {
    // Guessers: first place gets more points
    const basePoints = Math.max(100 - (position * 20), 10);
    
    // Bonus for quick guesses (within 30 seconds)
    const timeBonus = timeTaken < 30000 ? 20 : 0;
    
    return basePoints + timeBonus;
}

function endRound(lobby, forceEnd = false) {
    if (!isRoundActive(lobby)) return;
    clearRoundTimers(lobby);
    
    // Award points to sketcher based on how many people guessed
    const sketcher = lobby.players.get(lobby.currentSketcherId);
    if (sketcher) {
        sketcher.score += lobby.guesses.length * 25;
    }
    
    lobby.gameState = 'finished';
    lobby.lastRoundEnd = {
        topic: lobby.currentTopic,
        guesses: lobby.guesses,
        currentRound: lobby.currentRound,
        totalRounds: lobby.totalRounds,
        replayData: lobby.drawingData
    };
    publishRoundEnd(lobby, forceEnd || lobby.currentRound >= lobby.totalRounds);
}

function publishRoundEnd(lobby, gameEnded) {
    lobby.gameActive = !gameEnded;
    lobby.lastRoundEnd.gameEnded = gameEnded;
    lobby.lastRoundEnd.scores = Array.from(lobby.players.values())
        .map(p => ({ id: p.id, name: p.name, score: p.score }))
        .sort((a, b) => b.score - a.score);
    io.to(lobby.id).emit('roundEnded', lobby.lastRoundEnd);
}

// End the whole game now, whether a round is running or we are between rounds
function endGame(lobby) {
    if (isRoundActive(lobby)) {
        endRound(lobby, true);
        return;
    }
    if (!lobby.gameActive) return;
    lobby.lastRoundEnd = lobby.lastRoundEnd || {
        topic: null,
        guesses: [],
        currentRound: lobby.currentRound,
        totalRounds: lobby.totalRounds,
        replayData: []
    };
    publishRoundEnd(lobby, true);
}

// End the round early once every connected guesser has the word
function endRoundIfAllGuessed(lobby) {
    if (lobby.gameState !== 'drawing') return;
    const guessers = connectedPlayers(lobby).filter(p => p.id !== lobby.currentSketcherId);
    if (guessers.length > 0 && guessers.every(p => p.hasGuessed)) {
        endRound(lobby);
    }
}

// Fault tolerance: Nothing was drawn, so the skipped round does not count
function skipRound(lobby, reason) {
    clearRoundTimers(lobby);
    lobby.gameState = 'finished';
    
    io.to(lobby.id).emit('roundSkipped', {
        reason: reason,
        currentRound: lobby.currentRound,
        totalRounds: lobby.totalRounds
    });
    lobby.currentRound--;
}

function setHost(lobby, player) {
    lobby.hostId = player.id;
    io.to(player.id).emit('becameHost');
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

// Keep the game moving after a player disconnected or was removed
function settleAfterDeparture(lobby, player) {
    if (lobby.players.size < 2) {
        endGame(lobby);
    } else if (lobby.currentSketcherId === player.id && lobby.gameState === 'choosing') {
        skipRound(lobby, `${player.name} left before choosing a word`);
    } else if (lobby.currentSketcherId === player.id) {
        endRound(lobby);
    } else {
        endRoundIfAllGuessed(lobby);
    }
}

// Remove a player for good (left, kicked, or did not reconnect in time)
function removePlayer(lobby, playerId, event = 'playerLeft') {
    const player = lobby.players.get(playerId);
    if (!player) return;
    
    clearTimeout(lobby.disconnectionTimeouts.get(playerId));
    lobby.disconnectionTimeouts.delete(playerId);
    lobby.players.delete(playerId);
    lobby.lastGuessTime.delete(playerId);
    if (lobby.returningHostId === playerId) lobby.returningHostId = null;
    
    const playerSocket = io.sockets.sockets.get(playerId);
    if (playerSocket) {
        playerSocket.leave(lobby.id);
        playerSocket.lobbyId = null;
    }
    
    if (lobby.players.size === 0) {
        clearRoundTimers(lobby);
        lobbies.delete(lobby.id);
        return;
    }
    
    if (lobby.hostId === playerId) {
        transferHost(lobby);
    }
    io.to(lobby.id).emit(event, {
        playerName: player.name,
        players: publicPlayers(lobby)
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
        wasHost: wasHost,
        wasSketcher: isRoundActive(lobby) && lobby.currentSketcherId === player.id
    });
    
    lobby.disconnectionTimeouts.set(player.id, setTimeout(() => {
        removePlayer(lobby, player.id);
    }, RECONNECTION_GRACE_PERIOD_MS));
    
    settleAfterDeparture(lobby, player);
}

// Return a clean copy of a line, shape or fill, or null if it is malformed
function sanitizeDrawAction(data) {
    if (!data || typeof data !== 'object') return null;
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

function undoLastAction(drawingData) {
    const last = drawingData.pop();
    if (!last || last.strokeId === undefined) return;
    while (drawingData.length > 0 && drawingData[drawingData.length - 1].strokeId === last.strokeId) {
        drawingData.pop();
    }
}

function parsePlayerName(name) {
    return typeof name === 'string' ? name.trim().substring(0, MAX_NAME_LENGTH).trim() : '';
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
    
    // The sender's lobby if they are the sketcher and drawing is under way
    const sketchingLobby = () => {
        const lobby = lobbies.get(socket.lobbyId);
        return lobby && lobby.gameState === 'drawing' && lobby.currentSketcherId === socket.id ? lobby : null;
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
        const player = addPlayer(lobby, socket, playerName);
        
        socket.emit('lobbyCreated', {
            lobbyId: lobbyId,
            rejoinToken: player.rejoinToken,
            players: publicPlayers(lobby)
        });
    });
    
    on('joinLobby', (data) => {
        if (typeof data.lobbyId !== 'string' || !/^[A-Z0-9]{6}$/.test(data.lobbyId)) {
            socket.emit('error', { message: 'Invalid lobby ID format' });
            return;
        }
        const playerName = parsePlayerName(data.playerName);
        if (!playerName) {
            socket.emit('error', { message: 'Player name cannot be empty' });
            return;
        }
        
        const lobby = lobbies.get(data.lobbyId);
        if (!lobby) {
            socket.emit('error', { message: 'Lobby not found' });
            return;
        }
        if (socket.lobbyId === lobby.id) return; // Double click
        if (lobby.gameState !== 'waiting') {
            socket.emit('error', { message: 'Game already in progress' });
            return;
        }
        leaveCurrentLobby();
        
        const player = addPlayer(lobby, socket, playerName);
        
        socket.emit('lobbyJoined', {
            lobbyId: lobby.id,
            rejoinToken: player.rejoinToken,
            players: publicPlayers(lobby),
            settings: lobbySettings(lobby)
        });
        io.to(lobby.id).emit('playerJoined', {
            players: publicPlayers(lobby)
        });
    });
    
    on('startGame', (data) => {
        const lobby = hostedLobby('start the game');
        if (!lobby || isRoundActive(lobby)) return;
        
        if (connectedPlayers(lobby).length < 2) {
            socket.emit('error', { message: 'Need at least 2 players to start' });
            return;
        }
        
        // First round of a new game
        if (!lobby.gameActive) {
            applyGameSettings(lobby, data);
            lobby.currentRound = 0;
            lobby.sketcherOrder = [];
            lobby.players.forEach(player => {
                player.score = 0;
            });
        }
        
        startRound(lobby);
        
        io.to(lobby.id).emit('roundStarted', {
            sketcherId: lobby.currentSketcherId,
            gameState: lobby.gameState,
            currentRound: lobby.currentRound,
            totalRounds: lobby.totalRounds,
            players: publicPlayers(lobby),
            difficulties: lobby.selectedDifficulties,
            categories: lobby.selectedCategories
        });
        
        // Send topic choices only to sketcher
        io.to(lobby.currentSketcherId).emit('topicChoices', {
            topics: lobby.topicChoices
        });
    });
    
    on('selectTopic', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby || lobby.gameState !== 'choosing' || lobby.currentSketcherId !== socket.id) return;
        
        // Validate topic is one of the provided choices
        if (!lobby.topicChoices.includes(data.topic)) {
            socket.emit('error', { message: 'Invalid topic selection' });
            return;
        }
        
        lobby.currentTopic = data.topic;
        lobby.gameState = 'drawing';
        lobby.roundStartTime = Date.now();
        
        // Create word hint showing format (e.g., "___ _____" for "Ice Cream")
        lobby.currentHint = generateHint(lobby.currentTopic, []);
        
        const payload = {
            gameState: lobby.gameState,
            wordHint: lobby.currentHint,
            drawTime: lobby.drawTime
        };
        socket.broadcast.to(lobby.id).emit('topicSelected', payload);
        socket.emit('topicSelected', { ...payload, topic: lobby.currentTopic });
        
        startHintTimer(lobby);
        lobby.roundTimer = setTimeout(() => endRound(lobby), lobby.drawTime * 1000);
    });
    
    on('endGame', () => {
        const lobby = hostedLobby('end the game');
        if (lobby) endGame(lobby);
    });
    
    // Return all players to lobby after game ends
    on('returnToLobby', () => {
        const lobby = hostedLobby('return to lobby');
        if (!lobby) return;
        
        clearRoundTimers(lobby);
        lobby.gameState = 'waiting';
        lobby.gameActive = false;
        lobby.currentTopic = null;
        lobby.currentHint = '';
        lobby.drawingData = [];
        lobby.lastRoundEnd = null;
        
        io.to(lobby.id).emit('returnedToLobby');
    });
    
    on('draw', (data) => {
        const lobby = sketchingLobby();
        if (!lobby) return;
        
        let action;
        if (data.type === 'clear') {
            action = { type: 'clear' };
            lobby.drawingData = [];
        } else if (data.type === 'undo') {
            action = { type: 'undo' };
            undoLastAction(lobby.drawingData);
        } else {
            action = sanitizeDrawAction(data);
            if (!action || lobby.drawingData.length >= MAX_DRAWING_ACTIONS) return;
            lobby.drawingData.push(action);
        }
        
        socket.broadcast.to(lobby.id).emit('drawing', action);
    });
    
    // Performance: Handle batched stroke data
    on('drawBatch', (data) => {
        const lobby = sketchingLobby();
        if (!lobby || !Array.isArray(data.strokes)) return;
        
        const strokes = data.strokes
            .map(sanitizeDrawAction)
            .filter(action => action && action.type === 'line')
            .slice(0, MAX_DRAWING_ACTIONS - lobby.drawingData.length);
        if (strokes.length === 0) return;
        
        for (const stroke of strokes) lobby.drawingData.push(stroke);
        socket.broadcast.to(lobby.id).emit('drawingBatch', { strokes: strokes });
    });
    
    // Performance: Round-trip measurement via acknowledgement
    socket.on('latency', (ack) => {
        if (typeof ack === 'function') ack();
    });
    
    // Fault tolerance: Request timer resync from server
    on('requestTimerResync', () => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby || lobby.gameState !== 'drawing') return;
        socket.emit('timerResync', { timeRemaining: drawTimeRemaining(lobby) });
    });
    
    // State a rejoining or resyncing player needs. The topic is only included if they know it.
    const gameStateFor = (lobby) => {
        const player = lobby.players.get(socket.id);
        const isSketcher = isRoundActive(lobby) && lobby.currentSketcherId === socket.id;
        const sketcher = lobby.players.get(lobby.currentSketcherId);
        return {
            gameState: lobby.gameState,
            currentRound: lobby.currentRound,
            totalRounds: lobby.totalRounds,
            players: publicPlayers(lobby),
            isSketcher: isSketcher,
            sketcherName: sketcher ? sketcher.name : '',
            hasGuessed: player.hasGuessed,
            topicChoices: isSketcher && lobby.gameState === 'choosing' ? lobby.topicChoices : null,
            currentTopic: isSketcher || player.hasGuessed ? lobby.currentTopic : null,
            wordHint: lobby.currentHint,
            difficulties: lobby.selectedDifficulties,
            categories: lobby.selectedCategories,
            drawingData: lobby.drawingData,
            drawTimeRemaining: drawTimeRemaining(lobby)
        };
    };
    
    // Fault tolerance: Request full game state resync
    on('requestGameStateResync', () => {
        const lobby = lobbies.get(socket.lobbyId);
        if (lobby) socket.emit('gameStateResync', gameStateFor(lobby));
    });
    
    on('guess', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby || lobby.gameState !== 'drawing' || lobby.currentSketcherId === socket.id) return;
        
        const player = lobby.players.get(socket.id);
        if (!player || player.hasGuessed || typeof data.guess !== 'string') return;
        
        const guess = data.guess.trim().replace(/\s+/g, ' ').substring(0, 200);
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
        
        if (normalizeAnswer(guess) === normalizeAnswer(lobby.currentTopic)) {
            player.hasGuessed = true;
            const timeTaken = now - lobby.roundStartTime;
            const points = calculatePoints(lobby.guesses.length, timeTaken);
            player.score += points;
            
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
            
            endRoundIfAllGuessed(lobby);
            return;
        }
        
        // Anti-cheese: check if guess is too close but not exact
        if (isGuessTooClose(guess, lobby.currentTopic)) {
            socket.emit('antiCheese', { 
                message: 'Nice try! But that guess is not allowed.'
            });
            return;
        }
        
        // Wrong guess: show it in chat. If it spells out the answer, players who are still
        // guessing must not see it.
        const isSpoiler = containsAnswer(guess, lobby.currentTopic);
        for (const [playerId, p] of lobby.players) {
            if (isSpoiler && !p.hasGuessed && playerId !== socket.id && playerId !== lobby.currentSketcherId) continue;
            io.to(playerId).emit('guessAttempt', {
                playerId: socket.id,
                playerName: player.name,
                guess: guess
            });
        }
        
        // Check for close guess (Levenshtein distance 1-2 from correct answer)
        const distance = levenshteinDistance(guess.toLowerCase(), lobby.currentTopic.toLowerCase());
        if (distance <= 2 && guess.length >= 3) {
            io.to(lobby.id).emit('closeGuess', {
                playerId: socket.id,
                playerName: player.name
            });
        }
    });
    
    // Custom words management
    on('updateCustomWords', (data) => {
        const lobby = hostedLobby('update custom words');
        if (!lobby) return;
        
        if (!Array.isArray(data.words)) {
            socket.emit('error', { message: 'Invalid words format' });
            return;
        }
        
        // Sanitize, drop duplicates (ignoring case) and limit to 100 words
        const unique = new Map();
        for (const word of data.words) {
            if (typeof word !== 'string') continue;
            const clean = word.trim().replace(/\s+/g, ' ').substring(0, 50).trim();
            if (clean && !unique.has(clean.toLowerCase())) unique.set(clean.toLowerCase(), clean);
            if (unique.size === 100) break;
        }
        lobby.customWords = Array.from(unique.values());
        lobby.useCustomWordsOnly = Boolean(data.useCustomWordsOnly) && lobby.customWords.length >= 3;
        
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
        io.to(lobby.id).emit('settingsChanged', { settings: lobbySettings(lobby) });
    });
    
    // Update word pack settings
    on('updateWordPacks', (data) => {
        const lobby = hostedLobby('update word packs');
        if (!lobby) return;
        
        const validDifficulties = ['easy', 'medium', 'hard'];
        if (Array.isArray(data.difficulties)) {
            lobby.selectedDifficulties = validDifficulties.filter(d => data.difficulties.includes(d));
            if (lobby.selectedDifficulties.length === 0) {
                lobby.selectedDifficulties = ['easy', 'medium'];
            }
        }
        
        const validCategories = ['general', 'animals', 'food', 'gaming', 'anime'];
        if (Array.isArray(data.categories)) {
            lobby.selectedCategories = validCategories.filter(c => data.categories.includes(c));
            if (lobby.selectedCategories.length === 0) {
                lobby.selectedCategories = ['general'];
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
    
    // Chat message
    on('chatMessage', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        const player = lobby && lobby.players.get(socket.id);
        if (!player || typeof data.message !== 'string') return;
        
        let message = data.message.trim().substring(0, 200);
        if (message.length === 0) return;
        
        // Players who know the word must not reveal it to those still guessing
        if (lobby.gameState === 'drawing' && (player.hasGuessed || socket.id === lobby.currentSketcherId)) {
            message = maskAnswer(message, lobby.currentTopic);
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
        
        let player = Array.from(lobby.players.values()).find(p => p.rejoinToken === data.rejoinToken);
        const previousId = player ? player.id : null;
        
        if (player) {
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
            player.disconnected = false;
            lobby.players = new Map(Array.from(lobby.players.values()).map(p => [p.id, p]));
            lobby.sketcherOrder = lobby.sketcherOrder.map(remap);
            lobby.currentSketcherId = remap(lobby.currentSketcherId);
            lobby.hostId = remap(lobby.hostId);
            lobby.returningHostId = remap(lobby.returningHostId);
            lobby.guesses.forEach(g => {
                g.playerId = remap(g.playerId);
            });
            socket.join(lobby.id);
            socket.lobbyId = lobby.id;
        } else {
            // Removed after the grace period: rejoin as a new player if the game allows it
            const playerName = parsePlayerName(data.playerName);
            if (lobby.gameState !== 'waiting' || !playerName) {
                socket.emit('rejoinFailed', { message: 'Game already in progress' });
                return;
            }
            player = addPlayer(lobby, socket, playerName);
        }
        
        // The original host gets the role back; anyone takes over from a host who is still gone
        const host = lobby.players.get(lobby.hostId);
        const isReturningHost = lobby.returningHostId === socket.id;
        if (isReturningHost) lobby.returningHostId = null;
        if (lobby.hostId !== socket.id && (isReturningHost || !host || host.disconnected)) {
            setHost(lobby, player);
        }
        const isHost = lobby.hostId === socket.id;
        
        socket.emit('rejoinSuccess', {
            lobbyId: lobby.id,
            rejoinToken: player.rejoinToken,
            isHost: isHost,
            settings: lobbySettings(lobby),
            customWords: isHost ? lobby.customWords : undefined,
            ...gameStateFor(lobby)
        });
        if (lobby.gameState === 'finished' && lobby.lastRoundEnd) {
            socket.emit('roundEnded', lobby.lastRoundEnd);
        }
        
        // Notify other players about reconnection
        io.to(lobby.id).emit('playerReconnected', {
            playerId: socket.id,
            previousId: previousId,
            playerName: player.name,
            players: publicPlayers(lobby)
        });
    });
    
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
