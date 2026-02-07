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

// Fault tolerance: Round state snapshot for rollback capability
function createRoundStateSnapshot(lobby) {
    return {
        gameState: lobby.gameState,
        currentSketcherId: lobby.currentSketcherId,
        currentTopic: lobby.currentTopic,
        topicChoices: [...lobby.topicChoices],
        drawingData: [...lobby.drawingData],
        guesses: [...lobby.guesses],
        roundStartTime: lobby.roundStartTime,
        currentRound: lobby.currentRound,
        revealedIndices: [...lobby.revealedIndices],
        currentHint: lobby.currentHint,
        playerScores: new Map(Array.from(lobby.players.entries()).map(([id, p]) => [id, p.score])),
        playerGuessStatus: new Map(Array.from(lobby.players.entries()).map(([id, p]) => [id, p.hasGuessed]))
    };
}

// Fault tolerance: Restore round state from snapshot
function restoreRoundState(lobby, snapshot) {
    lobby.gameState = snapshot.gameState;
    lobby.currentSketcherId = snapshot.currentSketcherId;
    lobby.currentTopic = snapshot.currentTopic;
    lobby.topicChoices = [...snapshot.topicChoices];
    lobby.drawingData = [...snapshot.drawingData];
    lobby.guesses = [...snapshot.guesses];
    lobby.roundStartTime = snapshot.roundStartTime;
    lobby.currentRound = snapshot.currentRound;
    lobby.revealedIndices = [...snapshot.revealedIndices];
    lobby.currentHint = snapshot.currentHint;
    
    // Restore scores
    for (const [id, score] of snapshot.playerScores) {
        const player = lobby.players.get(id);
        if (player) {
            player.score = score;
            lobby.scores.set(id, score);
        }
    }
    
    // Restore guess status
    for (const [id, hasGuessed] of snapshot.playerGuessStatus) {
        const player = lobby.players.get(id);
        if (player) {
            player.hasGuessed = hasGuessed;
        }
    }
}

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

// Check if guess is too close to answer (anti-cheese)
function isGuessTooClose(guess, answer) {
    const normalizedGuess = guess.toLowerCase().replace(/\s+/g, '');
    const normalizedAnswer = answer.toLowerCase().replace(/\s+/g, '');
    
    // Check for substring matches (e.g., "c a t" for "cat")
    if (normalizedGuess === normalizedAnswer) {
        return false; // Exact match is valid
    }
    
    // Check if removing spaces from guess would match answer
    const guessNoSpaces = guess.replace(/\s+/g, '').toLowerCase();
    if (guessNoSpaces === normalizedAnswer && guess !== answer.toLowerCase()) {
        return true; // Cheesy spacing attempt
    }
    
    // Check Levenshtein distance - if too close but not exact, block it
    const distance = levenshteinDistance(normalizedGuess, normalizedAnswer);
    const threshold = Math.max(1, Math.floor(normalizedAnswer.length * 0.2)); // 20% of word length
    
    if (distance > 0 && distance <= threshold && distance < normalizedAnswer.length) {
        return true; // Too close to be a legitimate guess
    }
    
    return false;
}

// Check if guess contains the answer (for spoiler detection)
function containsAnswer(guess, answer) {
    // Normalize both for comparison
    const normalizedGuess = guess.toLowerCase().replace(/\s+/g, '');
    const normalizedAnswer = answer.toLowerCase().replace(/\s+/g, '');
    
    // Check if the guess contains the answer as a substring
    if (normalizedGuess.includes(normalizedAnswer)) {
        return true;
    }
    
    // Check individual words in multi-word answers
    const answerWords = answer.toLowerCase().split(/\s+/);
    for (const word of answerWords) {
        if (word.length >= MIN_WORD_LENGTH_FOR_CENSORING && normalizedGuess.includes(word)) {
            return true;
        }
    }
    
    return false;
}

