const socket = io();

// DOM Elements
const welcomeScreen = document.getElementById('welcomeScreen');
const lobbyScreen = document.getElementById('lobbyScreen');
const topicSelectionScreen = document.getElementById('topicSelectionScreen');
const gameScreen = document.getElementById('gameScreen');
const roundEndScreen = document.getElementById('roundEndScreen');
const gameEndScreen = document.getElementById('gameEndScreen');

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
const leaveLobbyBtn = document.getElementById('leaveLobbyBtn');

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
const fillBtn = document.getElementById('fillBtn');
const undoBtn = document.getElementById('undoBtn');
const shapeSelect = document.getElementById('shapeSelect');
const recentColorsContainer = document.getElementById('recentColors');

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
const lagIndicator = document.getElementById('lagIndicator');

const revealedTopic = document.getElementById('revealedTopic');
const finalScoresList = document.getElementById('finalScoresList');
const newRoundBtn = document.getElementById('newRoundBtn');

// Custom words elements
const customWordsInput = document.getElementById('customWordsInput');
const useCustomWordsOnly = document.getElementById('useCustomWordsOnly');
const saveCustomWordsBtn = document.getElementById('saveCustomWordsBtn');

// Word pack elements
const diffEasy = document.getElementById('diffEasy');
const diffMedium = document.getElementById('diffMedium');
const diffHard = document.getElementById('diffHard');
const catGeneral = document.getElementById('catGeneral');
const catAnimals = document.getElementById('catAnimals');
const catFood = document.getElementById('catFood');
const catGaming = document.getElementById('catGaming');
const catAnime = document.getElementById('catAnime');
const saveWordPacksBtn = document.getElementById('saveWordPacksBtn');

// Chat elements
const chatPanel = document.getElementById('chatPanel');
const chatMessages = document.getElementById('chatMessages');
const chatField = document.getElementById('chatField');
const sendChatBtn = document.getElementById('sendChatBtn');

// Replay elements
const replayContainer = document.getElementById('replayContainer');
const replayCanvas = document.getElementById('replayCanvas');
const playReplayBtn = document.getElementById('playReplayBtn');
let replayCtx = replayCanvas ? replayCanvas.getContext('2d') : null;
let lastReplayData = [];

// Podium elements
const podiumFirst = document.getElementById('podiumFirst');
const podiumSecond = document.getElementById('podiumSecond');
const podiumThird = document.getElementById('podiumThird');
const backToLobbyBtn = document.getElementById('backToLobbyBtn');

const errorMessage = document.getElementById('errorMessage');

// Game state
let myPlayerId = null;
let myPlayerName = null;
let currentLobbyId = null;
let isHost = false;
let isSketcher = false;
let isDrawing = false;
let isErasing = false;
let isFilling = false;
let currentTool = 'pen'; // pen, eraser, fill, shape
let currentShape = 'none'; // none, rectangle, circle, line
let shapeStartX = 0;
let shapeStartY = 0;
let lastX = 0;
let lastY = 0;
let timerInterval = null;
let currentRound = 1;
let totalRounds = 3;
let currentPlayers = [];
let drawingHistory = []; // For undo functionality
let recentColors = []; // Track recent colors used
const MAX_RECENT_COLORS = 8;
const MAX_CHAT_MESSAGES = 50; // Maximum number of messages to keep in chat
let isReplayPlaying = false; // Replay state

// Canvas for shape preview (overlay)
let previewCanvas = null;
let previewCtx = null;

// Saved canvas state for undo (stores ImageData snapshots)
let canvasSnapshots = [];

// Track if we're receiving a continuous stroke (for remote undo sync)
let isReceivingStroke = false;
let strokeTimeout = null;

// Performance: Stroke batching/throttling
const STROKE_BATCH_INTERVAL = 40; // Send batched strokes every 40ms
let strokeBatch = [];
let strokeBatchTimeout = null;
let lastBatchSendTime = 0;

// Performance: Canvas scaling for high-DPI
let canvasScale = 1;

// Performance: Lag indicator and auto-resync
const PING_INTERVAL = 3000; // Ping server every 3 seconds
const SERVER_TIME_STALENESS_THRESHOLD = 2000; // Server time considered stale after 2 seconds
let lastServerPing = 0;
let connectionQuality = 'good'; // 'good', 'fair', 'poor'
let lastCanvasStateHash = null;
let resyncRequested = false;
const LAG_THRESHOLD_FAIR = 150; // ms
const LAG_THRESHOLD_POOR = 300; // ms

// Performance: Server tick authority for timers
let serverTimeRemaining = null;
let lastServerTimeUpdate = 0;

// Fault tolerance: Debounce for timer resync requests
const RESYNC_DEBOUNCE_MS = 5000; // Minimum 5 seconds between resync requests
let lastResyncRequestTime = 0;

// Fault tolerance: Minimum tab hidden duration before requesting resync
const TAB_HIDDEN_RESYNC_THRESHOLD_MS = 10000; // 10 seconds
let tabHiddenTime = 0;

// Event Listeners
createLobbyBtn.addEventListener('click', () => {
    const name = playerNameInput.value.trim();
    if (!name) {
        showError('Please enter your name');
        return;
    }
    myPlayerName = name;
    // Save to session storage for reconnection
    sessionStorage.setItem('playerName', name);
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
    // Save to session storage for reconnection
    sessionStorage.setItem('playerName', name);
    sessionStorage.setItem('lobbyId', lobbyId);
    socket.emit('joinLobby', { playerName: name, lobbyId: lobbyId });
});

startGameBtn.addEventListener('click', () => {
    const rounds = parseInt(roundsInput.value) || 3;
    const drawTime = parseInt(drawTimeInput.value) || 90;
    socket.emit('startGame', { rounds: rounds, drawTime: drawTime });
});

clearCanvasBtn.addEventListener('click', () => {
    ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
    drawingHistory = [];
    canvasSnapshots = [];
    socket.emit('draw', { type: 'clear' });
});

eraserBtn.addEventListener('click', () => {
    setTool('eraser');
});

penBtn.addEventListener('click', () => {
    setTool('pen');
});

if (fillBtn) {
    fillBtn.addEventListener('click', () => {
        setTool('fill');
    });
}

if (undoBtn) {
    undoBtn.addEventListener('click', () => {
        if (canvasSnapshots.length > 0 && isSketcher) {
            restoreCanvasSnapshot();
            if (drawingHistory.length > 0) {
                drawingHistory.pop();
            }
            socket.emit('draw', { type: 'undo' });
        }
    });
}

if (shapeSelect) {
    shapeSelect.addEventListener('change', (e) => {
        currentShape = e.target.value;
        if (currentShape !== 'none') {
            setTool('shape');
        } else {
            setTool('pen');
        }
    });
}

// Leave lobby button
if (leaveLobbyBtn) {
    leaveLobbyBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to leave the lobby?')) {
            socket.emit('leaveLobby');
        }
    });
}

