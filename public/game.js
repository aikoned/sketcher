const socket = io();

// Sound effects system
const sounds = {
    correctGuess: null,
    wrongGuess: null,
    roundStart: null,
    roundEnd: null,
    timerWarning: null,
    reaction: null
};

// Initialize sound effects
function initSounds() {
    // Create audio context on user interaction to comply with browser policies
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    
    // Create sounds using oscillator for simple effects (no external files needed)
    sounds.correctGuess = createToneSound(523.25, 0.15, 'sine', 0.3); // C5
    sounds.wrongGuess = createToneSound(200, 0.2, 'sawtooth', 0.15);
    sounds.roundStart = createChimeSound([523.25, 659.25, 783.99], 0.15); // C5, E5, G5 chord
    sounds.roundEnd = createChimeSound([783.99, 659.25, 523.25], 0.2); // Descending
    sounds.timerWarning = createToneSound(440, 0.1, 'square', 0.2); // A4 beep
    sounds.reaction = createToneSound(880, 0.08, 'sine', 0.2); // Quick blip
}

function createToneSound(frequency, duration, type = 'sine', baseVolume = 0.3) {
    return () => {
        if (!soundEnabled || soundVolume <= 0) return;
        try {
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioCtx.createOscillator();
            const gainNode = audioCtx.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioCtx.destination);
            
            const adjustedVolume = baseVolume * soundVolume;
            oscillator.frequency.value = frequency;
            oscillator.type = type;
            gainNode.gain.setValueAtTime(adjustedVolume, audioCtx.currentTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
            
            oscillator.start(audioCtx.currentTime);
            oscillator.stop(audioCtx.currentTime + duration);
        } catch (e) { /* Ignore audio errors */ }
    };
}

function createChimeSound(frequencies, duration) {
    return () => {
        if (!soundEnabled || soundVolume <= 0) return;
        try {
            const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            frequencies.forEach((freq, i) => {
                const oscillator = audioCtx.createOscillator();
                const gainNode = audioCtx.createGain();
                
                oscillator.connect(gainNode);
                gainNode.connect(audioCtx.destination);
                
                const adjustedVolume = 0.2 * soundVolume;
                oscillator.frequency.value = freq;
                oscillator.type = 'sine';
                const startTime = audioCtx.currentTime + (i * 0.08);
                gainNode.gain.setValueAtTime(adjustedVolume, startTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, startTime + duration);
                
                oscillator.start(startTime);
                oscillator.stop(startTime + duration);
            });
        } catch (e) { /* Ignore audio errors */ }
    };
}

function playSound(soundName) {
    if (sounds[soundName] && typeof sounds[soundName] === 'function') {
        sounds[soundName]();
    }
}

// Sound enabled state and volume
let soundEnabled = true;
let soundVolume = 0.5; // 0.0 to 1.0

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
const maxHintsInput = document.getElementById('maxHintsInput');
const settingsViewMode = document.getElementById('settingsViewMode');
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
const eyedropperBtn = document.getElementById('eyedropperBtn');
const gridToggleBtn = document.getElementById('gridToggleBtn');
const shapeSelect = document.getElementById('shapeSelect');
const recentColorsContainer = document.getElementById('recentColors');
const brushOpacity = document.getElementById('brushOpacity');
const brushOpacityValue = document.getElementById('brushOpacityValue');
const copyLobbyBtn = document.getElementById('copyLobbyBtn');
const gridCanvas = document.getElementById('gridCanvas');
const canvasWrapper = document.getElementById('canvasWrapper');
const connectionOverlay = document.getElementById('connectionOverlay');
const connectionStatus = document.getElementById('connectionStatus');
const connectionMessage = document.getElementById('connectionMessage');
const reconnectBtn = document.getElementById('reconnectBtn');

// New feature elements
const darkModeToggle = document.getElementById('darkModeToggle');
const saveDrawingBtn = document.getElementById('saveDrawingBtn');
const soundToggleBtn = document.getElementById('soundToggleBtn');
const volumeSlider = document.getElementById('volumeSlider');
const volumeValue = document.getElementById('volumeValue');
const emojiReactionsContainer = document.getElementById('emojiReactions');

const currentSketcherInfo = document.getElementById('currentSketcherInfo');
const topicInfo = document.getElementById('topicInfo');
const roundInfo = document.getElementById('roundInfo');
const timerDisplay = document.getElementById('timerDisplay');
const playersScoresList = document.getElementById('playersScoresList');
const gameMessages = document.getElementById('gameMessages');
const endGameBtn = document.getElementById('endGameBtn');
const lagIndicator = document.getElementById('lagIndicator');
const leaveGameBtn = document.getElementById('leaveGameBtn');
const wordPackInfo = document.getElementById('wordPackInfo');
const saveReplayBtn = document.getElementById('saveReplayBtn');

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
const wordPackToggleBtns = document.querySelectorAll('.toggle-btn');

// Chat elements
const chatPanel = document.getElementById('chatPanel');
const chatMessages = document.getElementById('chatMessages');

// Unified input elements (combining guess and chat)
const unifiedInput = document.getElementById('unifiedInput');
const sendUnifiedBtn = document.getElementById('sendUnifiedBtn');
let canGuess = false; // Track if player can submit guesses
let hasGuessedCorrectly = false; // Track if player already guessed correctly

// Replay elements
const replayContainer = document.getElementById('replayContainer');
const replayCanvas = document.getElementById('replayCanvas');
const playReplayBtn = document.getElementById('playReplayBtn');
const speedBtns = document.querySelectorAll('.speed-btn');
let replayCtx = replayCanvas ? replayCanvas.getContext('2d') : null;
let lastReplayData = [];
let replaySpeed = 1; // Default replay speed multiplier
let currentSketcherName = ''; // Track current sketcher's name
let guessedPlayerNames = new Set(); // Track players who guessed correctly this round
let currentWordPackDifficulties = [];
let currentWordPackCategories = [];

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
let gridVisible = false; // Grid overlay state
let gridCtx = null; // Grid canvas context
let currentOpacity = 1.0; // Brush opacity (0-1)
let isEyedropping = false; // Eyedropper tool active
let mutedPlayers = new Set(); // Muted player IDs

// Dark mode state
let darkModeEnabled = false;

// Web Worker for flood fill
let floodFillWorker = null;

// RequestAnimationFrame batching
let rafId = null;
let pendingDrawOperations = [];
let isProcessingRAF = false;

// Emoji reactions
const EMOJI_REACTIONS = ['👍', '😂', '😮', '🔥', '❤️', '👏'];
let reactionCooldown = false;
const REACTION_COOLDOWN_MS = 2000;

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

