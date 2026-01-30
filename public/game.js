const socket = io();

// DOM Elements
const welcomeScreen = document.getElementById('welcomeScreen');
const lobbyScreen = document.getElementById('lobbyScreen');
const topicSelectionScreen = document.getElementById('topicSelectionScreen');
const gameScreen = document.getElementById('gameScreen');
const roundEndScreen = document.getElementById('roundEndScreen');

const playerNameInput = document.getElementById('playerNameInput');
const createLobbyBtn = document.getElementById('createLobbyBtn');
const joinLobbyBtn = document.getElementById('joinLobbyBtn');
const joinLobbyForm = document.getElementById('joinLobbyForm');
const lobbyIdInput = document.getElementById('lobbyIdInput');
const joinBtn = document.getElementById('joinBtn');

const lobbyIdDisplay = document.getElementById('lobbyIdDisplay');
const playersListItems = document.getElementById('playersListItems');
const startGameBtn = document.getElementById('startGameBtn');
const waitingMessage = document.getElementById('waitingMessage');
const lobbySettings = document.getElementById('lobbySettings');
const roundsInput = document.getElementById('roundsInput');
const drawTimeInput = document.getElementById('drawTimeInput');

const topicChoices = document.getElementById('topicChoices');
const drawingCanvas = document.getElementById('drawingCanvas');
const ctx = drawingCanvas.getContext('2d');
const drawingTools = document.getElementById('drawingTools');
const colorPicker = document.getElementById('colorPicker');
const colorButtons = document.querySelectorAll('.color-btn');
const brushSize = document.getElementById('brushSize');
const brushSizeValue = document.getElementById('brushSizeValue');
const clearCanvasBtn = document.getElementById('clearCanvasBtn');
const eraserBtn = document.getElementById('eraserBtn');
const penBtn = document.getElementById('penBtn');

const guessInput = document.getElementById('guessInput');
const guessField = document.getElementById('guessField');
const submitGuessBtn = document.getElementById('submitGuessBtn');

const currentSketcherInfo = document.getElementById('currentSketcherInfo');
const topicInfo = document.getElementById('topicInfo');
const roundInfo = document.getElementById('roundInfo');
const timerDisplay = document.getElementById('timerDisplay');
const playersScoresList = document.getElementById('playersScoresList');
const gameMessages = document.getElementById('gameMessages');
const endGameBtn = document.getElementById('endGameBtn');

const revealedTopic = document.getElementById('revealedTopic');
const finalScoresList = document.getElementById('finalScoresList');
const newRoundBtn = document.getElementById('newRoundBtn');

const errorMessage = document.getElementById('errorMessage');

// Game state
let myPlayerId = null;
let myPlayerName = null;
let currentLobbyId = null;
let isHost = false;
let isSketcher = false;
let isDrawing = false;
let isErasing = false;
let lastX = 0;
let lastY = 0;
let timerInterval = null;
let currentRound = 1;
let totalRounds = 3;
let currentPlayers = [];

// Event Listeners
createLobbyBtn.addEventListener('click', () => {
    const name = playerNameInput.value.trim();
    if (!name) {
        showError('Please enter your name');
        return;
    }
    myPlayerName = name;
    socket.emit('createLobby', { playerName: name });
});

joinLobbyBtn.addEventListener('click', () => {
    joinLobbyForm.classList.toggle('hidden');
});

joinBtn.addEventListener('click', () => {
    const name = playerNameInput.value.trim();
    const lobbyId = lobbyIdInput.value.trim().toUpperCase();
    
    if (!name || !lobbyId) {
        showError('Please enter your name and lobby ID');
        return;
    }
    
    myPlayerName = name;
    socket.emit('joinLobby', { playerName: name, lobbyId: lobbyId });
});

startGameBtn.addEventListener('click', () => {
    const rounds = parseInt(roundsInput.value) || 3;
    const drawTime = parseInt(drawTimeInput.value) || 90;
    socket.emit('startGame', { rounds: rounds, drawTime: drawTime });
});