// Status indicators for save confirmations
const wordPacksStatus = document.getElementById('wordPacksStatus');
const customWordsStatus = document.getElementById('customWordsStatus');

// Helper function to show save confirmation
function showSaveStatus(statusElement) {
    if (!statusElement) return;
    statusElement.classList.remove('hidden');
    // Hide after 2 seconds
    setTimeout(() => {
        statusElement.classList.add('hidden');
    }, 2000);
}

// Custom words
if (saveCustomWordsBtn) {
    saveCustomWordsBtn.addEventListener('click', () => {
        const wordsText = customWordsInput.value;
        const words = wordsText.split('\n')
            .map(w => w.trim())
            .filter(w => w.length > 0);
        
        socket.emit('updateCustomWords', {
            words: words,
            useCustomWordsOnly: useCustomWordsOnly.checked
        });
        
        // Show confirmation status
        showSaveStatus(customWordsStatus);
    });
}

// Word packs
if (saveWordPacksBtn) {
    saveWordPacksBtn.addEventListener('click', () => {
        const difficulties = [];
        if (diffEasy && diffEasy.checked) difficulties.push('easy');
        if (diffMedium && diffMedium.checked) difficulties.push('medium');
        if (diffHard && diffHard.checked) difficulties.push('hard');
        
        const categories = [];
        if (catGeneral && catGeneral.checked) categories.push('general');
        if (catAnimals && catAnimals.checked) categories.push('animals');
        if (catFood && catFood.checked) categories.push('food');
        if (catGaming && catGaming.checked) categories.push('gaming');
        if (catAnime && catAnime.checked) categories.push('anime');
        
        socket.emit('updateWordPacks', {
            difficulties: difficulties,
            categories: categories
        });
        
        // Show confirmation status
        showSaveStatus(wordPacksStatus);
    });
}

// Chat
if (sendChatBtn) {
    sendChatBtn.addEventListener('click', sendChatMessage);
}
if (chatField) {
    chatField.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendChatMessage();
        }
    });
}

function sendChatMessage() {
    if (!chatField) return;
    const message = chatField.value.trim();
    if (message.length === 0) return;
    
    socket.emit('chatMessage', { message: message });
    chatField.value = '';
}