// Performance: Simple hash for canvas state comparison
function computeCanvasHash() {
    // Sample pixels from canvas for a quick hash
    const imageData = ctx.getImageData(0, 0, drawingCanvas.width, drawingCanvas.height);
    const data = imageData.data;
    let hash = 0;
    // Sample every 1000th pixel for performance
    for (let i = 0; i < data.length; i += 4000) {
        hash = ((hash << 5) - hash) + data[i] + data[i+1] + data[i+2];
        hash = hash & hash; // Convert to 32-bit integer
    }
    return hash;
}

// Initialize Web Worker for flood fill
function initFloodFillWorker() {
    if (window.Worker) {
        try {
            floodFillWorker = new Worker('floodFillWorker.js');
            floodFillWorker.onmessage = handleFloodFillResult;
            floodFillWorker.onerror = (e) => {
                console.warn('Flood fill worker error, falling back to sync:', e);
                floodFillWorker = null;
            };
        } catch (e) {
            console.warn('Web Worker not available, using synchronous flood fill');
        }
    }
}

// Handle flood fill worker result
function handleFloodFillResult(e) {
    if (e.data.success && !e.data.noChange) {
        ctx.putImageData(e.data.imageData, 0, 0);
    }
}

// Initialize worker on load
initFloodFillWorker();

// QOL: Load persistent settings from localStorage
function loadPersistentSettings() {
    try {
        const savedName = localStorage.getItem('sketcher_playerName');
        if (savedName && playerNameInput) {
            playerNameInput.value = savedName;
        }
        
        const savedColors = localStorage.getItem('sketcher_recentColors');
        if (savedColors) {
            recentColors = JSON.parse(savedColors);
            updateRecentColorsDisplay();
        }
        
        const savedBrushSize = localStorage.getItem('sketcher_brushSize');
        if (savedBrushSize && brushSize) {
            brushSize.value = savedBrushSize;
            brushSizeValue.textContent = savedBrushSize;
        }
        
        // Dark mode
        const savedDarkMode = localStorage.getItem('sketcher_darkMode');
        if (savedDarkMode === 'true') {
            darkModeEnabled = true;
            document.body.classList.add('dark-mode');
            if (darkModeToggle) darkModeToggle.textContent = '☀️ Light';
        }
        
        // Sound enabled
        const savedSound = localStorage.getItem('sketcher_soundEnabled');
        if (savedSound !== null) {
            soundEnabled = savedSound !== 'false';
            if (soundToggleBtn) {
                soundToggleBtn.textContent = soundEnabled ? '🔊 Sound' : '🔇 Muted';
            }
        }
        
        // Sound volume
        const savedVolume = localStorage.getItem('sketcher_soundVolume');
        if (savedVolume !== null) {
            soundVolume = parseFloat(savedVolume);
            if (volumeSlider) volumeSlider.value = Math.round(soundVolume * 100);
            if (volumeValue) volumeValue.textContent = Math.round(soundVolume * 100) + '%';
        }
        
        const savedOpacity = localStorage.getItem('sketcher_brushOpacity');
        if (savedOpacity && brushOpacity) {
            brushOpacity.value = savedOpacity;
            currentOpacity = parseInt(savedOpacity) / 100;
            if (brushOpacityValue) brushOpacityValue.textContent = savedOpacity + '%';
        }
        
        const savedMuted = localStorage.getItem('sketcher_mutedPlayers');
        if (savedMuted) {
            mutedPlayers = new Set(JSON.parse(savedMuted));
        }
    } catch (e) {
        console.warn('Failed to load persistent settings:', e);
    }
}

// QOL: Save persistent settings to localStorage
function savePersistentSettings() {
    try {
        if (myPlayerName) {
            localStorage.setItem('sketcher_playerName', myPlayerName);
        }
        localStorage.setItem('sketcher_recentColors', JSON.stringify(recentColors));
        localStorage.setItem('sketcher_brushSize', brushSize.value);
        if (brushOpacity) {
            localStorage.setItem('sketcher_brushOpacity', brushOpacity.value);
        }
        localStorage.setItem('sketcher_mutedPlayers', JSON.stringify([...mutedPlayers]));
        localStorage.setItem('sketcher_darkMode', darkModeEnabled.toString());
        localStorage.setItem('sketcher_soundEnabled', soundEnabled.toString());
        localStorage.setItem('sketcher_soundVolume', soundVolume.toString());
    } catch (e) {
        console.warn('Failed to save persistent settings:', e);
    }
}

// Load settings on page load
loadPersistentSettings();

// Initialize sounds
initSounds();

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
    savePersistentSettings();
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
    savePersistentSettings();
    socket.emit('joinLobby', { playerName: name, lobbyId: lobbyId });
});

startGameBtn.addEventListener('click', () => {
    const rounds = parseInt(roundsInput.value) || 3;
    const drawTime = parseInt(drawTimeInput.value) || 90;
    const maxHints = parseInt(maxHintsInput.value);
    socket.emit('startGame', { rounds: rounds, drawTime: drawTime, maxHints: maxHints });
});

// Emit settings updates when host changes them
function emitSettingsUpdate() {
    if (!isHost) return;
    socket.emit('updateGameSettings', {
        rounds: parseInt(roundsInput.value) || 3,
        drawTime: parseInt(drawTimeInput.value) || 90,
        maxHints: parseInt(maxHintsInput.value)
    });
}

if (roundsInput) roundsInput.addEventListener('change', emitSettingsUpdate);
if (drawTimeInput) drawTimeInput.addEventListener('change', emitSettingsUpdate);
if (maxHintsInput) maxHintsInput.addEventListener('change', emitSettingsUpdate);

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

// Eyedropper tool
if (eyedropperBtn) {
    eyedropperBtn.addEventListener('click', () => {
        setTool('eyedropper');
    });
}

// Grid overlay toggle
if (gridToggleBtn) {
    gridToggleBtn.addEventListener('click', () => {
        toggleGrid();
    });
}

// Copy lobby code button
if (copyLobbyBtn) {
    copyLobbyBtn.addEventListener('click', () => {
        if (currentLobbyId) {
            navigator.clipboard.writeText(currentLobbyId).then(() => {
                copyLobbyBtn.textContent = '✅';
                setTimeout(() => {
                    copyLobbyBtn.textContent = '📋';
                }, 1500);
            }).catch(() => {
                showError('Failed to copy lobby code');
            });
        }
    });
}

// Opacity slider
if (brushOpacity) {
    brushOpacity.addEventListener('input', (e) => {
        currentOpacity = parseInt(e.target.value) / 100;
        if (brushOpacityValue) brushOpacityValue.textContent = e.target.value + '%';
        savePersistentSettings();
    });
}

// Reconnect button
if (reconnectBtn) {
    reconnectBtn.addEventListener('click', () => {
        hideConnectionOverlay();
        socket.connect();
    });
}

