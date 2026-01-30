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
const topics = [
    'Cat', 'Dog', 'House', 'Tree', 'Car', 'Flower', 'Sun', 'Moon',
    'Mountain', 'Beach', 'Pizza', 'Hamburger', 'Ice Cream', 'Rainbow',
    'Butterfly', 'Fish', 'Bird', 'Elephant', 'Castle', 'Robot',
    'Rocket', 'Guitar', 'Piano', 'Camera', 'Book', 'Computer',
    'Phone', 'Watch', 'Glasses', 'Hat', 'Shoe', 'Chair', 'Table',
    'Cup', 'Bottle', 'Umbrella', 'Balloon', 'Clock', 'Key', 'Heart'
];

function getRandomTopics(count = 3, lobby = null) {
    // Use custom words if available and configured
    let wordPool = [...topics];
    
    if (lobby && lobby.customWords && lobby.customWords.length > 0) {
        if (lobby.useCustomWordsOnly && lobby.customWords.length >= count) {
            wordPool = [...lobby.customWords];
        } else {
            // Mix custom words with default words
            wordPool = [...topics, ...lobby.customWords];
        }
    }
    
    // Fisher-Yates shuffle for uniform distribution
    const shuffled = [...wordPool];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled.slice(0, count);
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
        sketcherOrder: [],
        shouldResetScores: false,
        customWords: [], // Custom words added by host
        useCustomWordsOnly: false // Whether to use only custom words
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
    
    // Clear any existing timer
    if (lobby.roundTimer) {
        clearTimeout(lobby.roundTimer);
        lobby.roundTimer = null;
    }
    
    // Reset hasGuessed for all players
    lobby.players.forEach(player => {
        player.hasGuessed = false;
    });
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
        gameEnded: gameEnded
    });
    
    // Mark that next startGame should reset scores
    if (gameEnded) {
        lobby.currentRound = 0;
        lobby.sketcherOrder = [];
        lobby.shouldResetScores = true;
    }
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
            players: Array.from(lobby.players.values())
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
        }
        
        startRound(lobby);
        
        io.to(socket.lobbyId).emit('roundStarted', {
            sketcherId: lobby.currentSketcherId,
            gameState: lobby.gameState,
            currentRound: lobby.currentRound,
            totalRounds: lobby.totalRounds,
            players: Array.from(lobby.players.values())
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
        
        // Create word hint showing format (e.g., "___ _____" for "Ice Cream")
        const wordHint = lobby.currentTopic.split('').map(char => char === ' ' ? ' ' : '_').join('');
        
        io.to(socket.lobbyId).emit('topicSelected', {
            gameState: lobby.gameState,
            topicLength: lobby.currentTopic.length,
            wordHint: wordHint,
            drawTime: lobby.drawTime,
            drawingData: lobby.drawingData
        });
        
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
            if (data.size < 1 || data.size > 20) {
                return;
            }
            
            // Validate color is a hex color
            if (!/^#[0-9A-Fa-f]{6}$/.test(data.color)) {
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
            
            // Validate shape type
            if (!['rectangle', 'circle', 'line'].includes(data.shapeType)) {
                return;
            }
            
            // Validate coordinates
            if (data.x1 < 0 || data.x1 > 800 || data.y1 < 0 || data.y1 > 600 ||
                data.x2 < 0 || data.x2 > 800 || data.y2 < 0 || data.y2 > 600) {
                return;
            }
            
            // Validate size
            if (data.size < 1 || data.size > 20) {
                return;
            }
            
            // Validate color
            if (!/^#[0-9A-Fa-f]{6}$/.test(data.color)) {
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
    
    socket.on('guess', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby || lobby.currentSketcherId === socket.id) return;
        
        const player = lobby.players.get(socket.id);
        if (player.hasGuessed) return;
        
        // Validate guess input
        if (!data.guess || typeof data.guess !== 'string') return;
        
        const guess = data.guess.trim().replace(/\s+/g, ' ').toLowerCase();
        const correctAnswer = lobby.currentTopic.trim().replace(/\s+/g, ' ').toLowerCase();
        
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
            
            io.to(socket.lobbyId).emit('correctGuess', {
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
            socket.emit('wrongGuess');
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
            // Remove old player entry
            lobby.players.delete(existingPlayer.id);
            lobby.scores.delete(existingPlayer.id);
            
            // Update references if this was the sketcher
            if (lobby.currentSketcherId === existingPlayer.id) {
                lobby.currentSketcherId = socket.id;
            }
            
            // Preserve score
            lobby.players.set(socket.id, {
                id: socket.id,
                name: playerName,
                score: existingPlayer.player.score,
                hasGuessed: existingPlayer.player.hasGuessed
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
            wordHint: lobby.currentTopic ? lobby.currentTopic.split('').map(char => char === ' ' ? ' ' : '_').join('') : null,
            drawingData: lobby.drawingData,
            drawTime: lobby.drawTime
        });
        
        // Notify other players
        io.to(data.lobbyId).emit('playerJoined', {
            players: Array.from(lobby.players.values())
        });
    });
    
    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
        
        if (socket.lobbyId) {
            const lobby = lobbies.get(socket.lobbyId);
            if (lobby) {
                // Don't immediately remove the player - keep them for potential reconnection
                // But mark them as disconnected (we'll clean up via a timeout in production)
                const player = lobby.players.get(socket.id);
                if (player) {
                    player.disconnected = true;
                    player.disconnectedAt = Date.now();
                }
                
                // For now, still emit player left for immediate feedback
                // The player can rejoin if they reconnect quickly
                io.to(socket.lobbyId).emit('playerDisconnected', {
                    playerId: socket.id,
                    playerName: socket.playerName,
                    players: Array.from(lobby.players.values())
                });
                
                // Set a timeout to fully remove player if they don't reconnect
                setTimeout(() => {
                    const currentLobby = lobbies.get(socket.lobbyId);
                    if (currentLobby) {
                        const currentPlayer = currentLobby.players.get(socket.id);
                        if (currentPlayer && currentPlayer.disconnected) {
                            currentLobby.players.delete(socket.id);
                            
                            if (currentLobby.players.size === 0) {
                                if (currentLobby.roundTimer) {
                                    clearTimeout(currentLobby.roundTimer);
                                }
                                lobbies.delete(socket.lobbyId);
                            } else {
                                io.to(socket.lobbyId).emit('playerLeft', {
                                    players: Array.from(currentLobby.players.values())
                                });
                                
                                // If sketcher left during game, end round
                                if (currentLobby.currentSketcherId === socket.id && 
                                    (currentLobby.gameState === 'choosing' || currentLobby.gameState === 'drawing')) {
                                    endRound(currentLobby);
                                }
                            }
                        }
                    }
                }, 30000); // 30 second timeout for reconnection
            }
        }
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