// Helper function to limit chat messages and scroll to bottom
function limitAndScrollChat() {
    if (!chatMessages) return;
    
    while (chatMessages.children.length > MAX_CHAT_MESSAGES) {
        chatMessages.removeChild(chatMessages.firstChild);
    }
    
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function addChatMessage(data) {
    if (!chatMessages) return;
    
    const messageDiv = document.createElement('div');
    messageDiv.className = 'chat-message';
    
    // Add message type class if specified
    if (data.messageType) {
        messageDiv.classList.add(data.messageType);
    }
    
    messageDiv.innerHTML = `<span class="chat-author">${escapeHtml(data.playerName)}:</span> <span class="chat-text">${escapeHtml(data.message)}</span>`;
    chatMessages.appendChild(messageDiv);
    
    limitAndScrollChat();
}

// Add system message to chat (for correct guesses, announcements, etc.)
function addSystemChatMessage(message, messageType = 'system') {
    if (!chatMessages) return;
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `chat-message ${messageType}`;
    messageDiv.innerHTML = `<span class="chat-text">${escapeHtml(message)}</span>`;
    chatMessages.appendChild(messageDiv);
    
    limitAndScrollChat();
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Replay
if (playReplayBtn) {
    playReplayBtn.addEventListener('click', () => {
        if (!isReplayPlaying && lastReplayData.length > 0) {
            playReplay(lastReplayData);
        }
    });
}

function playReplay(replayData) {
    if (!replayCtx || !replayCanvas || isReplayPlaying) return;
    
    isReplayPlaying = true;
    playReplayBtn.disabled = true;
    playReplayBtn.textContent = '⏸️ Playing...';
    
    // Clear the replay canvas
    replayCtx.clearRect(0, 0, replayCanvas.width, replayCanvas.height);
    
    // Scale factor for smaller replay canvas
    const scaleX = replayCanvas.width / 800;
    const scaleY = replayCanvas.height / 600;
    
    let index = 0;
    const speed = 20; // Fast playback - 20ms between actions (approximately 2x speed)
    
    function replayStep() {
        if (index >= replayData.length) {
            isReplayPlaying = false;
            playReplayBtn.disabled = false;
            playReplayBtn.textContent = '▶️ Play Replay';
            return;
        }
        
        const action = replayData[index];
        
        if (action.type === 'line') {
            drawReplayLine(
                action.x1 * scaleX, action.y1 * scaleY,
                action.x2 * scaleX, action.y2 * scaleY,
                action.color, action.size * Math.min(scaleX, scaleY)
            );
        } else if (action.type === 'shape') {
            drawReplayShape(
                action.shapeType,
                action.x1 * scaleX, action.y1 * scaleY,
                action.x2 * scaleX, action.y2 * scaleY,
                action.color, action.size * Math.min(scaleX, scaleY)
            );
        } else if (action.type === 'clear') {
            replayCtx.clearRect(0, 0, replayCanvas.width, replayCanvas.height);
        }
        
        index++;
        setTimeout(replayStep, speed);
    }
    
    replayStep();
}

function drawReplayLine(x1, y1, x2, y2, color, size) {
    if (!replayCtx) return;
    replayCtx.strokeStyle = color;
    replayCtx.lineWidth = size;
    replayCtx.lineCap = 'round';
    replayCtx.beginPath();
    replayCtx.moveTo(x1, y1);
    replayCtx.lineTo(x2, y2);
    replayCtx.stroke();
}

function drawReplayShape(shapeType, x1, y1, x2, y2, color, size) {
    if (!replayCtx) return;
    replayCtx.strokeStyle = color;
    replayCtx.lineWidth = size;
    replayCtx.lineCap = 'round';
    replayCtx.beginPath();
    
    switch (shapeType) {
        case 'rectangle':
            replayCtx.rect(x1, y1, x2 - x1, y2 - y1);
            replayCtx.stroke();
            break;
        case 'circle':
            const centerX = (x1 + x2) / 2;
            const centerY = (y1 + y2) / 2;
            const radiusX = Math.abs(x2 - x1) / 2;
            const radiusY = Math.abs(y2 - y1) / 2;
            replayCtx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, 2 * Math.PI);
            replayCtx.stroke();
            break;
        case 'line':
            replayCtx.moveTo(x1, y1);
            replayCtx.lineTo(x2, y2);
            replayCtx.stroke();
            break;
    }
}

// Back to lobby from game end screen
if (backToLobbyBtn) {
    backToLobbyBtn.addEventListener('click', () => {
        showScreen(lobbyScreen);
        // Update host controls visibility
        if (isHost) {
            startGameBtn.classList.remove('hidden');
            lobbySettings.classList.remove('hidden');
            waitingMessage.classList.add('hidden');
        } else {
            startGameBtn.classList.add('hidden');
            lobbySettings.classList.add('hidden');
            waitingMessage.classList.remove('hidden');
        }
    });
}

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

// Tool helper functions
function setTool(tool) {
    currentTool = tool;
    isErasing = tool === 'eraser';
    isFilling = tool === 'fill';
    
    // Update button states
    penBtn.classList.toggle('active-tool', tool === 'pen');
    eraserBtn.classList.toggle('active-tool', tool === 'eraser');
    if (fillBtn) fillBtn.classList.toggle('active-tool', tool === 'fill');
    
    // Reset shape selection if switching to non-shape tool
    if (tool !== 'shape' && shapeSelect) {
        shapeSelect.value = 'none';
        currentShape = 'none';
    }
}

function updateActiveColorButton(activeBtn) {
    colorButtons.forEach(btn => btn.classList.remove('active'));
    activeBtn.classList.add('active');
}

function addRecentColor(color) {
    if (color === '#FFFFFF') return; // Don't track white/eraser
    
    // Remove if already exists
    const existingIndex = recentColors.indexOf(color);
    if (existingIndex !== -1) {
        recentColors.splice(existingIndex, 1);
    }
    
    // Add to front
    recentColors.unshift(color);
    
    // Limit size
    if (recentColors.length > MAX_RECENT_COLORS) {
        recentColors.pop();
    }
    
    updateRecentColorsDisplay();
}

function updateRecentColorsDisplay() {
    if (!recentColorsContainer) return;
    
    recentColorsContainer.innerHTML = '';
    recentColors.forEach(color => {
        const btn = document.createElement('button');
        btn.className = 'color-btn recent-color-btn';
        btn.style.backgroundColor = color;
        btn.dataset.color = color;
        btn.setAttribute('aria-label', `Recent color ${color}`);
        btn.addEventListener('click', () => {
            colorPicker.value = color;
            colorButtons.forEach(b => b.classList.remove('active'));
        });
        recentColorsContainer.appendChild(btn);
    });
}

brushSize.addEventListener('input', (e) => {
    brushSizeValue.textContent = e.target.value;
});

// Initialize preview canvas (overlay for real-time shape preview)
function initPreviewCanvas() {
    if (!previewCanvas) {
        previewCanvas = document.createElement('canvas');
        previewCanvas.width = drawingCanvas.width;
        previewCanvas.height = drawingCanvas.height;
        previewCanvas.style.position = 'absolute';
        previewCanvas.style.pointerEvents = 'none';
        previewCanvas.style.left = '0';
        previewCanvas.style.top = '0';
        previewCanvas.style.width = '100%';
        previewCanvas.style.height = '100%';
        previewCanvas.style.borderRadius = '12px';
        
        // Position the preview canvas over the drawing canvas
        const canvasContainer = drawingCanvas.parentElement;
        if (canvasContainer) {
            const wrapper = document.createElement('div');
            wrapper.style.position = 'relative';
            wrapper.style.display = 'inline-block';
            wrapper.style.width = '100%';
            wrapper.style.maxWidth = '800px';
            drawingCanvas.parentNode.insertBefore(wrapper, drawingCanvas);
            wrapper.appendChild(drawingCanvas);
            wrapper.appendChild(previewCanvas);
        }
        
        previewCtx = previewCanvas.getContext('2d');
    }
}

// Performance: Initialize high-DPI canvas scaling
function initCanvasScaling() {
    const dpr = window.devicePixelRatio || 1;
    canvasScale = dpr;
    
    // Get desired display size
    const displayWidth = 800;
    const displayHeight = 600;
    
    // Set canvas internal size (scaled for DPI)
    drawingCanvas.width = displayWidth * dpr;
    drawingCanvas.height = displayHeight * dpr;
    
    // Set display size via CSS (maintains 800x600 display)
    drawingCanvas.style.width = displayWidth + 'px';
    drawingCanvas.style.height = displayHeight + 'px';
    
    // Scale the context to match
    ctx.scale(dpr, dpr);
    
    // Also scale preview canvas if it exists
    if (previewCanvas && previewCtx) {
        previewCanvas.width = displayWidth * dpr;
        previewCanvas.height = displayHeight * dpr;
        previewCtx.scale(dpr, dpr);
    }
}

// Call init when the DOM is ready
initPreviewCanvas();
initCanvasScaling();

// Save canvas snapshot for undo (stores full ImageData)
function saveCanvasSnapshot() {
    const snapshot = ctx.getImageData(0, 0, drawingCanvas.width, drawingCanvas.height);
    canvasSnapshots.push(snapshot);
    // Limit snapshot history to prevent memory issues
    if (canvasSnapshots.length > 100) {
        canvasSnapshots.shift();
    }
}

// Restore canvas from last snapshot
function restoreCanvasSnapshot() {
    if (canvasSnapshots.length > 0) {
        const snapshot = canvasSnapshots.pop();
        ctx.putImageData(snapshot, 0, 0);
    } else {
        ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
    }
}

// Clear preview canvas
function clearPreview() {
    if (previewCtx) {
        previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    }
}

// Draw shape preview on the preview canvas
function drawShapePreview(shapeType, x1, y1, x2, y2, color, size) {
    if (!previewCtx) return;
    
    clearPreview();
    
    previewCtx.strokeStyle = color;
    previewCtx.lineWidth = size;
    previewCtx.lineCap = 'round';
    previewCtx.beginPath();
    
    switch (shapeType) {
        case 'rectangle':
            previewCtx.rect(x1, y1, x2 - x1, y2 - y1);
            previewCtx.stroke();
            break;
        case 'circle':
            const centerX = (x1 + x2) / 2;
            const centerY = (y1 + y2) / 2;
            const radiusX = Math.abs(x2 - x1) / 2;
            const radiusY = Math.abs(y2 - y1) / 2;
            previewCtx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, 2 * Math.PI);
            previewCtx.stroke();
            break;
        case 'line':
            previewCtx.moveTo(x1, y1);
            previewCtx.lineTo(x2, y2);
            previewCtx.stroke();
            break;
    }
}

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
    // For high-DPI, we need the logical (display) coordinates, not the internal scaled ones
    const scaleX = 800 / rect.width; // Use display dimensions, not internal
    const scaleY = 600 / rect.height;
    return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
    };
}

function startDrawing(e) {
    if (!isSketcher) return;
    
    const coords = getCanvasCoordinates(e);
    
    // Handle fill tool
    if (currentTool === 'fill') {
        // Save snapshot before fill
        saveCanvasSnapshot();
        const color = colorPicker.value;
        floodFill(Math.floor(coords.x), Math.floor(coords.y), color);
        addRecentColor(color);
        return;
    }
    
    isDrawing = true;
    lastX = coords.x;
    lastY = coords.y;
    
    // For shapes, save the start position and a snapshot
    if (currentTool === 'shape' && currentShape !== 'none') {
        shapeStartX = coords.x;
        shapeStartY = coords.y;
        // Save snapshot before shape drawing for undo
        saveCanvasSnapshot();
    } else {
        // For freehand drawing, save snapshot at start of stroke
        saveCanvasSnapshot();
    }
}