// Dark mode toggle
if (darkModeToggle) {
    darkModeToggle.addEventListener('click', () => {
        darkModeEnabled = !darkModeEnabled;
        document.body.classList.toggle('dark-mode', darkModeEnabled);
        darkModeToggle.textContent = darkModeEnabled ? '☀️ Light' : '🌙 Dark';
        savePersistentSettings();
    });
}

// Sound toggle
if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        soundToggleBtn.textContent = soundEnabled ? '🔊 Sound' : '🔇 Muted';
        savePersistentSettings();
        if (soundEnabled) playSound('reaction');
    });
}

// Volume slider
if (volumeSlider) {
    volumeSlider.addEventListener('input', (e) => {
        soundVolume = parseInt(e.target.value) / 100;
        if (volumeValue) volumeValue.textContent = e.target.value + '%';
        savePersistentSettings();
    });
    
    // Play a test sound when user stops adjusting (on change)
    volumeSlider.addEventListener('change', () => {
        if (soundEnabled) playSound('reaction');
    });
}

// Save drawing as PNG
if (saveDrawingBtn) {
    saveDrawingBtn.addEventListener('click', saveDrawingAsPNG);
}

// Save replay as PNG (from round end screen)
if (saveReplayBtn) {
    saveReplayBtn.addEventListener('click', saveReplayAsPNG);
}

function saveReplayAsPNG() {
    if (!replayCanvas) return;
    
    // Create a temporary canvas with white background
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = replayCanvas.width;
    tempCanvas.height = replayCanvas.height;
    const tempCtx = tempCanvas.getContext('2d');
    
    // Fill with white background
    tempCtx.fillStyle = '#ffffff';
    tempCtx.fillRect(0, 0, tempCanvas.width, tempCanvas.height);
    
    // Draw the replay canvas content
    tempCtx.drawImage(replayCanvas, 0, 0);
    
    // Create download link
    const link = document.createElement('a');
    link.download = `sketcher-drawing-${Date.now()}.png`;
    link.href = tempCanvas.toDataURL('image/png');
    link.click();
}

function saveDrawingAsPNG() {
    // Create a temporary canvas with white background
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = 800;
    tempCanvas.height = 600;
    const tempCtx = tempCanvas.getContext('2d');
    
    // Fill with white background
    tempCtx.fillStyle = darkModeEnabled ? '#2d2d2d' : '#ffffff';
    tempCtx.fillRect(0, 0, 800, 600);
    
    // Draw the actual canvas content
    tempCtx.drawImage(drawingCanvas, 0, 0, 800, 600);
    
    // Create download link
    const link = document.createElement('a');
    link.download = `sketcher-drawing-${Date.now()}.png`;
    link.href = tempCanvas.toDataURL('image/png');
    link.click();
}

// Emoji reactions
function initEmojiReactions() {
    if (!emojiReactionsContainer) return;
    
    EMOJI_REACTIONS.forEach(emoji => {
        const btn = document.createElement('button');
        btn.className = 'emoji-reaction-btn';
        btn.textContent = emoji;
        btn.title = 'Send reaction';
        btn.addEventListener('click', () => sendEmojiReaction(emoji));
        emojiReactionsContainer.appendChild(btn);
    });
}

function sendEmojiReaction(emoji) {
    if (reactionCooldown) return;
    
    reactionCooldown = true;
    socket.emit('emojiReaction', { emoji: emoji });
    playSound('reaction');
    
    setTimeout(() => {
        reactionCooldown = false;
    }, REACTION_COOLDOWN_MS);
}

function showEmojiReaction(playerName, emoji) {
    // Create floating emoji animation
    const container = document.getElementById('gameScreen');
    if (!container) return;
    
    const reactionEl = document.createElement('div');
    reactionEl.className = 'floating-reaction';
    reactionEl.innerHTML = `<span class="reaction-emoji">${emoji}</span><span class="reaction-name">${escapeHtml(playerName)}</span>`;
    
    // Random horizontal position
    reactionEl.style.left = (20 + Math.random() * 60) + '%';
    
    container.appendChild(reactionEl);
    
    // Remove after animation
    setTimeout(() => {
        reactionEl.remove();
    }, 2000);
}

// Initialize emoji reactions
initEmojiReactions();

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Only handle shortcuts when not typing in an input
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (!isSketcher) return;
    
    const key = e.key.toLowerCase();
    
    switch(key) {
        case 'p':
            setTool('pen');
            break;
        case 'e':
            setTool('eraser');
            break;
        case 'f':
            setTool('fill');
            break;
        case 'i':
            setTool('eyedropper');
            break;
        case 'g':
            toggleGrid();
            break;
        case 'z':
            if (e.ctrlKey || e.metaKey) {
                e.preventDefault();
                if (canvasSnapshots.length > 0) {
                    restoreCanvasSnapshot();
                    if (drawingHistory.length > 0) {
                        drawingHistory.pop();
                    }
                    socket.emit('draw', { type: 'undo' });
                }
            }
            break;
        case '1': case '2': case '3': case '4': case '5':
        case '6': case '7': case '8': case '9':
            // Quick brush sizes: 1-9 maps to sizes 2-18
            const newSize = parseInt(key) * 2;
            brushSize.value = newSize;
            brushSizeValue.textContent = newSize;
            savePersistentSettings();
            break;
    }
});

// Leave lobby button
if (leaveLobbyBtn) {
    leaveLobbyBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to leave the lobby?')) {
            socket.emit('leaveLobby');
        }
    });
}

