const socket = io();

// Sound effects system
const sounds = {
    correctGuess: null,
    wrongGuess: null,
    roundStart: null,
    roundEnd: null,
    timerWarning: null,
    reaction: null,
    yourTurn: null,
    splat: null,
    penTick: null,
    penAway: null,
    joined: null,
    left: null,
    hint: null,
    thump: null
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
    sounds.yourTurn = createChimeSound([659.25, 880, 1174.66], 0.25); // Rising: only for the sketcher
    sounds.splat = createToneSound(150, 0.12, 'triangle', 0.35);
    sounds.penTick = createToneSound(660, 0.07, 'triangle', 0.25);
    sounds.joined = createChimeSound([587.33, 880], 0.1); // Two quick steps up, and down again
    sounds.left = createChimeSound([587.33, 392], 0.1);
    sounds.hint = createChimeSound([1318.51, 1567.98, 2093], 0.12); // A little sparkle
    sounds.thump = createToneSound(95, 0.22, 'triangle', 0.6);
    sounds.penAway = createChimeSound([659.25, 493.88], 0.15); // Falling: the pen goes to our partner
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
const throwStuffInput = document.getElementById('throwStuffInput');
const mashupsInput = document.getElementById('mashupsInput');
const chaosInput = document.getElementById('chaosInput');
const sabotageInput = document.getElementById('sabotageInput');
const howOftenInputs = [...document.querySelectorAll('.how-often input')];
const modePicker = document.getElementById('modePicker');
const settingsViewMode = document.getElementById('settingsViewMode');

const topicChoices = document.getElementById('topicChoices');
const drawingCanvas = document.getElementById('drawingCanvas');
const ctx = drawingCanvas.getContext('2d', { willReadFrequently: true });
const drawingTools = document.getElementById('drawingTools');
const colorPicker = document.getElementById('colorPicker');
const colorButtons = document.querySelectorAll('.color-btn');
const brushSize = document.getElementById('brushSize');
const brushSizeValue = document.getElementById('brushSizeValue');
const doneDrawingBtn = document.getElementById('doneDrawingBtn'); // Bluff only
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

// Tells the server that this is the same browser, so that a closed tab doesn't cost a player their seat
function getClientId() {
    try {
        let id = localStorage.getItem('sketcher_clientId');
        if (!id) {
            id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('');
            localStorage.setItem('sketcher_clientId', id);
        }
        return id;
    } catch (e) {
        return null; // No storage: they join as someone new
    }
}
const clientId = getClientId();

// For this tab only. A browser that blocks storage can play, but not return after a refresh.
const session = {
    get(key) {
        try { return sessionStorage.getItem(key); } catch (e) { return null; }
    },
    set(key, value) {
        try { sessionStorage.setItem(key, value); } catch (e) { /* Blocked */ }
    },
    remove(key) {
        try { sessionStorage.removeItem(key); } catch (e) { /* Blocked */ }
    }
};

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
const wordPackInfo = document.getElementById('wordPackInfo');
const saveReplayBtn = document.getElementById('saveReplayBtn');
const saveClipBtn = document.getElementById('saveClipBtn');
const throwTray = document.getElementById('throwTray');

const revealedTopic = document.getElementById('revealedTopic');
const finalScoresList = document.getElementById('finalScoresList');
const newRoundBtn = document.getElementById('newRoundBtn');

// Custom words elements
const customWordsInput = document.getElementById('customWordsInput');
const useCustomWordsOnly = document.getElementById('useCustomWordsOnly');
const saveCustomWordsBtn = document.getElementById('saveCustomWordsBtn');

// Word pack elements
const wordPackToggleBtns = document.querySelectorAll('.toggle-btn');
const difficultyBtns = [...wordPackToggleBtns].filter(btn => btn.dataset.type === 'difficulty');
const categoryBtns = [...wordPackToggleBtns].filter(btn => btn.dataset.type === 'category');
const customWordsWarning = document.getElementById('customWordsWarning');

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
let lastReplayTopic = '';
let lastReplayArtist = '';
let replaySpeed = 1; // Default replay speed multiplier
let replayTimer = null;

// Podium elements
const podiumFirst = document.getElementById('podiumFirst');
const podiumSecond = document.getElementById('podiumSecond');
const podiumThird = document.getElementById('podiumThird');
const backToLobbyBtn = document.getElementById('backToLobbyBtn');

const errorMessage = document.getElementById('errorMessage');
const welcomeError = document.getElementById('welcomeError');
const copyInviteBtn = document.getElementById('copyInviteBtn');
const startReason = document.getElementById('startReason');
const gameLength = document.getElementById('gameLength');
const mashupBadge = document.getElementById('mashupBadge');
const revealedMashup = document.getElementById('revealedMashup');
const topicCountdown = document.getElementById('topicCountdown');
const topicHeading = document.getElementById('topicHeading');
const nextRoundStatus = document.getElementById('nextRoundStatus');
const pauseNextRoundBtn = document.getElementById('pauseNextRoundBtn');
const redoBtn = document.getElementById('redoBtn');
const brushCursor = document.getElementById('brushCursor');
const helpBtn = document.getElementById('helpBtn');
const helpDialog = document.getElementById('helpDialog');
const confirmDialog = document.getElementById('confirmDialog');
const newMessagesPill = document.getElementById('newMessagesPill');
const gameEndRest = document.getElementById('gameEndRest');

// Game state
let myPlayerId = null;
let myPlayerName = null;
let currentLobbyId = null;
let isHost = false;
let isSketcher = false;
let canDraw = false; // True only while drawing is under way and we have the pen
let canPick = false; // While choosing: whether we pick the word, or watch our partner do it
let pen = null; // In modes where artists swap the pen: see setPen()
let role = null; // Impostor: what we are in this drawing: see setRole()
let chaos = null; // This round's silly rule: see setChaos()
let playerColors = {}; // Impostor: player id -> the colour they draw in
let hasWiped = false; // The last thing we did was to clear our part, so undo brings it back
let currentTool = 'pen'; // pen, eraser, fill, eyedropper, shape
let currentShape = 'none'; // none, rectangle, circle, line, triangle, arrow, star
let activeStroke = null; // Stroke or shape being drawn: { id, tool, shape, color, size, opacity, startX, startY, x, y }
let nextStrokeId = 1;
let timerInterval = null;
let currentPlayers = [];
let drawingHistory = []; // Every action on the canvas, in the same order as on the server
let undoneActions = []; // Groups of actions we can redo, latest last
let recentColors = []; // Track recent colors used
const MAX_RECENT_COLORS = 8;
const MAX_CHAT_MESSAGES = 50; // Maximum number of messages to keep in chat
let isReplayPlaying = false; // Replay state
let gridVisible = false; // Grid overlay state
let gridCtx = null; // Grid canvas context
let currentOpacity = 1.0; // Brush opacity (0-1)
let mutedPlayers = new Set(); // Muted player IDs

// Avatars. The one picked on the welcome screen is a face id, the strokes of a doodle, or null
// to let the name decide. Player lists refer to doodles by key; the strokes are kept here.
let myAvatar = null;
window.SketcherDoodles = new Map();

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

const DEFAULT_SETTINGS = {
    mode: 'classic', rounds: 2, drawTime: 90, maxHints: 3, throwStuff: true, mashups: 'off', chaos: 'off', sabotage: false,
    difficulties: ['easy', 'medium'], categories: ['general', 'actions', 'cursed'],
    customWords: '', useCustomWordsOnly: false
};
const MIN_CUSTOM_WORDS = 3; // Needed to play with custom words only
const MIN_MASHUP_WORDS = 3; // Of those, single words needed for mash-ups
const TURN_BREAK_SECONDS = 10; // Between turns; only used to estimate the length of a game
const LONG_GAME_MINUTES = 30; // Suggest fewer rounds for games that take longer

// QOL: Load persistent settings from localStorage
function loadPersistentSettings() {
    try {
        myAvatar = JSON.parse(localStorage.getItem('sketcher_avatar'));
    } catch (e) { /* Unreadable: the name decides */ }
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

let ownBrushSize = null; // What the brush size was before a role limited it: see setRole()
let savedSettings = {}; // As they were last loaded or saved by this tab

function persistentSettings() {
    const settings = {
        sketcher_avatar: JSON.stringify(myAvatar),
        sketcher_recentColors: JSON.stringify(recentColors),
        sketcher_brushSize: ownBrushSize ?? brushSize.value,
        sketcher_brushOpacity: brushOpacity.value,
        sketcher_darkMode: String(darkModeEnabled),
        sketcher_soundEnabled: String(soundEnabled),
        sketcher_soundVolume: String(soundVolume)
    };
    if (myPlayerName) settings.sketcher_playerName = myPlayerName;
    return settings;
}

// Only what changed here: another tab may have saved other settings since we loaded ours
function savePersistentSettings() {
    const settings = persistentSettings();
    try {
        for (const [key, value] of Object.entries(settings)) {
            if (value !== savedSettings[key]) localStorage.setItem(key, value);
        }
    } catch (e) {
        console.warn('Failed to save persistent settings:', e);
    }
    savedSettings = settings;
}

// Load settings on page load
loadPersistentSettings();
savedSettings = persistentSettings();

// Initialize sounds
initSounds();

// Fault tolerance: Debounce for timer resync requests
const RESYNC_DEBOUNCE_MS = 5000; // Minimum 5 seconds between resync requests
let lastResyncRequestTime = 0;

// Fault tolerance: Minimum tab hidden duration before requesting resync
const TAB_HIDDEN_RESYNC_THRESHOLD_MS = 10000; // 10 seconds
let tabHiddenTime = 0;

// Event Listeners
function createLobby() {
    const name = readPlayerName();
    if (name) socket.emit('createLobby', { playerName: name, avatar: myAvatar, clientId });
}

function joinLobby() {
    const name = readPlayerName();
    if (!name) return;
    if (lobbyIdInput.value.length !== LOBBY_CODE_LENGTH) {
        showWelcomeError(`Lobby codes are ${LOBBY_CODE_LENGTH} letters and numbers`, lobbyIdInput);
        return;
    }
    socket.emit('joinLobby', { playerName: name, avatar: myAvatar, clientId, lobbyId: lobbyIdInput.value });
}

const LOBBY_CODE_LENGTH = 6;

// The name in the field, saved for next time and for reconnecting; empty if there is none
function readPlayerName() {
    const name = playerNameInput.value.trim();
    if (!name) {
        showWelcomeError('Enter your name first', playerNameInput);
        return '';
    }
    hideWelcomeError();
    myPlayerName = name;
    session.set('playerName', name);
    savePersistentSettings();
    return name;
}

function showWelcomeError(message, field) {
    welcomeError.textContent = message;
    welcomeError.classList.remove('hidden');
    if (!field) return;
    field.setAttribute('aria-invalid', 'true');
    field.focus({ preventScroll: true });
    welcomeError.scrollIntoView({ block: 'nearest' });
    field.scrollIntoView({ block: 'nearest' });
    shake(field);
}

function hideWelcomeError() {
    welcomeError.classList.add('hidden');
    playerNameInput.removeAttribute('aria-invalid');
    lobbyIdInput.removeAttribute('aria-invalid');
}

function shake(element) {
    element.classList.remove('input-shake');
    void element.offsetWidth; // Restarts the animation
    element.classList.add('input-shake');
    setTimeout(() => element.classList.remove('input-shake'), 400);
}

// Accepts a code in any case with stray characters around it, or a whole invite link
function cleanLobbyCode(text) {
    const invite = /[?&]lobby=(\w+)/i.exec(text);
    return (invite ? invite[1] : text).replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, LOBBY_CODE_LENGTH);
}

createLobbyBtn.addEventListener('click', createLobby);
joinBtn.addEventListener('click', joinLobby);

joinLobbyBtn.addEventListener('click', () => {
    hideWelcomeError();
    if (joinLobbyForm.classList.toggle('hidden')) return;
    lobbyIdInput.focus({ preventScroll: true });
    joinLobbyForm.scrollIntoView({ block: 'nearest' }); // All of it, on small screens
});

playerNameInput.addEventListener('input', hideWelcomeError);
playerNameInput.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    if (joinLobbyForm.classList.contains('hidden')) createLobby();
    else joinLobby();
});

lobbyIdInput.addEventListener('input', () => {
    hideWelcomeError();
    const code = cleanLobbyCode(lobbyIdInput.value);
    if (code !== lobbyIdInput.value) lobbyIdInput.value = code;
});
lobbyIdInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') joinLobby();
});

// Opened from an invite link: everything is filled in except, for new players, the name
function openInvite() {
    const invited = cleanLobbyCode(new URLSearchParams(location.search).get('lobby') || '');
    if (!invited) return;
    if (invited !== session.get('lobbyId')) {
        // The link beats a game this tab was in before
        session.remove('lobbyId');
        session.remove('rejoinToken');
    }
    lobbyIdInput.value = invited;
    joinLobbyForm.classList.remove('hidden');
}

function clearInviteFromUrl() {
    if (location.search) history.replaceState(null, '', location.pathname);
}

// Opening a keyboard uninvited is a nuisance on touch screens
const hasKeyboard = matchMedia('(hover: hover) and (pointer: fine)').matches;

openInvite();
if (hasKeyboard) {
    const inviteReady = !joinLobbyForm.classList.contains('hidden') && playerNameInput.value;
    (inviteReady ? joinBtn : playerNameInput).focus();
}

startGameBtn.addEventListener('click', () => {
    if (isBetweenTurns) socket.emit('nextTurn');
    else socket.emit('startGame', basicSettings());
});

// Game modes: { id, name, blurb, minPlayers, settings } as listed by the server. The picker only
// appears once there are two; settings a mode doesn't use are hidden.
let gameModes = [];
let currentMode = null;

function setModes(modes) {
    gameModes = modes;
    modePicker.classList.toggle('hidden', modes.length < 2);
    modePicker.replaceChildren(...modes.map(mode => {
        const label = document.createElement('label');
        label.className = 'mode-card';
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'mode';
        radio.value = mode.id;
        radio.addEventListener('change', () => {
            showMode(mode.id);
            emitSettingsUpdate();
            saveHostSettings();
        });
        const name = document.createElement('b');
        name.textContent = mode.name;
        const blurb = document.createElement('span');
        blurb.textContent = mode.blurb;
        const players = document.createElement('small');
        players.textContent = `${mode.minPlayers}+ players`;
        label.append(radio, name, blurb, players);
        return label;
    }));
    showMode(DEFAULT_SETTINGS.mode);
}