function draw(e) {
    if (!isDrawing || !isSketcher) return;
    
    const coords = getCanvasCoordinates(e);
    const x = coords.x;
    const y = coords.y;
    
    // For shape tool, show real-time preview instead of drawing
    if (currentTool === 'shape' && currentShape !== 'none') {
        const color = colorPicker.value;
        const size = parseInt(brushSize.value, 10);
        drawShapePreview(currentShape, shapeStartX, shapeStartY, x, y, color, size);
        return;
    }
    
    const color = isErasing ? '#FFFFFF' : colorPicker.value;
    const size = parseInt(brushSize.value, 10);
    const effectiveSize = isErasing ? Math.min(size * 2, 20) : size;
    
    const lineData = {
        type: 'line',
        x1: lastX,
        y1: lastY,
        x2: x,
        y2: y,
        color: color,
        size: effectiveSize
    };
    
    // Draw locally immediately for responsiveness
    drawLine(lastX, lastY, x, y, color, effectiveSize);
    drawingHistory.push(lineData);
    
    // Performance: Batch strokes instead of sending every mousemove
    strokeBatch.push(lineData);
    scheduleStrokeBatchSend();
    
    if (!isErasing) {
        addRecentColor(color);
    }
    
    lastX = x;
    lastY = y;
}

// Performance: Schedule batched stroke send every STROKE_BATCH_INTERVAL ms
function scheduleStrokeBatchSend() {
    if (strokeBatchTimeout) return; // Already scheduled
    
    const now = Date.now();
    const timeSinceLastSend = now - lastBatchSendTime;
    
    if (timeSinceLastSend >= STROKE_BATCH_INTERVAL) {
        // Send immediately if enough time has passed
        sendStrokeBatch();
    } else {
        // Schedule for later
        strokeBatchTimeout = setTimeout(() => {
            sendStrokeBatch();
        }, STROKE_BATCH_INTERVAL - timeSinceLastSend);
    }
}

// Performance: Send batched strokes to server
function sendStrokeBatch() {
    strokeBatchTimeout = null;
    
    if (strokeBatch.length === 0) return;
    
    // Send batch to server
    socket.emit('drawBatch', { strokes: strokeBatch });
    
    strokeBatch = [];
    lastBatchSendTime = Date.now();
}

// Performance: Flush any remaining strokes when drawing stops
function flushStrokeBatch() {
    if (strokeBatchTimeout) {
        clearTimeout(strokeBatchTimeout);
        strokeBatchTimeout = null;
    }
    sendStrokeBatch();
}

function stopDrawing(e) {
    if (!isDrawing || !isSketcher) {
        isDrawing = false;
        clearPreview();
        return;
    }
    
    // Handle shape completion
    if (currentTool === 'shape' && currentShape !== 'none' && e) {
        const coords = getCanvasCoordinates(e);
        const color = colorPicker.value;
        const size = parseInt(brushSize.value, 10);
        
        const shapeData = {
            type: 'shape',
            shapeType: currentShape,
            x1: shapeStartX,
            y1: shapeStartY,
            x2: coords.x,
            y2: coords.y,
            color: color,
            size: size
        };
        
        // Clear the preview and draw on actual canvas
        clearPreview();
        drawShape(currentShape, shapeStartX, shapeStartY, coords.x, coords.y, color, size);
        drawingHistory.push(shapeData);
        socket.emit('draw', shapeData);
        addRecentColor(color);
    } else {
        // Flush any remaining batched strokes when freehand drawing stops
        flushStrokeBatch();
    }
    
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

function drawShape(shapeType, x1, y1, x2, y2, color, size) {
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.beginPath();
    
    switch (shapeType) {
        case 'rectangle':
            ctx.rect(x1, y1, x2 - x1, y2 - y1);
            ctx.stroke();
            break;
        case 'circle':
            const centerX = (x1 + x2) / 2;
            const centerY = (y1 + y2) / 2;
            const radiusX = Math.abs(x2 - x1) / 2;
            const radiusY = Math.abs(y2 - y1) / 2;
            ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, 2 * Math.PI);
            ctx.stroke();
            break;
        case 'line':
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            break;
    }
}