// Leave game button (during active game)
if (leaveGameBtn) {
    leaveGameBtn.addEventListener('click', () => {
        if (confirm('Are you sure you want to leave the game?')) {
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

// Settings visibility helpers
function setSettingsEditable(editable) {
    const inputs = [roundsInput, drawTimeInput, maxHintsInput, customWordsInput, useCustomWordsOnly];
    const buttons = [saveCustomWordsBtn, diffEasy, diffMedium, diffHard, catGeneral, catAnimals, catFood, catGaming, catAnime];
    
    inputs.forEach(input => {
        if (input) input.disabled = !editable;
    });
    
    buttons.forEach(btn => {
        if (btn) {
            btn.disabled = !editable;
            // Let CSS handle the disabled styling - don't override with inline styles
        }
    });
    
    // Update view mode label
    if (settingsViewMode) {
        settingsViewMode.textContent = editable ? '' : '(View Only)';
    }
}

function applySettingsFromServer(settings) {
    if (roundsInput && settings.rounds !== undefined) {
        roundsInput.value = settings.rounds;
    }
    if (drawTimeInput && settings.drawTime !== undefined) {
        drawTimeInput.value = settings.drawTime;
    }
    if (maxHintsInput && settings.maxHints !== undefined) {
        maxHintsInput.value = settings.maxHints;
    }
    
    // Update difficulty toggles
    if (settings.difficulties) {
        if (diffEasy) diffEasy.classList.toggle('active', settings.difficulties.includes('easy'));
        if (diffMedium) diffMedium.classList.toggle('active', settings.difficulties.includes('medium'));
        if (diffHard) diffHard.classList.toggle('active', settings.difficulties.includes('hard'));
    }
    
    // Update category toggles
    if (settings.categories) {
        if (catGeneral) catGeneral.classList.toggle('active', settings.categories.includes('general'));
        if (catAnimals) catAnimals.classList.toggle('active', settings.categories.includes('animals'));
        if (catFood) catFood.classList.toggle('active', settings.categories.includes('food'));
        if (catGaming) catGaming.classList.toggle('active', settings.categories.includes('gaming'));
        if (catAnime) catAnime.classList.toggle('active', settings.categories.includes('anime'));
    }
    
    // Update custom words info
    if (settings.customWordsCount !== undefined && customWordsInput) {
        if (settings.customWordsCount > 0 && !isHost) {
            customWordsInput.placeholder = `Host has ${settings.customWordsCount} custom word(s)`;
        }
    }
    if (useCustomWordsOnly && settings.useCustomWordsOnly !== undefined) {
        useCustomWordsOnly.checked = settings.useCustomWordsOnly;
    }
}

// Word packs - auto-save on change
function saveWordPacks() {
    const difficulties = [];
    if (diffEasy && diffEasy.classList.contains('active')) difficulties.push('easy');
    if (diffMedium && diffMedium.classList.contains('active')) difficulties.push('medium');
    if (diffHard && diffHard.classList.contains('active')) difficulties.push('hard');
    
    const categories = [];
    if (catGeneral && catGeneral.classList.contains('active')) categories.push('general');
    if (catAnimals && catAnimals.classList.contains('active')) categories.push('animals');
    if (catFood && catFood.classList.contains('active')) categories.push('food');
    if (catGaming && catGaming.classList.contains('active')) categories.push('gaming');
    if (catAnime && catAnime.classList.contains('active')) categories.push('anime');
    
    socket.emit('updateWordPacks', {
        difficulties: difficulties,
        categories: categories
    });
}

// Toggle buttons for word packs - click to toggle active state
wordPackToggleBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        btn.classList.toggle('active');
        saveWordPacks();
    });
});

// Unified input - handles both guesses and chat messages
if (sendUnifiedBtn) {
    sendUnifiedBtn.addEventListener('click', sendUnifiedMessage);
}
if (unifiedInput) {
    unifiedInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendUnifiedMessage();
        }
    });
}

function sendUnifiedMessage() {
    if (!unifiedInput) return;
    const message = unifiedInput.value.trim();
    if (message.length === 0) return;
    
    // If player can guess and hasn't guessed correctly, send as guess
    if (canGuess && !hasGuessedCorrectly) {
        socket.emit('guess', { guess: message });
    } else {
        // Otherwise send as chat message
        socket.emit('chatMessage', { message: message });
    }
    unifiedInput.value = '';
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
    
    // Check if player is muted
    if (data.playerId && mutedPlayers.has(data.playerId)) {
        return; // Don't show messages from muted players
    }
    
    const messageDiv = document.createElement('div');
    messageDiv.className = 'chat-message';
    
    // Add message type class if specified
    if (data.messageType) {
        messageDiv.classList.add(data.messageType);
    }
    
    // Create message content with mute button
    const authorSpan = document.createElement('span');
    authorSpan.className = 'chat-author';
    authorSpan.textContent = data.playerName + ':';
    
    // Add mute button if not own message
    if (data.playerId && data.playerId !== myPlayerId) {
        const muteBtn = document.createElement('button');
        muteBtn.className = 'mute-btn';
        muteBtn.textContent = mutedPlayers.has(data.playerId) ? '🔊' : '🔇';
        muteBtn.title = mutedPlayers.has(data.playerId) ? 'Unmute player' : 'Mute player';
        muteBtn.addEventListener('click', () => toggleMutePlayer(data.playerId, data.playerName, muteBtn));
        authorSpan.appendChild(muteBtn);
    }
    
    const textSpan = document.createElement('span');
    textSpan.className = 'chat-text';
    textSpan.textContent = data.message;
    
    messageDiv.appendChild(authorSpan);
    messageDiv.appendChild(document.createTextNode(' '));
    messageDiv.appendChild(textSpan);
    chatMessages.appendChild(messageDiv);
    
    limitAndScrollChat();
}

// Toggle mute for a player
function toggleMutePlayer(playerId, playerName, btn) {
    if (mutedPlayers.has(playerId)) {
        mutedPlayers.delete(playerId);
        addSystemChatMessage(`Unmuted ${playerName}`, 'system');
        if (btn) {
            btn.textContent = '🔇';
            btn.title = 'Mute player';
        }
    } else {
        mutedPlayers.add(playerId);
        addSystemChatMessage(`Muted ${playerName}`, 'system');
        if (btn) {
            btn.textContent = '🔊';
            btn.title = 'Unmute player';
        }
    }
    savePersistentSettings();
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

// Speed button listeners
speedBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        speedBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        replaySpeed = parseFloat(btn.dataset.speed);
    });
});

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
    const baseSpeed = 40; // Base delay between actions in ms
    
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
                action.color, action.size * Math.min(scaleX, scaleY),
                action.opacity || 1
            );
        } else if (action.type === 'shape') {
            drawReplayShape(
                action.shapeType,
                action.x1 * scaleX, action.y1 * scaleY,
                action.x2 * scaleX, action.y2 * scaleY,
                action.color, action.size * Math.min(scaleX, scaleY),
                action.opacity || 1
            );
        } else if (action.type === 'fill') {
            // Perform fill on replay canvas
            drawReplayFill(
                Math.floor(action.x * scaleX),
                Math.floor(action.y * scaleY),
                action.color
            );
        } else if (action.type === 'clear') {
            replayCtx.clearRect(0, 0, replayCanvas.width, replayCanvas.height);
        }
        
        index++;
        // Apply speed multiplier (higher speed = shorter delay)
        setTimeout(replayStep, baseSpeed / replaySpeed);
    }
    
    replayStep();
}

function drawReplayLine(x1, y1, x2, y2, color, size, opacity = 1) {
    if (!replayCtx) return;
    replayCtx.globalAlpha = opacity;
    replayCtx.strokeStyle = color;
    replayCtx.lineWidth = size;
    replayCtx.lineCap = 'round';
    replayCtx.beginPath();
    replayCtx.moveTo(x1, y1);
    replayCtx.lineTo(x2, y2);
    replayCtx.stroke();
    replayCtx.globalAlpha = 1;
}