// An unknown mode, perhaps remembered from an older version, becomes the first one
function showMode(id) {
    currentMode = gameModes.find(mode => mode.id === id) || gameModes[0];
    for (const radio of modePicker.querySelectorAll('input')) radio.checked = radio.value === currentMode.id;
    for (const element of lobbySettings.querySelectorAll('[data-setting]')) {
        element.classList.toggle('hidden', !currentMode.settings.includes(element.dataset.setting));
    }
    if (tabWords.classList.contains('hidden')) showTab(tabGame);
    document.getElementById('customWordsLabel').textContent = currentMode.titles ? 'Your own strange titles to draw (optional)' : 'Your own words (optional)';
    document.getElementById('roundsLabel').textContent = currentMode.impostor ? 'Drawings' : 'Rounds';
    document.getElementById('chatHeading').textContent = currentMode.titles || currentMode.impostor || currentMode.telephone ? 'Chat' : 'Guesses and chat';
    updateCustomWordsWarning();
    updateGameLength();
    updateStartState();
}

// Tabs: each button shows the element named by its aria-controls
const tabGame = document.getElementById('tabGame');
const tabWords = document.getElementById('tabWords');

function showTab(tab) {
    for (const other of tab.parentElement.children) {
        const isShown = other === tab;
        other.setAttribute('aria-selected', isShown);
        other.tabIndex = isShown ? 0 : -1;
        document.getElementById(other.getAttribute('aria-controls')).classList.toggle('hidden', !isShown);
    }
}

for (const tabs of document.querySelectorAll('[role="tablist"]')) {
    tabs.addEventListener('click', (e) => {
        const tab = e.target.closest('[role="tab"]');
        if (tab) showTab(tab);
    });
    tabs.addEventListener('keydown', (e) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        const tab = e.target.closest('[role="tab"]');
        if (!step || !tab) return;
        const shown = [...tabs.children].filter(other => !other.classList.contains('hidden'));
        const next = shown[(shown.indexOf(tab) + step + shown.length) % shown.length];
        showTab(next);
        next.focus();
    });
}

// The hints dropdown: a button that holds the value, and a list under it. The focus stays on the button.
const maxHintsList = document.getElementById('maxHintsList');
const maxHintsOptions = [...maxHintsList.children];
let currentHintsOption = null; // The one the keyboard or mouse is at, while the list is open

function showMaxHints(value) {
    const chosen = maxHintsOptions.find(option => option.dataset.value === String(value));
    maxHintsInput.value = value;
    maxHintsInput.textContent = chosen ? chosen.textContent : `${value} hints`;
    for (const option of maxHintsOptions) option.setAttribute('aria-selected', option === chosen);
}

function moveToHintsOption(option) {
    currentHintsOption = option;
    for (const other of maxHintsOptions) other.classList.toggle('is-current', other === option);
    if (option) maxHintsInput.setAttribute('aria-activedescendant', option.id);
    else maxHintsInput.removeAttribute('aria-activedescendant');
}

function toggleHintsList(open) {
    maxHintsList.classList.toggle('hidden', !open);
    maxHintsInput.setAttribute('aria-expanded', open);
    moveToHintsOption(open ? maxHintsOptions.find(option => option.dataset.value === maxHintsInput.value) || maxHintsOptions[0] : null);
    if (!open) return;
    maxHintsInput.focus(); // Safari doesn't focus a button that is clicked
    maxHintsList.scrollIntoView({ block: 'nearest' });
}

function chooseHintsOption(option) {
    toggleHintsList(false);
    if (option.dataset.value === maxHintsInput.value) return;
    showMaxHints(option.dataset.value);
    maxHintsInput.dispatchEvent(new Event('change', { bubbles: true }));
}

showMaxHints(maxHintsInput.value);
maxHintsInput.addEventListener('click', (e) => {
    const isKeyboard = e.detail === 0; // Space, when the list is open: Enter is handled below
    if (currentHintsOption === null) toggleHintsList(true);
    else if (isKeyboard) chooseHintsOption(currentHintsOption);
    else toggleHintsList(false);
});
maxHintsInput.addEventListener('mousedown', e => e.preventDefault()); // Safari would take the focus away, which closes the list
maxHintsInput.addEventListener('blur', () => toggleHintsList(false));
maxHintsInput.addEventListener('keydown', (e) => {
    if (currentHintsOption === null) {
        // Enter and Space open it by clicking the button
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        toggleHintsList(true);
        return;
    }
    const at = maxHintsOptions.indexOf(currentHintsOption);
    const last = maxHintsOptions.length - 1;
    const target = { ArrowDown: Math.min(at + 1, last), ArrowUp: Math.max(at - 1, 0), Home: 0, End: last }[e.key];
    if (target !== undefined) moveToHintsOption(maxHintsOptions[target]);
    else if (e.key === 'Enter') chooseHintsOption(currentHintsOption);
    else if (e.key === 'Escape') toggleHintsList(false);
    else return;
    e.preventDefault();
});
maxHintsList.addEventListener('mousedown', e => e.preventDefault()); // Keeps the focus on the button
maxHintsList.addEventListener('pointermove', (e) => {
    const option = e.target.closest('[role="option"]');
    if (option && option !== currentHintsOption) moveToHintsOption(option);
});
maxHintsList.addEventListener('click', (e) => {
    const option = e.target.closest('[role="option"]');
    if (option) chooseHintsOption(option);
});

// Mash-ups and chaos rounds: a switch, and how often once it is on
const howOften = input => howOftenInputs.filter(radio => radio.closest('.twist') === input.closest('.twist'));

function getFrequency(input) {
    return input.checked ? howOften(input).find(radio => radio.checked).value : 'off';
}

// Off leaves the choice of how often alone, for when it is switched on again
function setFrequency(input, value) {
    const choice = howOften(input).find(radio => radio.value === value);
    input.checked = choice !== undefined;
    if (choice) choice.checked = true;
}

function basicSettings() {
    return {
        mode: currentMode ? currentMode.id : DEFAULT_SETTINGS.mode,
        rounds: parseInt(roundsInput.value) || DEFAULT_SETTINGS.rounds,
        drawTime: parseInt(drawTimeInput.value) || DEFAULT_SETTINGS.drawTime,
        maxHints: parseInt(maxHintsInput.value),
        throwStuff: throwStuffInput.checked,
        mashups: getFrequency(mashupsInput),
        chaos: getFrequency(chaosInput),
        sabotage: sabotageInput.checked
    };
}

// Our settings are ahead of the server's until it has answered the last change, and while a number
// is being typed. Older answers must not undo that.
let lastSettingsChange = 0;
let answeredSettingsChange = 0;
let isTypingSetting = false;
socket.on('connect', () => { answeredSettingsChange = lastSettingsChange; }); // The answer may be lost

for (const input of [roundsInput, drawTimeInput]) {
    input.addEventListener('input', () => { isTypingSetting = true; });
    input.addEventListener('blur', () => { isTypingSetting = false; });
}

// Emit settings updates when host changes them
function emitSettingsUpdate() {
    if (!isHost) return;
    isTypingSetting = false;
    socket.emit('updateGameSettings', { ...basicSettings(), change: ++lastSettingsChange });
    updateGameLength();
}

for (const input of [roundsInput, drawTimeInput, maxHintsInput, throwStuffInput, mashupsInput, chaosInput, sabotageInput, ...howOftenInputs]) {
    input.addEventListener('change', () => {
        emitSettingsUpdate();
        updateCustomWordsWarning();
        saveHostSettings();
    });
}

// A host's settings are remembered for their next lobby
function saveHostSettings() {
    if (!isHost) return;
    try {
        localStorage.setItem('sketcher_hostSettings', JSON.stringify({
            ...basicSettings(),
            difficulties: activeValues(difficultyBtns),
            categories: activeValues(categoryBtns),
            customWords: customWordsInput.value,
            useCustomWordsOnly: useCustomWordsOnly.checked
        }));
    } catch (e) {
        console.warn('Failed to save host settings:', e);
    }
}

function restoreHostSettings() {
    let saved = null;
    try {
        saved = JSON.parse(localStorage.getItem('sketcher_hostSettings'));
    } catch (e) { /* Unreadable: use the defaults */ }
    const settings = { ...DEFAULT_SETTINGS, ...saved };
    applySettingsFromServer(settings);
    customWordsInput.value = settings.customWords;
    customWordsInput.placeholder = CUSTOM_WORDS_PLACEHOLDER;
}

const CUSTOM_WORDS_PLACEHOLDER = customWordsInput.placeholder;

// "5 players x 2 rounds = 10 turns, about 17 min"
function updateGameLength() {
    fewerRoundsBtn.classList.add('hidden');
    const players = currentPlayers.filter(p => !p.disconnected).length;
    const inPairs = currentMode !== null && currentMode.artists === 2;
    const afterDrawing = (currentMode && currentMode.afterDrawing) || 0;
    const { rounds, drawTime } = basicSettings();
    const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
    if (isTelephone()) {
        const { maxSteps, writeSeconds, showSeconds } = currentMode.telephone;
        const steps = Math.min(players, maxSteps);
        const seconds = Math.ceil(steps / 2) * writeSeconds + Math.floor(steps / 2) * drawTime + players * steps * showSeconds;
        gameLength.textContent = players < currentMode.minPlayers ? 'Everyone draws at the same time'
            : `${plural(players, 'chain')} of ${steps}, about ${Math.max(1, Math.round(seconds / 60))} min`;
        return;
    }
    if (hasImpostor()) {
        // Everyone works on the same drawing
        const goes = players <= currentMode.twoLapsUpTo ? 2 * players : players;
        const minutes = Math.max(1, Math.round(rounds * (goes * currentMode.goSeconds + afterDrawing + TURN_BREAK_SECONDS) / 60));
        gameLength.textContent = `${plural(rounds, 'drawing')}, all together${players < currentMode.minPlayers ? '' : `, about ${minutes} min`}`;
        if (players >= currentMode.minPlayers) suggestFewerRounds(rounds, minutes, 'drawing');
        return;
    }
    if (players < 2) {
        gameLength.textContent = `Everyone draws ${rounds === 1 ? 'once' : rounds === 2 ? 'twice' : `${rounds} times`}`;
        return;
    }
    const drawings = inPairs ? Math.ceil(players / 2) : players; // Each round
    const turns = drawings * rounds;
    const minutes = Math.max(1, Math.round(turns * (drawTime + afterDrawing + TURN_BREAK_SECONDS) / 60));
    gameLength.textContent = `${plural(drawings, inPairs ? 'pair' : 'player')} × ${plural(rounds, 'round')} = ${plural(turns, 'turn')}, about ${minutes} min`;
    suggestFewerRounds(rounds, minutes, 'round');
}

function suggestFewerRounds(rounds, minutes, word) {
    if (!isHost || isBetweenTurns || rounds < 2 || minutes <= LONG_GAME_MINUTES) return;
    fewerRounds = Math.max(1, Math.floor(LONG_GAME_MINUTES * rounds / minutes));
    fewerRoundsBtn.textContent = `Long game! Play ${fewerRounds} ${word}${fewerRounds === 1 ? '' : 's'}?`;
    fewerRoundsBtn.classList.remove('hidden');
}

const fewerRoundsBtn = document.getElementById('fewerRoundsBtn');
let fewerRounds = 1;
fewerRoundsBtn.addEventListener('click', () => {
    roundsInput.value = fewerRounds;
    roundsInput.dispatchEvent(new Event('change', { bubbles: true }));
    roundsInput.focus({ preventScroll: true }); // The button is gone
});

clearCanvasBtn.addEventListener('click', () => {
    if (!canDraw) return;
    finishStroke();
    if (pen) {
        clearOwnPart();
        return;
    }
    const last = drawingHistory[drawingHistory.length - 1];
    if (!last || last.type === 'clear') return; // Already blank
    if (roomOnSheet() === 0) drawingHistory = []; // As on the server: a full sheet has no room for an undo
    const clearData = { type: 'clear', strokeId: nextStrokeId++ };
    addOwnActions([clearData]);
    socket.emit('draw', clearData);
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
redoBtn.addEventListener('click', redo);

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
                const icon = copyLobbyBtn.querySelector('use');
                icon.setAttribute('href', '#i-check');
                setTimeout(() => icon.setAttribute('href', '#i-copy'), 1500);
            }).catch(() => {
                showError('Failed to copy lobby code');
            });
        }
    });
}

// Invite link button. Phones offer their share sheet instead of the clipboard.
let inviteBtnTimeout = null;
copyInviteBtn.addEventListener('click', async () => {
    const url = `${location.origin}${location.pathname}?lobby=${currentLobbyId}`;
    try {
        if (navigator.share && !hasKeyboard) {
            await navigator.share({ title: 'Sketcher', text: 'Come and draw with me!', url });
            return;
        }
        await copyText(url);
        copyInviteBtn.textContent = 'Link copied!';
        clearTimeout(inviteBtnTimeout);
        inviteBtnTimeout = setTimeout(() => {
            copyInviteBtn.textContent = 'Copy invite link';
        }, 1800);
    } catch (e) {
        if (e.name !== 'AbortError') showError(`Couldn't copy the link. The code is ${currentLobbyId}`);
    }
});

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
    savePicture(lastReplayData);
}

function savePicture(actions) {
    // Render the finished drawing at full size, whether or not the replay has been played
    const finished = createBoard(document.createElement('canvas'), CANVAS_SCALE);
    finished.apply(actions);
    downloadCanvas(finished.canvas);
}

// Save a time-lapse of the drawing (see clip.js). It works on its own copy of the drawing, so the
// next turn can start in the meantime.
const saveDrawingClipBtn = document.getElementById('saveDrawingClipBtn'); // In the gallery
let filmingBtn = null; // The button whose clip is being made; one at a time

saveClipBtn.addEventListener('click', () => {
    if (lastReplayData.length === 0) return;
    saveClip(saveClipBtn, { actions: [...lastReplayData], topic: lastReplayTopic, artist: lastReplayArtist }, addGameMessage);
});

// Films a drawing ({ actions, topic, artist }) and reports how it went with say(text, type)
async function saveClip(button, drawing, say) {
    if (filmingBtn || !drawing) return;
    filmingBtn = button;
    showClipProgress(0);
    try {
        const { blob, extension } = await SketcherClip.record(drawing, showClipProgress);
        downloadBlob(blob, `sketcher-clip-${Date.now()}.${extension}`);
        if (extension === 'png') say("This browser can't record clips, so we saved a picture", 'warning');
        else say('Clip saved!', 'info');
    } catch (e) {
        console.warn('Failed to save the clip:', e);
        say("Sorry, the clip couldn't be saved", 'warning');
    }
    filmingBtn = null;
    updateClipButtons();
}

function showClipProgress(progress) {
    filmingBtn.textContent = `Filming ${Math.round(progress * 100)}%`;
    filmingBtn.style.setProperty('--progress', progress);
    updateClipButtons();
}

// aria-disabled instead of disabled: the button keeps the keyboard focus while it works
function updateClipButtons() {
    for (const [button, hasDrawing] of [[saveClipBtn, lastReplayData.length > 0], [saveDrawingClipBtn, Boolean(Gallery.openedDrawing())]]) {
        button.classList.toggle('is-filming', button === filmingBtn);
        button.setAttribute('aria-disabled', filmingBtn !== null || !hasDrawing);
        if (button !== filmingBtn) button.textContent = 'Save clip';
    }
}

