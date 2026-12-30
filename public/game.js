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

// Browsers limit the number of audio contexts, so all sounds share one
let sharedAudioCtx = null;

function getAudioContext() {
    if (!sharedAudioCtx) {
        sharedAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (sharedAudioCtx.state === 'suspended') sharedAudioCtx.resume();
    return sharedAudioCtx;
}

function createToneSound(frequency, duration, type = 'sine', baseVolume = 0.3) {
    return () => {
        if (!soundEnabled || soundVolume <= 0) return;
        try {
            const audioCtx = getAudioContext();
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
            const audioCtx = getAudioContext();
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
const ctx = drawingCanvas.getContext('2d', { willReadFrequently: true });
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
let replayTimer = null;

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
let canDraw = false; // True only while we are the sketcher and drawing is under way
let currentTool = 'pen'; // pen, eraser, fill, eyedropper, shape
let currentShape = 'none'; // none, rectangle, circle, line, triangle, arrow, star
let activeStroke = null; // Stroke or shape being drawn: { id, tool, shape, color, size, opacity, startX, startY, x, y }
let nextStrokeId = 1;
let timerInterval = null;
let currentPlayers = [];
let drawingHistory = []; // Every action on the canvas, in the same order as on the server
let recentColors = []; // Track recent colors used
const MAX_RECENT_COLORS = 8;
const MAX_CHAT_MESSAGES = 50; // Maximum number of messages to keep in chat
let isReplayPlaying = false; // Replay state
let gridVisible = false; // Grid overlay state
let gridCtx = null; // Grid canvas context
let currentOpacity = 1.0; // Brush opacity (0-1)
let mutedPlayers = new Set(); // Muted player IDs

// Dark mode state
let darkModeEnabled = false;

// Emoji reactions
const EMOJI_REACTIONS = ['👍', '😂', '😮', '🔥', '❤️', '👏'];
let reactionCooldown = false;
const REACTION_COOLDOWN_MS = 2000;

// Canvas for shape preview (overlay)
let previewCanvas = null;
let previewCtx = null;

// Performance: Stroke batching/throttling
const STROKE_BATCH_INTERVAL = 40; // Send batched strokes every 40ms
let strokeBatch = [];
let strokeBatchTimeout = null;
let lastBatchSendTime = 0;

// Logical canvas size. The pixel scale is the same on every device (not devicePixelRatio) so
// that fills, which depend on exact pixels, give every player the same picture.
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const CANVAS_SCALE = 2;

// Performance: Lag indicator
const PING_INTERVAL = 3000; // Ping server every 3 seconds
let connectionQuality = 'good'; // 'good', 'fair', 'poor'
const LAG_THRESHOLD_FAIR = 150; // ms
const LAG_THRESHOLD_POOR = 300; // ms

let currentSketcherName = ''; // Track current sketcher's name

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
            if (darkModeToggle) darkModeToggle.textContent = '☀️';
        }
        
        // Sound enabled
        const savedSound = localStorage.getItem('sketcher_soundEnabled');
        if (savedSound !== null) {
            soundEnabled = savedSound !== 'false';
            if (soundToggleBtn) {
                soundToggleBtn.textContent = soundEnabled ? '🔊' : '🔇';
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
    if (!canDraw) return;
    finishStroke();
    setDrawing([]);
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
    undoBtn.addEventListener('click', undo);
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

// navigator.clipboard only exists on https and localhost, not on a LAN address
async function copyText(text) {
    if (navigator.clipboard) return navigator.clipboard.writeText(text);
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    if (!copied) throw new Error('Copy failed');
}

// Copy lobby code button
if (copyLobbyBtn) {
    copyLobbyBtn.addEventListener('click', () => {
        if (currentLobbyId) {
            copyText(currentLobbyId).then(() => {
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
        showConnectionOverlay('Reconnecting...', 'Attempting to reconnect...');
        socket.connect();
    });
}

// Dark mode toggle
if (darkModeToggle) {
    darkModeToggle.addEventListener('click', () => {
        darkModeEnabled = !darkModeEnabled;
        document.body.classList.toggle('dark-mode', darkModeEnabled);
        darkModeToggle.textContent = darkModeEnabled ? '☀️' : '🌙';
        savePersistentSettings();
    });
}

// Sound toggle
if (soundToggleBtn) {
    soundToggleBtn.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        soundToggleBtn.textContent = soundEnabled ? '🔊' : '🔇';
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
    // Render the finished drawing at full size, whether or not the replay has been played
    const finished = createBoard(document.createElement('canvas'), CANVAS_SCALE);
    finished.apply(lastReplayData);
    downloadCanvas(finished.canvas);
}

function saveDrawingAsPNG() {
    downloadCanvas(drawingCanvas);
}

function downloadCanvas(canvas) {
    const link = document.createElement('a');
    link.download = `sketcher-drawing-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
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
    socket.emit('emojiReaction', { emoji: emoji }); // Shown when the server broadcasts it back
    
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

// Sliders and checkboxes keep focus after use, but they don't take text
function isTyping(element) {
    if (element.tagName === 'INPUT') {
        return !['range', 'color', 'checkbox', 'button'].includes(element.type);
    }
    return element.tagName === 'TEXTAREA' || element.tagName === 'SELECT' || element.isContentEditable;
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Only handle shortcuts when not typing in an input
    if (isTyping(e.target) || !canDraw) return;
    
    const key = e.key.toLowerCase();
    
    // Leave browser shortcuts like Ctrl+P and Ctrl+1 alone
    if (e.ctrlKey || e.metaKey || e.altKey) {
        if (key === 'z' && !e.altKey && !e.shiftKey) {
            e.preventDefault();
            undo();
        }
        return;
    }
    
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

let saveStatusTimeout = null;

// Helper function to show save confirmation
function showSaveStatus(statusElement) {
    if (!statusElement) return;
    statusElement.classList.remove('hidden');
    // Hide after 2 seconds
    clearTimeout(saveStatusTimeout);
    saveStatusTimeout = setTimeout(() => {
        statusElement.classList.add('hidden');
    }, 2000);
}

// Custom words
if (saveCustomWordsBtn) {
    saveCustomWordsBtn.addEventListener('click', saveCustomWords);
}

function saveCustomWords() {
    const words = customWordsInput.value.split('\n')
        .map(w => w.trim())
        .filter(w => w.length > 0);
    
    // Confirmed by customWordsUpdated
    socket.emit('updateCustomWords', {
        words: words,
        useCustomWordsOnly: useCustomWordsOnly.checked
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
    if (canGuess) {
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
    if (!replayCtx || isReplayPlaying) return;
    
    isReplayPlaying = true;
    playReplayBtn.disabled = true;
    playReplayBtn.textContent = '⏸️ Playing...';
    
    // Replay at full size and scale the picture down, so fills behave as they did in the game
    const replayBoard = createBoard(document.createElement('canvas'), 1);
    let index = 0;
    const baseSpeed = 40; // Base delay between actions in ms
    
    function replayStep() {
        if (index >= replayData.length) {
            stopReplay();
            return;
        }
        replayBoard.apply([replayData[index]]);
        replayCtx.drawImage(replayBoard.canvas, 0, 0, replayCanvas.width, replayCanvas.height);
        index++;
        // Apply speed multiplier (higher speed = shorter delay)
        replayTimer = setTimeout(replayStep, baseSpeed / replaySpeed);
    }
    
    replayCtx.clearRect(0, 0, replayCanvas.width, replayCanvas.height);
    replayStep();
}

function stopReplay() {
    clearTimeout(replayTimer);
    isReplayPlaying = false;
    if (playReplayBtn) {
        playReplayBtn.disabled = false;
        playReplayBtn.textContent = '▶️ Play Replay';
    }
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
    resetRoundState();
    showLobby();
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
    
    // Update button states
    penBtn.classList.toggle('active-tool', tool === 'pen');
    eraserBtn.classList.toggle('active-tool', tool === 'eraser');
    if (fillBtn) fillBtn.classList.toggle('active-tool', tool === 'fill');
    if (eyedropperBtn) eyedropperBtn.classList.toggle('active-tool', tool === 'eyedropper');
    
    // Reset shape selection if switching to non-shape tool
    if (tool !== 'shape') {
        if (shapeSelect) shapeSelect.value = 'none';
        currentShape = 'none';
    }
}

// Grid overlay functions
function initGridCanvas() {
    if (gridCanvas) {
        gridCanvas.width = CANVAS_WIDTH * CANVAS_SCALE;
        gridCanvas.height = CANVAS_HEIGHT * CANVAS_SCALE;
        gridCtx = gridCanvas.getContext('2d');
        gridCtx.scale(CANVAS_SCALE, CANVAS_SCALE);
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
    if (color.toUpperCase() === '#FFFFFF') return; // Don't track white/eraser
    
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
    previewCanvas = document.createElement('canvas');
    previewCanvas.id = 'previewCanvas';
    previewCanvas.width = CANVAS_WIDTH * CANVAS_SCALE;
    previewCanvas.height = CANVAS_HEIGHT * CANVAS_SCALE;
    previewCanvas.style.position = 'absolute';
    previewCanvas.style.pointerEvents = 'none';
    previewCanvas.style.zIndex = '10';
    canvasWrapper.appendChild(previewCanvas);
    
    previewCtx = previewCanvas.getContext('2d');
    previewCtx.scale(CANVAS_SCALE, CANVAS_SCALE);
}

// Keep the overlays exactly over the drawable area, i.e. inside the drawing canvas's border
function alignOverlays() {
    for (const overlay of [gridCanvas, previewCanvas]) {
        if (!overlay) continue;
        overlay.style.left = drawingCanvas.offsetLeft + drawingCanvas.clientLeft + 'px';
        overlay.style.top = drawingCanvas.offsetTop + drawingCanvas.clientTop + 'px';
        overlay.style.width = drawingCanvas.clientWidth + 'px';
        overlay.style.height = drawingCanvas.clientHeight + 'px';
    }
}

initPreviewCanvas();
new ResizeObserver(alignOverlays).observe(drawingCanvas);

// A drawing surface. Every player's canvas is produced by applying the same actions in the same
// order, so the result must not depend on how the actions were batched.
function createBoard(canvas, scale) {
    canvas.width = CANVAS_WIDTH * scale;
    canvas.height = CANVAS_HEIGHT * scale;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.scale(scale, scale);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    
    // A see-through stroke is redrawn as one path on top of what was there before it, because
    // painting it segment by segment would darken every joint
    let translucent = null; // { strokeId, segments }
    const backdrop = document.createElement('canvas');
    
    function saveBackdrop() {
        backdrop.width = canvas.width;
        backdrop.height = canvas.height;
        backdrop.getContext('2d').drawImage(canvas, 0, 0);
    }
    
    function paintTranslucent() {
        context.drawImage(backdrop, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        paintSegments(context, translucent.segments);
    }
    
    function clear() {
        translucent = null;
        context.fillStyle = '#FFFFFF';
        context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    }
    
    function apply(actions) {
        let repaint = false;
        for (const action of actions) {
            if (action.type === 'line' && action.opacity < 1) {
                if (!translucent || translucent.strokeId !== action.strokeId || action.strokeId === undefined) {
                    if (repaint) paintTranslucent();
                    saveBackdrop();
                    translucent = { strokeId: action.strokeId, segments: [] };
                }
                translucent.segments.push(action);
                repaint = true;
                continue;
            }
            if (repaint) paintTranslucent();
            repaint = false;
            translucent = null;
            if (action.type === 'line') {
                paintSegments(context, [action]);
            } else if (action.type === 'shape') {
                paintShape(context, action);
            } else if (action.type === 'fill') {
                floodFill(context, Math.floor(action.x * scale), Math.floor(action.y * scale), action.color);
            }
        }
        if (repaint) paintTranslucent();
    }
    
    clear();
    return { canvas, clear, apply };
}

const board = createBoard(drawingCanvas, CANVAS_SCALE);

// Paint the segments of one stroke as a single path
function paintSegments(context, segments) {
    const { color, size, opacity } = segments[0];
    context.globalAlpha = opacity;
    
    if (segments.every(s => s.x1 === s.x2 && s.y1 === s.y2)) {
        // A click without movement leaves a dot
        context.fillStyle = color;
        context.beginPath();
        context.arc(segments[0].x1, segments[0].y1, size / 2, 0, 2 * Math.PI);
        context.fill();
    } else {
        context.strokeStyle = color;
        context.lineWidth = size;
        context.beginPath();
        context.moveTo(segments[0].x1, segments[0].y1);
        for (const segment of segments) context.lineTo(segment.x2, segment.y2);
        context.stroke();
    }
    context.globalAlpha = 1;
}

function paintShape(context, { shapeType, x1, y1, x2, y2, color, size, opacity }) {
    context.globalAlpha = opacity;
    context.strokeStyle = color;
    context.lineWidth = size;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    
    switch (shapeType) {
        case 'rectangle':
            context.rect(x1, y1, x2 - x1, y2 - y1);
            break;
        case 'circle':
            context.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, 2 * Math.PI);
            break;
        case 'line':
            context.moveTo(x1, y1);
            context.lineTo(x2, y2);
            break;
        case 'triangle':
            drawTrianglePath(context, x1, y1, x2, y2);
            break;
        case 'arrow':
            drawArrowPath(context, x1, y1, x2, y2);
            break;
        case 'star':
            drawStarPath(context, x1, y1, x2, y2);
            break;
    }
    context.stroke();
    context.globalAlpha = 1;
}

// Scanline flood fill in device pixels. Synchronous on purpose: strokes that follow a fill must
// land on top of it, on every player's canvas.
function floodFill(context, startX, startY, fillColor) {
    const { width, height } = context.canvas;
    const imageData = context.getImageData(0, 0, width, height);
    const data = imageData.data;
    const fill = hexToRgb(fillColor);
    
    const start = (startY * width + startX) * 4;
    const [targetR, targetG, targetB] = [data[start], data[start + 1], data[start + 2]];
    if (targetR === fill.r && targetG === fill.g && targetB === fill.b) return;
    
    const TOLERANCE = 32;
    const visited = new Uint8Array(width * height);
    const matches = (pixel) => {
        if (visited[pixel]) return false;
        const i = pixel * 4;
        return Math.abs(data[i] - targetR) <= TOLERANCE &&
               Math.abs(data[i + 1] - targetG) <= TOLERANCE &&
               Math.abs(data[i + 2] - targetB) <= TOLERANCE;
    };
    
    const stack = [startY * width + startX];
    while (stack.length > 0) {
        let pixel = stack.pop();
        const rowStart = pixel - (pixel % width);
        const rowEnd = rowStart + width;
        while (pixel > rowStart && matches(pixel - 1)) pixel--;
        
        let spanAbove = false;
        let spanBelow = false;
        for (; pixel < rowEnd && matches(pixel); pixel++) {
            const i = pixel * 4;
            data[i] = fill.r;
            data[i + 1] = fill.g;
            data[i + 2] = fill.b;
            visited[pixel] = 1;
            
            const above = rowStart > 0 && matches(pixel - width);
            if (above && !spanAbove) stack.push(pixel - width);
            spanAbove = above;
            
            const below = rowEnd < width * height && matches(pixel + width);
            if (below && !spanBelow) stack.push(pixel + width);
            spanBelow = below;
        }
    }
    
    context.putImageData(imageData, 0, 0);
}

function hexToRgb(hex) {
    const value = parseInt(hex.slice(1), 16);
    return { r: value >> 16, g: (value >> 8) & 255, b: value & 255 };
}

function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join('');
}

// Record actions and paint them
function addActions(actions) {
    drawingHistory.push(...actions);
    board.apply(actions);
}

// Replace the whole drawing, e.g. with the server's copy after a rejoin
function setDrawing(actions) {
    drawingHistory = [];
    board.clear();
    for (const action of actions) {
        drawingHistory.push(action);
        if (action.strokeId >= nextStrokeId) nextStrokeId = action.strokeId + 1;
    }
    board.apply(drawingHistory);
}

// Remove the last stroke, shape or fill. Mirrors undoLastAction on the server.
function undoLastAction() {
    const last = drawingHistory.pop();
    if (!last) return;
    while (last.strokeId !== undefined && drawingHistory.length > 0 &&
           drawingHistory[drawingHistory.length - 1].strokeId === last.strokeId) {
        drawingHistory.pop();
    }
    board.clear();
    board.apply(drawingHistory);
}

function undo() {
    if (!canDraw) return;
    finishStroke();
    if (drawingHistory.length === 0) return;
    undoLastAction();
    socket.emit('draw', { type: 'undo' });
}

// Clear preview canvas
function clearPreview() {
    previewCtx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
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

// Canvas drawing. Pointer capture keeps a stroke going when the pointer leaves the canvas and
// guarantees that we see the release.
drawingCanvas.style.touchAction = 'none';
drawingCanvas.addEventListener('pointerdown', startDrawing);
drawingCanvas.addEventListener('pointermove', draw);
drawingCanvas.addEventListener('pointerup', stopDrawing);
drawingCanvas.addEventListener('pointercancel', stopDrawing);

function getCanvasCoordinates(e) {
    const rect = drawingCanvas.getBoundingClientRect();
    // The rect includes the border and any CSS transform; the drawable area does not
    const transformX = rect.width / drawingCanvas.offsetWidth;
    const transformY = rect.height / drawingCanvas.offsetHeight;
    const x = ((e.clientX - rect.left) / transformX - drawingCanvas.clientLeft) * CANVAS_WIDTH / drawingCanvas.clientWidth;
    const y = ((e.clientY - rect.top) / transformY - drawingCanvas.clientTop) * CANVAS_HEIGHT / drawingCanvas.clientHeight;
    const tidy = value => Math.round(Math.min(Math.max(value, -4000), 4000) * 100) / 100;
    return { x: tidy(x), y: tidy(y) };
}

function startDrawing(e) {
    if (!canDraw || activeStroke || !e.isPrimary || e.button !== 0) return;
    
    const { x, y } = getCanvasCoordinates(e);
    const pixelX = Math.min(Math.max(Math.floor(x), 0), CANVAS_WIDTH - 1);
    const pixelY = Math.min(Math.max(Math.floor(y), 0), CANVAS_HEIGHT - 1);
    
    if (currentTool === 'eyedropper') {
        pickColorFromCanvas(pixelX, pixelY);
        return;
    }
    
    if (currentTool === 'fill') {
        const fillData = { type: 'fill', strokeId: nextStrokeId++, x: pixelX, y: pixelY, color: colorPicker.value };
        addActions([fillData]);
        socket.emit('draw', fillData);
        addRecentColor(fillData.color);
        return;
    }
    
    // Fix the tool settings for the whole stroke, so a shortcut pressed midway can't change it
    const isErasing = currentTool === 'eraser';
    const size = parseInt(brushSize.value, 10);
    activeStroke = {
        id: nextStrokeId++,
        tool: currentTool,
        shape: currentShape,
        color: isErasing ? '#FFFFFF' : colorPicker.value,
        size: isErasing ? Math.min(size * 2, 50) : size,
        opacity: isErasing ? 1 : currentOpacity,
        startX: x,
        startY: y,
        x: x,
        y: y
    };
    drawingCanvas.setPointerCapture(e.pointerId);
    
    if (currentTool !== 'shape') {
        addStrokeSegment(x, y);
        if (!isErasing) addRecentColor(activeStroke.color);
    }
}

function addStrokeSegment(x, y) {
    const lineData = {
        type: 'line',
        strokeId: activeStroke.id,
        x1: activeStroke.x,
        y1: activeStroke.y,
        x2: x,
        y2: y,
        color: activeStroke.color,
        size: activeStroke.size,
        opacity: activeStroke.opacity
    };
    activeStroke.x = x;
    activeStroke.y = y;
    
    // Draw locally immediately for responsiveness
    addActions([lineData]);
    
    // Performance: Batch strokes instead of sending every pointermove
    strokeBatch.push(lineData);
    scheduleStrokeBatchSend();
}

function activeShapeAction() {
    return {
        type: 'shape',
        strokeId: activeStroke.id,
        shapeType: activeStroke.shape,
        x1: activeStroke.startX,
        y1: activeStroke.startY,
        x2: activeStroke.x,
        y2: activeStroke.y,
        color: activeStroke.color,
        size: activeStroke.size,
        opacity: activeStroke.opacity
    };
}

// Eyedropper: pick color from canvas
function pickColorFromCanvas(x, y) {
    const pixel = ctx.getImageData(x * CANVAS_SCALE, y * CANVAS_SCALE, 1, 1).data;
    const color = rgbToHex(pixel[0], pixel[1], pixel[2]);
    
    colorPicker.value = color;
    colorButtons.forEach(btn => btn.classList.remove('active'));
    addRecentColor(color);
    
    // Switch back to pen tool after picking
    setTool('pen');
}

function draw(e) {
    if (!activeStroke || !e.isPrimary) return;
    
    const { x, y } = getCanvasCoordinates(e);
    if (activeStroke.tool === 'shape') {
        // Show real-time preview instead of drawing
        activeStroke.x = x;
        activeStroke.y = y;
        clearPreview();
        paintShape(previewCtx, activeShapeAction());
    } else if (x !== activeStroke.x || y !== activeStroke.y) {
        addStrokeSegment(x, y);
    }
}

// Performance: Schedule batched stroke send every STROKE_BATCH_INTERVAL ms
function scheduleStrokeBatchSend() {
    if (strokeBatchTimeout) return; // Already scheduled
    
    const wait = STROKE_BATCH_INTERVAL - (Date.now() - lastBatchSendTime);
    if (wait <= 0) {
        flushStrokeBatch();
    } else {
        strokeBatchTimeout = setTimeout(flushStrokeBatch, wait);
    }
}

// Performance: Send batched strokes to server
function flushStrokeBatch() {
    clearTimeout(strokeBatchTimeout);
    strokeBatchTimeout = null;
    if (strokeBatch.length === 0) return;
    
    socket.emit('drawBatch', { strokes: strokeBatch });
    strokeBatch = [];
    lastBatchSendTime = Date.now();
}

function stopDrawing(e) {
    if (activeStroke && e.isPrimary) finishStroke();
}

// Commit the stroke or shape in progress, if any
function finishStroke() {
    if (!activeStroke) return;
    
    if (activeStroke.tool === 'shape') {
        clearPreview();
        const shapeData = activeShapeAction();
        if (shapeData.x1 !== shapeData.x2 || shapeData.y1 !== shapeData.y2) {
            addActions([shapeData]);
            socket.emit('draw', shapeData);
            addRecentColor(shapeData.color);
        }
    } else {
        flushStrokeBatch();
    }
    activeStroke = null;
}

let errorTimeout = null;

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
    clearTimeout(errorTimeout);
    errorTimeout = setTimeout(() => {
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

function showLobby(startText = 'Start Game', waitingText = 'Waiting for host to start...') {
    startGameBtn.textContent = startText;
    waitingMessage.textContent = waitingText;
    lobbySettings.classList.remove('hidden'); // Everyone sees the settings; only the host can edit
    updateHostControls();
    showScreen(lobbyScreen);
}

// Show or hide everything that only the host may use, on every screen
function updateHostControls() {
    startGameBtn.classList.toggle('hidden', !isHost);
    waitingMessage.classList.toggle('hidden', isHost);
    endGameBtn.classList.toggle('hidden', !isHost);
    newRoundBtn.classList.toggle('hidden', !isHost);
    if (backToLobbyBtn) backToLobbyBtn.classList.toggle('hidden', !isHost);
    setSettingsEditable(isHost);
    setPlayers(currentPlayers); // Kick buttons
}

// Forget everything that belongs to the round that just ended
function resetRoundState() {
    // Drop an unfinished stroke: the server no longer accepts it
    activeStroke = null;
    clearTimeout(strokeBatchTimeout);
    strokeBatchTimeout = null;
    strokeBatch = [];
    clearPreview();
    
    isSketcher = false;
    canDraw = false;
    canGuess = false;
    hasGuessedCorrectly = false;
    if (unifiedInput) unifiedInput.placeholder = 'Type a message...';
    stopTimer();
    stopReplay();
}

// Timer. Runs towards a deadline, so throttled background tabs don't fall behind.
let timerDeadline = 0;
let displayedSeconds = null;

function startTimer(seconds) {
    clearInterval(timerInterval);
    displayedSeconds = null;
    timerInterval = setInterval(updateTimerDisplay, 200);
    syncTimer(seconds);
}

// Performance: The server's clock is authoritative
function syncTimer(seconds) {
    timerDeadline = Date.now() + seconds * 1000;
    updateTimerDisplay();
}

function updateTimerDisplay() {
    const seconds = Math.max(0, Math.ceil((timerDeadline - Date.now()) / 1000));
    if (seconds === displayedSeconds) return;
    displayedSeconds = seconds;
    
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    timerDisplay.textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
    timerDisplay.classList.toggle('warning', seconds <= 10);
    if (seconds === 10 || seconds === 5 || seconds === 3) {
        playSound('timerWarning');
    }
}

function stopTimer() {
    clearInterval(timerInterval);
    timerInterval = null;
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

function setPlayers(players) {
    currentPlayers = players;
    updatePlayersList(players);
    updatePlayersScores(players);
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
    [...players].sort((a, b) => b.score - a.score).forEach(player => {
        const li = document.createElement('li');
        
        const nameSpan = document.createElement('span');
        nameSpan.className = 'player-name';
        // Highlight players who guessed correctly
        if (player.hasGuessed) {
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

// Session data for rejoining after a refresh or connection loss
function saveSession(data) {
    sessionStorage.setItem('lobbyId', data.lobbyId);
    sessionStorage.setItem('rejoinToken', data.rejoinToken);
}

function leaveToWelcomeScreen() {
    sessionStorage.removeItem('lobbyId');
    sessionStorage.removeItem('rejoinToken');
    currentLobbyId = null;
    isHost = false;
    resetRoundState();
    setPlayers([]);
    if (chatMessages) chatMessages.innerHTML = '';
    showScreen(welcomeScreen);
}

// Socket event handlers
socket.on('connect', () => {
    myPlayerId = socket.id;
    hideConnectionOverlay();
    startPingInterval();
    
    // Try to rejoin if we have session data
    const savedLobbyId = sessionStorage.getItem('lobbyId');
    if (savedLobbyId) {
        socket.emit('rejoinLobby', {
            lobbyId: savedLobbyId,
            playerName: sessionStorage.getItem('playerName'),
            rejoinToken: sessionStorage.getItem('rejoinToken')
        });
    }
});

// Performance: Ping interval for latency monitoring
let pingInterval = null;

function startPingInterval() {
    clearInterval(pingInterval);
    measureLatency();
    pingInterval = setInterval(measureLatency, PING_INTERVAL);
}

function stopPingInterval() {
    clearInterval(pingInterval);
}

function measureLatency() {
    const sentAt = Date.now();
    socket.timeout(PING_INTERVAL).emit('latency', (timedOut) => {
        if (socket.connected) handleLatency(timedOut ? Infinity : Date.now() - sentAt);
    });
}

function handleLatency(latency) {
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
}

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

socket.on('lobbyCreated', (data) => {
    saveSession(data);
    currentLobbyId = data.lobbyId;
    isHost = true;
    lobbyIdDisplay.textContent = currentLobbyId;
    currentPlayers = data.players;
    showLobby();
    
    // The new lobby has default settings: send it the ones shown on screen
    emitSettingsUpdate();
    saveWordPacks();
    if (customWordsInput.value.trim()) saveCustomWords();
});

socket.on('lobbyJoined', (data) => {
    saveSession(data);
    currentLobbyId = data.lobbyId;
    isHost = false; // Joining a lobby means you're not the host
    lobbyIdDisplay.textContent = currentLobbyId;
    currentPlayers = data.players;
    applySettingsFromServer(data.settings);
    showLobby();
});

socket.on('playerJoined', (data) => {
    setPlayers(data.players);
});

socket.on('playerLeft', (data) => {
    setPlayers(data.players);
});

function showWordPackInfo(difficulties, categories) {
    if (!wordPackInfo) return;
    const list = names => names.map(n => n.charAt(0).toUpperCase() + n.slice(1)).join(', ');
    wordPackInfo.innerHTML = `<strong>Difficulty:</strong> ${list(difficulties)}<br><strong>Categories:</strong> ${list(categories)}`;
}

function showTopic(prefix, topic, className) {
    const strong = document.createElement('strong');
    strong.className = className || '';
    strong.textContent = prefix + topic;
    topicInfo.replaceChildren(strong);
}

function showWordHint(wordHint) {
    const span = document.createElement('span');
    span.className = 'word-hint';
    span.textContent = wordHint;
    topicInfo.replaceChildren(span);
}

function showGuessedTopic(topic) {
    const span = document.createElement('span');
    span.className = 'word-revealed';
    const strong = document.createElement('strong');
    strong.textContent = topic;
    span.append('The word was: ', strong);
    topicInfo.replaceChildren(span);
}

socket.on('roundStarted', (data) => {
    playSound('roundStart');
    resetRoundState();
    isSketcher = (data.sketcherId === myPlayerId);
    
    setPlayers(data.players);
    showWordPackInfo(data.difficulties, data.categories);
    roundInfo.textContent = `Round ${data.currentRound} of ${data.totalRounds}`;
    
    // Fresh tools, canvas and chat for the new round
    setTool('pen');
    setDrawing([]);
    if (chatMessages) chatMessages.innerHTML = '';
    
    const sketcher = data.players.find(p => p.id === data.sketcherId);
    showChoosingPhase(sketcher ? sketcher.name : '');
});

// The sketcher picks a word (topicChoices follows); everyone else waits and can chat
function showChoosingPhase(sketcherName) {
    drawingTools.classList.add('hidden');
    currentSketcherInfo.textContent = `${sketcherName} is choosing a word...`;
    currentSketcherName = sketcherName;
    topicInfo.textContent = '';
    showScreen(isSketcher ? topicSelectionScreen : gameScreen);
}

socket.on('topicChoices', (data) => {
    showTopicChoices(data.topics);
});

function showTopicChoices(topics) {
    topicChoices.innerHTML = '';
    topics.forEach(topic => {
        const div = document.createElement('div');
        div.className = 'topic-choice';
        div.textContent = topic;
        div.addEventListener('click', () => {
            socket.emit('selectTopic', { topic: topic });
        });
        topicChoices.appendChild(div);
    });
}

socket.on('topicSelected', (data) => {
    setDrawing([]);
    showDrawingPhase(data.topic, data.wordHint);
    startTimer(data.drawTime);
});

// topic is only known to the sketcher and to players who have guessed it
function showDrawingPhase(topic, wordHint) {
    canDraw = isSketcher;
    canGuess = !isSketcher && !hasGuessedCorrectly;
    drawingTools.classList.toggle('hidden', !isSketcher);
    
    if (isSketcher) {
        currentSketcherInfo.textContent = 'You are the sketcher!';
        showTopic('Draw: ', topic);
        if (unifiedInput) unifiedInput.placeholder = 'Type a message...';
    } else {
        currentSketcherInfo.textContent = `${currentSketcherName} is drawing...`;
        if (hasGuessedCorrectly) {
            showGuessedTopic(topic);
            if (unifiedInput) unifiedInput.placeholder = 'You guessed correctly! Chat only now.';
        } else {
            // Word hint with underscores preserving spaces (e.g., "___ _____" for "Ice Cream")
            showWordHint(wordHint);
            if (unifiedInput) unifiedInput.placeholder = 'Type your guess or message...';
        }
    }
    showScreen(gameScreen);
}

socket.on('drawing', (data) => {
    if (data.type === 'clear') {
        setDrawing([]);
    } else if (data.type === 'undo') {
        undoLastAction();
    } else {
        addActions([data]);
    }
});

// Performance: Handle batched strokes
socket.on('drawingBatch', (data) => {
    addActions(data.strokes);
});

socket.on('correctGuess', (data) => {
    // Play sound effect
    playSound('correctGuess');
    
    // Add to chat as a system message announcement
    addSystemChatMessage(`🎉 ${data.playerName} guessed the word! (+${data.points} pts)`, 'correct-guess');
    
    // Update scores display (highlights players who guessed)
    setPlayers(data.players);
    
    // Disable guess input and reveal word if this player guessed correctly
    if (data.playerId === myPlayerId) {
        hasGuessedCorrectly = true;
        canGuess = false;
        if (unifiedInput) unifiedInput.placeholder = 'You guessed correctly! Chat only now.';
        showGuessedTopic(data.topic);
    }
});

socket.on('roundEnded', (data) => {
    resetRoundState();
    playSound('roundEnd');
    
    lastReplayData = data.replayData;
    const topic = data.topic || '(no word was chosen)';
    
    // Check if the game has ended - show podium screen
    if (data.gameEnded && gameEndScreen) {
        showGameEndScreen(data.scores, topic);
        return;
    }
    
    revealedTopic.textContent = topic;
    finalScoresList.innerHTML = '';
    data.scores.forEach(player => {
        const li = document.createElement('li');
        li.textContent = `${scoreRank(data.scores, player) + 1}. ${player.name}: ${player.score} pts`;
        finalScoresList.appendChild(li);
    });
    
    if (replayCtx) replayCtx.clearRect(0, 0, replayCanvas.width, replayCanvas.height);
    newRoundBtn.textContent = 'Start Next Round';
    showScreen(roundEndScreen);
});

// 0 for first place; tied players share a rank
function scoreRank(scores, player) {
    return scores.filter(p => p.score > player.score).length;
}

function showGameEndScreen(scores, topic) {
    [podiumFirst, podiumSecond, podiumThird].forEach((place, i) => {
        if (!place) return;
        place.innerHTML = ''; // A smaller game leaves places empty
        const player = scores[i];
        if (!player) return;
        
        const parts = {
            'podium-rank': ['🥇', '🥈', '🥉'][scoreRank(scores, player)],
            'podium-name': player.name,
            'podium-score': `${player.score} pts`
        };
        for (const [className, text] of Object.entries(parts)) {
            const div = document.createElement('div');
            div.className = className;
            div.textContent = text;
            place.appendChild(div);
        }
    });
    
    const gameEndTopic = document.getElementById('gameEndTopic');
    if (gameEndTopic) gameEndTopic.textContent = topic;
    
    showScreen(gameEndScreen);
}

socket.on('error', (data) => {
    showError(data.message);
});

socket.on('disconnect', (reason) => {
    resetRoundState(); // Rebuilt from the server's state on rejoin
    stopPingInterval();
    updateLagIndicator('disconnected');
    
    // Show connection overlay with appropriate message
    if (reason === 'io server disconnect') {
        showConnectionOverlay('Disconnected', 'You were disconnected by the server.', true);
    } else {
        showConnectionOverlay('Reconnecting...', 'Connection lost. Attempting to reconnect...', false);
    }
});

socket.on('connect_error', () => {
    updateLagIndicator('disconnected');
    showConnectionOverlay('Connection Failed', 'Unable to connect to server. Please check your internet connection.', true);
});

// Reconnection handlers
socket.on('rejoinSuccess', (data) => {
    saveSession(data);
    currentLobbyId = data.lobbyId;
    isHost = data.isHost;
    myPlayerName = sessionStorage.getItem('playerName');
    lobbyIdDisplay.textContent = currentLobbyId;
    
    applySettingsFromServer(data.settings);
    if (data.customWords) customWordsInput.value = data.customWords.join('\n');
    
    resetRoundState();
    currentPlayers = data.players;
    updateHostControls();
    if (data.gameState === 'waiting') {
        showLobby();
    } else if (data.gameState === 'finished') {
        // Followed by roundEnded unless the last round was skipped
        showLobby('Start Next Round', 'Waiting for host to start next round...');
    } else {
        applyRoundState(data);
    }
    
    addGameMessage('Successfully reconnected to the game!', 'info');
});

// Show a round that is already under way
function applyRoundState(data) {
    isSketcher = data.isSketcher;
    hasGuessedCorrectly = data.hasGuessed;
    setPlayers(data.players);
    showWordPackInfo(data.difficulties, data.categories);
    roundInfo.textContent = `Round ${data.currentRound} of ${data.totalRounds}`;
    
    if (data.gameState === 'choosing') {
        if (data.topicChoices) showTopicChoices(data.topicChoices);
        showChoosingPhase(data.sketcherName);
    } else {
        currentSketcherName = data.sketcherName;
        // Our own canvas is ahead of the server's while we are drawing on it
        if (!canDraw) setDrawing(data.drawingData);
        showDrawingPhase(data.currentTopic, data.wordHint);
        startTimer(data.drawTimeRemaining);
    }
}

socket.on('rejoinFailed', (data) => {
    // Only worth mentioning if we were in the lobby when the connection dropped
    if (currentLobbyId) showError(data.message);
    leaveToWelcomeScreen();
});

socket.on('leftLobby', () => {
    leaveToWelcomeScreen();
});

socket.on('becameHost', () => {
    isHost = true;
    updateHostControls();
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
    setPlayers(data.players);
});

socket.on('customWordsUpdated', (data) => {
    // The server refuses "only custom words" with fewer than 3 distinct words
    if (useCustomWordsOnly.checked && !data.useCustomWordsOnly) {
        useCustomWordsOnly.checked = false;
        showError('Add at least 3 different words to use only custom words');
    }
    showSaveStatus(customWordsStatus);
});

// New socket event handlers

socket.on('hintUpdate', (data) => {
    // Players who know the word keep seeing it
    if (!isSketcher && !hasGuessedCorrectly) {
        showWordHint(data.wordHint);
    }
    addGameMessage('💡 A letter has been revealed!', 'info');
});

socket.on('rateLimited', (data) => {
    // The guess was not accepted: put it back unless the player is already typing the next one
    if (unifiedInput && !unifiedInput.value) unifiedInput.value = data.guess;
    addGameMessage(data.message, 'warning');
});

socket.on('antiCheese', (data) => {
    addGameMessage(data.message, 'warning');
});

socket.on('kicked', (data) => {
    // Player was kicked from the lobby
    leaveToWelcomeScreen();
    showError(data.message);
});

socket.on('playerKicked', (data) => {
    addGameMessage(`${data.playerName} was kicked from the lobby`, 'info');
    setPlayers(data.players);
});

socket.on('chatMessage', (data) => {
    addChatMessage(data);
});

// Handle guess attempts that get broadcast to all players
socket.on('guessAttempt', (data) => {
    // Add guess to chat with the guess type styling
    addChatMessage({
        playerId: data.playerId,
        playerName: data.playerName,
        message: data.guess,
        messageType: 'guess'
    });
});

socket.on('wordPacksUpdated', (data) => {
    // With nothing selected the server falls back to its defaults: show them
    const anyActive = group => group.some(btn => btn && btn.classList.contains('active'));
    if (!anyActive([diffEasy, diffMedium, diffHard]) ||
        !anyActive([catGeneral, catAnimals, catFood, catGaming, catAnime])) {
        applySettingsFromServer(data);
    }
    addSystemChatMessage(`Word packs updated! Difficulties: ${data.difficulties.join(', ')}. Categories: ${data.categories.join(', ')}.`, 'system');
});

socket.on('settingsChanged', (data) => {
    if (isHost) {
        // Word packs and custom words on the host's screen are ahead of the server; the numbers
        // may have been clamped
        const { rounds, drawTime, maxHints } = data.settings;
        applySettingsFromServer({ rounds, drawTime, maxHints });
    } else {
        applySettingsFromServer(data.settings);
        addSystemChatMessage('Host updated game settings.', 'system');
    }
});

// Performance: Handle server timer tick for authoritative time sync
socket.on('timerTick', (data) => {
    if (timerInterval) syncTimer(data.timeRemaining);
});

// Fault tolerance: Handle timer resync response
socket.on('timerResync', (data) => {
    if (timerInterval) syncTimer(data.timeRemaining);
});

// Fault tolerance: Handle round skip notification
socket.on('roundSkipped', (data) => {
    resetRoundState();
    addGameMessage(`⚠️ Round skipped: ${data.reason}`, 'warning');
    showLobby('Start Next Round', 'Waiting for host to start next round...');
});

// Fault tolerance: Handle host change notification
socket.on('hostChanged', (data) => {
    addGameMessage(`🔄 ${data.newHostName} is now the host`, 'info');
    
    // The new host is told by becameHost; an interim host hands back control here
    if (isHost && data.newHostId !== myPlayerId) {
        isHost = false;
        updateHostControls();
    }
});

// Fault tolerance: Handle player reconnection notification
socket.on('playerReconnected', (data) => {
    // A muted player stays muted under their new id
    if (mutedPlayers.delete(data.previousId)) mutedPlayers.add(data.playerId);
    addGameMessage(`✅ ${data.playerName} reconnected`, 'info');
    setPlayers(data.players);
});

// Fault tolerance: Handle full game state resync
socket.on('gameStateResync', (data) => {
    if (data.gameState !== 'choosing' && data.gameState !== 'drawing') return;
    applyRoundState(data);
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
    if (mutedPlayers.has(data.playerId)) return;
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