function drawReplayShape(shapeType, x1, y1, x2, y2, color, size, opacity = 1) {
    if (!replayCtx) return;
    replayCtx.globalAlpha = opacity;
    replayCtx.strokeStyle = color;
    replayCtx.lineWidth = size;
    replayCtx.lineCap = 'round';
    replayCtx.lineJoin = 'round';
    
    switch (shapeType) {
        case 'rectangle':
            replayCtx.beginPath();
            replayCtx.rect(x1, y1, x2 - x1, y2 - y1);
            replayCtx.stroke();
            break;
        case 'circle':
            replayCtx.beginPath();
            const centerX = (x1 + x2) / 2;
            const centerY = (y1 + y2) / 2;
            const radiusX = Math.abs(x2 - x1) / 2;
            const radiusY = Math.abs(y2 - y1) / 2;
            replayCtx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, 2 * Math.PI);
            replayCtx.stroke();
            break;
        case 'line':
            replayCtx.beginPath();
            replayCtx.moveTo(x1, y1);
            replayCtx.lineTo(x2, y2);
            replayCtx.stroke();
            break;
        case 'triangle':
            drawTrianglePath(replayCtx, x1, y1, x2, y2);
            replayCtx.stroke();
            break;
        case 'arrow':
            drawArrowPath(replayCtx, x1, y1, x2, y2);
            replayCtx.stroke();
            break;
        case 'star':
            drawStarPath(replayCtx, x1, y1, x2, y2);
            replayCtx.stroke();
            break;
    }
    replayCtx.globalAlpha = 1;
}

// Flood fill for replay canvas
function drawReplayFill(startX, startY, fillColor) {
    if (!replayCtx || !replayCanvas) return;
    
    const width = replayCanvas.width;
    const height = replayCanvas.height;
    const imageData = replayCtx.getImageData(0, 0, width, height);
    const data = imageData.data;
    
    const fillRGB = hexToRgb(fillColor);
    if (!fillRGB) return;
    
    // Get target color at start position
    const startIdx = (startY * width + startX) * 4;
    const targetR = data[startIdx];
    const targetG = data[startIdx + 1];
    const targetB = data[startIdx + 2];
    
    // Don't fill if same color
    if (targetR === fillRGB.r && targetG === fillRGB.g && targetB === fillRGB.b) {
        return;
    }
    
    const stack = [[startX, startY]];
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
    
    replayCtx.putImageData(imageData, 0, 0);
}

// Back to lobby from game end screen
if (backToLobbyBtn) {
    backToLobbyBtn.addEventListener('click', () => {
        // Emit event to server so all players return to lobby
        socket.emit('returnToLobby');
    });
}

// Handle return to lobby broadcast from server
socket.on('returnedToLobby', () => {
    showScreen(lobbyScreen);
    // Reset game state
    canGuess = false;
    hasGuessedCorrectly = false;
    if (unifiedInput) unifiedInput.placeholder = 'Type a message...';
    
    // Update host controls visibility
    if (isHost) {
        startGameBtn.classList.remove('hidden');
        lobbySettings.classList.remove('hidden');
        waitingMessage.classList.add('hidden');
        setSettingsEditable(true);
    } else {
        startGameBtn.classList.add('hidden');
        lobbySettings.classList.remove('hidden'); // Show to all, but read-only
        waitingMessage.classList.remove('hidden');
        setSettingsEditable(false);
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
    isEyedropping = tool === 'eyedropper';
    
    // Update button states
    penBtn.classList.toggle('active-tool', tool === 'pen');
    eraserBtn.classList.toggle('active-tool', tool === 'eraser');
    if (fillBtn) fillBtn.classList.toggle('active-tool', tool === 'fill');
    if (eyedropperBtn) eyedropperBtn.classList.toggle('active-tool', tool === 'eyedropper');
    
    // Update cursor
    if (tool === 'eyedropper') {
        drawingCanvas.style.cursor = 'crosshair';
    } else {
        drawingCanvas.style.cursor = 'crosshair';
    }
    
    // Reset shape selection if switching to non-shape tool
    if (tool !== 'shape' && shapeSelect) {
        shapeSelect.value = 'none';
        currentShape = 'none';
    }
}

// Grid overlay functions
function initGridCanvas() {
    if (gridCanvas) {
        const dpr = window.devicePixelRatio || 1;
        const displayWidth = 800;
        const displayHeight = 600;
        
        // Scale grid canvas for high-DPI displays
        gridCanvas.width = displayWidth * dpr;
        gridCanvas.height = displayHeight * dpr;
        gridCanvas.style.width = displayWidth + 'px';
        gridCanvas.style.height = displayHeight + 'px';
        
        gridCtx = gridCanvas.getContext('2d');
        gridCtx.scale(dpr, dpr);
        gridCanvas.style.pointerEvents = 'none';
    }
}

function toggleGrid() {
    gridVisible = !gridVisible;
    if (gridToggleBtn) {
        gridToggleBtn.classList.toggle('active-tool', gridVisible);
    }
    drawGrid();
}

function drawGrid() {
    if (!gridCtx || !gridCanvas) return;
    
    // Use display dimensions (800x600) since context is scaled
    const displayWidth = 800;
    const displayHeight = 600;
    
    gridCtx.clearRect(0, 0, displayWidth, displayHeight);
    
    if (!gridVisible) return;
    
    const gridSize = 50; // 50px grid
    gridCtx.strokeStyle = 'rgba(150, 150, 150, 0.3)';
    gridCtx.lineWidth = 1;
    
    // Draw vertical lines
    for (let x = gridSize; x < displayWidth; x += gridSize) {
        gridCtx.beginPath();
        gridCtx.moveTo(x, 0);
        gridCtx.lineTo(x, displayHeight);
        gridCtx.stroke();
    }
    
    // Draw horizontal lines
    for (let y = gridSize; y < displayHeight; y += gridSize) {
        gridCtx.beginPath();
        gridCtx.moveTo(0, y);
        gridCtx.lineTo(displayWidth, y);
        gridCtx.stroke();
    }
    
    // Draw center lines (more visible)
    gridCtx.strokeStyle = 'rgba(102, 126, 234, 0.4)';
    gridCtx.lineWidth = 2;
    
    // Vertical center
    gridCtx.beginPath();
    gridCtx.moveTo(displayWidth / 2, 0);
    gridCtx.lineTo(displayWidth / 2, displayHeight);
    gridCtx.stroke();
    
    // Horizontal center
    gridCtx.beginPath();
    gridCtx.moveTo(0, displayHeight / 2);
    gridCtx.lineTo(displayWidth, displayHeight / 2);
    gridCtx.stroke();
}

// Connection overlay functions
function showConnectionOverlay(status, message, showRetry = false) {
    if (connectionOverlay) {
        connectionOverlay.classList.remove('hidden');
        if (connectionStatus) connectionStatus.textContent = status;
        if (connectionMessage) connectionMessage.textContent = message;
        if (reconnectBtn) {
            reconnectBtn.classList.toggle('hidden', !showRetry);
        }
    }
}

function hideConnectionOverlay() {
    if (connectionOverlay) {
        connectionOverlay.classList.add('hidden');
    }
}

// Initialize grid canvas
initGridCanvas();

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
    savePersistentSettings();
});