function downloadBlob(blob, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = URL.createObjectURL(blob);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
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
    if (e.target === unifiedInput && e.key === 'Escape') {
        unifiedInput.blur();
        return;
    }
    // Only handle shortcuts when not typing in an input
    if (!e.key || isTyping(e.target) || document.querySelector('dialog[open]')) return;
    
    const key = e.key.toLowerCase();
    
    // Leave browser shortcuts like Ctrl+P and Ctrl+1 alone
    if (e.ctrlKey || e.metaKey || e.altKey) {
        const isRedo = (key === 'z' && e.shiftKey) || (key === 'y' && !e.shiftKey);
        const isUndo = key === 'z' && !e.shiftKey;
        if (canDraw && !e.altKey && (isUndo || isRedo)) {
            e.preventDefault();
            if (isRedo) redo();
            else undo();
        }
        return;
    }
    
    if (key === '?') {
        helpDialog.showModal();
        return;
    }
    if (key === 'enter' && !gameScreen.classList.contains('hidden') && !e.target.closest('button, [role="button"]')) {
        e.preventDefault();
        if (!Bluff.focus() && !Impostor.focus() && !Telephone.focus()) unifiedInput.focus();
        return;
    }
    if (!isSketcher || isChoosing) return; // A partner without the pen can get their tools ready
    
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
            setBrushSize(parseInt(key) * 2);
            break;
        case '[':
            setBrushSize(parseInt(brushSize.value, 10) - 2);
            break;
        case ']':
            setBrushSize(parseInt(brushSize.value, 10) + 2);
            break;
        case 'c':
            clearCanvasBtn.click();
            break;
    }
});

// Help
helpBtn.addEventListener('click', () => helpDialog.showModal());

// Ask before doing something that can't be undone. Resolves to true if the player goes ahead, or
// to 'other' if they choose the alternative.
function askConfirm({ title, text, action, alternative = '' }) {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmText').textContent = text;
    document.getElementById('confirmOkBtn').textContent = action;
    const otherBtn = document.getElementById('confirmOtherBtn');
    otherBtn.textContent = alternative;
    otherBtn.classList.toggle('hidden', !alternative);
    if (confirmDialog.open) confirmDialog.close('');
    confirmDialog.returnValue = '';
    confirmDialog.showModal();
    return new Promise(resolve => {
        confirmDialog.addEventListener('close', () => resolve({ ok: true, other: 'other' }[confirmDialog.returnValue] || false), { once: true });
    });
}

async function confirmLeave() {
    const inLobby = !lobbyScreen.classList.contains('hidden');
    const agreed = await askConfirm({
        title: inLobby ? 'Leave the lobby?' : 'Leave the game?',
        text: inLobby ? 'You can come back with the lobby code.' : 'You will lose your points. You can join again with the lobby code.',
        action: 'Leave'
    });
    if (agreed) socket.emit('leaveLobby');
}

for (const id of ['leaveLobbyBtn', 'leaveGameBtn', 'leaveRoundEndBtn', 'leaveGameEndBtn']) {
    document.getElementById(id).addEventListener('click', confirmLeave);
}

const hasDoodle = player => Boolean(player.avatar) && player.avatar.startsWith('doodle:');

async function confirmKick(player) {
    const answer = await askConfirm({
        title: `Kick ${player.name}?`,
        text: hasDoodle(player) ? 'They will be removed, and can\'t come back for 5 minutes. If only their doodle is the problem, you can replace it with an ordinary face.'
            : "They will be removed, and can't come back for 5 minutes.",
        action: 'Kick',
        alternative: hasDoodle(player) ? 'Reset doodle' : ''
    });
    if (answer === 'other') resetDoodle(player);
    else if (answer) socket.emit('kickPlayer', { playerId: player.id });
}

function resetDoodle(player) {
    socket.emit('resetAvatar', { playerId: player.id });
}

// Status indicators for save confirmations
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

// Custom words: saved when the field loses focus, or with the button
saveCustomWordsBtn.addEventListener('click', saveCustomWords);
customWordsInput.addEventListener('change', saveCustomWords);
customWordsInput.addEventListener('input', updateCustomWordsWarning);
useCustomWordsOnly.addEventListener('change', saveCustomWords);

function saveCustomWords() {
    if (!isHost || areWordsHidden) return;
    // Confirmed by customWordsUpdated
    socket.emit('updateCustomWords', {
        words: customWordsInput.value.split('\n'),
        useCustomWordsOnly: useCustomWordsOnly.checked
    });
    updateCustomWordsWarning();
    saveHostSettings();
}

// "Only custom words" has no effect until there are enough of them: say so
let checkedWords = { text: '', count: 0 }; // How many of the words in the field the server counted
function updateCustomWordsWarning(savedWords) {
    const text = customWordsInput.value;
    const typed = text.split('\n').map(w => w.trim().toLowerCase()).filter(Boolean);
    // The server knows better which words count as the same
    if (Array.isArray(savedWords)) checkedWords = { text, count: savedWords.length };
    const count = checkedWords.text === text ? checkedWords.count : new Set(typed).size;
    const missing = MIN_CUSTOM_WORDS - count;
    const missingSingles = MIN_MASHUP_WORDS - new Set(typed.filter(word => /^[\p{L}\p{M}\p{N}]{2,}$/u.test(word))).size;
    let warning = '';
    if (missing > 0) {
        warning = `Add ${missing} more ${missing === 1 ? 'word' : 'words'} to play with only your own. Until then ${currentMode && currentMode.titles ? 'ours' : 'the word packs'} are used too.`;
    } else if (missingSingles > 0 && mashupsInput.checked && currentMode && currentMode.settings.includes('mashups')) {
        warning = `Mash-ups need ${missingSingles} more single ${missingSingles === 1 ? 'word' : 'words'}, like Penguin. Until then there won't be any.`;
    }
    const show = isHost && useCustomWordsOnly.checked && warning !== '';
    customWordsWarning.classList.toggle('hidden', !show);
    customWordsWarning.textContent = warning;
}

// Settings visibility helpers
function setSettingsEditable(editable) {
    // Fixed once the game is on, also while the lobby is only shown because a turn was skipped
    const gameInputs = [roundsInput, drawTimeInput, maxHintsInput, throwStuffInput, mashupsInput, chaosInput, sabotageInput,
        ...howOftenInputs, ...modePicker.querySelectorAll('input')];
    const inputs = [customWordsInput, useCustomWordsOnly];
    const buttons = [saveCustomWordsBtn, ...wordPackToggleBtns];
    
    gameInputs.forEach(input => {
        if (input) input.disabled = !editable || isBetweenTurns;
    });
    inputs.forEach(input => {
        if (input) input.disabled = !editable;
    });
    
    buttons.forEach(btn => {
        if (btn) {
            btn.disabled = !editable;
            // Let CSS handle the disabled styling - don't override with inline styles
        }
    });
    
    if (maxHintsInput.disabled) toggleHintsList(false);
    
    // Update view mode label
    if (settingsViewMode) {
        settingsViewMode.textContent = editable ? '' : '(View Only)';
    }
    updateCustomWordsWarning();
}

function applySettingsFromServer(settings) {
    if (roundsInput && settings.rounds !== undefined) {
        roundsInput.value = settings.rounds;
    }
    if (drawTimeInput && settings.drawTime !== undefined) {
        drawTimeInput.value = settings.drawTime;
    }
    if (maxHintsInput && settings.maxHints !== undefined) {
        showMaxHints(settings.maxHints);
    }
    if (settings.throwStuff !== undefined) {
        throwStuffInput.checked = settings.throwStuff;
    }
    if (settings.mashups !== undefined) setFrequency(mashupsInput, settings.mashups);
    if (settings.chaos !== undefined) setFrequency(chaosInput, settings.chaos);
    if (settings.sabotage !== undefined) sabotageInput.checked = settings.sabotage;
    if (settings.mode !== undefined) showMode(settings.mode);
    
    for (const [buttons, values] of [[difficultyBtns, settings.difficulties], [categoryBtns, settings.categories]]) {
        if (values) buttons.forEach(btn => btn.classList.toggle('active', values.includes(btn.dataset.value)));
    }
    
    // Update custom words info
    if (settings.customWordsCount !== undefined && customWordsInput) {
        if (!isHost) {
            customWordsInput.placeholder = settings.customWordsCount > 0 ? `Host has ${settings.customWordsCount} custom word(s)` : CUSTOM_WORDS_PLACEHOLDER;
        }
    }
    if (useCustomWordsOnly && settings.useCustomWordsOnly !== undefined) {
        useCustomWordsOnly.checked = settings.useCustomWordsOnly;
    }
    updateGameLength();
}

// Word packs - auto-save on change
function saveWordPacks() {
    socket.emit('updateWordPacks', {
        difficulties: activeValues(difficultyBtns),
        categories: activeValues(categoryBtns)
    });
}

function activeValues(buttons) {
    return buttons.filter(btn => btn.classList.contains('active')).map(btn => btn.dataset.value);
}

// Toggle buttons for word packs - click to toggle active state
wordPackToggleBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        btn.classList.toggle('active');
        saveWordPacks();
        saveHostSettings();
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

// A guess that was nearly right goes back in the box to be corrected, unless we are typing the next one
let returnedGuess = null;

function returnGuess(text) {
    if (unifiedInput.value) return false;
    unifiedInput.value = text;
    returnedGuess = text;
    return true;
}

// It is no use in the next turn. What we typed ourselves stays.
function dropReturnedGuess() {
    if (returnedGuess !== null && unifiedInput.value === returnedGuess) unifiedInput.value = '';
    returnedGuess = null;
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

// Add a message to the chat. Follows along at the bottom, but leaves someone who scrolled up to
// read where they are.
function appendToChat(messageDiv, isOwn = false) {
    const distance = chatMessages.scrollHeight - chatMessages.scrollTop - chatMessages.clientHeight;
    const follow = isOwn || distance < CHAT_FOLLOW_DISTANCE;
    chatMessages.appendChild(messageDiv);
    while (chatMessages.children.length > MAX_CHAT_MESSAGES) {
        chatMessages.removeChild(chatMessages.firstChild);
    }
    if (follow) scrollChatToEnd();
    else newMessagesPill.classList.remove('hidden');
}

const CHAT_FOLLOW_DISTANCE = 40; // px

function scrollChatToEnd() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
    newMessagesPill.classList.add('hidden');
}

function clearChat() {
    chatMessages.innerHTML = '';
    newMessagesPill.classList.add('hidden');
}

newMessagesPill.addEventListener('click', scrollChatToEnd);
chatMessages.addEventListener('scroll', () => {
    if (chatMessages.scrollHeight - chatMessages.scrollTop - chatMessages.clientHeight < CHAT_FOLLOW_DISTANCE) {
        newMessagesPill.classList.add('hidden');
    }
});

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
    
    const isOwn = data.playerId === myPlayerId;
    messageDiv.classList.toggle('own', isOwn);
    messageDiv.dataset.playerName = data.playerName;
    setAvatar(messageDiv, currentPlayers.find(p => p.id === data.playerId));
    
    // Create message content with mute button
    const authorSpan = document.createElement('span');
    authorSpan.className = 'chat-author';
    authorSpan.textContent = data.playerName + ':';
    
    // Add mute button if not own message
    if (data.playerId && !isOwn) {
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
    appendToChat(messageDiv, isOwn);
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
    updatePlayersList(currentPlayers);
    updatePlayersScores(currentPlayers);
}

// For the player lists: their messages, with the button that muted them, are gone after a turn
function addUnmuteButton(li, player) {
    if (!mutedPlayers.has(player.id)) return;
    const button = document.createElement('button');
    button.className = 'unmute-btn';
    button.title = `Unmute ${player.name}`;
    button.setAttribute('aria-label', button.title);
    button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-muted"/></svg>';
    button.addEventListener('click', () => toggleMutePlayer(player.id, player.name));
    li.appendChild(button);
}

// Add system message to chat (for correct guesses, announcements, etc.)
function addSystemChatMessage(message, messageType = 'system') {
    if (!chatMessages) return;
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `chat-message ${messageType}`;
    messageDiv.innerHTML = `<span class="chat-text">${escapeHtml(message)}</span>`;
    appendToChat(messageDiv);
}

// ui-fx.js draws the face
function setAvatar(element, player) {
    if (player && player.avatar) element.dataset.avatar = player.avatar;
    else delete element.dataset.avatar;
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

const REPLAY_MS = 5000; // At most, at normal speed: the break between turns is short

function playReplay(replayData) {
    if (!replayCtx || isReplayPlaying) return;
    
    isReplayPlaying = true;
    playReplayBtn.disabled = true;
    playReplayBtn.textContent = '⏸️ Playing...';
    
    // Replay at full size and scale the picture down, so fills behave as they did in the game
    const replayBoard = createBoard(document.createElement('canvas'), CANVAS_SCALE);
    const length = Math.min(REPLAY_MS, 800 + replayData.length * 40);
    let elapsed = 0; // Of that, so that the speed can change on the way
    let lastStepAt = performance.now();
    let painted = 0;
    
    function replayStep() {
        const now = performance.now();
        elapsed += (now - lastStepAt) * replaySpeed;
        lastStepAt = now;
        const due = Math.min(replayData.length, Math.ceil(replayData.length * elapsed / length));
        if (due > painted) replayBoard.apply(replayData.slice(painted, due));
        painted = Math.max(painted, due);
        replayCtx.drawImage(replayBoard.canvas, 0, 0, replayCanvas.width, replayCanvas.height);
        if (painted === replayData.length) stopReplay();
        else replayTimer = setTimeout(replayStep, 33);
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

// Straight into another game with the same settings
const playAgainBtn = document.getElementById('playAgainBtn');
playAgainBtn.addEventListener('click', async () => {
    const agreed = !Gallery.isVoting() || await askConfirm({
        title: 'Skip the vote?',
        text: 'Not everyone has picked a favourite drawing yet. A new game clears the gallery.',
        action: 'Play again'
    });
    if (agreed) socket.emit('startGame', basicSettings());
});

// A new host had to wait for these while a word on the list could be one they had to find. They are
// not saved in this browser: that would replace the new host's own.
socket.on('customWords', (data) => {
    if (!areWordsHidden) return;
    showCustomWords(data.words);
});

let areWordsHidden = false;

function showCustomWords(words) {
    areWordsHidden = words === null;
    customWordsInput.value = areWordsHidden ? '' : words.join('\n');
    customWordsInput.placeholder = areWordsHidden ? 'Hidden until the game is over: one of them may come up' : CUSTOM_WORDS_PLACEHOLDER;
}

// Handle return to lobby broadcast from server
socket.on('returnedToLobby', () => {
    resetRoundState();
    showLobby();
});

newRoundBtn.addEventListener('click', () => {
    socket.emit('nextTurn');
});

pauseNextRoundBtn.addEventListener('click', () => {
    socket.emit('pauseNextTurn', { paused: !nextTurn.paused });
});

endGameBtn.addEventListener('click', async () => {
    const agreed = await askConfirm({
        title: 'End the game?',
        text: 'It stops for everyone, and the scores so far are final.',
        action: 'End game'
    });
    if (agreed) socket.emit('endGame');
});

// Color preset buttons
colorButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        const color = btn.dataset.color;
        colorPicker.value = color;
        updateActiveColorButton(btn);
        updateBrushCursor();
    });
});