// Censor a word by replacing letters with #
function censorWord(guess, answer) {
    const answerLower = answer.toLowerCase();
    const answerWords = answerLower.split(/\s+/);
    let result = guess;
    
    // Replace matching words with # characters
    for (const word of answerWords) {
        if (word.length >= MIN_WORD_LENGTH_FOR_CENSORING) {
            // Create regex that matches the word case-insensitively
            const regex = new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
            result = result.replace(regex, '#'.repeat(word.length));
        }
    }
    
    // If the entire answer (without spaces) appears, censor it too
    const answerNoSpaces = answerLower.replace(/\s+/g, '');
    const regexNoSpaces = new RegExp(answerNoSpaces.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    result = result.replace(regexNoSpaces, '#'.repeat(answerNoSpaces.length));
    
    return result;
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

function createLobby(lobbyId, creatorId, creatorName) {
    const lobby = {
        id: lobbyId,
        hostId: creatorId,
        players: new Map(),
        gameState: 'waiting', // waiting, choosing, drawing, finished
        currentSketcherId: null,
        currentTopic: null,
        topicChoices: [],
        drawingData: [],
        guesses: [],
        scores: new Map(),
        roundStartTime: null,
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
        shouldResetScores: false,
        customWords: [], // Custom words added by host
        useCustomWordsOnly: false, // Whether to use only custom words
        // Word pack settings
        selectedDifficulties: ['easy', 'medium'],
        selectedCategories: ['general'],
        // Rate limiting for guesses (player id -> last guess timestamp)
        lastGuessTime: new Map(),
        guessRateLimitMs: 400, // 400ms between guesses
        // Chat messages
        chatMessages: [],
        // Fault tolerance: Round state snapshot for rollback
        roundStateSnapshot: null,
        // Fault tolerance: Track disconnection timeouts
        disconnectionTimeouts: new Map()
    };
    
    lobby.players.set(creatorId, {
        id: creatorId,
        name: creatorName,
        score: 0,
        hasGuessed: false
    });
    lobby.scores.set(creatorId, 0);
    
    lobbies.set(lobbyId, lobby);
    return lobby;
}

function selectNextSketcher(lobby) {
    // If no sketcher order established or we need to refresh
    if (lobby.sketcherOrder.length === 0) {
        lobby.sketcherOrder = Array.from(lobby.players.keys());
        // Fisher-Yates shuffle
        for (let i = lobby.sketcherOrder.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [lobby.sketcherOrder[i], lobby.sketcherOrder[j]] = [lobby.sketcherOrder[j], lobby.sketcherOrder[i]];
        }
    }
    
    // Get next sketcher
    const nextSketcher = lobby.sketcherOrder.shift();
    
    // If the player left, try next one
    if (!lobby.players.has(nextSketcher)) {
        if (lobby.sketcherOrder.length > 0) {
            return selectNextSketcher(lobby);
        }
        // Fallback to any player
        return Array.from(lobby.players.keys())[0];
    }
    
    return nextSketcher;
}

function startRound(lobby) {
    // Reset scores if starting a new game
    if (lobby.shouldResetScores) {
        lobby.players.forEach(player => {
            player.score = 0;
        });
        lobby.shouldResetScores = false;
    }
    
    lobby.currentRound++;
    lobby.gameState = 'choosing';
    lobby.currentSketcherId = selectNextSketcher(lobby);
    lobby.topicChoices = getRandomTopics(3, lobby);
    lobby.drawingData = [];
    lobby.guesses = [];
    lobby.roundStartTime = Date.now();
    lobby.revealedIndices = [];
    lobby.currentHint = '';
    
    // Clear any existing timers
    if (lobby.roundTimer) {
        clearTimeout(lobby.roundTimer);
        lobby.roundTimer = null;
    }
    if (lobby.hintTimer) {
        clearInterval(lobby.hintTimer);
        lobby.hintTimer = null;
    }
    
    // Clear rate limit data
    lobby.lastGuessTime.clear();
    
    // Reset hasGuessed for all players
    lobby.players.forEach(player => {
        player.hasGuessed = false;
    });
    
    // Fault tolerance: Save round state snapshot for potential rollback
    lobby.roundStateSnapshot = createRoundStateSnapshot(lobby);
}

// Generate hint string with revealed letters
function generateHint(topic, revealedIndices) {
    return topic.split('').map((char, idx) => {
        if (char === ' ') return ' ';
        if (revealedIndices.includes(idx)) return char;
        return '_';
    }).join('');
}

// Reveal a random unrevealed letter
function revealRandomLetter(lobby) {
    if (!lobby.currentTopic) return;
    
    const topic = lobby.currentTopic;
    const unrevealedIndices = [];
    
    for (let i = 0; i < topic.length; i++) {
        if (topic[i] !== ' ' && !lobby.revealedIndices.includes(i)) {
            unrevealedIndices.push(i);
        }
    }
    
    if (unrevealedIndices.length === 0) return;
    
    // Pick a random unrevealed index
    const randomIdx = unrevealedIndices[Math.floor(Math.random() * unrevealedIndices.length)];
    lobby.revealedIndices.push(randomIdx);
    lobby.currentHint = generateHint(topic, lobby.revealedIndices);
    
    // Emit hint update to all players except sketcher
    io.to(lobby.id).emit('hintUpdate', {
        wordHint: lobby.currentHint
    });
}

// Start hint timer - reveals letters progressively during drawing time
// Performance: Also sends authoritative timer ticks to clients
function startHintTimer(lobby, totalTime) {
    // If maxHints is 0, only run timer for authoritative ticks
    if (lobby.maxHints === 0) {
        const startTime = Date.now();
        let lastTickTime = 0;
        
        lobby.hintTimer = setInterval(() => {
            const elapsed = (Date.now() - startTime) / 1000;
            const remaining = Math.max(0, totalTime - elapsed);
            
            const now = Date.now();
            if (now - lastTickTime >= TIMER_TICK_INTERVAL) {
                lastTickTime = now;
                io.to(lobby.id).emit('timerTick', {
                    timeRemaining: Math.floor(remaining)
                });
            }
            
            if (remaining <= 0) {
                clearInterval(lobby.hintTimer);
                lobby.hintTimer = null;
            }
        }, 1000);
        return;
    }
    
    const hintIntervals = [];
    
    // Calculate hint reveal times based on draw time and maxHints
    // Distribute hints evenly across the round time
    const numHints = Math.min(lobby.maxHints, 3); // Cap at 3 intervals for timing
    
    if (numHints >= 1 && totalTime >= 30) {
        hintIntervals.push(Math.floor(totalTime * 0.67)); // ~67% elapsed
    }
    if (numHints >= 2 && totalTime >= 45) {
        hintIntervals.push(Math.floor(totalTime * 0.5)); // ~50% elapsed
    }
    if (numHints >= 3 && totalTime >= 60) {
        hintIntervals.push(Math.floor(totalTime * 0.33)); // ~33% elapsed
    }
    
    const startTime = Date.now();
    lobby.hintRevealed = []; // Initialize here to avoid repeated checks
    
    // Performance: Track tick count for authoritative timer
    let lastTickTime = 0;
    
    lobby.hintTimer = setInterval(() => {
        const elapsed = (Date.now() - startTime) / 1000;
        const remaining = Math.max(0, totalTime - elapsed);
        
        // Performance: Send authoritative timer tick to clients periodically
        const now = Date.now();
        if (now - lastTickTime >= TIMER_TICK_INTERVAL) {
            lastTickTime = now;
            io.to(lobby.id).emit('timerTick', {
                timeRemaining: Math.floor(remaining)
            });
        }
        
        // Check if we should reveal a hint
        for (let i = 0; i < hintIntervals.length; i++) {
            const interval = hintIntervals[i];
            // If we just passed the interval threshold (within 1 second)
            if (remaining <= (totalTime - interval) && remaining > (totalTime - interval - 1)) {
                if (!lobby.hintRevealed.includes(i)) {
                    lobby.hintRevealed.push(i);
                    revealRandomLetter(lobby);
                }
            }
        }
        
        // Clear interval if round is over
        if (remaining <= 0) {
            clearInterval(lobby.hintTimer);
            lobby.hintTimer = null;
        }
    }, 1000);
}

function calculatePoints(position, totalPlayers, timeTaken) {
    // Guessers: first place gets more points
    const basePoints = Math.max(100 - (position * 20), 10);
    
    // Bonus for quick guesses (within 30 seconds)
    const timeBonus = timeTaken < 30000 ? 20 : 0;
    
    return basePoints + timeBonus;
}

function endRound(lobby, forceEnd = false) {
    // Clear the round timer
    if (lobby.roundTimer) {
        clearTimeout(lobby.roundTimer);
        lobby.roundTimer = null;
    }
    
    // Clear hint timer
    if (lobby.hintTimer) {
        clearInterval(lobby.hintTimer);
        lobby.hintTimer = null;
    }
    
    // Store drawing data for replay before clearing
    const replayData = [...lobby.drawingData];
    
    // Award points to sketcher based on how many people guessed
    const sketcher = lobby.players.get(lobby.currentSketcherId);
    if (sketcher) {
        const sketcherPoints = lobby.guesses.length * 25;
        sketcher.score += sketcherPoints;
        lobby.scores.set(lobby.currentSketcherId, sketcher.score);
    }
    
    lobby.gameState = 'finished';
    
    // Check if game should end (all rounds completed)
    const gameEnded = lobby.currentRound >= lobby.totalRounds || forceEnd;
    
    io.to(lobby.id).emit('roundEnded', {
        topic: lobby.currentTopic,
        scores: Array.from(lobby.players.values()).map(p => ({
            name: p.name,
            score: p.score
        })).sort((a, b) => b.score - a.score),
        guesses: lobby.guesses,
        currentRound: lobby.currentRound,
        totalRounds: lobby.totalRounds,
        gameEnded: gameEnded,
        replayData: replayData // Include drawing data for replay
    });
    
    // Mark that next startGame should reset scores
    if (gameEnded) {
        lobby.currentRound = 0;
        lobby.sketcherOrder = [];
        lobby.shouldResetScores = true;
    }
    
    // Clear the round state snapshot after round ends
    lobby.roundStateSnapshot = null;
}

// Fault tolerance: Gracefully skip round when drawer disconnects during choosing
function skipRoundGracefully(lobby, reason = 'Drawer left during choosing phase') {
    // Clear any existing timers
    if (lobby.roundTimer) {
        clearTimeout(lobby.roundTimer);
        lobby.roundTimer = null;
    }
    if (lobby.hintTimer) {
        clearInterval(lobby.hintTimer);
        lobby.hintTimer = null;
    }
    
    // Notify all players about round skip
    io.to(lobby.id).emit('roundSkipped', {
        reason: reason,
        currentRound: lobby.currentRound,
        totalRounds: lobby.totalRounds
    });
    
    // Set state to finished so host can start next round
    lobby.gameState = 'finished';
    lobby.currentTopic = null;
    lobby.drawingData = [];
    lobby.guesses = [];
    
    // Clear the round state snapshot
    lobby.roundStateSnapshot = null;
}

// Fault tolerance: Transfer host to another player during active game
// Uses first connected player in insertion order (join order) for deterministic selection
function transferHostMidGame(lobby, oldHostId) {
    // Find a connected (non-disconnected) player to be new host
    // Map maintains insertion order, so first match is the earliest joined player
    let newHostId = null;
    for (const [id, player] of lobby.players) {
        if (id !== oldHostId && !player.disconnected) {
            newHostId = id;
            break;
        }
    }
    
    if (!newHostId) {
        // No connected players left, lobby will be cleaned up
        return null;
    }
    
    lobby.hostId = newHostId;
    
    // Get the socket for the new host and update their flags
    const newHostSocket = io.sockets.sockets.get(newHostId);
    if (newHostSocket) {
        newHostSocket.isHost = true;
        
        // Notify the new host
        io.to(newHostId).emit('becameHost', {
            reason: 'Previous host disconnected'
        });
    }
    
    // Notify all players about the host change
    const newHostPlayer = lobby.players.get(newHostId);
    io.to(lobby.id).emit('hostChanged', {
        newHostId: newHostId,
        newHostName: newHostPlayer ? newHostPlayer.name : 'Player'
    });
    
    return newHostId;
}

// Fault tolerance: Handle player disconnection with proper cleanup
function handlePlayerDisconnection(lobby, socket, lobbyId) {
    const player = lobby.players.get(socket.id);
    if (!player) return;
    
    // Mark player as disconnected
    player.disconnected = true;
    player.disconnectedAt = Date.now();
    
    const wasHost = lobby.hostId === socket.id;
    const wasSketcher = lobby.currentSketcherId === socket.id;
    
    // Emit immediate feedback
    io.to(lobbyId).emit('playerDisconnected', {
        playerId: socket.id,
        playerName: socket.playerName,
        players: Array.from(lobby.players.values()),
        wasHost: wasHost,
        wasSketcher: wasSketcher
    });
    
    // Handle host disconnection mid-game
    if (wasHost) {
        const newHostId = transferHostMidGame(lobby, socket.id);
        if (!newHostId) {
            // No one left, lobby will be cleaned up by timeout
            return;
        }
    }
    
    // Handle sketcher disconnection during active round
    if (wasSketcher && (lobby.gameState === 'choosing' || lobby.gameState === 'drawing')) {
        if (lobby.gameState === 'choosing') {
            // Sketcher left during choosing - gracefully skip round
            skipRoundGracefully(lobby, `${socket.playerName} (drawer) disconnected before choosing a word`);
        } else {
            // Sketcher left during drawing - end round early
            endRound(lobby);
        }
    }
    
    // Set timeout for full removal if player doesn't reconnect
    const timeoutId = setTimeout(() => {
        handlePlayerRemovalAfterTimeout(lobbyId, socket.id, socket.playerName);
    }, RECONNECTION_GRACE_PERIOD_MS);
    
    // Store timeout ID for potential cancellation on reconnect
    lobby.disconnectionTimeouts.set(socket.id, timeoutId);
}

// Fault tolerance: Remove player after timeout expires
function handlePlayerRemovalAfterTimeout(lobbyId, playerId, playerName) {
    const currentLobby = lobbies.get(lobbyId);
    if (!currentLobby) return;
    
    const currentPlayer = currentLobby.players.get(playerId);
    if (!currentPlayer || !currentPlayer.disconnected) return;
    
    // Remove disconnection timeout tracking
    currentLobby.disconnectionTimeouts.delete(playerId);
    
    // Remove player
    currentLobby.players.delete(playerId);
    currentLobby.scores.delete(playerId);
    
    if (currentLobby.players.size === 0) {
        // Clean up empty lobby
        if (currentLobby.roundTimer) {
            clearTimeout(currentLobby.roundTimer);
        }
        if (currentLobby.hintTimer) {
            clearInterval(currentLobby.hintTimer);
        }
        lobbies.delete(lobbyId);
    } else {
        io.to(lobbyId).emit('playerLeft', {
            players: Array.from(currentLobby.players.values())
        });
    }
}

// Fault tolerance: Resync timer state to all clients
function resyncTimerToClients(lobby) {
    if (!lobby.roundStartTime || lobby.gameState !== 'drawing') return;
    
    const elapsed = Math.floor((Date.now() - lobby.roundStartTime) / 1000);
    const remaining = Math.max(0, lobby.drawTime - elapsed);
    
    io.to(lobby.id).emit('timerResync', {
        timeRemaining: remaining,
        serverTime: Date.now()
    });
}

io.on('connection', (socket) => {
    console.log('New client connected:', socket.id);
    
    socket.on('createLobby', (data) => {
        // Validate player name
        if (!data.playerName || typeof data.playerName !== 'string') {
            socket.emit('error', { message: 'Invalid player name' });
            return;
        }
        const playerName = data.playerName.trim().substring(0, 20);
        if (playerName.length === 0) {
            socket.emit('error', { message: 'Player name cannot be empty' });
            return;
        }
        
        // Generate unique lobby ID
        let lobbyId;
        do {
            lobbyId = Math.random().toString(36).substring(2, 8).toUpperCase();
        } while (lobbies.has(lobbyId));
        
        const lobby = createLobby(lobbyId, socket.id, playerName);
        
        socket.join(lobbyId);
        socket.lobbyId = lobbyId;
        socket.playerName = playerName;
        socket.isHost = true;
        
        socket.emit('lobbyCreated', {
            lobbyId: lobbyId,
            players: Array.from(lobby.players.values())
        });
    });
    
    socket.on('joinLobby', (data) => {
        // Validate lobby ID format
        if (!data.lobbyId || typeof data.lobbyId !== 'string' || !/^[A-Z0-9]{6}$/.test(data.lobbyId)) {
            socket.emit('error', { message: 'Invalid lobby ID format' });
            return;
        }
        
        // Validate player name
        if (!data.playerName || typeof data.playerName !== 'string') {
            socket.emit('error', { message: 'Invalid player name' });
            return;
        }
        const playerName = data.playerName.trim().substring(0, 20);
        if (playerName.length === 0) {
            socket.emit('error', { message: 'Player name cannot be empty' });
            return;
        }
        
        const lobby = lobbies.get(data.lobbyId);
        
        if (!lobby) {
            socket.emit('error', { message: 'Lobby not found' });
            return;
        }
        
        if (lobby.gameState !== 'waiting') {
            socket.emit('error', { message: 'Game already in progress' });
            return;
        }
        
        lobby.players.set(socket.id, {
            id: socket.id,
            name: playerName,
            score: 0,
            hasGuessed: false
        });
        lobby.scores.set(socket.id, 0);
        
        socket.join(data.lobbyId);
        socket.lobbyId = data.lobbyId;
        socket.playerName = playerName;
        
        socket.emit('lobbyJoined', {
            lobbyId: data.lobbyId,
            players: Array.from(lobby.players.values()),
            settings: {
                rounds: lobby.totalRounds,
                drawTime: lobby.drawTime,
                maxHints: lobby.maxHints,
                difficulties: lobby.selectedDifficulties,
                categories: lobby.selectedCategories,
                customWordsCount: lobby.customWords.length,
                useCustomWordsOnly: lobby.useCustomWordsOnly
            }
        });
        
        io.to(data.lobbyId).emit('playerJoined', {
            players: Array.from(lobby.players.values())
        });
    });
    
    socket.on('startGame', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby) return;
        
        // Only host can start the game
        if (!socket.isHost) {
            socket.emit('error', { message: 'Only the host can start the game' });
            return;
        }
        
        if (lobby.players.size < 2) {
            socket.emit('error', { message: 'Need at least 2 players to start' });
            return;
        }
        
        // Apply game settings if provided (first round only)
        if (data && lobby.currentRound === 0) {
            if (data.rounds && Number.isInteger(data.rounds)) {
                lobby.totalRounds = Math.min(Math.max(data.rounds, 1), 20);
            }
            if (data.drawTime && Number.isInteger(data.drawTime)) {
                lobby.drawTime = Math.min(Math.max(data.drawTime, 30), 300);
            }
            if (data.maxHints !== undefined && Number.isInteger(data.maxHints)) {
                lobby.maxHints = Math.min(Math.max(data.maxHints, 0), 10);
            }
        }
        
        startRound(lobby);
        
        io.to(socket.lobbyId).emit('roundStarted', {
            sketcherId: lobby.currentSketcherId,
            gameState: lobby.gameState,
            currentRound: lobby.currentRound,
            totalRounds: lobby.totalRounds,
            players: Array.from(lobby.players.values()),
            difficulties: lobby.selectedDifficulties,
            categories: lobby.selectedCategories
        });
        
        // Send topic choices only to sketcher
        io.to(lobby.currentSketcherId).emit('topicChoices', {
            topics: lobby.topicChoices
        });
    });
    
    socket.on('selectTopic', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby || lobby.currentSketcherId !== socket.id) return;
        
        // Validate topic is one of the provided choices
        if (!data.topic || !lobby.topicChoices.includes(data.topic)) {
            socket.emit('error', { message: 'Invalid topic selection' });
            return;
        }
        
        lobby.currentTopic = data.topic;
        lobby.gameState = 'drawing';
        lobby.roundStartTime = Date.now();
        lobby.revealedIndices = [];
        lobby.hintRevealed = [];
        
        // Create word hint showing format (e.g., "___ _____" for "Ice Cream")
        lobby.currentHint = generateHint(lobby.currentTopic, []);
        
        io.to(socket.lobbyId).emit('topicSelected', {
            gameState: lobby.gameState,
            topicLength: lobby.currentTopic.length,
            wordHint: lobby.currentHint,
            drawTime: lobby.drawTime,
            drawingData: lobby.drawingData
        });
        
        // Start hint timer
        startHintTimer(lobby, lobby.drawTime);
        
        // Set a timer to end the round automatically
        lobby.roundTimer = setTimeout(() => {
            if (lobby.gameState === 'drawing') {
                endRound(lobby);
            }
        }, lobby.drawTime * 1000);
    });
    
    socket.on('endGame', () => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby) return;
        
        // Only host can end the game
        if (!socket.isHost) {
            socket.emit('error', { message: 'Only the host can end the game' });
            return;
        }
        
        if (lobby.gameState === 'choosing' || lobby.gameState === 'drawing') {
            endRound(lobby, true);
        }
    });
    
    // Return all players to lobby after game ends
    socket.on('returnToLobby', () => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby) return;
        
        // Only host can return everyone to lobby
        if (!socket.isHost) {
            socket.emit('error', { message: 'Only the host can return to lobby' });
            return;
        }
        
        // Set game state to waiting
        lobby.gameState = 'waiting';
        
        // Broadcast to all players in the lobby
        io.to(lobby.id).emit('returnedToLobby');
    });
    
    socket.on('draw', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby || lobby.currentSketcherId !== socket.id) return;
        
        // Validate drawing data
        if (!data || !data.type) return;
        
        if (data.type === 'clear') {
            // Clear is valid
            lobby.drawingData = [];
        } else if (data.type === 'line') {
            // Validate line data
            if (typeof data.x1 !== 'number' || typeof data.y1 !== 'number' ||
                typeof data.x2 !== 'number' || typeof data.y2 !== 'number' ||
                typeof data.size !== 'number' || typeof data.color !== 'string') {
                return;
            }
            
            // Validate coordinates are within canvas bounds
            if (data.x1 < 0 || data.x1 > 800 || data.y1 < 0 || data.y1 > 600 ||
                data.x2 < 0 || data.x2 > 800 || data.y2 < 0 || data.y2 > 600) {
                return;
            }
            
            // Validate size is reasonable
            if (data.size < 1 || data.size > 50) {
                return;
            }
            
            // Validate color is a hex color
            if (!/^#[0-9A-Fa-f]{6}$/.test(data.color)) {
                return;
            }
            
            // Validate opacity if provided (optional)
            if (data.opacity !== undefined && (typeof data.opacity !== 'number' || data.opacity < 0 || data.opacity > 1)) {
                return;
            }
            
            // Limit drawing data to prevent memory issues
            if (lobby.drawingData.length < 10000) {
                lobby.drawingData.push(data);
            }
        } else if (data.type === 'fill') {
            // Validate fill data
            if (typeof data.x !== 'number' || typeof data.y !== 'number' ||
                typeof data.color !== 'string') {
                return;
            }
            
            // Validate coordinates
            if (data.x < 0 || data.x > 800 || data.y < 0 || data.y > 600) {
                return;
            }
            
            // Validate color
            if (!/^#[0-9A-Fa-f]{6}$/.test(data.color)) {
                return;
            }
            
            if (lobby.drawingData.length < 10000) {
                lobby.drawingData.push(data);
            }
        } else if (data.type === 'shape') {
            // Validate shape data
            if (typeof data.shapeType !== 'string' || 
                typeof data.x1 !== 'number' || typeof data.y1 !== 'number' ||
                typeof data.x2 !== 'number' || typeof data.y2 !== 'number' ||
                typeof data.color !== 'string' || typeof data.size !== 'number') {
                return;
            }
            
            // Validate shape type (including new shapes)
            if (!['rectangle', 'circle', 'line', 'triangle', 'arrow', 'star'].includes(data.shapeType)) {
                return;
            }
            
            // Validate coordinates
            if (data.x1 < 0 || data.x1 > 800 || data.y1 < 0 || data.y1 > 600 ||
                data.x2 < 0 || data.x2 > 800 || data.y2 < 0 || data.y2 > 600) {
                return;
            }
            
            // Validate size
            if (data.size < 1 || data.size > 50) {
                return;
            }
            
            // Validate color
            if (!/^#[0-9A-Fa-f]{6}$/.test(data.color)) {
                return;
            }
            
            // Validate opacity if provided (optional)
            if (data.opacity !== undefined && (typeof data.opacity !== 'number' || data.opacity < 0 || data.opacity > 1)) {
                return;
            }
            
            if (lobby.drawingData.length < 10000) {
                lobby.drawingData.push(data);
            }
        } else if (data.type === 'undo') {
            // Remove the last drawing action
            if (lobby.drawingData.length > 0) {
                lobby.drawingData.pop();
            }
        } else {
            return; // Unknown type
        }
        
        socket.broadcast.to(socket.lobbyId).emit('drawing', data);
    });
    
    // Performance: Handle batched stroke data
    socket.on('drawBatch', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby || lobby.currentSketcherId !== socket.id) return;
        
        if (!data.strokes || !Array.isArray(data.strokes)) return;
        
        const validStrokes = [];
        
        for (const stroke of data.strokes) {
            if (!stroke || stroke.type !== 'line') continue;
            
            // Validate line data
            if (typeof stroke.x1 !== 'number' || typeof stroke.y1 !== 'number' ||
                typeof stroke.x2 !== 'number' || typeof stroke.y2 !== 'number' ||
                typeof stroke.size !== 'number' || typeof stroke.color !== 'string') {
                continue;
            }
            
            // Validate coordinates are within canvas bounds
            if (stroke.x1 < 0 || stroke.x1 > 800 || stroke.y1 < 0 || stroke.y1 > 600 ||
                stroke.x2 < 0 || stroke.x2 > 800 || stroke.y2 < 0 || stroke.y2 > 600) {
                continue;
            }
            
            // Validate size is reasonable
            if (stroke.size < 1 || stroke.size > 50) {
                continue;
            }
            
            // Validate color is a hex color
            if (!/^#[0-9A-Fa-f]{6}$/.test(stroke.color)) {
                continue;
            }
            
            // Validate opacity if provided (optional)
            if (stroke.opacity !== undefined && (typeof stroke.opacity !== 'number' || stroke.opacity < 0 || stroke.opacity > 1)) {
                continue;
            }
            
            validStrokes.push(stroke);
            
            // Store in drawing data (limit to prevent memory issues)
            if (lobby.drawingData.length < 10000) {
                lobby.drawingData.push(stroke);
            }
        }
        
        if (validStrokes.length > 0) {
            socket.broadcast.to(socket.lobbyId).emit('drawingBatch', { strokes: validStrokes });
        }
    });
    
    // Performance: Ping/pong for latency monitoring
    socket.on('ping', () => {
        socket.emit('pong');
    });
    
    // Performance: Request canvas state for auto-resync
    socket.on('requestCanvasState', () => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby) return;
        
        socket.emit('canvasState', {
            drawingData: lobby.drawingData
        });
    });
    
    // Fault tolerance: Request timer resync from server
    socket.on('requestTimerResync', () => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby) return;
        
        if (lobby.gameState === 'drawing' && lobby.roundStartTime) {
            const elapsed = Math.floor((Date.now() - lobby.roundStartTime) / 1000);
            const remaining = Math.max(0, lobby.drawTime - elapsed);
            
            socket.emit('timerResync', {
                timeRemaining: remaining,
                serverTime: Date.now()
            });
        }
    });
    
    // Fault tolerance: Request full game state resync
    socket.on('requestGameStateResync', () => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby) return;
        
        let drawTimeRemaining = lobby.drawTime;
        if (lobby.gameState === 'drawing' && lobby.roundStartTime) {
            const elapsed = Math.floor((Date.now() - lobby.roundStartTime) / 1000);
            drawTimeRemaining = Math.max(0, lobby.drawTime - elapsed);
        }
        
        socket.emit('gameStateResync', {
            gameState: lobby.gameState,
            currentRound: lobby.currentRound,
            totalRounds: lobby.totalRounds,
            players: Array.from(lobby.players.values()),
            isSketcher: lobby.currentSketcherId === socket.id,
            currentTopic: lobby.currentSketcherId === socket.id ? lobby.currentTopic : null,
            wordHint: lobby.currentHint || (lobby.currentTopic ? lobby.currentTopic.split('').map(char => char === ' ' ? ' ' : '_').join('') : null),
            drawingData: lobby.drawingData,
            drawTimeRemaining: drawTimeRemaining,
            serverTime: Date.now()
        });
    });
    
    socket.on('guess', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby || lobby.currentSketcherId === socket.id) return;
        
        const player = lobby.players.get(socket.id);
        if (!player || player.hasGuessed) return;
        
        // Validate guess input
        if (!data.guess || typeof data.guess !== 'string') return;
        
        // Rate limiting - check if guessing too fast
        const now = Date.now();
        const lastGuess = lobby.lastGuessTime.get(socket.id) || 0;
        if (now - lastGuess < lobby.guessRateLimitMs) {
            socket.emit('rateLimited', { 
                message: 'Slow down! Wait a moment before guessing again.',
                waitMs: lobby.guessRateLimitMs - (now - lastGuess)
            });
            return;
        }
        lobby.lastGuessTime.set(socket.id, now);
        
        const guess = data.guess.trim().replace(/\s+/g, ' ').toLowerCase();
        const rawGuess = data.guess.trim().replace(/\s+/g, ' '); // Keep original casing for display
        const correctAnswer = lobby.currentTopic.trim().replace(/\s+/g, ' ').toLowerCase();
        
        // Anti-cheese: check if guess is too close but not exact
        if (isGuessTooClose(guess, correctAnswer)) {
            socket.emit('antiCheese', { 
                message: 'Nice try! But that guess is not allowed.'
            });
            return;
        }
        
        if (guess === correctAnswer) {
            player.hasGuessed = true;
            const timeTaken = Date.now() - lobby.roundStartTime;
            const position = lobby.guesses.length;
            const points = calculatePoints(position, lobby.players.size - 1, timeTaken);
            
            player.score += points;
            lobby.scores.set(socket.id, player.score);
            
            lobby.guesses.push({
                playerId: socket.id,
                playerName: player.name,
                timeTaken: timeTaken,
                points: points
            });
            
            // Send correct guess notification to everyone (with topic for the guesser)
            // Send topic only to the player who guessed
            socket.emit('correctGuess', {
                playerName: player.name,
                points: points,
                guessCount: lobby.guesses.length,
                players: Array.from(lobby.players.values()),
                topic: lobby.currentTopic // Reveal word to the person who guessed
            });
            
            // Send to everyone else without the topic
            socket.broadcast.to(socket.lobbyId).emit('correctGuess', {
                playerName: player.name,
                points: points,
                guessCount: lobby.guesses.length,
                players: Array.from(lobby.players.values())
            });
            
            // Check if all players have guessed
            const nonSketcherPlayers = Array.from(lobby.players.values()).filter(
                p => p.id !== lobby.currentSketcherId
            );
            const allGuessed = nonSketcherPlayers.every(p => p.hasGuessed);
            
            if (allGuessed) {
                endRound(lobby);
            }
        } else {
            // Wrong guess - broadcast to all players in chat
            // Send different versions depending on whether player has guessed correctly
            const needsCensoring = containsAnswer(guess, correctAnswer);
            const censoredGuess = needsCensoring ? censorWord(rawGuess, lobby.currentTopic) : rawGuess;
            
            // Send to each player individually with appropriate censoring
            for (const [playerId, p] of lobby.players) {
                // Sketcher and players who have guessed see censored version (they know the word anyway)
                // Players who haven't guessed see raw version (censoring would give hints)
                const showCensored = playerId === lobby.currentSketcherId || p.hasGuessed;
                const guessToShow = (needsCensoring && showCensored) ? censoredGuess : rawGuess;
                
                io.to(playerId).emit('guessAttempt', {
                    playerId: socket.id,
                    playerName: player.name,
                    guess: guessToShow
                });
            }
            
            // Check for close guess (Levenshtein distance 1-2 from correct answer)
            const distance = levenshteinDistance(guess, correctAnswer);
            if (distance > 0 && distance <= 2 && guess.length >= 3) {
                io.to(socket.lobbyId).emit('closeGuess', {
                    playerId: socket.id,
                    playerName: player.name
                });
            }
            
            // Also send specific feedback to the guesser
            socket.emit('wrongGuess', { guess: rawGuess });
        }
    });
    
    // Custom words management
    socket.on('updateCustomWords', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby) return;
        
        // Only host can update custom words
        if (!socket.isHost) {
            socket.emit('error', { message: 'Only the host can update custom words' });
            return;
        }
        
        // Validate words array
        if (!Array.isArray(data.words)) {
            socket.emit('error', { message: 'Invalid words format' });
            return;
        }
        
        // Sanitize and validate each word
        const sanitizedWords = data.words
            .map(word => typeof word === 'string' ? word.trim().substring(0, 50) : '')
            .filter(word => word.length > 0 && word.length <= 50);
        
        // Limit to 100 custom words
        lobby.customWords = sanitizedWords.slice(0, 100);
        lobby.useCustomWordsOnly = Boolean(data.useCustomWordsOnly) && sanitizedWords.length >= 3;
        
        socket.emit('customWordsUpdated', {
            words: lobby.customWords,
            useCustomWordsOnly: lobby.useCustomWordsOnly
        });
        
        // Notify all players of custom words change
        io.to(socket.lobbyId).emit('settingsChanged', {
            settings: {
                rounds: lobby.totalRounds,
                drawTime: lobby.drawTime,
                maxHints: lobby.maxHints,
                difficulties: lobby.selectedDifficulties,
                categories: lobby.selectedCategories,
                customWordsCount: lobby.customWords.length,
                useCustomWordsOnly: lobby.useCustomWordsOnly
            }
        });
    });
    
    // Update game settings (rounds, draw time, hints)
    socket.on('updateGameSettings', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby) return;
        
        // Only host can update settings
        if (!socket.isHost) {
            socket.emit('error', { message: 'Only the host can update settings' });
            return;
        }
        
        // Only update settings in lobby state (before game starts)
        if (lobby.gameState !== 'lobby') return;
        
        // Validate and apply settings
        if (data.rounds && Number.isInteger(data.rounds)) {
            lobby.totalRounds = Math.min(Math.max(data.rounds, 1), 20);
        }
        if (data.drawTime && Number.isInteger(data.drawTime)) {
            lobby.drawTime = Math.min(Math.max(data.drawTime, 30), 300);
        }
        if (data.maxHints !== undefined && Number.isInteger(data.maxHints)) {
            lobby.maxHints = Math.min(Math.max(data.maxHints, 0), 10);
        }
        
        // Notify all players
        io.to(socket.lobbyId).emit('settingsChanged', {
            settings: {
                rounds: lobby.totalRounds,
                drawTime: lobby.drawTime,
                maxHints: lobby.maxHints,
                difficulties: lobby.selectedDifficulties,
                categories: lobby.selectedCategories,
                customWordsCount: lobby.customWords.length,
                useCustomWordsOnly: lobby.useCustomWordsOnly
            }
        });
    });
    
    // Update word pack settings
    socket.on('updateWordPacks', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby) return;
        
        // Only host can update word packs
        if (!socket.isHost) {
            socket.emit('error', { message: 'Only the host can update word packs' });
            return;
        }
        
        // Validate difficulties
        const validDifficulties = ['easy', 'medium', 'hard'];
        if (Array.isArray(data.difficulties)) {
            lobby.selectedDifficulties = data.difficulties.filter(d => validDifficulties.includes(d));
            if (lobby.selectedDifficulties.length === 0) {
                lobby.selectedDifficulties = ['easy', 'medium'];
            }
        }
        
        // Validate categories
        const validCategories = ['general', 'animals', 'food', 'gaming', 'anime'];
        if (Array.isArray(data.categories)) {
            lobby.selectedCategories = data.categories.filter(c => validCategories.includes(c));
            if (lobby.selectedCategories.length === 0) {
                lobby.selectedCategories = ['general'];
            }
        }
        
        socket.emit('wordPacksUpdated', {
            difficulties: lobby.selectedDifficulties,
            categories: lobby.selectedCategories
        });
        
        // Notify all players with full settings
        io.to(socket.lobbyId).emit('settingsChanged', {
            settings: {
                rounds: lobby.totalRounds,
                drawTime: lobby.drawTime,
                maxHints: lobby.maxHints,
                difficulties: lobby.selectedDifficulties,
                categories: lobby.selectedCategories,
                customWordsCount: lobby.customWords.length,
                useCustomWordsOnly: lobby.useCustomWordsOnly
            }
        });
    });
    
    // Kick player (host only)
    socket.on('kickPlayer', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby) return;
        
        // Only host can kick players
        if (lobby.hostId !== socket.id) {
            socket.emit('error', { message: 'Only the host can kick players' });
            return;
        }
        
        // Validate player ID
        if (!data.playerId || typeof data.playerId !== 'string') {
            socket.emit('error', { message: 'Invalid player ID' });
            return;
        }
        
        // Can't kick yourself
        if (data.playerId === socket.id) {
            socket.emit('error', { message: 'Cannot kick yourself' });
            return;
        }
        
        // Check if player exists
        const playerToKick = lobby.players.get(data.playerId);
        if (!playerToKick) {
            socket.emit('error', { message: 'Player not found' });
            return;
        }
        
        // Remove player from lobby
        const kickedPlayerName = playerToKick.name;
        lobby.players.delete(data.playerId);
        lobby.scores.delete(data.playerId);
        
        // Notify the kicked player
        io.to(data.playerId).emit('kicked', { 
            message: 'You have been kicked from the lobby by the host.' 
        });
        
        // Make the kicked player leave the room
        const kickedSocket = io.sockets.sockets.get(data.playerId);
        if (kickedSocket) {
            kickedSocket.leave(socket.lobbyId);
            kickedSocket.lobbyId = null;
            kickedSocket.playerName = null;
            kickedSocket.isHost = false;
        }
        
        // Notify remaining players
        io.to(socket.lobbyId).emit('playerKicked', {
            playerName: kickedPlayerName,
            players: Array.from(lobby.players.values())
        });
        
        // If kicked player was sketcher, end round
        if (lobby.currentSketcherId === data.playerId && 
            (lobby.gameState === 'choosing' || lobby.gameState === 'drawing')) {
            endRound(lobby);
        }
    });
    
    // Chat message
    socket.on('chatMessage', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby) return;
        
        const player = lobby.players.get(socket.id);
        if (!player) return;
        
        // Validate message
        if (!data.message || typeof data.message !== 'string') return;
        
        // Sanitize and limit message length
        let message = data.message.trim().substring(0, 200);
        if (message.length === 0) return;
        
        // If player has guessed correctly during drawing phase, censor the word
        // to prevent them from revealing the answer to others
        if (lobby.gameState === 'drawing' && lobby.currentTopic && 
            (player.hasGuessed || socket.id === lobby.currentSketcherId)) {
            if (containsAnswer(message.toLowerCase(), lobby.currentTopic.toLowerCase())) {
                message = censorWord(message, lobby.currentTopic);
            }
        }
        
        // Create chat message object
        const chatMessage = {
            id: Date.now(),
            playerId: socket.id,
            playerName: player.name,
            message: message,
            timestamp: Date.now()
        };
        
        // Store in lobby (limit to last 100 messages)
        lobby.chatMessages.push(chatMessage);
        if (lobby.chatMessages.length > 100) {
            lobby.chatMessages.shift();
        }
        
        // Broadcast to all players in lobby
        io.to(socket.lobbyId).emit('chatMessage', chatMessage);
    });
    
    // Emoji reaction
    socket.on('emojiReaction', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby) return;
        
        const player = lobby.players.get(socket.id);
        if (!player) return;
        
        // Validate emoji - allow only specific emojis
        const allowedEmojis = ['👍', '😂', '😮', '🔥', '❤️', '👏'];
        if (!data.emoji || !allowedEmojis.includes(data.emoji)) return;
        
        // Rate limiting for reactions (500ms between reactions)
        const now = Date.now();
        const lastReaction = player.lastReactionTime || 0;
        if (now - lastReaction < 500) return;
        player.lastReactionTime = now;
        
        // Broadcast reaction to all players in lobby
        io.to(socket.lobbyId).emit('emojiReaction', {
            playerId: socket.id,
            playerName: player.name,
            emoji: data.emoji
        });
    });
    
    // Leave lobby
    socket.on('leaveLobby', () => {
        if (socket.lobbyId) {
            const lobby = lobbies.get(socket.lobbyId);
            if (lobby) {
                lobby.players.delete(socket.id);
                socket.leave(socket.lobbyId);
                
                if (lobby.players.size === 0) {
                    // Clear timer before deleting lobby
                    if (lobby.roundTimer) {
                        clearTimeout(lobby.roundTimer);
                    }
                    lobbies.delete(socket.lobbyId);
                } else {
                    // If this was the host, transfer host to first remaining player
                    if (socket.isHost) {
                        const newHostId = Array.from(lobby.players.keys())[0];
                        lobby.hostId = newHostId;
                        io.to(newHostId).emit('becameHost');
                    }
                    
                    io.to(socket.lobbyId).emit('playerLeft', {
                        players: Array.from(lobby.players.values())
                    });
                    
                    // If sketcher left during game, end round
                    if (lobby.currentSketcherId === socket.id && 
                        (lobby.gameState === 'choosing' || lobby.gameState === 'drawing')) {
                        endRound(lobby);
                    }
                }
                
                socket.lobbyId = null;
                socket.playerName = null;
                socket.isHost = false;
                
                socket.emit('leftLobby');
            }
        }
    });
    
    // Reconnection support
    socket.on('rejoinLobby', (data) => {
        // Validate lobby ID format
        if (!data.lobbyId || typeof data.lobbyId !== 'string' || !/^[A-Z0-9]{6}$/.test(data.lobbyId)) {
            socket.emit('rejoinFailed', { message: 'Invalid lobby ID' });
            return;
        }
        
        // Validate player name
        if (!data.playerName || typeof data.playerName !== 'string') {
            socket.emit('rejoinFailed', { message: 'Invalid player name' });
            return;
        }
        const playerName = data.playerName.trim().substring(0, 20);
        if (playerName.length === 0) {
            socket.emit('rejoinFailed', { message: 'Player name cannot be empty' });
            return;
        }
        
        const lobby = lobbies.get(data.lobbyId);
        
        if (!lobby) {
            socket.emit('rejoinFailed', { message: 'Lobby not found' });
            return;
        }
        
        // Check if player was in this lobby by name
        let existingPlayer = null;
        for (const [id, player] of lobby.players) {
            if (player.name === playerName) {
                existingPlayer = { id, player };
                break;
            }
        }
        
        // Add player to lobby (either rejoin or new join)
        const isRejoining = existingPlayer !== null;
        const wasHost = data.wasHost && lobby.hostId === existingPlayer?.id;
        
        if (existingPlayer) {
            // Fault tolerance: Cancel the disconnection timeout
            const existingTimeout = lobby.disconnectionTimeouts.get(existingPlayer.id);
            if (existingTimeout) {
                clearTimeout(existingTimeout);
                lobby.disconnectionTimeouts.delete(existingPlayer.id);
            }
            
            // Remove old player entry
            lobby.players.delete(existingPlayer.id);
            lobby.scores.delete(existingPlayer.id);
            
            // Update references if this was the sketcher
            if (lobby.currentSketcherId === existingPlayer.id) {
                lobby.currentSketcherId = socket.id;
            }
            
            // Update sketcher order if needed
            const orderIdx = lobby.sketcherOrder.indexOf(existingPlayer.id);
            if (orderIdx !== -1) {
                lobby.sketcherOrder[orderIdx] = socket.id;
            }
            
            // Preserve score and clear disconnected flag
            lobby.players.set(socket.id, {
                id: socket.id,
                name: playerName,
                score: existingPlayer.player.score,
                hasGuessed: existingPlayer.player.hasGuessed,
                disconnected: false,
                disconnectedAt: null
            });
            lobby.scores.set(socket.id, existingPlayer.player.score);
            
            // Transfer host if necessary
            if (wasHost) {
                lobby.hostId = socket.id;
            }
        } else {
            // New player joining an existing game
            if (lobby.gameState !== 'waiting') {
                socket.emit('rejoinFailed', { message: 'Game already in progress' });
                return;
            }
            
            lobby.players.set(socket.id, {
                id: socket.id,
                name: playerName,
                score: 0,
                hasGuessed: false
            });
            lobby.scores.set(socket.id, 0);
        }
        
        socket.join(data.lobbyId);
        socket.lobbyId = data.lobbyId;
        socket.playerName = playerName;
        socket.isHost = lobby.hostId === socket.id;
        
        // Calculate remaining draw time if in drawing state
        let drawTimeRemaining = lobby.drawTime;
        if (lobby.gameState === 'drawing' && lobby.roundStartTime) {
            const elapsed = Math.floor((Date.now() - lobby.roundStartTime) / 1000);
            drawTimeRemaining = Math.max(0, lobby.drawTime - elapsed);
        }
        
        // Send appropriate response based on game state
        socket.emit('rejoinSuccess', {
            lobbyId: data.lobbyId,
            players: Array.from(lobby.players.values()),
            isHost: socket.isHost,
            gameState: lobby.gameState,
            currentRound: lobby.currentRound,
            totalRounds: lobby.totalRounds,
            isSketcher: lobby.currentSketcherId === socket.id,
            currentTopic: lobby.currentSketcherId === socket.id ? lobby.currentTopic : null,
            wordHint: lobby.currentHint || (lobby.currentTopic ? lobby.currentTopic.split('').map(char => char === ' ' ? ' ' : '_').join('') : null),
            drawingData: lobby.drawingData,
            drawTime: lobby.drawTime,
            drawTimeRemaining: drawTimeRemaining,
            serverTime: Date.now()
        });
        
        // Notify other players about reconnection
        io.to(data.lobbyId).emit('playerReconnected', {
            playerId: socket.id,
            playerName: playerName,
            players: Array.from(lobby.players.values())
        });
    });
    
    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
        
        if (socket.lobbyId) {
            const lobby = lobbies.get(socket.lobbyId);
            if (lobby) {
                // Use the fault tolerance handler
                handlePlayerDisconnection(lobby, socket, socket.lobbyId);
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