// Initialize preview canvas (overlay for real-time shape preview)
function initPreviewCanvas() {
    if (!previewCanvas) {
        previewCanvas = document.createElement('canvas');
        previewCanvas.id = 'previewCanvas';
        previewCanvas.width = drawingCanvas.width;
        previewCanvas.height = drawingCanvas.height;
        previewCanvas.style.position = 'absolute';
        previewCanvas.style.pointerEvents = 'none';
        previewCanvas.style.left = '0';
        previewCanvas.style.top = '0';
        previewCanvas.style.width = '100%';
        previewCanvas.style.height = '100%';
        previewCanvas.style.borderRadius = '12px';
        previewCanvas.style.zIndex = '10';
        
        // Append to existing canvas wrapper
        const canvasWrapper = document.getElementById('canvasWrapper');
        if (canvasWrapper) {
            canvasWrapper.appendChild(previewCanvas);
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
function drawShapePreview(shapeType, x1, y1, x2, y2, color, size, opacity = 1) {
    if (!previewCtx) return;
    
    clearPreview();
    
    previewCtx.globalAlpha = opacity;
    previewCtx.strokeStyle = color;
    previewCtx.lineWidth = size;
    previewCtx.lineCap = 'round';
    previewCtx.lineJoin = 'round';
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
        case 'triangle':
            drawTrianglePath(previewCtx, x1, y1, x2, y2);
            previewCtx.stroke();
            break;
        case 'arrow':
            drawArrowPath(previewCtx, x1, y1, x2, y2);
            previewCtx.stroke();
            break;
        case 'star':
            drawStarPath(previewCtx, x1, y1, x2, y2);
            previewCtx.stroke();
            break;
    }
    previewCtx.globalAlpha = 1;
}

// Helper function to draw triangle path
function drawTrianglePath(context, x1, y1, x2, y2) {
    const midX = (x1 + x2) / 2;
    context.beginPath();
    context.moveTo(midX, y1);        // Top point
    context.lineTo(x1, y2);          // Bottom left
    context.lineTo(x2, y2);          // Bottom right
    context.closePath();
}

// Helper function to draw arrow path
function drawArrowPath(context, x1, y1, x2, y2) {
    const headLength = Math.min(30, Math.sqrt((x2-x1)**2 + (y2-y1)**2) * 0.3);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.moveTo(x2, y2);
    context.lineTo(
        x2 - headLength * Math.cos(angle - Math.PI / 6),
        y2 - headLength * Math.sin(angle - Math.PI / 6)
    );
    context.moveTo(x2, y2);
    context.lineTo(
        x2 - headLength * Math.cos(angle + Math.PI / 6),
        y2 - headLength * Math.sin(angle + Math.PI / 6)
    );
}

// Helper function to draw star path
function drawStarPath(context, x1, y1, x2, y2) {
    const cx = (x1 + x2) / 2;
    const cy = (y1 + y2) / 2;
    const outerRadius = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)) / 2;
    const innerRadius = outerRadius * 0.4;
    const spikes = 5;
    const rotation = -Math.PI / 2; // Start from top
    
    context.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
        const radius = i % 2 === 0 ? outerRadius : innerRadius;
        const angle = rotation + (i * Math.PI) / spikes;
        const x = cx + radius * Math.cos(angle);
        const y = cy + radius * Math.sin(angle);
        if (i === 0) {
            context.moveTo(x, y);
        } else {
            context.lineTo(x, y);
        }
    }
    context.closePath();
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
    
    // Handle eyedropper tool
    if (currentTool === 'eyedropper' || isEyedropping) {
        pickColorFromCanvas(coords.x, coords.y);
        return;
    }
    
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

// Eyedropper: pick color from canvas
function pickColorFromCanvas(x, y) {
    const scaledX = Math.floor(x * canvasScale);
    const scaledY = Math.floor(y * canvasScale);
    
    const pixel = ctx.getImageData(scaledX, scaledY, 1, 1).data;
    const color = rgbToHex(pixel[0], pixel[1], pixel[2]);
    
    colorPicker.value = color;
    colorButtons.forEach(btn => btn.classList.remove('active'));
    addRecentColor(color);
    
    // Switch back to pen tool after picking
    setTool('pen');
}

function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => {
        const hex = x.toString(16);
        return hex.length === 1 ? '0' + hex : hex;
    }).join('');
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
        drawShapePreview(currentShape, shapeStartX, shapeStartY, x, y, color, size, currentOpacity);
        return;
    }
    
    const color = isErasing ? '#FFFFFF' : colorPicker.value;
    const size = parseInt(brushSize.value, 10);
    const effectiveSize = isErasing ? Math.min(size * 2, 50) : size;
    const opacity = isErasing ? 1 : currentOpacity;
    
    const lineData = {
        type: 'line',
        x1: lastX,
        y1: lastY,
        x2: x,
        y2: y,
        color: color,
        size: effectiveSize,
        opacity: opacity
    };
    
    // Draw locally immediately for responsiveness
    drawLine(lastX, lastY, x, y, color, effectiveSize, opacity);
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
            size: size,
            opacity: currentOpacity
        };
        
        // Clear the preview and draw on actual canvas
        clearPreview();
        drawShape(currentShape, shapeStartX, shapeStartY, coords.x, coords.y, color, size, currentOpacity);
        drawingHistory.push(shapeData);
        socket.emit('draw', shapeData);
        addRecentColor(color);
    } else {
        // Flush any remaining batched strokes when freehand drawing stops
        flushStrokeBatch();
    }
    
    isDrawing = false;
}

function drawLine(x1, y1, x2, y2, color, size, opacity = 1) {
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.globalAlpha = 1;
}

function drawShape(shapeType, x1, y1, x2, y2, color, size, opacity = 1) {
    ctx.globalAlpha = opacity;
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    
    switch (shapeType) {
        case 'rectangle':
            ctx.beginPath();
            ctx.rect(x1, y1, x2 - x1, y2 - y1);
            ctx.stroke();
            break;
        case 'circle':
            ctx.beginPath();
            const centerX = (x1 + x2) / 2;
            const centerY = (y1 + y2) / 2;
            const radiusX = Math.abs(x2 - x1) / 2;
            const radiusY = Math.abs(y2 - y1) / 2;
            ctx.ellipse(centerX, centerY, radiusX, radiusY, 0, 0, 2 * Math.PI);
            ctx.stroke();
            break;
        case 'line':
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            break;
        case 'triangle':
            drawTrianglePath(ctx, x1, y1, x2, y2);
            ctx.stroke();
            break;
        case 'arrow':
            drawArrowPath(ctx, x1, y1, x2, y2);
            ctx.stroke();
            break;
        case 'star':
            drawStarPath(ctx, x1, y1, x2, y2);
            ctx.stroke();
            break;
    }
    ctx.globalAlpha = 1;
}