colorPicker.addEventListener('input', () => {
    // Remove active state from preset buttons when using custom color
    colorButtons.forEach(btn => btn.classList.remove('active'));
});

// Tool helper functions
function setTool(tool) {
    if (role && ['eraser', 'fill', 'eyedropper'].includes(tool)) return; // Not on a shared sheet
    if (chaos && tool === 'eyedropper' && (chaos.color || chaos.id === 'blindfold')) return;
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
    updateBrushCursor();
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
    savePersistentSettings();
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

brushSize.addEventListener('input', () => setBrushSize(brushSize.value));

function setBrushSize(size) {
    brushSize.value = size; // Kept within the slider's range by the browser
    brushSizeValue.textContent = brushSize.value;
    savePersistentSettings();
    updateBrushCursor();
}

// The size the current tool paints with
function effectiveBrushSize() {
    const size = parseInt(brushSize.value, 10);
    if (role) return Math.min(size, role.maxSize);
    return currentTool === 'eraser' ? Math.min(size * 2, 50) : size;
}

const inkColor = () => (role && role.color) || (chaos && chaos.color) || colorPicker.value;

const isInkFixed = () => inkColor() !== colorPicker.value;

// A ring around the mouse showing what the brush will cover
let brushPointer = null; // Position on the wrapper in CSS pixels while a mouse or pen is over the canvas

function updateBrushCursor() {
    const show = canDraw && brushPointer !== null && !['fill', 'eyedropper'].includes(currentTool);
    brushCursor.classList.toggle('hidden', !show);
    if (!show) return;
    const diameter = Math.max(4, effectiveBrushSize() * drawingCanvas.clientWidth / CANVAS_WIDTH);
    brushCursor.style.width = brushCursor.style.height = `${diameter}px`;
    brushCursor.style.borderColor = currentTool === 'eraser' ? '#FFFFFF' : inkColor();
    brushCursor.style.transform = `translate(${brushPointer.x - diameter / 2}px, ${brushPointer.y - diameter / 2}px)`;
}

function trackBrushPointer(e) {
    if (e.pointerType === 'touch') return;
    const { x, y } = getCanvasCoordinates(e);
    const scale = drawingCanvas.clientWidth / CANVAS_WIDTH;
    brushPointer = {
        x: drawingCanvas.offsetLeft + drawingCanvas.clientLeft + x * scale,
        y: drawingCanvas.offsetTop + drawingCanvas.clientTop + y * scale
    };
    updateBrushCursor();
}

drawingCanvas.addEventListener('pointerenter', trackBrushPointer);
drawingCanvas.addEventListener('pointermove', trackBrushPointer);
drawingCanvas.addEventListener('pointerleave', () => {
    brushPointer = null;
    updateBrushCursor();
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
    previewCtx.lineCap = 'round';
    previewCtx.lineJoin = 'round';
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
            if (action.type === 'clear') {
                clear();
            } else if (action.type === 'line') {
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

// How many actions the server takes for one drawing: MAX_DRAWING_ACTIONS there, less in Telephone.
// Beyond that only we would see what we draw.
const MAX_DRAWING_ACTIONS = 50000;
let sheetLimit = MAX_DRAWING_ACTIONS;
const roomOnSheet = () => Math.max(0, sheetLimit - drawingHistory.length);

function sayItIsFull() {
    shake(wordBox);
    addGameMessage(pen ? 'This drawing is full! Undo something to go on' : 'Your drawing is full! Undo something or clear it to go on', 'warning');
}

// Record actions and paint them
function addActions(actions) {
    for (const action of actions) recordAction(action);
    board.apply(actions);
}

// Our next stroke gets an id of its own, also after a partner's
function recordAction(action) {
    drawingHistory.push(action);
    if (action.strokeId >= nextStrokeId) nextStrokeId = action.strokeId + 1;
}

// The same for something we just drew: it replaces whatever could be redone
function addOwnActions(actions) {
    addActions(actions);
    undoneActions = [];
    hasWiped = false;
    updateUndoButtons();
}

function repaint() {
    // Nothing before the last clear can be seen
    let start = drawingHistory.length;
    while (start > 0 && drawingHistory[start - 1].type !== 'clear') start--;
    board.clear();
    board.apply(drawingHistory.slice(start));
}

// Replace the whole drawing, e.g. with the server's copy after a rejoin
function setDrawing(actions) {
    drawingHistory = [];
    undoneActions = [];
    hasWiped = false;
    actions.forEach(recordAction);
    repaint();
    updateUndoButtons();
}

// Actions before this one belong to a partner, or to our own last turn with the pen: they stay
const undoFloor = () => (pen ? pen.from : 0);

// Remove the last stroke, shape, fill or clear and return it. Mirrors undoLastAction on the server.
function undoLastAction() {
    if (drawingHistory.length <= undoFloor()) return [];
    const last = drawingHistory[drawingHistory.length - 1];
    let start = drawingHistory.length - 1;
    while (last.strokeId !== undefined && start > undoFloor() && drawingHistory[start - 1].strokeId === last.strokeId) start--;
    const undone = drawingHistory.splice(start);
    repaint();
    return undone;
}

function undo() {
    if (!canDraw) return;
    finishStroke();
    if (hasWiped) {
        redo();
        return;
    }
    if (drawingHistory.length <= undoFloor()) return;
    undoneActions.push(undoLastAction());
    updateUndoButtons();
    socket.emit('draw', { type: 'undo' });
}

function redo() {
    if (!canDraw) return;
    finishStroke();
    if (undoneActions.length === 0) return;
    addActions(undoneActions.pop());
    hasWiped = false;
    updateUndoButtons();
    socket.emit('draw', { type: 'redo' });
}

// Clear while sharing the drawing: only what we drew since we got the pen
function clearOwnPart() {
    if (drawingHistory.length <= undoFloor()) return;
    undoneActions.push(drawingHistory.splice(undoFloor()));
    hasWiped = true;
    repaint();
    updateUndoButtons();
    socket.emit('draw', { type: 'clear' });
}

function updateUndoButtons() {
    const isWaiting = pen !== null && !hasPen();
    undoBtn.disabled = isWaiting || (drawingHistory.length <= undoFloor() && !hasWiped);
    redoBtn.disabled = isWaiting || undoneActions.length === 0;
    clearCanvasBtn.disabled = isWaiting;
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

// Throwing things at the drawing. Guessers pick something from the tray, then tap the canvas. The
// server passes throws on; they are painted on a layer above the canvas (throw.js).
const THROW_COOLDOWN_MS = 800; // A little over the server's, so none get lost on the way
let throwsLeft = null; // null while throwing is not possible
let heldItem = null; // Stays in hand between turns
let lastThrowTime = 0;
let announcedThrowers = new Set(); // Mentioned in the chat this turn

const canThrow = () => heldItem !== null && throwsLeft > 0 && !canDraw;

for (const btn of throwTray.querySelectorAll('.throw-btn')) {
    ThrowLayer.drawItem(btn, btn.dataset.item);
    btn.addEventListener('mousedown', e => e.preventDefault()); // Keeps the focus in the guess box
    btn.addEventListener('click', () => {
        if (throwsLeft === 0) return;
        heldItem = heldItem === btn.dataset.item ? null : btn.dataset.item;
        updateThrowTray();
    });
}

function setThrowsLeft(count) {
    throwsLeft = count;
    updateThrowTray();
}

function updateThrowTray() {
    throwTray.classList.toggle('hidden', throwsLeft === null);
    for (const btn of throwTray.querySelectorAll('.throw-btn')) {
        const isHeld = btn.dataset.item === heldItem && throwsLeft !== 0;
        btn.classList.toggle('active-tool', isHeld);
        btn.setAttribute('aria-pressed', isHeld);
        btn.setAttribute('aria-disabled', throwsLeft === 0);
    }
    document.getElementById('throwsLeft').textContent = throwsLeft === null ? '' : throwsLeft;
    document.getElementById('throwsLeftLabel').textContent = `${throwsLeft} left this turn`;
    document.getElementById('throwHint').classList.toggle('hidden', !canThrow() || lastThrowTime > 0);
    
    // With something in hand the canvas is a button: tap it, or press Enter on it
    const armed = canThrow();
    drawingCanvas.style.cursor = armed ? ThrowLayer.cursor(heldItem) : '';
    if (armed) {
        drawingCanvas.tabIndex = 0;
        drawingCanvas.setAttribute('role', 'button');
        drawingCanvas.setAttribute('aria-label', `Throw the ${heldItem} at the drawing`);
    } else {
        for (const name of ['tabindex', 'role', 'aria-label']) drawingCanvas.removeAttribute(name);
    }
}

// Between what we see and where that is on the drawing, which may be on its head. Works both ways.
const onSheet = ({ x, y }) => (canvasWrapper.classList.contains('is-upside-down') ? { x: CANVAS_WIDTH - x, y: CANVAS_HEIGHT - y } : { x, y });

function throwAt({ x, y }) {
    if (!canThrow() || Date.now() - lastThrowTime < THROW_COOLDOWN_MS) return;
    lastThrowTime = Date.now();
    // Shown when the server sends it back
    socket.emit('throwItem', { item: heldItem, ...onSheet({ x: Math.min(Math.max(x, 0), CANVAS_WIDTH), y: Math.min(Math.max(y, 0), CANVAS_HEIGHT) }) });
}

drawingCanvas.addEventListener('pointerdown', (e) => {
    if (e.isPrimary && e.button === 0 && canThrow()) throwAt(getCanvasCoordinates(e));
});
drawingCanvas.addEventListener('mousedown', (e) => {
    if (canThrow()) e.preventDefault(); // Keeps the focus in the guess box
});
drawingCanvas.addEventListener('keydown', (e) => {
    if ((e.key !== 'Enter' && e.key !== ' ') || !canThrow()) return;
    e.preventDefault();
    throwAt({ x: CANVAS_WIDTH * (0.2 + Math.random() * 0.6), y: CANVAS_HEIGHT * (0.2 + Math.random() * 0.6) });
});

socket.on('itemThrown', (data) => {
    if (data.throwsLeft !== undefined) setThrowsLeft(data.throwsLeft);
    if (mutedPlayers.has(data.playerId)) return;
    const { x, y } = onSheet(data);
    ThrowLayer.show(data.item, x, y);
    playSound('splat');
    
    // Says who it was, and gives a quiet player a line with a mute button
    if (data.playerId === myPlayerId || announcedThrowers.has(data.playerId)) return;
    announcedThrowers.add(data.playerId);
    addChatMessage({
        playerId: data.playerId,
        playerName: data.playerName,
        message: { tomato: 'threw a tomato!', rose: 'threw a rose!', confetti: 'threw confetti!' }[data.item],
        messageType: 'threw'
    });
});

function getCanvasCoordinates(e) {
    // Measured on the wrapper, which the canvas fills exactly: Wobble (sabotage.js) shakes the
    // canvas itself. The rect includes the border and any CSS transform; the drawable area does not.
    const rect = canvasWrapper.getBoundingClientRect();
    const transformX = rect.width / canvasWrapper.offsetWidth;
    const transformY = rect.height / canvasWrapper.offsetHeight;
    const x = ((e.clientX - rect.left) / transformX - canvasWrapper.clientLeft) * CANVAS_WIDTH / canvasWrapper.clientWidth;
    const y = ((e.clientY - rect.top) / transformY - canvasWrapper.clientTop) * CANVAS_HEIGHT / canvasWrapper.clientHeight;
    const tidy = value => Math.round(Math.min(Math.max(value, -4000), 4000) * 100) / 100;
    return { x: tidy(x), y: tidy(y) };
}

function startDrawing(e) {
    if (pen && isSketcher && !hasPen()) shake(wordBox); // Which says whose turn it is
    if (!canDraw || activeStroke || !e.isPrimary || e.button !== 0) return;
    
    const { x, y } = getCanvasCoordinates(e);
    const pixelX = Math.min(Math.max(Math.floor(x), 0), CANVAS_WIDTH - 1);
    const pixelY = Math.min(Math.max(Math.floor(y), 0), CANVAS_HEIGHT - 1);
    
    if (currentTool === 'eyedropper') {
        pickColorFromCanvas(pixelX, pixelY);
        return;
    }
    if (roomOnSheet() === 0) {
        sayItIsFull();
        return;
    }
    
    if (currentTool === 'fill') {
        const fillData = { type: 'fill', strokeId: nextStrokeId++, x: pixelX, y: pixelY, color: inkColor() };
        addOwnActions([fillData]);
        socket.emit('draw', fillData);
        if (!isInkFixed()) addRecentColor(fillData.color);
        return;
    }
    
    // Fix the tool settings for the whole stroke, so a shortcut pressed midway can't change it
    const isErasing = currentTool === 'eraser';
    activeStroke = {
        id: nextStrokeId++,
        pointerId: e.pointerId, // A palm or a second pointer must not pull the line along
        tool: currentTool,
        shape: currentShape,
        color: isErasing ? '#FFFFFF' : inkColor(),
        size: effectiveBrushSize(),
        opacity: isErasing || role ? 1 : currentOpacity,
        startX: x,
        startY: y,
        x: x,
        y: y,
        tipX: x, // Where the pointer is: the line follows half a step behind, see bendStroke()
        tipY: y
    };
    drawingCanvas.setPointerCapture(e.pointerId);
    
    if (currentTool !== 'shape') {
        addStrokeSegments([{ x, y }]);
        if (!isErasing && !isInkFixed()) addRecentColor(activeStroke.color);
    }
}

const strokeSegment = ({ id, color, size, opacity }, from, to) =>
    ({ type: 'line', strokeId: id, x1: from.x, y1: from.y, x2: to.x, y2: to.y, color, size, opacity });

function addStrokeSegments(points) {
    const segments = points.map((point, i) => strokeSegment(activeStroke, i ? points[i - 1] : activeStroke, point)).slice(0, roomOnSheet());
    ({ x: activeStroke.x, y: activeStroke.y } = points[points.length - 1]);
    if (segments.length === 0) return;
    
    // Draw locally immediately for responsiveness
    addOwnActions(segments);
    
    // Performance: Batch strokes instead of sending every pointermove
    strokeBatch.push(...segments);
    scheduleStrokeBatchSend();
}

// A fast pointer reports few points, and straight lines between them make corners. So the line
// curves from halfway one step to halfway the next, bending towards the point in between. It is cut
// into segments here, which everyone then draws the same way.
const CURVE_TOLERANCE = 0.2; // How far a segment may be from the true curve, in canvas pixels
const MAX_CURVE_SEGMENTS = 16;

function bendStroke(x, y) {
    const { x: fromX, y: fromY, tipX, tipY } = activeStroke;
    const tidy = value => Math.round(value * 100) / 100;
    const toX = tidy((tipX + x) / 2);
    const toY = tidy((tipY + y) / 2);
    const isFirst = fromX === tipX && fromY === tipY; // Nothing to bend yet
    const bend = isFirst ? 0 : Math.hypot(fromX - 2 * tipX + toX, fromY - 2 * tipY + toY) / 4;
    const count = Math.min(Math.max(Math.ceil(Math.sqrt(bend / CURVE_TOLERANCE)), 1), MAX_CURVE_SEGMENTS);
    const points = [];
    for (let i = 1; i <= count; i++) {
        const t = i / count;
        const mix = (from, tip, to) => tidy((1 - t) ** 2 * from + 2 * t * (1 - t) * tip + t ** 2 * to);
        points.push({ x: mix(fromX, tipX, toX), y: mix(fromY, tipY, toY) });
    }
    activeStroke.tipX = x;
    activeStroke.tipY = y;
    addStrokeSegments(points);
    if (roomOnSheet() === 0) {
        finishStroke();
        sayItIsFull();
        return;
    }
    
    // Until the next step, only we see the last bit up to the pointer. On a see-through stroke it
    // would show as a darker patch.
    clearPreview();
    if (activeStroke.opacity === 1) paintSegments(previewCtx, [strokeSegment(activeStroke, activeStroke, { x, y })]);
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
    if (!activeStroke || e.pointerId !== activeStroke.pointerId) return;
    
    const { x, y } = getCanvasCoordinates(e);
    if (activeStroke.tool === 'shape') {
        // Show real-time preview instead of drawing
        activeStroke.x = x;
        activeStroke.y = y;
        clearPreview();
        paintShape(previewCtx, activeShapeAction());
    } else if (x !== activeStroke.tipX || y !== activeStroke.tipY) {
        bendStroke(x, y);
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
    if (activeStroke && e.pointerId === activeStroke.pointerId) finishStroke();
}

// Commit the stroke or shape in progress, if any
function finishStroke() {
    if (!activeStroke) return;
    
    clearPreview();
    if (activeStroke.tool === 'shape') {
        const shapeData = activeShapeAction();
        if (shapeData.x1 !== shapeData.x2 || shapeData.y1 !== shapeData.y2) {
            addOwnActions([shapeData]);
            socket.emit('draw', shapeData);
            if (!isInkFixed()) addRecentColor(shapeData.color);
        }
    } else {
        // The last half step, up to where the pointer is
        const { x, y, tipX, tipY } = activeStroke;
        if (x !== tipX || y !== tipY) addStrokeSegments([{ x: tipX, y: tipY }]);
        flushStrokeBatch();
    }
    activeStroke = null;
}

// The pen, in modes where artists share a drawing: { holderId, nextId, from, swapsAt }. The server
// decides who has it; the countdown here is only for show. null when it never moves.
const PEN_CUE_SECONDS = 3;
const wordBox = document.querySelector('.word-box');
const penCue = document.getElementById('penCue');
const penStatus = document.getElementById('penStatus'); // For screen readers
let penInterval = null;
let penCueTimeout = null;
let shownPenSeconds = null;

const hasPen = () => (pen ? pen.holderId === myPlayerId : isSketcher);
const nameOf = id => (currentPlayers.find(p => p.id === id) || { name: hasImpostor() ? 'Somebody' : 'Your partner' }).name;

function setPen(status) {
    clearInterval(penInterval);
    shownPenSeconds = null;
    pen = status && { ...status, swapsAt: status.swapsInMs === null ? null : Date.now() + status.swapsInMs };
    if (pen && pen.swapsAt !== null) penInterval = setInterval(renderPen, 100);
    else hidePenCue();
    clearCanvasBtn.title = pen ? 'Clear what you drew since you got the pen (C)' : 'Clear canvas (C)';
    clearCanvasBtn.setAttribute('aria-label', pen ? 'Clear what you drew since you got the pen' : 'Clear canvas');
    if (pen && pen.colors) playerColors = pen.colors;
    markArtists();
    renderPen();
}

// Seconds until the pen moves, or null if it stays where it is
const penSecondsLeft = () => (pen.swapsAt === null ? null : Math.max(0, Math.ceil((pen.swapsAt - Date.now()) / 1000)));

function renderPen() {
    const isSharing = pen !== null && isSketcher;
    const isMine = isSharing && hasPen();
    for (const element of [wordBox, canvasWrapper]) {
        element.classList.toggle('has-my-pen', isMine);
        element.classList.toggle('awaits-pen', isSharing && !isMine);
    }
    drawingTools.classList.toggle('is-idle', isSharing && !isMine);
    if (!isSharing && !(pen && pen.queue)) return; // In a group, everyone hears whose go it is
    
    const seconds = penSecondsLeft();
    if (seconds === shownPenSeconds && seconds !== null) return;
    shownPenSeconds = seconds;
    currentSketcherInfo.textContent = penText(isMine, seconds);
    if (seconds === null || seconds === 0 || seconds > PEN_CUE_SECONDS) return;
    if (pen.queue && !isMine && pen.queue[0] !== myPlayerId) return; // Not our turn yet
    showPenCue(isMine ? (pen.queue ? 'Finish up!' : 'Swap in') : 'Get ready!', seconds, isMine ? 'is-small' : '');
    if (seconds === PEN_CUE_SECONDS && !isMine) penStatus.textContent = 'Get ready, the pen is yours in 3 seconds';
    playSound('penTick');
}

function penText(isMine, seconds) {
    if (pen.queue) {
        if (isMine) return seconds > 0 ? `Your go! ${seconds}s` : 'Your go is over...';
        const goes = pen.queue.indexOf(myPlayerId);
        const mine = goes === 0 ? (seconds ? `You're next in ${seconds}s` : "You're next") : goes > 0 ? `You're up in ${goes + 1} goes` : isSketcher ? 'Your part is done' : '';
        return `${nameOf(pen.holderId)} is drawing${mine && `. ${mine}`}`;
    }
    if (isMine) {
        if (seconds === null) return pen.nextId ? 'Your pen until the end!' : 'You have the pen to yourself!';
        return seconds > 0 ? `Your pen! Swap in ${seconds}s` : 'Your pen! Swapping...';
    }
    if (seconds === null) return `${nameOf(pen.holderId)} has the pen until the end`;
    return seconds > 0 ? `You're next in ${seconds}s. ${nameOf(pen.holderId)} has the pen` : `You're next! Swapping...`;
}

// Large words over the canvas. They never catch the pointer.
function showPenCue(text, number, className = '') {
    clearTimeout(penCueTimeout);
    const parts = [text, number].filter(part => part !== null).map((part, i) => {
        const span = document.createElement('span');
        span.className = i === 0 ? 'pen-cue-text' : 'pen-cue-number';
        span.textContent = part;
        return span;
    });
    penCue.className = `pen-cue ${className}`;
    penCue.replaceChildren(...parts);
    penCueTimeout = setTimeout(hidePenCue, 1200);
}

function hidePenCue() {
    clearTimeout(penCueTimeout);
    penCue.classList.add('hidden');
}

// The pen changed hands, or a partner dropped out or came back
socket.on('pen', (status) => {
    const hadPen = pen !== null && hasPen();
    if (!pen || pen.holderId !== status.holderId) {
        undoneActions = [];
        hasWiped = false;
    }
    setPen(status);
    canDraw = isSketcher && hasPen();
    if (pen.queue) {
        // The clock is that of one go
        if (pen.swapsAt !== null && timerInterval) startTimer(status.swapsInMs / 1000);
        doneDrawingBtn.classList.toggle('hidden', !canDraw);
    }
    Sabotage.passTo(canDraw);
    updateUndoButtons();
    updateBrushCursor();
    if (!isSketcher || hadPen === canDraw) return;
    updateTitle();
    if (canDraw) {
        showPenCue('Your pen!', null, 'is-go');
        penStatus.textContent = 'Your pen! Draw now';
        playSound('yourTurn');
        flashTitle();
    } else {
        showPenCue(`${nameOf(pen.holderId)}'s turn`, null, 'is-small');
        penStatus.textContent = `${nameOf(pen.holderId)} has the pen`;
        playSound('penAway');
    }
});

// Our time with the pen is over: finish the stroke and hand in what is left of it
socket.on('penUp', (data) => {
    finishStroke();
    canDraw = false;
    updateBrushCursor();
    socket.emit('penDown', { stint: data.stint });
});

// The end of our last stroke came too late: go by what the server has
socket.on('drawingResync', (data) => {
    setDrawing([...drawingHistory.slice(0, data.from), ...data.actions]);
});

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
    updateTitle();
}

// The tab title says what is going on, for players who are waiting in another tab
let titleFlashInterval = null;

function updateTitle() {
    clearInterval(titleFlashInterval);
    titleFlashInterval = null;
    document.title = currentTitle();
}

function currentTitle() {
    const isShown = screen => !screen.classList.contains('hidden');
    if (isShown(topicSelectionScreen)) return `${hasImpostor() ? 'Your secret card' : canPick ? 'Your turn! Pick a word' : 'Get ready to draw'} - Sketcher`;
    if (isShown(gameScreen)) {
        if (Bluff.phase() && Bluff.phase() !== 'drafting') return `${timerDisplay.textContent} ${Bluff.tabTitle()} - Sketcher`.trim();
        if (Telephone.isShowing()) return 'The show - Sketcher';
        if (Telephone.task()) return `${timerDisplay.textContent} ${Telephone.isDone() ? 'Waiting for the others' : Telephone.headline().info} - Sketcher`.trim();
        if (Impostor.phase()) return `${timerDisplay.textContent} ${Impostor.tabTitle()} - Sketcher`.trim();
        if (hasImpostor() && isChoosing) return 'Dealing the cards - Sketcher';
        if (!timerInterval || isChoosing) return `${currentSketcherName} ${isOrAre()} choosing - Sketcher`;
        return `${timerDisplay.textContent} ${canDraw ? 'Draw!' : isSketcher ? 'Your pen soon' : makesTitles() || hasImpostor() ? 'Watch the drawing' : canGuess ? 'Guess the word' : 'You got it'} - Sketcher`;
    }
    if (isShown(roundEndScreen)) return 'Turn over - Sketcher';
    if (isShown(gameEndScreen)) return 'Game over - Sketcher';
    if (isShown(lobbyScreen)) return `Lobby ${currentLobbyId} - Sketcher`;
    return 'Sketcher - Drawing Guessing Game';
}

// Our turn, but the player is looking at something else
function flashTitle() {
    if (!document.hidden) return;
    let on = false;
    clearInterval(titleFlashInterval);
    titleFlashInterval = setInterval(() => {
        on = !on;
        document.title = on ? '✏️ YOUR TURN! ✏️' : currentTitle();
    }, 1000);
}

let isBetweenTurns = false; // In the lobby because a turn was skipped, with the game still on

function showLobby(betweenTurns = false) {
    isBetweenTurns = betweenTurns;
    startGameBtn.textContent = betweenTurns ? 'Start next turn' : 'Start Game';
    lobbySettings.classList.remove('hidden'); // Everyone sees the settings; only the host can edit
    updateHostControls();
    showScreen(lobbyScreen);
}

// Show or hide everything that only the host may use, on every screen
function updateHostControls() {
    startGameBtn.classList.toggle('hidden', !isHost);
    endGameBtn.classList.toggle('hidden', !isHost);
    newRoundBtn.classList.toggle('hidden', !isHost);
    playAgainBtn.classList.toggle('hidden', !isHost);
    if (backToLobbyBtn) backToLobbyBtn.classList.toggle('hidden', !isHost);
    document.body.classList.toggle('is-host', isHost); // For .host-only
    updateBreakControls();
    setSettingsEditable(isHost);
    setPlayers(currentPlayers); // Kick buttons
}

// The host can only start with enough players: say what is missing. Everyone else waits for the host.
function updateStartState() {
    const minToContinue = currentMode ? currentMode.minToContinue : 2;
    const minPlayers = currentMode && !isBetweenTurns ? currentMode.minPlayers : minToContinue;
    const missing = minPlayers - currentPlayers.filter(p => !p.disconnected).length;
    const reason = missing > 0 ? `Need ${missing} more ${missing === 1 ? 'player' : 'players'} to start${minPlayers > 2 ? ` ${currentMode.name}` : ''}` : '';
    startGameBtn.disabled = missing > 0;
    playAgainBtn.disabled = missing > 0;
    playAgainBtn.textContent = missing > 0 ? `Need ${missing} more to play again` : 'Play again';
    newRoundBtn.disabled = currentPlayers.filter(p => !p.disconnected).length < minToContinue;
    
    const host = currentPlayers.find(p => p.isHost);
    waitingMessage.textContent = reason && !isBetweenTurns ? 'Waiting for more players...'
        : `Waiting for ${host ? host.name : 'the host'} to start${isBetweenTurns ? ' the next turn' : ''}...`;
    
    const countdown = isBetweenTurns ? nextTurnText() : '';
    startReason.textContent = countdown || (isHost ? reason : '');
    startReason.classList.toggle('hidden', !startReason.textContent);
    waitingMessage.classList.toggle('hidden', isHost || Boolean(countdown));
}

// Countdown to the next turn, which the server starts
const NO_BREAK = { idle: true, next: 'turn', nextRound: 0, secondsLeft: null, paused: false };
let nextTurn = NO_BREAK;
let nextTurnDeadline = 0;
let nextTurnInterval = null;

socket.on('nextTurnStatus', showNextTurn);

function showNextTurn(status) {
    clearInterval(nextTurnInterval);
    nextTurn = status;
    if (status.secondsLeft !== null) {
        nextTurnDeadline = Date.now() + status.secondsLeft * 1000;
        nextTurnInterval = setInterval(renderNextTurn, 250);
    }
    renderNextTurn();
}

function stopNextTurn() {
    clearInterval(nextTurnInterval);
    nextTurn = NO_BREAK;
    renderNextTurn();
}

function nextTurnText() {
    if (nextTurn.paused) return isHost ? 'Paused. Start when everyone is ready' : 'The host paused the game';
    if (nextTurn.idle) return '';
    if (nextTurn.secondsLeft === null) return 'Waiting for players to come back';
    const seconds = Math.max(0, Math.ceil((nextTurnDeadline - Date.now()) / 1000));
    const what = { turn: 'Next turn', round: hasImpostor() ? 'Next drawing' : `Round ${nextTurn.nextRound} starts`, end: 'Final scores' }[nextTurn.next];
    return `${what} in ${seconds}s`;
}

function renderNextTurn() {
    const text = nextTurnText();
    if (nextRoundStatus.textContent !== text) nextRoundStatus.textContent = text;
    nextRoundStatus.classList.toggle('hidden', !text);
    updateBreakControls();
    updateStartState();
}

function updateBreakControls() {
    pauseNextRoundBtn.classList.toggle('hidden', !isHost || (nextTurn.secondsLeft === null && !nextTurn.paused));
    pauseNextRoundBtn.textContent = nextTurn.paused ? 'Resume countdown' : 'Pause';
    newRoundBtn.textContent = nextTurn.next === 'end' ? 'Show final scores' : 'Start now';
}

// What we had typed in the panel below the drawing when the connection dropped, for when it is back.
// The panel is shared: turn and kind say what it was for.
let unsentText = null; // { turn, kind, text }
let currentTurn = ''; // "round/turn"

const typingKind = () => (['drafting', 'writing'].includes(Bluff.phase()) ? 'title' : Impostor.phase() === 'lastguess' ? 'guess' : null);

function keepUnsentText() {
    const { value, disabled } = document.getElementById('titleInput');
    if (typingKind() && value.trim() && !disabled) unsentText = { turn: currentTurn, kind: typingKind(), text: value };
}

function restoreUnsentText() {
    const input = document.getElementById('titleInput');
    if (unsentText && unsentText.turn === currentTurn && unsentText.kind === typingKind() && !input.disabled) input.value = unsentText.text;
    unsentText = null;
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
    canPick = false;
    topicChoices.classList.remove('is-view-only');
    setChaos(null);
    setRole(null);
    playerColors = {};
    document.getElementById('roleNote').classList.add('hidden');
    setPen(null);
    penStatus.textContent = '';
    canGuess = false;
    hasGuessedCorrectly = false;
    isChoosing = false;
    if (unifiedInput) unifiedInput.placeholder = 'Type a message...';
    sheetLimit = MAX_DRAWING_ACTIONS;
    stopTimer();
    stopReplay();
    stopNextTurn();
    updateBrushCursor();
    setThrowsLeft(null);
    ThrowLayer.clear();
    announcedThrowers.clear();
    mashupBadge.classList.add('hidden');
    Sabotage.clear();
    Gallery.close();
    Bluff.close();
    Impostor.close();
    Telephone.close();
    gameScreen.classList.remove('is-telephone');
    doneDrawingBtn.textContent = 'Done!';
    drawingTools.classList.remove('is-idle');
    doneDrawingBtn.classList.add('hidden');
    areTitlesIn = false;
    if (unifiedInput) unifiedInput.disabled = false;
    sendUnifiedBtn.disabled = false;
}

// Timer. Runs towards a deadline, so throttled background tabs don't fall behind.
let timerDeadline = 0;
let displayedSeconds = null;
let isChoosing = false; // The clock is counting down the choice of a word, not the drawing

let isResyncing = false; // Going over the state of the server while everything is running

function startTimer(seconds) {
    if (isResyncing && timerInterval) {
        syncTimer(seconds); // The same clock: the ring around it stays where it is
        return;
    }
    clearInterval(timerInterval);
    displayedSeconds = null;
    timerDisplay.dataset.full = seconds; // For the ring around it: see ui-fx.js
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
    const isShort = pen !== null && Boolean(pen.queue); // Everyone's go is only a few seconds: no alarm bells
    timerDisplay.classList.toggle('warning', seconds <= (isShort ? 3 : isChoosing ? 5 : 10));
    if (isChoosing && hasImpostor()) {
        topicCountdown.textContent = `The drawing starts in ${seconds}s`;
    } else if (isShort) {
        // renderPen() counts down aloud
    } else if (isChoosing) {
        topicCountdown.textContent = canPick ? `Pick one in ${seconds}s, or we'll pick for you` : `The clock is ticking: ${seconds}s`;
    } else if (seconds === 10 || seconds === 5 || seconds === 3) {
        playSound('timerWarning');
    }
    if (!isChoosing) Sabotage.setTimeLeft(seconds);
    if (seconds === 0) for (const mode of [Telephone, Bluff, Impostor]) mode.handIn();
    if (!titleFlashInterval) updateTitle();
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
    updateStartState();
    updateGameLength();
}

function updatePlayersList(players) {
    playersListItems.innerHTML = '';
    players.forEach(player => {
        const li = document.createElement('li');
        
        const nameSpan = document.createElement('span');
        nameSpan.className = 'player-name';
        nameSpan.textContent = player.name;
        li.appendChild(nameSpan);
        li.classList.toggle('is-away', player.disconnected);
        setAvatar(li, player);
        
        if (player.isHost) {
            const badge = document.createElement('span');
            badge.className = 'badge-host';
            badge.textContent = 'Host';
            li.appendChild(badge);
        }
        
        addUnmuteButton(li, player);
        
        // Add kick button for host (but not for themselves)
        if (isHost && player.id !== myPlayerId) {
            if (hasDoodle(player)) {
                const resetBtn = document.createElement('button');
                resetBtn.className = 'reset-doodle-btn';
                resetBtn.textContent = 'Reset doodle';
                resetBtn.setAttribute('aria-label', `Reset ${player.name}'s doodle to an ordinary face`);
                resetBtn.addEventListener('click', () => resetDoodle(player));
                li.appendChild(resetBtn);
            }
            const kickBtn = document.createElement('button');
            kickBtn.className = 'kick-btn';
            kickBtn.textContent = '❌ Kick';
            kickBtn.addEventListener('click', () => confirmKick(player));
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
        li.classList.toggle('is-away', player.disconnected);
        li.classList.toggle('is-ready', Boolean(player.isReady));
        li.dataset.playerId = player.id;
        setAvatar(li, player);
        
        addUnmuteButton(li, player);
        
        // Add kick button for host during game (but not for themselves or the sketcher)
        if (isHost && player.id !== myPlayerId) {
            const kickBtn = document.createElement('button');
            kickBtn.className = 'kick-btn';
            kickBtn.textContent = '❌';
            kickBtn.title = hasDoodle(player) ? `Kick ${player.name} or reset their doodle` : `Kick ${player.name}`;
            kickBtn.addEventListener('click', () => confirmKick(player));
            li.appendChild(kickBtn);
        }
        
        playersScoresList.appendChild(li);
    });
    markArtists();
}

// A pencil next to whoever is drawing; a faint one for a partner without the pen
function markArtists() {
    for (const li of playersScoresList.children) {
        const player = currentPlayers.find(p => p.id === li.dataset.playerId);
        const isArtist = Boolean(player && player.isArtist);
        const color = player && playerColors[player.id]; // Everyone draws: only point out whose go it is
        const holdsPen = pen !== null && pen.holderId === li.dataset.playerId;
        li.classList.toggle('is-drawing', color ? holdsPen : isArtist);
        li.classList.toggle('is-waiting-for-pen', isArtist && pen !== null && !holdsPen);
        let dot = li.querySelector('.player-ink');
        if (!color) {
            if (dot) dot.remove();
            continue;
        }
        if (!dot) {
            dot = document.createElement('i');
            dot.className = 'player-ink';
            dot.setAttribute('aria-hidden', 'true');
            li.append(dot);
        }
        dot.style.backgroundColor = color;
    }
}

// Session data for rejoining after a refresh or connection loss
function saveSession(data) {
    session.set('lobbyId', data.lobbyId);
    session.set('rejoinToken', data.rejoinToken);
}

function leaveToWelcomeScreen() {
    session.remove('lobbyId');
    session.remove('rejoinToken');
    currentLobbyId = null;
    isHost = false;
    if (confirmDialog.open) confirmDialog.close('');
    resetRoundState();
    setPlayers([]);
    clearChat();
    showScreen(welcomeScreen);
}

// Socket event handlers
socket.on('connect', () => {
    myPlayerId = socket.id;
    hideConnectionOverlay();
    startPingInterval();
    
    // Try to rejoin if we have session data
    const savedLobbyId = session.get('lobbyId');
    if (savedLobbyId) {
        socket.emit('rejoinLobby', {
            lobbyId: savedLobbyId,
            playerName: session.get('playerName'),
            clientId,
            avatar: myAvatar, // Used if we have to join again as a new player
            rejoinToken: session.get('rejoinToken')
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

// The strokes of doodle avatars: everyone's when we join, one at a time after that
function setDoodles(doodles) {
    SketcherDoodles.clear();
    for (const [avatar, strokes] of Object.entries(doodles)) SketcherDoodles.set(avatar, strokes);
}

socket.on('avatarDoodle', (data) => {
    SketcherDoodles.set(data.avatar, data.strokes);
});

// The host replaced someone's doodle
socket.on('avatarChanged', (data) => {
    SketcherDoodles.delete(data.previous);
    setPlayers(data.players);
    if (window.SketcherAvatars) SketcherAvatars.replace(data.previous, data.avatar);
});

socket.on('avatarReset', (data) => showAvatarReset(data.avatar));

// Our own doodle was replaced: tell us, and don't bring it along to the next lobby
function showAvatarReset(avatar) {
    myAvatar = avatar;
    savePersistentSettings();
    addGameMessage('The host swapped your doodle for an ordinary face', 'warning');
}

socket.on('lobbyCreated', (data) => {
    saveSession(data);
    currentLobbyId = data.lobbyId;
    isHost = true;
    lobbyIdDisplay.textContent = currentLobbyId;
    setDoodles(data.doodles);
    currentPlayers = data.players;
    setModes(data.modes);
    showTab(tabGame);
    clearInviteFromUrl();
    restoreHostSettings();
    showLobby();
    
    // The new lobby has default settings: send it this host's
    emitSettingsUpdate();
    saveWordPacks();
    if (customWordsInput.value.trim() || useCustomWordsOnly.checked) saveCustomWords();
});

socket.on('lobbyJoined', (data) => {
    saveSession(data);
    currentLobbyId = data.lobbyId;
    isHost = false; // Joining a lobby means you're not the host
    lobbyIdDisplay.textContent = currentLobbyId;
    setDoodles(data.doodles);
    currentPlayers = data.players;
    setModes(data.modes);
    showTab(tabGame);
    clearInviteFromUrl();
    customWordsInput.value = '';
    customWordsInput.placeholder = CUSTOM_WORDS_PLACEHOLDER;
    applySettingsFromServer(data.settings);
    enterLobby(data);
});

// Show whatever the lobby we joined or came back to is doing
function enterLobby(data) {
    resetRoundState();
    currentPlayers = data.players;
    updateHostControls();
    if (data.gameState === 'waiting') {
        showLobby();
    } else if (data.gameState === 'finished') {
        // Followed by roundEnded unless the last round was skipped
        showLobby(true);
    } else {
        applyRoundState(data);
    }
}

socket.on('playerJoined', (data) => {
    if (data.progress) {
        showProgress(data.progress);
        addGameMessage(data.playerId === myPlayerId ? (data.isBack ? 'Welcome back! You carry on where you were' : isTelephone() ? "You're in time for the show!" : hasImpostor() ? "You're in from the next drawing!" : "You're in! You get a turn to draw as well") : `${data.playerName} joined the game`, 'info');
    }
    if (data.playerId !== myPlayerId) playSound('joined');
    setPlayers(data.players);
});

socket.on('playerLeft', (data) => {
    playSound('left');
    showProgress(data.progress);
    setPlayers(data.players);
});

function showWordPackInfo(difficulties, categories) {
    if (!wordPackInfo) return;
    wordPackInfo.classList.toggle('hidden', currentMode !== null && !currentMode.settings.includes('packs'));
    const label = value => [...wordPackToggleBtns].find(btn => btn.dataset.value === value).textContent;
    const list = values => values.map(label).join(', ');
    wordPackInfo.innerHTML = `<strong>Difficulty:</strong> ${list(difficulties)}<br><strong>Categories:</strong> ${list(categories)}`;
}

// "Round 1 of 2" and "Turn 3 of 5"
function showProgress({ currentRound, totalRounds, turn, turnsInRound }) {
    currentTurn = `${currentRound}/${turn}`;
    if (isTelephone()) return; // See showPassTask()
    const round = document.createElement('span');
    if (hasImpostor()) {
        round.textContent = `Drawing ${currentRound} of ${totalRounds}`;
        roundInfo.replaceChildren(round);
        return;
    }
    round.textContent = `Round ${currentRound} of ${totalRounds}`;
    const turnSpan = document.createElement('span');
    turnSpan.className = 'turn-info';
    turnSpan.textContent = `Turn ${turn} of ${turnsInRound}`;
    roundInfo.replaceChildren(round, ' ', turnSpan);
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
    dropReturnedGuess();
    resetRoundState();
    isSketcher = data.players.some(p => p.id === myPlayerId && p.isArtist);
    
    setPlayers(data.players);
    showWordPackInfo(data.difficulties, data.categories);
    showProgress(data);
    
    setChaos(data.chaos);
    // Fresh tools, canvas and chat for the new round
    setTool('pen');
    setDrawing([]);
    clearChat();
    
    showChoosingPhase(data.sketcherName, data.choiceTime);
    if (data.turn === 1) {
        addGameMessage(data.currentRound === data.totalRounds && data.totalRounds > 1 ? (hasImpostor() ? 'Last drawing!' : 'Final round!') : `${hasImpostor() ? 'Drawing' : 'Round'} ${data.currentRound} begins!`, 'info');
    }
    if (chaos && !isSketcher) addSystemChatMessage(`🌀 Chaos round: ${CHAOS_RULES[chaos.id].name}! ${CHAOS_RULES[chaos.id].guesser}`);
    if (isSketcher) {
        playSound('yourTurn');
        flashTitle();
    } else {
        playSound('roundStart');
    }
});

const isOrAre = () => (currentPlayers.filter(p => p.isArtist).length > 1 ? 'are' : 'is');

// The artist picks a word (topicChoices follows); everyone else waits and can chat
function showChoosingPhase(sketcherName, secondsLeft) {
    isChoosing = true;
    drawingTools.classList.add('hidden');
    currentSketcherName = sketcherName;
    // For the faces next to it: see ui-fx.js
    currentSketcherInfo.dataset.artists = JSON.stringify(currentPlayers.filter(p => p.isArtist).map(({ name, avatar }) => ({ name, avatar })));
    currentSketcherInfo.textContent = hasImpostor() ? 'The secret cards are being dealt' : `${sketcherName} ${isOrAre()} choosing a word...`;
    topicInfo.textContent = '';
    if (hasImpostor() && !isSketcher) showTopic('', 'You play from the next drawing');
    topicCountdown.classList.remove('hidden');
    startTimer(secondsLeft);
    showScreen(isSketcher ? topicSelectionScreen : gameScreen);
}

socket.on('topicChoices', (data) => {
    // Our partner dropped out, so the pick is ours now
    if (data.canPick && !canPick && topicChoices.classList.contains('is-view-only')) {
        playSound('yourTurn');
        flashTitle();
    }
    showTopicChoices(data);
    updateTitle();
});

// Partners both see the cards, but only one can pick
function showTopicChoices({ topics, mashups, canPick: isPicker, partnerName }) {
    canPick = isPicker;
    topicHeading.textContent = !partnerName ? 'Your turn! Pick a card'
        : canPick ? `Pick a card for you and ${partnerName}` : `${partnerName} picks, then you both draw`;
    topicHeading.classList.toggle('long', Boolean(partnerName));
    topicChoices.classList.toggle('is-view-only', !canPick);
    if (isChoosing) {
        displayedSeconds = null; // The countdown reads differently for the one who picks
        updateTimerDisplay();
    }
    topicChoices.innerHTML = '';
    topics.forEach(topic => {
        const div = document.createElement('div');
        div.className = 'topic-choice';
        div.textContent = topic;
        if (mashups.includes(topic)) {
            div.classList.add('is-mashup'); // Shows a badge
            div.setAttribute('aria-label', `${topic}, mash-up, 1.5 times the points`);
        }
        if (canPick) {
            div.addEventListener('click', () => {
                socket.emit('selectTopic', { topic: topic });
            });
        }
        topicChoices.appendChild(div);
    });
}

// Chaos rounds: { id, color }, or null in an ordinary round. Artists and guessers are affected
// differently, so call this once it is known who draws.
const CHAOS_RULES = {
    upsidedown: { name: 'Upside Down', artist: 'The others see your drawing on its head!', guesser: 'You see the drawing on its head!' },
    blindfold: { name: 'Blindfold', artist: "You can't see your own lines!", guesser: "The artist can't see a thing!" },
    onecolor: { name: 'One Colour', artist: 'This is the only colour you get: ', guesser: 'The artist only gets one colour!' }
};

function setChaos(rule) {
    chaos = rule;
    const badge = document.getElementById('chaosBadge');
    badge.classList.toggle('hidden', !chaos);
    badge.textContent = chaos ? CHAOS_RULES[chaos.id].name : '';
    canvasWrapper.classList.toggle('is-upside-down', !isSketcher && chaos !== null && chaos.id === 'upsidedown');
    canvasWrapper.classList.toggle('is-blindfolded', isSketcher && chaos !== null && chaos.id === 'blindfold');
    drawingTools.classList.toggle('has-one-color', chaos !== null && chaos.color !== null);
    if (!chaos || !isSketcher) return;
    // On the screen with the word cards
    const note = document.getElementById('roleNote');
    note.textContent = `Chaos round: ${CHAOS_RULES[chaos.id].name}! ${CHAOS_RULES[chaos.id].artist}`;
    if (chaos.color) {
        const dot = document.createElement('i');
        dot.className = 'player-ink';
        dot.style.backgroundColor = chaos.color;
        note.append(dot);
    }
    note.classList.remove('hidden');
}

// Impostor. One of us doesn't know the word: see "The impostor" in server.js, and impostor.js for what
// comes after the drawing. role: { isImpostor, word, category, color, maxSize }, or null
const hasImpostor = () => currentMode !== null && Boolean(currentMode.impostor);
const FULL_BRUSH = Number(brushSize.max);

function setRole(newRole) {
    role = newRole;
    drawingTools.classList.toggle('is-shared', role !== null);
    if (role) {
        ownBrushSize = ownBrushSize ?? brushSize.value;
        brushSize.max = role.maxSize;
    } else {
        brushSize.max = FULL_BRUSH;
        if (ownBrushSize !== null) brushSize.value = ownBrushSize;
        ownBrushSize = null;
    }
    brushSizeValue.textContent = brushSize.value;
    updateBrushCursor();
}

const categoryName = id => (id ? [...categoryBtns].find(btn => btn.dataset.value === id).textContent : null);

socket.on('role', (data) => {
    setRole(data);
    showRoleCard();
    updateTitle();
});

function showRoleCard() {
    const category = categoryName(role.category);
    topicHeading.textContent = role.isImpostor ? 'You are the impostor!' : 'You all draw this';
    topicHeading.classList.add('long');
    const card = document.createElement('div');
    card.className = `topic-choice ${role.isImpostor ? 'is-impostor' : ''}`;
    card.textContent = role.isImpostor ? '???' : role.word;
    topicChoices.classList.add('is-view-only');
    topicChoices.replaceChildren(card);
    const note = document.getElementById('roleNote');
    const dot = document.createElement('i');
    dot.className = 'player-ink';
    dot.style.backgroundColor = role.color;
    note.replaceChildren(
        role.isImpostor ? `${category ? `Your only clue: ${category}.` : 'No clues this time.'} Blend in and don't get caught!`
            : `But one of you has no idea${category ? `, only a clue: ${category}` : ''}. Don't make it too easy for them!`,
        document.createElement('br'), 'You draw in this colour: ', dot);
    note.classList.remove('hidden');
}

// Telephone: see telephone.js. Everyone is busy with their own part, then the show
const isTelephone = () => currentMode !== null && Boolean(currentMode.telephone);

socket.on('passTask', (data) => {
    resetRoundState();
    setTool('pen');
    if (data.step === 0) clearChat();
    showPassTask(data);
    playSound(data.kind === 'watch' ? 'roundStart' : 'yourTurn');
    if (data.kind !== 'watch') flashTitle();
});

function showPassTask(data) {
    Telephone.showTask(data);
    gameScreen.classList.add('is-telephone');
    setPlayers(data.players);
    showPassProgress(`Step ${data.step + 1} of ${data.steps}`);
    isSketcher = data.kind === 'draw';
    sheetLimit = data.maxActions || MAX_DRAWING_ACTIONS;
    if (isSketcher) setDrawing(data.sheet);
    else setDrawing(data.kind === 'describe' ? Gallery.unpack(data.prompt.data) : []);
    drawingTools.classList.toggle('hidden', !isSketcher);
    doneDrawingBtn.classList.toggle('hidden', !isSketcher);
    renderPassTask();
    startTimer(data.secondsLeft);
    showScreen(gameScreen);
    if (hasKeyboard && !document.querySelector('dialog[open]')) Telephone.focus();
}

// The same step as before: our own text and canvas are ahead of the server's
function refreshPassTask(data) {
    Telephone.refresh(data);
    setPlayers(data.players);
    isSketcher = data.kind === 'draw';
    renderPassTask();
    startTimer(data.secondsLeft);
}

function showPassProgress(text) {
    const span = document.createElement('span');
    span.textContent = text;
    roundInfo.replaceChildren(span);
}

// After we handed something in, or took it back
function renderPassTask() {
    const { info, text } = Telephone.headline();
    currentSketcherInfo.textContent = info;
    showTopic('', text);
    canDraw = isSketcher && !Telephone.isDone();
    drawingTools.classList.toggle('is-idle', isSketcher && !canDraw);
    doneDrawingBtn.textContent = Telephone.isDone() ? 'Keep drawing' : 'Done!';
    updateUndoButtons();
    updateBrushCursor();
}

socket.on('passAccepted', (data) => {
    if (!Telephone.task()) return;
    Telephone.accept(data);
    renderPassTask();
    playSound('reaction');
});
socket.on('passProgress', (data) => {
    setPlayers(data.players);
    Telephone.setWaiting(data.waitingFor);
});

socket.on('passShow', (data) => {
    resetRoundState();
    showPassShow(data);
});

function showPassShow(data) {
    setPlayers(data.players);
    gameScreen.classList.add('is-telephone');
    drawingTools.classList.add('hidden');
    Telephone.showChain(data);
    renderPassShow(data);
    showScreen(gameScreen);
}

function renderPassShow({ chain, chains }) {
    showPassProgress(`Chain ${chain + 1} of ${chains}`);
    const { info, text } = Telephone.headline();
    currentSketcherInfo.textContent = info;
    showTopic('', text);
}

socket.on('passEntry', (data) => {
    Telephone.addEntry(data);
    renderPassShow(data);
});
socket.on('lineHidden', Telephone.hideLine);

socket.on('impostorPhase', (data) => {
    if (Impostor.phase() !== data.phase) playSound(data.phase === 'accusing' ? 'roundStart' : 'reaction');
    showImpostorPhase(data);
});

function showImpostorPhase(data) {
    endDrawingPhase(data);
    setRole(data.role);
    setPen(null);
    playerColors = Object.fromEntries(data.suspects.map(suspect => [suspect.playerId, suspect.color]));
    // The scores would give it away
    scoresToCome = data.players;
    const isSecret = Impostor.isHidden(data);
    setPlayers(isSecret ? data.players.map(player => ({ ...player, score: (currentPlayers.find(p => p.id === player.id) || player).score })) : data.players);
    const isNew = Impostor.phase() !== data.phase;
    Impostor.show(data);
    const { info, text } = Impostor.headline();
    currentSketcherInfo.textContent = info;
    showTopic('', text);
    setSilent(data.phase === 'lastguess');
    if (data.phase === 'unmasked') stopTimer();
    else startTimer(data.secondsLeft);
    showScreen(gameScreen);
    if (isNew && hasKeyboard && !document.querySelector('dialog[open]')) Impostor.focus();
}

let scoresToCome = [];
const revealScores = () => setPlayers(currentPlayers.map(player => ({ ...player, score: (scoresToCome.find(p => p.id === player.id) || player).score })));

socket.on('accusationCounted', (data) => {
    Impostor.setVote(data.id);
    playSound('reaction');
});
socket.on('accusationProgress', (data) => {
    setPlayers(data.players);
    Impostor.setWaiting(data.waitingFor);
});

socket.on('topicSelected', (data) => {
    if (data.role !== undefined) setRole(data.role);
    setDrawing([]);
    currentSketcherName = data.sketcherName;
    setPen(data.pen);
    showDrawingPhase(data.topic, data.wordHint, data.drawTime, data.draft);
    updateUndoButtons();
    if (pen && isSketcher) announcePen();
    mashupBadge.classList.toggle('hidden', !data.isMashup);
    setThrowsLeft(data.throwsLeft ?? null);
    if (data.autoPicked) addGameMessage(`Time's up! We picked "${data.topic}" for you`, 'warning');
});

// topic is only known to the sketcher and to players who have guessed it. draft: our title so far,
// in Bluff
function showDrawingPhase(topic, wordHint, secondsLeft, draft) {
    isChoosing = false;
    canDraw = isSketcher && hasPen();
    canGuess = !isSketcher && !hasGuessedCorrectly && !makesTitles() && !hasImpostor();
    doneDrawingBtn.classList.toggle('hidden', hasImpostor() ? !canDraw : !isSketcher || !makesTitles());
    drawingTools.classList.toggle('hidden', !isSketcher);
    
    if (isSketcher) {
        ownTopic = topic;
        if (pen) {
            shownPenSeconds = null;
            renderPen();
        } else {
            currentSketcherInfo.textContent = 'You are the sketcher!';
        }
        if (role && role.isImpostor) showTopic('', categoryName(role.category) ? `Fake it! Clue: ${categoryName(role.category)}` : 'Fake it! No clues');
        else showTopic('Draw: ', topic ?? role.word);
        if (unifiedInput) unifiedInput.placeholder = 'Type a message...';
    } else {
        currentSketcherInfo.textContent = `${currentSketcherName} ${isOrAre()} drawing...`;
        if (hasImpostor()) {
            shownPenSeconds = null;
            renderPen();
            showTopic('', 'Spot who is faking it!');
            if (unifiedInput) unifiedInput.placeholder = 'Type a message...';
        } else if (makesTitles()) {
            showTopic('', topic || 'Make up a fake title!');
            if (unifiedInput) unifiedInput.placeholder = 'Type a message...';
        } else if (hasGuessedCorrectly) {
            showGuessedTopic(topic);
            if (unifiedInput) unifiedInput.placeholder = 'Correct! Chat away...';
        } else {
            // Word hint with underscores preserving spaces (e.g., "___ _____" for "Ice Cream")
            showWordHint(wordHint);
            if (unifiedInput) unifiedInput.placeholder = 'Type your guess';
        }
    }
    startTimer(secondsLeft);
    if (draft) Bluff.show({ phase: 'drafting', waitingFor: 0, ...draft }, false);
    showScreen(gameScreen);
    if (draft && hasKeyboard && !document.querySelector('dialog[open]')) Bluff.focus();
    if (canGuess && hasKeyboard && !document.querySelector('dialog[open]')) unifiedInput.focus();
}

// Bluff: nobody guesses. The others make up titles: see bluff.js
const makesTitles = () => currentMode !== null && Boolean(currentMode.titles);

doneDrawingBtn.addEventListener('click', () => {
    if (Telephone.task()) {
        finishStroke();
        socket.emit('passDrawing', { step: Telephone.task().step, isDone: !Telephone.isDone() });
        return;
    }
    if (!canDraw) return;
    finishStroke();
    socket.emit('finishDrawing');
});

let ownTopic = ''; // What we are drawing
let areTitlesIn = false; // Bluff, while we draw: everyone has made one up

socket.on('titlePhase', (data) => {
    playSound(data.phase === 'writing' ? 'roundStart' : 'reaction');
    showTitlePhase(data);
});

// The pens are down, but the turn goes on. drawn: how much of the drawing the server has
function endDrawingPhase({ drawn }) {
    isChoosing = false;
    canDraw = false;
    canGuess = false;
    // Whatever we drew too late has not arrived
    activeStroke = null;
    clearTimeout(strokeBatchTimeout);
    strokeBatchTimeout = null;
    strokeBatch = [];
    clearPreview();
    updateBrushCursor();
    if (drawingHistory.length > drawn) setDrawing(drawingHistory.slice(0, drawn));
    else if (drawingHistory.length < drawn) socket.emit('requestGameStateResync');
    
    drawingTools.classList.add('hidden');
    doneDrawingBtn.classList.add('hidden');
    setThrowsLeft(null);
    ThrowLayer.clear();
}

function showTitlePhase(data) {
    endDrawingPhase(data);
    setPlayers(data.players);
    const isNew = Bluff.phase() !== data.phase;
    Bluff.show(data, isSketcher);
    if (data.phase !== 'reveal' || isNew) {
        const { info, text } = Bluff.headline(ownTopic);
        if (data.phase !== 'reveal' || data.reveal.elapsed < 1000) {
            currentSketcherInfo.textContent = info;
            showTopic('', text);
        }
    }
    
    setSilent((isSketcher || Boolean(data.nailed)) && data.phase !== 'reveal');
    
    if (data.phase === 'reveal') stopTimer();
    else startTimer(data.secondsLeft);
    showScreen(gameScreen);
    if (isNew && hasKeyboard && !unifiedInput.value && !document.querySelector('dialog[open]')) Bluff.focus();
}

// Those who know the answer can't chat while the others are looking for it
function setSilent(isSilent) {
    unifiedInput.disabled = isSilent;
    sendUnifiedBtn.disabled = isSilent;
    unifiedInput.placeholder = isSilent ? 'Shh! No hints now' : 'Type a message...';
}

// The title we made up was the real one. Only we are told.
socket.on('titleNailed', (data) => {
    Bluff.setNailed(data.topic);
    showTopic('', data.topic);
    if (Bluff.phase() === 'writing') setSilent(true);
    playSound('correctGuess');
});
socket.on('titleAccepted', Bluff.setTitle);
socket.on('titleRejected', Bluff.refuse);
socket.on('titleVoteCounted', (data) => {
    Bluff.setVote(data.id);
    playSound('reaction');
});
socket.on('titleRemoved', (data) => Bluff.remove(data.id));
socket.on('titleProgress', (data) => {
    setPlayers(data.players);
    Bluff.setWaiting(data.waitingFor);
    if (canDraw && data.waitingFor === 0 && !areTitlesIn) addGameMessage("Everyone's title is in! Press Done when you like your drawing", 'info');
    areTitlesIn = data.waitingFor === 0;
});
socket.on('fakeHidden', (data) => Gallery.hideFake(data.id));

// Who gets the pen first
function announcePen() {
    const text = hasPen() ? 'You start!' : `${nameOf(pen.holderId)} starts`;
    showPenCue(text, null, hasPen() ? 'is-go' : '');
    penStatus.textContent = text;
}

socket.on('drawing', (data) => {
    if (data.type === 'undo' && data.to !== undefined) {
        drawingHistory.length = Math.min(drawingHistory.length, data.to);
        repaint();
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
        if (unifiedInput) unifiedInput.placeholder = 'Correct! Chat away...';
        showGuessedTopic(data.topic);
        Sabotage.stopEffects(); // Fog is only for those still guessing
    }
});

socket.on('roundEnded', (data) => {
    dropReturnedGuess();
    resetRoundState();
    playSound('roundEnd');
    
    lastReplayData = data.replayData;
    const topic = data.topic || '(no word was chosen)';
    lastReplayTopic = topic;
    lastReplayArtist = data.sketcherName;
    
    // Pairs are named; a single artist is still fresh in everyone's mind
    const isTeam = currentMode !== null && currentMode.artists > 1 && Boolean(data.sketcherName);
    for (const id of ['revealedArtists', 'gameEndArtists']) {
        const line = document.getElementById(id);
        line.textContent = isTeam ? `drawn by ${data.sketcherName === 'Everyone' ? 'everyone' : data.sketcherName}` : '';
        line.classList.toggle('hidden', !isTeam);
    }
    
    // Check if the game has ended - show podium screen
    if (data.gameEnded && gameEndScreen) {
        showGameEndScreen(data.scores, topic);
        return;
    }
    
    revealedTopic.textContent = topic;
    document.getElementById('revealLabel').textContent = makesTitles() ? 'The real title was' : 'The word was';
    const fake = data.bestFake;
    const fakeLine = document.getElementById('revealedFake');
    fakeLine.textContent = fake ? `Best fake: “${fake.title}” by ${fake.by}, fooled ${fake.fooled}` : Impostor.caption(data.impostor);
    fakeLine.classList.toggle('hidden', !fakeLine.textContent);
    revealedTopic.classList.toggle('long', topic.length > 18);
    revealedMashup.classList.toggle('hidden', !data.isMashup);
    showScoreRows(finalScoresList, data.scores, data.scores);
    showFinishedDrawing();
    showScreen(roundEndScreen);
});

function showScoreRows(list, players, allPlayers) {
    list.replaceChildren(...players.map(player => {
        const li = document.createElement('li');
        setAvatar(li, player);
        li.textContent = `${scoreRank(allPlayers, player) + 1}. ${player.name}: ${player.score} pts`;
        if (player.gained > 0) li.dataset.gained = player.gained; // For ui-fx.js
        return li;
    }));
}

function showFinishedDrawing() {
    const finished = createBoard(document.createElement('canvas'), CANVAS_SCALE); // Fills depend on the size
    finished.apply(lastReplayData);
    replayCtx.drawImage(finished.canvas, 0, 0, replayCanvas.width, replayCanvas.height);
    playReplayBtn.disabled = lastReplayData.length === 0;
    updateClipButtons();
}

// 0 for first place; tied players share a rank
function scoreRank(scores, player) {
    return scores.filter(p => p.score > player.score).length;
}

function showGameEndScreen(scores, topic) {
    isBetweenTurns = false; // A new game needs more players than going on with this one
    updateStartState();
    [podiumFirst, podiumSecond, podiumThird].forEach((place, i) => {
        if (!place) return;
        place.innerHTML = ''; // A smaller game leaves places empty
        const player = scores[i];
        setAvatar(place, player);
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
    
    // Everyone who missed the podium
    showScoreRows(gameEndRest, scores.slice(3), scores);
    gameEndRest.classList.toggle('hidden', scores.length <= 3);
    
    const gameEndTopic = document.getElementById('gameEndTopic');
    if (gameEndTopic) gameEndTopic.textContent = topic;
    document.getElementById('gameEndLabel').textContent = makesTitles() ? 'The last title was' : 'The final word was';
    
    showScreen(gameEndScreen);
    // They land one after the other: see .podium-place in style.css
    clearTimeout(podiumTimeout);
    if (isTelephone()) return; // Goes straight to the gallery
    const steps = Math.min(3, scores.length);
    const land = (step) => {
        if (gameEndScreen.classList.contains('hidden')) return;
        playSound(step === steps - 1 ? 'roundStart' : 'thump');
        if (step + 1 < steps) podiumTimeout = setTimeout(land, PODIUM_STEP_MS, step + 1);
    };
    podiumTimeout = setTimeout(land, 350, 0);
}

const PODIUM_STEP_MS = 450;
let podiumTimeout = null;

socket.on('error', (data) => {
    if (!welcomeScreen.classList.contains('hidden')) {
        const joining = !joinLobbyForm.classList.contains('hidden');
        showWelcomeError(data.message, joining ? lobbyIdInput : null);
        return;
    }
    showError(data.message);
});

socket.on('disconnect', (reason) => {
    keepUnsentText();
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
    myPlayerName = session.get('playerName') || myPlayerName;
    lobbyIdDisplay.textContent = currentLobbyId;
    setDoodles(data.doodles);
    if (data.avatarReset) showAvatarReset(data.avatarReset);
    
    clearInviteFromUrl();
    setModes(data.modes);
    applySettingsFromServer(data.settings);
    if (data.customWords !== undefined) showCustomWords(data.customWords);
    
    enterLobby(data);
    restoreUnsentText();
    
    addGameMessage('Successfully reconnected to the game!', 'info');
});

// Show a round that is already under way
function applyRoundState(data) {
    isSketcher = data.isSketcher;
    hasGuessedCorrectly = data.hasGuessed;
    setPlayers(data.players);
    showWordPackInfo(data.difficulties, data.categories);
    showProgress(data);
    
    setRole(data.role || null);
    setChaos(data.chaos || null);
    
    if (data.passTask) {
        const { step, kind } = Telephone.task() || {};
        if (step === data.passTask.step && kind === data.passTask.kind) refreshPassTask(data.passTask);
        else showPassTask(data.passTask);
        return;
    }
    if (data.passShow) {
        showPassShow(data.passShow);
        return;
    }
    if (data.gameState === 'choosing') {
        if (role) showRoleCard();
        if (data.topicChoices) showTopicChoices({ ...data, topics: data.topicChoices });
        showChoosingPhase(data.sketcherName, data.choiceTimeRemaining);
    } else {
        currentSketcherName = data.sketcherName;
        setPen(data.pen);
        // Our own canvas is ahead of the server's while we are drawing on it
        if (!canDraw || data.titles || data.impostor) setDrawing(data.drawingData);
        if (data.impostor) {
            showImpostorPhase(data.impostor);
            return;
        }
        if (data.titles) {
            ownTopic = data.currentTopic;
            showTitlePhase(data.titles);
            return;
        }
        showDrawingPhase(data.currentTopic, data.wordHint, data.drawTimeRemaining, data.draft);
        updateUndoButtons();
        setThrowsLeft(data.throwsLeft);
        mashupBadge.classList.toggle('hidden', !data.isMashup);
        Sabotage.setCard(data.sabotage);
        if (data.sabotage.kind) Sabotage.show(data.sabotage, sabotageRole(hasPen()));
    }
}

// Sabotage: see sabotage.js
document.getElementById('sabotageBtn').addEventListener('click', (e) => {
    if (e.currentTarget.getAttribute('aria-disabled') === 'true') return;
    socket.emit('playSabotage');
});

const sabotageRole = isTarget => (isSketcher && isTarget ? 'artist' : canGuess ? 'guesser' : 'watcher');

socket.on('sabotageCard', (data) => {
    Sabotage.setCard(data);
    if (data.card && data.readyInMs === 0) addSystemChatMessage('🃏 You won a sabotage card. Use it before the turn ends!', 'system');
});

socket.on('sabotage', (data) => {
    if (data.playerId === myPlayerId) Sabotage.setCard({ card: null, readyInMs: data.readyInMs });
    addSystemChatMessage(`🃏 ${Sabotage.show(data, sabotageRole(data.targetId === myPlayerId))}`, 'sabotage');
    playSound('splat');
    if (data.kind === 'swap' && data.targetId === myPlayerId) {
        // A stroke under way keeps its colour, and any colour can be picked again
        colorPicker.value = data.color;
        const preset = [...colorButtons].find(btn => btn.dataset.color === data.color);
        if (preset) updateActiveColorButton(preset);
        shake(colorPicker);
        updateBrushCursor();
    }
});

// Gallery and awards: see gallery.js
socket.on('gallery', Gallery.show);
socket.on('galleryDrawing', Gallery.addDrawing);
socket.on('voteCounted', (data) => {
    Gallery.setVote(data.id);
    playSound('reaction');
});
socket.on('galleryVoting', (data) => Gallery.setWaiting(data.waitingFor));
socket.on('galleryAwards', (data) => {
    Gallery.showAwards(data);
    playSound('roundStart');
});

socket.on('rejoinFailed', (data) => {
    // Only worth mentioning if we were in the lobby when the connection dropped
    if (currentLobbyId) showError(data.message);
    leaveToWelcomeScreen();
});

socket.on('leftLobby', () => {
    leaveToWelcomeScreen();
});

socket.on('becameHost', (data) => {
    isHost = true;
    showCustomWords(data.customWords);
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
    showProgress(data.progress);
    setPlayers(data.players);
});

socket.on('customWordsUpdated', (data) => {
    updateCustomWordsWarning(data.words);
    showSaveStatus(customWordsStatus);
});

// New socket event handlers

socket.on('hintUpdate', (data) => {
    // Players who know the word keep seeing it
    if (!isSketcher && !hasGuessedCorrectly) {
        showWordHint(data.wordHint);
        playSound('hint');
    }
    addGameMessage('💡 A letter has been revealed!', 'info');
});

socket.on('rateLimited', (data) => {
    // The guess was not accepted: put it back unless the player is already typing the next one
    returnGuess(data.guess);
    addGameMessage(data.message, 'warning');
});

socket.on('kicked', (data) => {
    // Player was kicked from the lobby
    leaveToWelcomeScreen();
    showError(data.message);
});

socket.on('playerKicked', (data) => {
    addGameMessage(`${data.playerName} was kicked from the lobby`, 'info');
    showProgress(data.progress);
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
    if (activeValues(difficultyBtns).length === 0 || activeValues(categoryBtns).length === 0) {
        applySettingsFromServer(data);
        saveHostSettings();
    }
});

socket.on('settingsChanged', (data) => {
    if (isHost) {
        if (data.change !== undefined) answeredSettingsChange = data.change;
        if (isTypingSetting || answeredSettingsChange !== lastSettingsChange) return;
        // Word packs and custom words on the host's screen are ahead of the server; the numbers
        // may have been clamped
        const { mode, rounds, drawTime, maxHints, throwStuff, mashups, chaos, sabotage } = data.settings;
        applySettingsFromServer({ mode, rounds, drawTime, maxHints, throwStuff, mashups, chaos, sabotage });
    } else {
        applySettingsFromServer(data.settings);
    }
});

// Performance: Handle server timer tick for authoritative time sync
socket.on('timerTick', (data) => {
    if (timerInterval) syncTimer(data.timeRemaining);
});

// Most have guessed it: the rest get a last few seconds
socket.on('hurryUp', (data) => {
    if (!timerInterval) return;
    syncTimer(data.timeRemaining);
    addSystemChatMessage(`⏰ Nearly everyone has it! ${Math.ceil(data.timeRemaining)} seconds left`, 'system');
    playSound('timerWarning');
    const clock = timerDisplay.closest('.clock');
    clock.classList.add('is-hurried');
    setTimeout(() => clock.classList.remove('is-hurried'), 900);
});

// Fault tolerance: Handle timer resync response
socket.on('timerResync', (data) => {
    if (timerInterval) syncTimer(data.timeRemaining);
});

// Fault tolerance: Handle round skip notification
socket.on('roundSkipped', (data) => {
    resetRoundState();
    addGameMessage(`⚠️ Turn skipped: ${data.reason}`, 'warning');
    showLobby(true);
});

// Fault tolerance: Handle host change notification
socket.on('hostChanged', (data) => {
    addGameMessage(`🔄 ${data.newHostName} is now the host`, 'info');
    setPlayers(currentPlayers.map(p => ({ ...p, isHost: p.id === data.newHostId })));
    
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
    showProgress(data.progress);
    setPlayers(data.players);
});

// Fault tolerance: Handle full game state resync
socket.on('gameStateResync', (data) => {
    if (data.gameState !== 'choosing' && data.gameState !== 'drawing' && !data.titles && !data.impostor && !data.passTask && !data.passShow) return;
    isResyncing = true;
    try {
        applyRoundState(data);
    } finally {
        isResyncing = false;
    }
    addGameMessage('Game state synced with server', 'info');
});

// Close guess feedback. Only we are told, and the guess goes back in the box to be corrected.
socket.on('closeGuess', (data) => {
    playSound('reaction');
    addSystemChatMessage(`🔥 "${data.guess}" is very close!`, 'close-guess');
    shake(unifiedInput);
    if (returnGuess(data.guess) && document.activeElement === unifiedInput) unifiedInput.select();
});

// One word of a mash-up, a typo of one, or part of a phrase like "Duck in Boots". Only we are told; the guess goes back in the box so the
// other word can be added.
socket.on('partialGuess', (data) => {
    playSound('reaction');
    addSystemChatMessage(data.isPhrase ? `🧩 "${data.guess}": You've got part of it! There's more to the picture.`
        : data.isExact ? `🧩 "${data.guess}": You've got one of the words!` : `🧩 "${data.guess}" is close to one of the words!`, 'close-guess');
    returnGuess(data.isExact || data.isPhrase ? `${data.guess} ` : data.guess);
});

// Emoji reaction handling
socket.on('emojiReaction', (data) => {
    if (mutedPlayers.has(data.playerId)) return;
    showEmojiReaction(data.playerName, data.emoji);
    playSound('reaction');
});

// Fault tolerance: Request resync on visibility change (tab becomes active after being hidden for a while)
document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateTitle(); // Stops the flashing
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