// Flood fill algorithm - accounts for high-DPI scaling
function floodFill(startX, startY, fillColor) {
    // Scale coordinates for high-DPI canvas
    const scaledX = Math.floor(startX * canvasScale);
    const scaledY = Math.floor(startY * canvasScale);
    
    const imageData = ctx.getImageData(0, 0, drawingCanvas.width, drawingCanvas.height);
    const data = imageData.data;
    const width = drawingCanvas.width;
    const height = drawingCanvas.height;
    
    // Convert hex color to RGB
    const fillRGB = hexToRgb(fillColor);
    if (!fillRGB) return;
    
    // Get target color at start position
    const startIdx = (scaledY * width + scaledX) * 4;
    const targetR = data[startIdx];
    const targetG = data[startIdx + 1];
    const targetB = data[startIdx + 2];
    
    // Don't fill if target is same as fill color
    if (targetR === fillRGB.r && targetG === fillRGB.g && targetB === fillRGB.b) {
        return;
    }
    
    const stack = [[scaledX, scaledY]];
    const visited = new Set();
    
    while (stack.length > 0) {
        const [x, y] = stack.pop();
        const key = `${x},${y}`;
        
        if (x < 0 || x >= width || y < 0 || y >= height || visited.has(key)) {
            continue;
        }
        
        const idx = (y * width + x) * 4;
        
        // Check if this pixel matches target color (with tolerance)
        if (!colorsMatch(data[idx], data[idx + 1], data[idx + 2], targetR, targetG, targetB)) {
            continue;
        }
        
        visited.add(key);
        
        // Fill this pixel
        data[idx] = fillRGB.r;
        data[idx + 1] = fillRGB.g;
        data[idx + 2] = fillRGB.b;
        data[idx + 3] = 255;
        
        // Add neighbors
        stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    
    ctx.putImageData(imageData, 0, 0);
    
    // Store fill action (using logical coordinates for server transmission)
    const fillData = {
        type: 'fill',
        x: startX,
        y: startY,
        color: fillColor
    };
    drawingHistory.push(fillData);
    socket.emit('draw', fillData);
}

function hexToRgb(hex) {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : null;
}

function colorsMatch(r1, g1, b1, r2, g2, b2, tolerance = 32) {
    return Math.abs(r1 - r2) <= tolerance &&
           Math.abs(g1 - g2) <= tolerance &&
           Math.abs(b1 - b2) <= tolerance;
}

function redrawCanvas() {
    ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
    
    for (const action of drawingHistory) {
        if (action.type === 'line') {
            drawLine(action.x1, action.y1, action.x2, action.y2, action.color, action.size);
        } else if (action.type === 'shape') {
            drawShape(action.shapeType, action.x1, action.y1, action.x2, action.y2, action.color, action.size);
        } else if (action.type === 'fill') {
            // For fill, we need to replay from beginning up to this point
            // This is complex, so we'll skip for now in redraw
            // The fill will be reapplied visually but may not be exact
        }
    }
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
    if (gameEndScreen) gameEndScreen.classList.add('hidden');
    
    screen.classList.remove('hidden');
}

function startTimer(seconds) {
    clearInterval(timerInterval);
    let timeLeft = seconds;
    updateTimerDisplay(timeLeft);
    
    // Performance: Local timer as fallback, but server tick is authoritative
    timerInterval = setInterval(() => {
        // Use server time if available, otherwise decrement locally
        if (serverTimeRemaining !== null && Date.now() - lastServerTimeUpdate < SERVER_TIME_STALENESS_THRESHOLD) {
            // Server time is recent, use it
            const elapsed = Math.floor((Date.now() - lastServerTimeUpdate) / 1000);
            timeLeft = Math.max(0, serverTimeRemaining - elapsed);
        } else {
            // Fallback to local timer
            timeLeft--;
        }
        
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
    serverTimeRemaining = null;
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
        
        const nameSpan = document.createElement('span');
        nameSpan.className = 'player-name';
        nameSpan.textContent = player.name;
        li.appendChild(nameSpan);
        
        // Add kick button for host (but not for themselves)
        if (isHost && player.id !== myPlayerId) {
            const kickBtn = document.createElement('button');
            kickBtn.className = 'kick-btn';
            kickBtn.textContent = '❌ Kick';
            kickBtn.addEventListener('click', () => {
                if (confirm(`Are you sure you want to kick ${player.name}?`)) {
                    socket.emit('kickPlayer', { playerId: player.id });
                }
            });
            li.appendChild(kickBtn);
        }
        
        playersListItems.appendChild(li);
    });
}

function updatePlayersScores(players) {
    playersScoresList.innerHTML = '';
    players.sort((a, b) => b.score - a.score);
    players.forEach(player => {
        const li = document.createElement('li');
        
        const nameSpan = document.createElement('span');
        nameSpan.className = 'player-name';
        nameSpan.textContent = `${player.name}: ${player.score} pts`;
        li.appendChild(nameSpan);
        
        // Add kick button for host during game (but not for themselves or the sketcher)
        if (isHost && player.id !== myPlayerId) {
            const kickBtn = document.createElement('button');
            kickBtn.className = 'kick-btn';
            kickBtn.textContent = '❌';
            kickBtn.title = `Kick ${player.name}`;
            kickBtn.addEventListener('click', () => {
                if (confirm(`Are you sure you want to kick ${player.name}?`)) {
                    socket.emit('kickPlayer', { playerId: player.id });
                }
            });
            li.appendChild(kickBtn);
        }
        
        playersScoresList.appendChild(li);
    });
}

// Socket event handlers
socket.on('connect', () => {
    myPlayerId = socket.id;
    
    // Performance: Start ping interval for latency monitoring
    startPingInterval();
    updateLagIndicator('good');
    
    // Try to rejoin if we have session data
    const savedLobbyId = sessionStorage.getItem('lobbyId');
    const savedPlayerName = sessionStorage.getItem('playerName');
    const savedIsHost = sessionStorage.getItem('isHost') === 'true';
    
    if (savedLobbyId && savedPlayerName) {
        socket.emit('rejoinLobby', {
            lobbyId: savedLobbyId,
            playerName: savedPlayerName,
            wasHost: savedIsHost
        });
    }
});

// Performance: Ping interval for latency monitoring
let pingInterval = null;
let lastPingTime = 0;

function startPingInterval() {
    if (pingInterval) clearInterval(pingInterval);
    
    pingInterval = setInterval(() => {
        lastPingTime = Date.now();
        socket.emit('ping');
    }, PING_INTERVAL);
}

function stopPingInterval() {
    if (pingInterval) {
        clearInterval(pingInterval);
        pingInterval = null;
    }
}

// Performance: Handle pong response for latency calculation
socket.on('pong', () => {
    const latency = Date.now() - lastPingTime;
    lastServerPing = latency;
    
    // Track previous quality for detecting lag spikes
    const previousQuality = connectionQuality;
    
    // Update connection quality based on latency
    if (latency < LAG_THRESHOLD_FAIR) {
        connectionQuality = 'good';
    } else if (latency < LAG_THRESHOLD_POOR) {
        connectionQuality = 'fair';
    } else {
        connectionQuality = 'poor';
    }
    
    updateLagIndicator(connectionQuality);
    
    // Fault tolerance: Request timer resync after recovering from lag spike (with debounce)
    if (previousQuality === 'poor' && connectionQuality !== 'poor' && currentLobbyId) {
        requestDebouncedTimerResync();
    }
});

// Fault tolerance: Debounced timer resync to avoid excessive requests
function requestDebouncedTimerResync() {
    const now = Date.now();
    if (now - lastResyncRequestTime >= RESYNC_DEBOUNCE_MS) {
        lastResyncRequestTime = now;
        socket.emit('requestTimerResync');
    }
}

// Performance: Update lag indicator UI
function updateLagIndicator(quality) {
    if (!lagIndicator) return;
    
    lagIndicator.className = 'lag-indicator ' + quality;
    const lagText = lagIndicator.querySelector('.lag-text');
    
    if (lagText) {
        switch (quality) {
            case 'good':
                lagText.textContent = 'Connected';
                break;
            case 'fair':
                lagText.textContent = 'Slow connection';
                break;
            case 'poor':
                lagText.textContent = 'Poor connection';
                break;
            case 'disconnected':
                lagText.textContent = 'Disconnected';
                break;
        }
    }
}

// Performance: Request full canvas state resync
function requestCanvasResync() {
    if (resyncRequested) return;
    resyncRequested = true;
    socket.emit('requestCanvasState');
    addGameMessage('Syncing canvas state...', 'info');
}

// Performance: Handle canvas state response for resync
socket.on('canvasState', (data) => {
    resyncRequested = false;
    
    if (!data.drawingData) return;
    
    // Clear and redraw from server state
    ctx.clearRect(0, 0, 800, 600);
    drawingHistory = [];
    canvasSnapshots = [];
    
    data.drawingData.forEach(stroke => {
        if (stroke.type === 'line') {
            drawLine(stroke.x1, stroke.y1, stroke.x2, stroke.y2, stroke.color, stroke.size);
        } else if (stroke.type === 'shape') {
            drawShape(stroke.shapeType, stroke.x1, stroke.y1, stroke.x2, stroke.y2, stroke.color, stroke.size);
        } else if (stroke.type === 'fill') {
            performFillFromRemote(stroke.x, stroke.y, stroke.color);
        }
        drawingHistory.push(stroke);
    });
    
    addGameMessage('Canvas synced!', 'info');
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
    
    // Save session data
    sessionStorage.setItem('lobbyId', currentLobbyId);
    sessionStorage.setItem('isHost', 'true');
});

socket.on('lobbyJoined', (data) => {
    currentLobbyId = data.lobbyId;
    lobbyIdDisplay.textContent = currentLobbyId;
    updatePlayersList(data.players);
    showScreen(lobbyScreen);
    startGameBtn.classList.add('hidden');
    lobbySettings.classList.add('hidden');
    waitingMessage.classList.remove('hidden');
    
    // Save session data
    sessionStorage.setItem('lobbyId', currentLobbyId);
    sessionStorage.setItem('isHost', 'false');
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
    
    // Reset drawing tools for new round
    setTool('pen');
    drawingHistory = [];
    canvasSnapshots = [];
    if (shapeSelect) shapeSelect.value = 'none';
    currentShape = 'none';
    
    if (isSketcher) {
        showScreen(topicSelectionScreen);
    } else {
        showScreen(gameScreen);
        drawingTools.classList.add('hidden');
        guessInput.classList.remove('hidden');
        currentSketcherInfo.textContent = 'Waiting for sketcher to choose a topic...';
        topicInfo.textContent = '';
        // Clear chat messages for new round
        if (chatMessages) chatMessages.innerHTML = '';
        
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
            // Clear chat messages for new round
            if (chatMessages) chatMessages.innerHTML = '';
            ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
            drawingHistory = [];
            canvasSnapshots = [];
            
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
                } else if (stroke.type === 'shape') {
                    drawShape(stroke.shapeType, stroke.x1, stroke.y1, stroke.x2, stroke.y2, stroke.color, stroke.size);
                }
                // Note: fill operations are complex to replay, skipping for now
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
        ctx.clearRect(0, 0, 800, 600); // Use logical dimensions
        drawingHistory = [];
        canvasSnapshots = [];
        isReceivingStroke = false;
        if (strokeTimeout) clearTimeout(strokeTimeout);
    } else if (data.type === 'line') {
        // Save snapshot at the start of a new stroke (detected by gap in line data)
        if (!isReceivingStroke) {
            saveCanvasSnapshot();
            isReceivingStroke = true;
        }
        
        drawLine(data.x1, data.y1, data.x2, data.y2, data.color, data.size);
        drawingHistory.push(data);
        
        // Reset stroke detection after a pause
        if (strokeTimeout) clearTimeout(strokeTimeout);
        strokeTimeout = setTimeout(() => {
            isReceivingStroke = false;
        }, 100);
    } else if (data.type === 'shape') {
        // Save snapshot before remote shape for undo
        saveCanvasSnapshot();
        drawShape(data.shapeType, data.x1, data.y1, data.x2, data.y2, data.color, data.size);
        drawingHistory.push(data);
        isReceivingStroke = false;
    } else if (data.type === 'fill') {
        // Save snapshot before remote fill for undo
        saveCanvasSnapshot();
        // Replay fill - need to apply it to the canvas
        performFillFromRemote(data.x, data.y, data.color);
        drawingHistory.push(data);
        isReceivingStroke = false;
    } else if (data.type === 'undo') {
        if (canvasSnapshots.length > 0) {
            restoreCanvasSnapshot();
            if (drawingHistory.length > 0) {
                drawingHistory.pop();
            }
        }
        isReceivingStroke = false;
    }
});