clearCanvasBtn.addEventListener('click', () => {
    ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
    socket.emit('draw', { type: 'clear' });
});

eraserBtn.addEventListener('click', () => {
    isErasing = true;
    eraserBtn.classList.add('active-tool');
    penBtn.classList.remove('active-tool');
});

penBtn.addEventListener('click', () => {
    isErasing = false;
    penBtn.classList.add('active-tool');
    eraserBtn.classList.remove('active-tool');
});

submitGuessBtn.addEventListener('click', submitGuess);
guessField.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        submitGuess();
    }
});

newRoundBtn.addEventListener('click', () => {
    socket.emit('startGame');
});

endGameBtn.addEventListener('click', () => {
    if (confirm('Are you sure you want to end the game early?')) {
        socket.emit('endGame');
    }
});

// Color preset buttons
colorButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        const color = btn.dataset.color;
        colorPicker.value = color;
        updateActiveColorButton(btn);
    });
});

colorPicker.addEventListener('input', () => {
    // Remove active state from preset buttons when using custom color
    colorButtons.forEach(btn => btn.classList.remove('active'));
});

function updateActiveColorButton(activeBtn) {
    colorButtons.forEach(btn => btn.classList.remove('active'));
    activeBtn.classList.add('active');
}

brushSize.addEventListener('input', (e) => {
    brushSizeValue.textContent = e.target.value;
});

// Canvas drawing
drawingCanvas.addEventListener('mousedown', startDrawing);
drawingCanvas.addEventListener('mousemove', draw);
drawingCanvas.addEventListener('mouseup', stopDrawing);
drawingCanvas.addEventListener('mouseout', stopDrawing);

// Touch support for mobile
drawingCanvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    const mouseEvent = new MouseEvent('mousedown', {
        clientX: touch.clientX,
        clientY: touch.clientY
    });
    drawingCanvas.dispatchEvent(mouseEvent);
});

drawingCanvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    const mouseEvent = new MouseEvent('mousemove', {
        clientX: touch.clientX,
        clientY: touch.clientY
    });
    drawingCanvas.dispatchEvent(mouseEvent);
});

drawingCanvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    const mouseEvent = new MouseEvent('mouseup', {});
    drawingCanvas.dispatchEvent(mouseEvent);
});

function getCanvasCoordinates(e) {
    const rect = drawingCanvas.getBoundingClientRect();
    // Scale coordinates to account for CSS scaling of the canvas
    const scaleX = drawingCanvas.width / rect.width;
    const scaleY = drawingCanvas.height / rect.height;
    return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
    };
}

function startDrawing(e) {
    if (!isSketcher) return;
    
    isDrawing = true;
    const coords = getCanvasCoordinates(e);
    lastX = coords.x;
    lastY = coords.y;
}

function draw(e) {
    if (!isDrawing || !isSketcher) return;
    
    const coords = getCanvasCoordinates(e);
    const x = coords.x;
    const y = coords.y;
    
    const color = isErasing ? '#FFFFFF' : colorPicker.value;
    const size = parseInt(brushSize.value, 10);
    const effectiveSize = isErasing ? Math.min(size * 2, 20) : size;
    
    drawLine(lastX, lastY, x, y, color, effectiveSize);
    
    socket.emit('draw', {
        type: 'line',
        x1: lastX,
        y1: lastY,
        x2: x,
        y2: y,
        color: color,
        size: effectiveSize
    });
    
    lastX = x;
    lastY = y;
}

function stopDrawing() {
    isDrawing = false;
}

function drawLine(x1, y1, x2, y2, color, size) {
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
}

function submitGuess() {
    const guess = guessField.value.trim();
    if (!guess) return;
    
    socket.emit('guess', { guess: guess });
    guessField.value = '';
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
    setTimeout(() => {
        errorMessage.classList.add('hidden');
    }, 3000);
}

