const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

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

function getRandomTopics(count = 3) {
    const shuffled = [...topics].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
}

function createLobby(lobbyId, creatorId, creatorName) {
    const lobby = {
        id: lobbyId,
        players: new Map(),
        gameState: 'waiting', // waiting, choosing, drawing, finished
        currentSketcherId: null,
        currentTopic: null,
        topicChoices: [],
        drawingData: [],
        guesses: [],
        scores: new Map(),
        roundStartTime: null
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

function selectRandomSketcher(lobby) {
    const playerIds = Array.from(lobby.players.keys());
    const randomIndex = Math.floor(Math.random() * playerIds.length);
    return playerIds[randomIndex];
}

function startRound(lobby) {
    lobby.gameState = 'choosing';
    lobby.currentSketcherId = selectRandomSketcher(lobby);
    lobby.topicChoices = getRandomTopics(3);
    lobby.drawingData = [];
    lobby.guesses = [];
    lobby.roundStartTime = Date.now();
    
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

io.on('connection', (socket) => {
    console.log('New client connected:', socket.id);
    
    socket.on('createLobby', (data) => {
        const lobbyId = Math.random().toString(36).substring(2, 8).toUpperCase();
        const lobby = createLobby(lobbyId, socket.id, data.playerName);
        
        socket.join(lobbyId);
        socket.lobbyId = lobbyId;
        socket.playerName = data.playerName;
        
        socket.emit('lobbyCreated', {
            lobbyId: lobbyId,
            players: Array.from(lobby.players.values())
        });
    });
    
    socket.on('joinLobby', (data) => {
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
            name: data.playerName,
            score: 0,
            hasGuessed: false
        });
        lobby.scores.set(socket.id, 0);
        
        socket.join(data.lobbyId);
        socket.lobbyId = data.lobbyId;
        socket.playerName = data.playerName;
        
        socket.emit('lobbyJoined', {
            lobbyId: data.lobbyId,
            players: Array.from(lobby.players.values())
        });
        
        io.to(data.lobbyId).emit('playerJoined', {
            players: Array.from(lobby.players.values())
        });
    });
    
    socket.on('startGame', () => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby) return;
        
        if (lobby.players.size < 2) {
            socket.emit('error', { message: 'Need at least 2 players to start' });
            return;
        }
        
        startRound(lobby);
        
        io.to(socket.lobbyId).emit('roundStarted', {
            sketcherId: lobby.currentSketcherId,
            gameState: lobby.gameState
        });
        
        // Send topic choices only to sketcher
        io.to(lobby.currentSketcherId).emit('topicChoices', {
            topics: lobby.topicChoices
        });
    });
    
    socket.on('selectTopic', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby || lobby.currentSketcherId !== socket.id) return;
        
        lobby.currentTopic = data.topic;
        lobby.gameState = 'drawing';
        
        io.to(socket.lobbyId).emit('topicSelected', {
            gameState: lobby.gameState,
            topicLength: lobby.currentTopic.length
        });
    });
    
    socket.on('draw', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby || lobby.currentSketcherId !== socket.id) return;
        
        lobby.drawingData.push(data);
        socket.broadcast.to(socket.lobbyId).emit('drawing', data);
    });
    
    socket.on('guess', (data) => {
        const lobby = lobbies.get(socket.lobbyId);
        if (!lobby || lobby.currentSketcherId === socket.id) return;
        
        const player = lobby.players.get(socket.id);
        if (player.hasGuessed) return;
        
        const guess = data.guess.trim().toLowerCase();
        const correctAnswer = lobby.currentTopic.toLowerCase();
        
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
                guessCount: lobby.guesses.length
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
    
    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
        
        if (socket.lobbyId) {
            const lobby = lobbies.get(socket.lobbyId);
            if (lobby) {
                lobby.players.delete(socket.id);
                
                if (lobby.players.size === 0) {
                    lobbies.delete(socket.lobbyId);
                } else {
                    io.to(socket.lobbyId).emit('playerLeft', {
                        players: Array.from(lobby.players.values())
                    });
                    
                    // If sketcher left during game, end round
                    if (lobby.currentSketcherId === socket.id && lobby.gameState !== 'waiting') {
                        endRound(lobby);
                    }
                }
            }
        }
    });
});

function endRound(lobby) {
    // Award points to sketcher based on how many people guessed
    const sketcher = lobby.players.get(lobby.currentSketcherId);
    if (sketcher) {
        const sketcherPoints = lobby.guesses.length * 25;
        sketcher.score += sketcherPoints;
        lobby.scores.set(lobby.currentSketcherId, sketcher.score);
    }
    
    lobby.gameState = 'finished';
    
    io.to(lobby.id).emit('roundEnded', {
        topic: lobby.currentTopic,
        scores: Array.from(lobby.players.values()).map(p => ({
            name: p.name,
            score: p.score
        })).sort((a, b) => b.score - a.score),
        guesses: lobby.guesses
    });
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