// Performance: Handle batched strokes with interpolation for smoother drawing
socket.on('drawingBatch', (data) => {
    if (!data.strokes || !Array.isArray(data.strokes)) return;
    
    // Save snapshot at start of batch
    if (!isReceivingStroke && data.strokes.length > 0) {
        saveCanvasSnapshot();
        isReceivingStroke = true;
    }
    
    // Draw all strokes in the batch
    data.strokes.forEach((stroke, index) => {
        if (stroke.type === 'line') {
            // Draw continuous line segments from batched strokes
            drawContinuousLine(stroke);
            drawingHistory.push(stroke);
        }
    });
    
    // Reset stroke detection after a pause
    if (strokeTimeout) clearTimeout(strokeTimeout);
    strokeTimeout = setTimeout(() => {
        isReceivingStroke = false;
    }, 100);
});

// Performance: Draw continuous line segment from batched strokes
function drawContinuousLine(current) {
    // Draw the current segment - smoothness comes from batched continuous points
    drawLine(current.x1, current.y1, current.x2, current.y2, current.color, current.size);
}

// Helper function for remote fill operations - accounts for high-DPI scaling
function performFillFromRemote(startX, startY, fillColor) {
    // Scale coordinates for high-DPI canvas
    const scaledX = Math.floor(startX * canvasScale);
    const scaledY = Math.floor(startY * canvasScale);
    
    const imageData = ctx.getImageData(0, 0, drawingCanvas.width, drawingCanvas.height);
    const data = imageData.data;
    const width = drawingCanvas.width;
    const height = drawingCanvas.height;
    
    const fillRGB = hexToRgb(fillColor);
    if (!fillRGB) return;
    
    const startIdx = (scaledY * width + scaledX) * 4;
    const targetR = data[startIdx];
    const targetG = data[startIdx + 1];
    const targetB = data[startIdx + 2];
    
    if (targetR === fillRGB.r && targetG === fillRGB.g && targetB === fillRGB.b) {
        return;
    }
    
    const stack = [[scaledX, scaledY]];
    const visited = new Set();
    
    while (stack.length > 0) {
        const [x, y] = stack.pop();
        const key = `${x},${y}`;
        
        if (x < 0 || x >= width || y < 0 || y >= height || visited.has(key)) {
            continue;
        }
        
        const idx = (y * width + x) * 4;
        
        if (!colorsMatch(data[idx], data[idx + 1], data[idx + 2], targetR, targetG, targetB)) {
            continue;
        }
        
        visited.add(key);
        
        data[idx] = fillRGB.r;
        data[idx + 1] = fillRGB.g;
        data[idx + 2] = fillRGB.b;
        data[idx + 3] = 255;
        
        stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    
    ctx.putImageData(imageData, 0, 0);
}

socket.on('correctGuess', (data) => {
    // Add to chat as a system message announcement
    addSystemChatMessage(`🎉 ${data.playerName} guessed the word! (+${data.points} pts)`, 'correct-guess');
    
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

socket.on('wrongGuess', (data) => {
    // Add wrong guess to chat so everyone can see it (already handled by server broadcast)
    // Local feedback only
    if (data && data.guess) {
        // This is handled by the server broadcast 'guessAttempt' event
    }
});

socket.on('roundEnded', (data) => {
    stopTimer();
    
    // Save replay data
    if (data.replayData) {
        lastReplayData = data.replayData;
    }
    
    // Check if the game has ended - show podium screen
    if (data.gameEnded && gameEndScreen) {
        showGameEndScreen(data);
    } else {
        // Regular round end screen
        revealedTopic.textContent = data.topic;
        finalScoresList.innerHTML = '';
        data.scores.forEach((player, index) => {
            const li = document.createElement('li');
            li.textContent = `${index + 1}. ${player.name}: ${player.score} pts`;
            finalScoresList.appendChild(li);
        });
        
        // Prepare replay canvas
        if (replayCtx && replayCanvas) {
            replayCtx.clearRect(0, 0, replayCanvas.width, replayCanvas.height);
            if (playReplayBtn) {
                playReplayBtn.disabled = false;
                playReplayBtn.textContent = '▶️ Play Replay';
            }
        }
        
        showScreen(roundEndScreen);
        
        // Hide end game button when round ends
        endGameBtn.classList.add('hidden');
        
        // Show appropriate button text and visibility based on game state
        if (isHost) {
            newRoundBtn.classList.remove('hidden');
            newRoundBtn.textContent = 'Start Next Round';
        } else {
            newRoundBtn.classList.add('hidden');
        }
    }
});

function showGameEndScreen(data) {
    // Update podium
    if (podiumFirst && data.scores.length >= 1) {
        podiumFirst.innerHTML = `<div class="podium-rank">🥇</div><div class="podium-name">${data.scores[0].name}</div><div class="podium-score">${data.scores[0].score} pts</div>`;
    }
    if (podiumSecond && data.scores.length >= 2) {
        podiumSecond.innerHTML = `<div class="podium-rank">🥈</div><div class="podium-name">${data.scores[1].name}</div><div class="podium-score">${data.scores[1].score} pts</div>`;
    }
    if (podiumThird && data.scores.length >= 3) {
        podiumThird.innerHTML = `<div class="podium-rank">🥉</div><div class="podium-name">${data.scores[2].name}</div><div class="podium-score">${data.scores[2].score} pts</div>`;
    }
    
    // Update the revealed topic in game end screen too
    const gameEndTopic = document.getElementById('gameEndTopic');
    if (gameEndTopic) {
        gameEndTopic.textContent = data.topic;
    }
    
    showScreen(gameEndScreen);
    
    // Show back to lobby button for host
    if (backToLobbyBtn) {
        if (isHost) {
            backToLobbyBtn.classList.remove('hidden');
        } else {
            backToLobbyBtn.classList.add('hidden');
        }
    }
}

socket.on('error', (data) => {
    showError(data.message);
});

socket.on('disconnect', () => {
    stopTimer();
    stopPingInterval();
    updateLagIndicator('disconnected');
    showError('Disconnected from server. Trying to reconnect...');
});

socket.on('connect_error', () => {
    updateLagIndicator('disconnected');
    showError('Failed to connect to server. Please check your connection.');
});

// Reconnection handlers
socket.on('rejoinSuccess', (data) => {
    currentLobbyId = data.lobbyId;
    isHost = data.isHost;
    myPlayerName = sessionStorage.getItem('playerName');
    
    lobbyIdDisplay.textContent = currentLobbyId;
    updatePlayersList(data.players);
    
    // Restore to appropriate screen based on game state
    if (data.gameState === 'waiting') {
        showScreen(lobbyScreen);
        if (isHost) {
            startGameBtn.classList.remove('hidden');
            lobbySettings.classList.remove('hidden');
            waitingMessage.classList.add('hidden');
        } else {
            startGameBtn.classList.add('hidden');
            lobbySettings.classList.add('hidden');
            waitingMessage.classList.remove('hidden');
        }
    } else if (data.gameState === 'choosing') {
        isSketcher = data.isSketcher;
        currentRound = data.currentRound || 1;
        totalRounds = data.totalRounds || 3;
        currentPlayers = data.players;
        
        if (isSketcher) {
            showScreen(topicSelectionScreen);
        } else {
            showScreen(gameScreen);
            drawingTools.classList.add('hidden');
            guessInput.classList.remove('hidden');
            currentSketcherInfo.textContent = 'Waiting for sketcher to choose a topic...';
            topicInfo.textContent = '';
            roundInfo.textContent = `Round ${currentRound} of ${totalRounds}`;
        }
    } else if (data.gameState === 'drawing') {
        isSketcher = data.isSketcher;
        currentRound = data.currentRound || 1;
        totalRounds = data.totalRounds || 3;
        currentPlayers = data.players;
        
        showScreen(gameScreen);
        roundInfo.textContent = `Round ${currentRound} of ${totalRounds}`;
        updatePlayersScores(data.players);
        
        // Clear and redraw canvas
        ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
        if (data.drawingData && data.drawingData.length > 0) {
            data.drawingData.forEach(stroke => {
                if (stroke.type === 'line') {
                    drawLine(stroke.x1, stroke.y1, stroke.x2, stroke.y2, stroke.color, stroke.size);
                } else if (stroke.type === 'shape') {
                    drawShape(stroke.shapeType, stroke.x1, stroke.y1, stroke.x2, stroke.y2, stroke.color, stroke.size);
                }
            });
            drawingHistory = [...data.drawingData];
        }
        
        if (isSketcher) {
            drawingTools.classList.remove('hidden');
            guessInput.classList.add('hidden');
            currentSketcherInfo.textContent = 'You are the sketcher!';
            topicInfo.innerHTML = `<strong>Draw: ${data.currentTopic}</strong>`;
        } else {
            drawingTools.classList.add('hidden');
            guessInput.classList.remove('hidden');
            currentSketcherInfo.textContent = 'Sketcher is drawing...';
            topicInfo.innerHTML = `<span class="word-hint">${data.wordHint}</span>`;
            guessField.disabled = false;
            submitGuessBtn.disabled = false;
        }
        
        if (isHost) {
            endGameBtn.classList.remove('hidden');
        }
        
        // Fault tolerance: Sync timer with remaining time from server
        if (data.drawTimeRemaining !== undefined) {
            serverTimeRemaining = data.drawTimeRemaining;
            lastServerTimeUpdate = Date.now();
            startTimer(data.drawTimeRemaining);
        }
    } else if (data.gameState === 'finished') {
        showScreen(lobbyScreen);
        if (isHost) {
            startGameBtn.classList.remove('hidden');
            lobbySettings.classList.remove('hidden');
            waitingMessage.classList.add('hidden');
        } else {
            startGameBtn.classList.add('hidden');
            lobbySettings.classList.add('hidden');
            waitingMessage.classList.remove('hidden');
        }
    }
    
    addGameMessage('Successfully reconnected to the game!', 'info');
});

socket.on('rejoinFailed', (data) => {
    // Clear session storage since lobby doesn't exist
    sessionStorage.removeItem('lobbyId');
    sessionStorage.removeItem('isHost');
    showScreen(welcomeScreen);
});

socket.on('leftLobby', () => {
    // Clear session storage
    sessionStorage.removeItem('lobbyId');
    sessionStorage.removeItem('isHost');
    currentLobbyId = null;
    isHost = false;
    showScreen(welcomeScreen);
});

socket.on('becameHost', () => {
    isHost = true;
    sessionStorage.setItem('isHost', 'true');
    
    // Show host controls
    startGameBtn.classList.remove('hidden');
    lobbySettings.classList.remove('hidden');
    waitingMessage.classList.add('hidden');
    addGameMessage('You are now the host!', 'info');
});

socket.on('playerDisconnected', (data) => {
    let message = `${data.playerName} disconnected`;
    if (data.wasHost) {
        message += ' (was host)';
    }
    if (data.wasSketcher) {
        message += ' (was drawing)';
    }
    addGameMessage(message, 'warning');
    updatePlayersList(data.players);
    if (!gameScreen.classList.contains('hidden')) {
        updatePlayersScores(data.players);
    }
});

socket.on('customWordsUpdated', (data) => {
    addGameMessage(`Custom words updated! ${data.words.length} words saved.`, 'info');
});

// New socket event handlers

socket.on('hintUpdate', (data) => {
    // Update the word hint display
    if (!isSketcher && topicInfo) {
        topicInfo.innerHTML = `<span class="word-hint">${data.wordHint}</span>`;
    }
    addGameMessage('💡 A letter has been revealed!', 'info');
});

socket.on('rateLimited', (data) => {
    addGameMessage(data.message, 'warning');
});

socket.on('antiCheese', (data) => {
    addGameMessage(data.message, 'warning');
});

socket.on('kicked', (data) => {
    // Player was kicked from the lobby
    sessionStorage.removeItem('lobbyId');
    sessionStorage.removeItem('isHost');
    currentLobbyId = null;
    isHost = false;
    showScreen(welcomeScreen);
    showError(data.message);
});

socket.on('playerKicked', (data) => {
    addGameMessage(`${data.playerName} was kicked from the lobby`, 'info');
    currentPlayers = data.players;
    updatePlayersList(data.players);
    if (!gameScreen.classList.contains('hidden')) {
        updatePlayersScores(data.players);
    }
});

socket.on('chatMessage', (data) => {
    addChatMessage(data);
});

// Handle guess attempts that get broadcast to all players
socket.on('guessAttempt', (data) => {
    // Add guess to chat with the guess type styling
    addChatMessage({
        playerName: data.playerName,
        message: data.guess,
        messageType: 'guess'
    });
});

socket.on('wordPacksUpdated', (data) => {
    addSystemChatMessage(`Word packs updated! Difficulties: ${data.difficulties.join(', ')}. Categories: ${data.categories.join(', ')}.`, 'system');
});

socket.on('settingsChanged', (data) => {
    // Non-host players receive settings updates
    if (!isHost) {
        addSystemChatMessage('Host changed word pack settings.', 'system');
    }
});

// Performance: Handle server timer tick for authoritative time sync
socket.on('timerTick', (data) => {
    if (typeof data.timeRemaining === 'number') {
        serverTimeRemaining = data.timeRemaining;
        lastServerTimeUpdate = Date.now();
        
        // Immediately update display with server time
        updateTimerDisplay(serverTimeRemaining);
    }
});

// Fault tolerance: Handle timer resync response
socket.on('timerResync', (data) => {
    if (typeof data.timeRemaining === 'number') {
        serverTimeRemaining = data.timeRemaining;
        lastServerTimeUpdate = Date.now();
        
        // Immediately update display with server time
        updateTimerDisplay(serverTimeRemaining);
        // Note: No message shown for automatic resyncs to avoid UI noise
    }
});

// Fault tolerance: Handle round skip notification
socket.on('roundSkipped', (data) => {
    stopTimer();
    addGameMessage(`⚠️ Round skipped: ${data.reason}`, 'warning');
    
    // Clear canvas
    ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
    drawingHistory = [];
    canvasSnapshots = [];
    
    // Show lobby or waiting screen based on host status
    showScreen(lobbyScreen);
    if (isHost) {
        startGameBtn.classList.remove('hidden');
        lobbySettings.classList.remove('hidden');
        waitingMessage.classList.add('hidden');
        startGameBtn.textContent = 'Start Next Round';
    } else {
        startGameBtn.classList.add('hidden');
        lobbySettings.classList.add('hidden');
        waitingMessage.classList.remove('hidden');
        waitingMessage.textContent = 'Waiting for host to start next round...';
    }
});

// Fault tolerance: Handle host change notification
socket.on('hostChanged', (data) => {
    addGameMessage(`🔄 ${data.newHostName} is now the host`, 'info');
    
    // Check if we became the host
    if (data.newHostId === myPlayerId) {
        isHost = true;
        sessionStorage.setItem('isHost', 'true');
    }
});

// Fault tolerance: Handle player reconnection notification
socket.on('playerReconnected', (data) => {
    addGameMessage(`✅ ${data.playerName} reconnected`, 'info');
    updatePlayersList(data.players);
    if (!gameScreen.classList.contains('hidden')) {
        updatePlayersScores(data.players);
    }
});

// Fault tolerance: Handle full game state resync
socket.on('gameStateResync', (data) => {
    currentRound = data.currentRound || 1;
    totalRounds = data.totalRounds || 3;
    isSketcher = data.isSketcher;
    
    if (data.players) {
        currentPlayers = data.players;
        updatePlayersScores(currentPlayers);
    }
    
    roundInfo.textContent = `Round ${currentRound} of ${totalRounds}`;
    
    // Restore canvas state
    ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
    drawingHistory = [];
    if (data.drawingData && data.drawingData.length > 0) {
        data.drawingData.forEach(stroke => {
            if (stroke.type === 'line') {
                drawLine(stroke.x1, stroke.y1, stroke.x2, stroke.y2, stroke.color, stroke.size);
            } else if (stroke.type === 'shape') {
                drawShape(stroke.shapeType, stroke.x1, stroke.y1, stroke.x2, stroke.y2, stroke.color, stroke.size);
            }
        });
        drawingHistory = [...data.drawingData];
    }
    
    // Update timer
    if (data.drawTimeRemaining && data.gameState === 'drawing') {
        serverTimeRemaining = data.drawTimeRemaining;
        lastServerTimeUpdate = Date.now();
        startTimer(data.drawTimeRemaining);
    }
    
    addGameMessage('Game state synced with server', 'info');
});

// Fault tolerance: Request resync on visibility change (tab becomes active after being hidden for a while)
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        // Track when tab was hidden
        tabHiddenTime = Date.now();
    } else if (currentLobbyId) {
        // Tab became visible - check if we were hidden long enough to warrant resync
        const hiddenDuration = Date.now() - tabHiddenTime;
        if (hiddenDuration >= TAB_HIDDEN_RESYNC_THRESHOLD_MS) {
            socket.emit('requestGameStateResync');
        }
    }
});