function showScreen(screen) {
    welcomeScreen.classList.add('hidden');
    lobbyScreen.classList.add('hidden');
    topicSelectionScreen.classList.add('hidden');
    gameScreen.classList.add('hidden');
    roundEndScreen.classList.add('hidden');
    
    screen.classList.remove('hidden');
}

function startTimer(seconds) {
    clearInterval(timerInterval);
    let timeLeft = seconds;
    updateTimerDisplay(timeLeft);
    
    timerInterval = setInterval(() => {
        timeLeft--;
        updateTimerDisplay(timeLeft);
        
        if (timeLeft <= 0) {
            clearInterval(timerInterval);
        }
    }, 1000);
}

function updateTimerDisplay(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    timerDisplay.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
    
    if (seconds <= 10) {
        timerDisplay.classList.add('warning');
    } else {
        timerDisplay.classList.remove('warning');
    }
}

function stopTimer() {
    clearInterval(timerInterval);
    timerDisplay.textContent = '';
    timerDisplay.classList.remove('warning');
}

function addGameMessage(message, type = 'info') {
    const messageDiv = document.createElement('div');
    messageDiv.className = `game-message ${type}`;
    messageDiv.textContent = message;
    gameMessages.appendChild(messageDiv);
    
    // Limit messages to prevent memory issues
    while (gameMessages.children.length > 50) {
        gameMessages.removeChild(gameMessages.firstChild);
    }
    
    gameMessages.scrollTop = gameMessages.scrollHeight;
}

function updatePlayersList(players) {
    playersListItems.innerHTML = '';
    players.forEach(player => {
        const li = document.createElement('li');
        li.textContent = player.name;
        playersListItems.appendChild(li);
    });
}

function updatePlayersScores(players) {
    playersScoresList.innerHTML = '';
    players.sort((a, b) => b.score - a.score);
    players.forEach(player => {
        const li = document.createElement('li');
        li.textContent = `${player.name}: ${player.score} pts`;
        playersScoresList.appendChild(li);
    });
}

// Socket event handlers
socket.on('connect', () => {
    myPlayerId = socket.id;
});

socket.on('lobbyCreated', (data) => {
    currentLobbyId = data.lobbyId;
    isHost = true;
    lobbyIdDisplay.textContent = currentLobbyId;
    updatePlayersList(data.players);
    showScreen(lobbyScreen);
    startGameBtn.classList.remove('hidden');
    lobbySettings.classList.remove('hidden');
    waitingMessage.classList.add('hidden');
});

socket.on('lobbyJoined', (data) => {
    currentLobbyId = data.lobbyId;
    lobbyIdDisplay.textContent = currentLobbyId;
    updatePlayersList(data.players);
    showScreen(lobbyScreen);
    startGameBtn.classList.add('hidden');
    lobbySettings.classList.add('hidden');
    waitingMessage.classList.remove('hidden');
});

socket.on('playerJoined', (data) => {
    updatePlayersList(data.players);
});

socket.on('playerLeft', (data) => {
    updatePlayersList(data.players);
    // Only update scores if we're in game
    if (!gameScreen.classList.contains('hidden')) {
        updatePlayersScores(data.players);
    }
});

socket.on('roundStarted', (data) => {
    isSketcher = (data.sketcherId === myPlayerId);
    currentRound = data.currentRound || 1;
    totalRounds = data.totalRounds || 3;
    
    // Store and display players
    if (data.players) {
        currentPlayers = data.players;
        updatePlayersScores(currentPlayers);
    }
    
    roundInfo.textContent = `Round ${currentRound} of ${totalRounds}`;
    stopTimer();
    
    // Reset eraser state for new round
    isErasing = false;
    penBtn.classList.add('active-tool');
    eraserBtn.classList.remove('active-tool');
    
    if (isSketcher) {
        showScreen(topicSelectionScreen);
    } else {
        showScreen(gameScreen);
        drawingTools.classList.add('hidden');
        guessInput.classList.remove('hidden');
        currentSketcherInfo.textContent = 'Waiting for sketcher to choose a topic...';
        topicInfo.textContent = '';
        gameMessages.innerHTML = '';
        
        // Show end game button only for host
        if (isHost) {
            endGameBtn.classList.remove('hidden');
        } else {
            endGameBtn.classList.add('hidden');
        }
    }
});