// Flood fill algorithm - uses Web Worker when available to prevent UI freezing
function floodFill(startX, startY, fillColor) {
    // Scale coordinates for high-DPI canvas
    const scaledX = Math.floor(startX * canvasScale);
    const scaledY = Math.floor(startY * canvasScale);
    
    const imageData = ctx.getImageData(0, 0, drawingCanvas.width, drawingCanvas.height);
    const width = drawingCanvas.width;
    const height = drawingCanvas.height;
    
    // Use Web Worker if available
    if (floodFillWorker) {
        floodFillWorker.postMessage({
            imageData: imageData,
            startX: scaledX,
            startY: scaledY,
            fillColor: fillColor,
            width: width,
            height: height
        });
        
        // Store fill action (using logical coordinates for server transmission)
        const fillData = {
            type: 'fill',
            x: startX,
            y: startY,
            color: fillColor
        };
        drawingHistory.push(fillData);
        socket.emit('draw', fillData);
        return;
    }
    
    // Fallback to synchronous fill if worker not available
    const data = imageData.data;
    
    // Convert hex color to RGB
    const fillRGB = hexToRgb(fillColor);
    if (!fillRGB) return;
    
    // Get target color at start position (including alpha)
    const startIdx = (scaledY * width + scaledX) * 4;
    const targetR = data[startIdx];
    const targetG = data[startIdx + 1];
    const targetB = data[startIdx + 2];
    const targetA = data[startIdx + 3];
    
    // Don't fill if target is same as fill color with full alpha
    if (targetR === fillRGB.r && targetG === fillRGB.g && targetB === fillRGB.b && targetA === 255) {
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
        
        // Check if this pixel matches target color (with tolerance and alpha)
        if (!colorsMatchWithAlpha(data[idx], data[idx + 1], data[idx + 2], data[idx + 3], targetR, targetG, targetB, targetA)) {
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

function colorsMatchWithAlpha(r, g, b, a, targetR, targetG, targetB, targetA, tolerance = 32) {
    // If target is mostly transparent, match pixels that are also mostly transparent
    if (targetA < 128) {
        return a < 128;
    }
    
    // For opaque targets, check color with tolerance and ensure pixel is also opaque
    if (a < 128) {
        return false; // Don't cross into transparent areas
    }
    
    return Math.abs(r - targetR) <= tolerance &&
           Math.abs(g - targetG) <= tolerance &&
           Math.abs(b - targetB) <= tolerance;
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

// Track last warning sound time to avoid spamming
let lastWarningTime = 0;

function updateTimerDisplay(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    timerDisplay.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
    
    if (seconds <= 10) {
        timerDisplay.classList.add('warning');
        // Play warning sound at 10, 5, and 3 seconds (with debounce)
        if ((seconds === 10 || seconds === 5 || seconds === 3) && Date.now() - lastWarningTime > 800) {
            playSound('timerWarning');
            lastWarningTime = Date.now();
        }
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
        // Highlight players who guessed correctly
        if (guessedPlayerNames.has(player.name)) {
            nameSpan.classList.add('guessed-correct');
        }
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
            drawLine(stroke.x1, stroke.y1, stroke.x2, stroke.y2, stroke.color, stroke.size, stroke.opacity || 1);
        } else if (stroke.type === 'shape') {
            drawShape(stroke.shapeType, stroke.x1, stroke.y1, stroke.x2, stroke.y2, stroke.color, stroke.size, stroke.opacity || 1);
        } else if (stroke.type === 'fill') {
            performFillFromRemote(stroke.x, stroke.y, stroke.color);
        }
        drawingHistory.push(stroke);
    });
    
    // Update canvas hash after resync
    lastCanvasStateHash = computeCanvasHash();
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
    
    // Enable settings for host
    setSettingsEditable(true);
    
    // Save session data
    sessionStorage.setItem('lobbyId', currentLobbyId);
    sessionStorage.setItem('isHost', 'true');
    
    // Sync initial word pack settings with server
    saveWordPacks();
});

socket.on('lobbyJoined', (data) => {
    currentLobbyId = data.lobbyId;
    isHost = false; // Joining a lobby means you're not the host
    lobbyIdDisplay.textContent = currentLobbyId;
    updatePlayersList(data.players);
    showScreen(lobbyScreen);
    startGameBtn.classList.add('hidden');
    lobbySettings.classList.remove('hidden'); // Show settings to all players
    waitingMessage.classList.remove('hidden');
    
    // Disable settings for non-host (view only)
    setSettingsEditable(false);
    
    // Populate settings from server
    if (data.settings) {
        applySettingsFromServer(data.settings);
    }
    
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
    playSound('roundStart');
    isSketcher = (data.sketcherId === myPlayerId);
    currentRound = data.currentRound || 1;
    totalRounds = data.totalRounds || 3;
    
    // Clear tracking for new round
    guessedPlayerNames.clear();
    
    // Get sketcher name from players
    currentSketcherName = '';
    if (data.players) {
        const sketcher = data.players.find(p => p.id === data.sketcherId);
        if (sketcher) {
            currentSketcherName = sketcher.name;
        }
    }
    
    // Store and display players
    if (data.players) {
        currentPlayers = data.players;
        updatePlayersScores(currentPlayers);
    }
    
    // Update word pack info display
    if (wordPackInfo && data.difficulties && data.categories) {
        currentWordPackDifficulties = data.difficulties;
        currentWordPackCategories = data.categories;
        const diffText = data.difficulties.map(d => d.charAt(0).toUpperCase() + d.slice(1)).join(', ');
        const catText = data.categories.map(c => c.charAt(0).toUpperCase() + c.slice(1)).join(', ');
        wordPackInfo.innerHTML = `<strong>Difficulty:</strong> ${diffText}<br><strong>Categories:</strong> ${catText}`;
    }
    
    roundInfo.textContent = `Round ${currentRound} of ${totalRounds}`;
    stopTimer();
    
    // Reset drawing tools for new round
    setTool('pen');
    drawingHistory = [];
    canvasSnapshots = [];
    if (shapeSelect) shapeSelect.value = 'none';
    currentShape = 'none';
    
    // Clear canvas for all players at round start
    ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
    
    if (isSketcher) {
        showScreen(topicSelectionScreen);
    } else {
        showScreen(gameScreen);
        drawingTools.classList.add('hidden');
        canGuess = true;
        hasGuessedCorrectly = false;
        if (unifiedInput) unifiedInput.placeholder = 'Type your guess or message...';
        currentSketcherInfo.textContent = `${currentSketcherName} is choosing a word...`;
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
            canGuess = false;
            if (unifiedInput) unifiedInput.placeholder = 'Type a message...';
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
        currentSketcherInfo.textContent = `${currentSketcherName} is drawing...`;
        // Show word hint with underscores preserving spaces (e.g., \"___ _____\" for \"Ice Cream\")
        topicInfo.innerHTML = `<span class=\"word-hint\">${data.wordHint}</span>`;
        ctx.clearRect(0, 0, drawingCanvas.width, drawingCanvas.height);
        
        // Sync any existing drawing data
        if (data.drawingData && data.drawingData.length > 0) {
            data.drawingData.forEach(stroke => {
                if (stroke.type === 'line') {
                    drawLine(stroke.x1, stroke.y1, stroke.x2, stroke.y2, stroke.color, stroke.size);
                } else if (stroke.type === 'shape') {
                    drawShape(stroke.shapeType, stroke.x1, stroke.y1, stroke.x2, stroke.y2, stroke.color, stroke.size);
                } else if (stroke.type === 'fill') {
                    // Apply fill operation
                    performFillFromRemote(stroke.x, stroke.y, stroke.color);
                }
            });
        }
        
        // Re-enable guess input for new round
        canGuess = true;
        hasGuessedCorrectly = false;
        if (unifiedInput) unifiedInput.placeholder = 'Type your guess or message...';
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
        
        drawLine(data.x1, data.y1, data.x2, data.y2, data.color, data.size, data.opacity || 1);
        drawingHistory.push(data);
        
        // Reset stroke detection after a pause
        if (strokeTimeout) clearTimeout(strokeTimeout);
        strokeTimeout = setTimeout(() => {
            isReceivingStroke = false;
        }, 100);
    } else if (data.type === 'shape') {
        // Save snapshot before remote shape for undo
        saveCanvasSnapshot();
        drawShape(data.shapeType, data.x1, data.y1, data.x2, data.y2, data.color, data.size, data.opacity || 1);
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
    drawLine(current.x1, current.y1, current.x2, current.y2, current.color, current.size, current.opacity || 1);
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
    // Play sound effect
    playSound('correctGuess');
    
    // Track player who guessed correctly for green highlighting
    guessedPlayerNames.add(data.playerName);
    
    // Add to chat as a system message announcement
    addSystemChatMessage(`🎉 ${data.playerName} guessed the word! (+${data.points} pts)`, 'correct-guess');
    
    // Update scores display (will now show green highlight for correct guessers)
    if (data.players) {
        currentPlayers = data.players;
        updatePlayersScores(currentPlayers);
    }
    
    // Disable guess input and reveal word if this player guessed correctly
    if (data.playerName === myPlayerName) {
        hasGuessedCorrectly = true;
        if (unifiedInput) unifiedInput.placeholder = 'You guessed correctly! Chat only now.';
        // Reveal the word to the player who guessed correctly
        if (data.topic && topicInfo) {
            topicInfo.innerHTML = `<span class="word-revealed">The word was: <strong>${data.topic}</strong></span>`;
        }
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
    playSound('roundEnd');
    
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

socket.on('disconnect', (reason) => {
    stopTimer();
    stopPingInterval();
    updateLagIndicator('disconnected');
    
    // Show connection overlay with appropriate message
    if (reason === 'io server disconnect') {
        showConnectionOverlay('Disconnected', 'You were disconnected by the server.', true);
    } else {
        showConnectionOverlay('Reconnecting...', 'Connection lost. Attempting to reconnect...', false);
    }
});

socket.on('connect_error', (error) => {
    updateLagIndicator('disconnected');
    showConnectionOverlay('Connection Failed', 'Unable to connect to server. Please check your internet connection.', true);
});

socket.on('connect', () => {
    hideConnectionOverlay();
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
        lobbySettings.classList.remove('hidden'); // Show settings to all
        if (isHost) {
            startGameBtn.classList.remove('hidden');
            waitingMessage.classList.add('hidden');
            setSettingsEditable(true);
        } else {
            startGameBtn.classList.add('hidden');
            waitingMessage.classList.remove('hidden');
            setSettingsEditable(false);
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
            canGuess = true;
            hasGuessedCorrectly = false;
            if (unifiedInput) unifiedInput.placeholder = 'Type your guess or message...';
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
            canGuess = false;
            if (unifiedInput) unifiedInput.placeholder = 'Type a message...';
            currentSketcherInfo.textContent = 'You are the sketcher!';
            topicInfo.innerHTML = `<strong>Draw: ${data.currentTopic}</strong>`;
        } else {
            drawingTools.classList.add('hidden');
            canGuess = true;
            hasGuessedCorrectly = false;
            if (unifiedInput) unifiedInput.placeholder = 'Type your guess or message...';
            currentSketcherInfo.textContent = 'Sketcher is drawing...';
            topicInfo.innerHTML = `<span class="word-hint">${data.wordHint}</span>`;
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
        lobbySettings.classList.remove('hidden'); // Show settings to all
        if (isHost) {
            startGameBtn.classList.remove('hidden');
            waitingMessage.classList.add('hidden');
            setSettingsEditable(true);
        } else {
            startGameBtn.classList.add('hidden');
            waitingMessage.classList.remove('hidden');
            setSettingsEditable(false);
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
    // All players receive settings updates, but only non-hosts need to apply them
    // (hosts already have the correct values in their UI)
    if (data.settings) {
        if (!isHost) {
            applySettingsFromServer(data.settings);
            addSystemChatMessage('Host updated game settings.', 'system');
        }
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
    lobbySettings.classList.remove('hidden'); // Show settings to all
    if (isHost) {
        startGameBtn.classList.remove('hidden');
        waitingMessage.classList.add('hidden');
        startGameBtn.textContent = 'Start Next Round';
        setSettingsEditable(true);
    } else {
        startGameBtn.classList.add('hidden');
        waitingMessage.classList.remove('hidden');
        waitingMessage.textContent = 'Waiting for host to start next round...';
        setSettingsEditable(false);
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

// Close guess feedback (when guess is close but not correct)
socket.on('closeGuess', (data) => {
    // Play a special sound for close guess
    playSound('reaction');
    addSystemChatMessage(`🔥 ${data.playerName} is close!`, 'close-guess');
});

// Emoji reaction handling
socket.on('emojiReaction', (data) => {
    showEmojiReaction(data.playerName, data.emoji);
    playSound('reaction');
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