socket.on('topicChoices', (data) => {
    topicChoices.innerHTML = '';
    data.topics.forEach(topic => {
        const div = document.createElement('div');
        div.className = 'topic-choice';
        div.textContent = topic;
        div.addEventListener('click', () => {
            socket.emit('selectTopic', { topic: topic });
            showScreen(gameScreen);
            drawingTools.classList.remove('hidden');
            guessInput.classList.add('hidden');
            currentSketcherInfo.textContent = 'You are the sketcher!';
            topicInfo.innerHTML = `<strong>Draw: ${topic}</strong>`;
            gameMessages.innerHTML = '';
            ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
            
            // Display current scores for sketcher
            updatePlayersScores(currentPlayers);
            
            // Show end game button only for host
            if (isHost) {
                endGameBtn.classList.remove('hidden');
            } else {
                endGameBtn.classList.add('hidden');
            }
        });
        topicChoices.appendChild(div);
    });
});

socket.on('topicSelected', (data) => {
    if (!isSketcher) {
        currentSketcherInfo.textContent = 'Sketcher is drawing...';
        // Show word hint with underscores preserving spaces (e.g., "___ _____" for "Ice Cream")
        topicInfo.innerHTML = `<span class="word-hint">${data.wordHint}</span>`;
        ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
        
        // Sync any existing drawing data
        if (data.drawingData && data.drawingData.length > 0) {
            data.drawingData.forEach(stroke => {
                if (stroke.type === 'line') {
                    drawLine(stroke.x1, stroke.y1, stroke.x2, stroke.y2, stroke.color, stroke.size);
                }
            });
        }
        
        // Re-enable guess input for new round
        guessField.disabled = false;
        submitGuessBtn.disabled = false;
        guessField.placeholder = 'Type your guess here...';
    }
    
    // Start the timer
    if (data.drawTime) {
        startTimer(data.drawTime);
    }
});

socket.on('drawing', (data) => {
    if (data.type === 'clear') {
        ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
    } else if (data.type === 'line') {
        drawLine(data.x1, data.y1, data.x2, data.y2, data.color, data.size);
    }
});

socket.on('correctGuess', (data) => {
    addGameMessage(`${data.playerName} guessed correctly! (+${data.points} pts)`, 'correct');
    
    // Update scores display
    if (data.players) {
        currentPlayers = data.players;
        updatePlayersScores(currentPlayers);
    }
    
    // Disable guess input if this player guessed correctly
    if (data.playerName === myPlayerName) {
        guessField.disabled = true;
        submitGuessBtn.disabled = true;
        guessField.placeholder = 'You guessed correctly!';
    }
});

socket.on('wrongGuess', () => {
    addGameMessage('Wrong guess, try again!', 'wrong');
});

socket.on('roundEnded', (data) => {
    stopTimer();
    revealedTopic.textContent = data.topic;
    finalScoresList.innerHTML = '';
    data.scores.forEach((player, index) => {
        const li = document.createElement('li');
        li.textContent = `${index + 1}. ${player.name}: ${player.score} pts`;
        finalScoresList.appendChild(li);
    });
    showScreen(roundEndScreen);
    
    // Hide end game button when round ends
    endGameBtn.classList.add('hidden');
    
    // Show appropriate button text and visibility based on game state
    if (isHost) {
        newRoundBtn.classList.remove('hidden');
        if (data.gameEnded) {
            newRoundBtn.textContent = 'Play Again';
        } else {
            newRoundBtn.textContent = 'Start Next Round';
        }
    } else {
        newRoundBtn.classList.add('hidden');
    }
});

socket.on('error', (data) => {
    showError(data.message);
});

socket.on('disconnect', () => {
    stopTimer();
    showError('Disconnected from server. Please refresh the page.');
});

socket.on('connect_error', () => {
    showError('Failed to connect to server. Please check your connection.');
});
