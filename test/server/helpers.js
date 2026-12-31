// Shared by the server tests: players that are bare socket.io clients, lobbies and turns.
const assert = require('node:assert/strict');
const { before, after, afterEach } = require('node:test');
const { io } = require('socket.io-client');
const { startGameServer } = require('../support/game-server');

const GUESS_COOLDOWN_MS = 400;
const THROW_COOLDOWN_MS = 600;

const sleep = ms => new Promise(resolve => setTimeout(resolve, Math.max(0, ms)));

// Checks again and again until condition() gives something truthy, and returns that
async function waitFor(condition, what, timeoutMs = 5000) {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
        const result = condition();
        if (result) return result;
        if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}`);
        await sleep(5);
    }
}

// One line segment, for the 'draw' and 'drawBatch' events
const line = (strokeId = 1, x = 100, color = '#000000') => ({
    type: 'line', strokeId, x1: x, y1: 100, x2: x + 50, y2: 160, size: 4, color, opacity: 1
});

// A connection that keeps everything it is sent
class Player {
    constructor(game, name) {
        this.game = game;
        this.name = name;
        this.log = []; // { event, data }, oldest first
        this.returnsPen = true; // Tag Team: answers when the server calls the pen back
        this.readyToGuessAt = 0;
        this.readyToThrowAt = 0;
        this.socket = io(game.server.url, { forceNew: true, reconnection: false });
        this.socket.on('connect', () => (this.id = this.socket.id)); // Kept after a disconnect
        this.socket.onAny((event, data) => {
            this.log.push({ event, data });
            if (event === 'penUp' && this.returnsPen) this.emit('penDown', { stint: data.stint });
            if (event === 'roundStarted') this.readyToGuessAt = 0;
        });
    }

    get connected() {
        return this.socket.connected;
    }

    emit(event, ...args) {
        this.socket.emit(event, ...args);
    }

    all(event) {
        return this.log.filter(entry => entry.event === event).map(entry => entry.data);
    }

    count(event) {
        return this.all(event).length;
    }

    last(event) {
        return this.all(event).at(-1);
    }

    forget(event) {
        this.log = this.log.filter(entry => entry.event !== event);
    }

    // emit, then wait until everybody has received the results
    async send(event, ...args) {
        this.emit(event, ...args);
        await this.game.settle();
    }

    // The same for guesses and throws, which the server only takes so often. The wait is counted
    // from when the previous one has certainly arrived.
    async guess(text) {
        await sleep(this.readyToGuessAt - Date.now());
        await this.send('guess', { guess: text });
        this.readyToGuessAt = Date.now() + GUESS_COOLDOWN_MS + 5;
    }

    async throwItem(item = 'tomato', x = 400, y = 300) {
        await sleep(this.readyToThrowAt - Date.now());
        await this.send('throwItem', { item, x, y });
        this.readyToThrowAt = Date.now() + THROW_COOLDOWN_MS + 5;
    }

    async chat(message) {
        await this.send('chatMessage', { message });
    }

    // What the server would tell this player after a pause
    async state() {
        await this.game.settle();
        await this.send('requestGameStateResync');
        return this.last('gameStateResync');
    }

    // The drawing as the server has it: the x of each line, the type of anything else
    async drawing() {
        return (await this.state()).drawingData.map(action => action.x1 ?? action.type).join();
    }

    disconnect() {
        this.socket.close();
    }
}

// Players in a lobby. The first one created it. A player who rejoins takes their old place in the list.
class Lobby {
    constructor(game, settings = {}) {
        this.game = game;
        this.settings = settings; // Sent with every startGame
        this.players = [];
    }

    get host() {
        return this.players[0];
    }

    get connected() {
        return this.players.filter(player => player.connected);
    }

    async join(name, extra = {}) {
        const player = await this.game.connect(name);
        const isFirst = this.players.length === 0;
        player.emit(isFirst ? 'createLobby' : 'joinLobby', { playerName: name, lobbyId: this.id, ...extra });
        const welcome = isFirst ? 'lobbyCreated' : 'lobbyJoined';
        const { lobbyId, rejoinToken } = await waitFor(() => player.last(welcome), welcome);
        if (isFirst) this.id = lobbyId;
        player.token = rejoinToken;
        this.players.push(player);
        await this.game.settle();
        return player;
    }

    // Comes back on a new connection, also while the old one is still open (another tab)
    async rejoin(player) {
        const returned = await this.game.connect(player.name);
        returned.token = player.token;
        returned.emit('rejoinLobby', { lobbyId: this.id, playerName: player.name, rejoinToken: player.token });
        await waitFor(() => returned.last('rejoinSuccess'), `${player.name} to rejoin`);
        this.players[this.players.indexOf(player)] = returned;
        await this.game.settle();
        return returned;
    }

    async drop(player) {
        const witness = this.connected.find(other => other !== player);
        const seen = witness ? witness.count('playerDisconnected') : 0;
        player.disconnect();
        if (witness) {
            await waitFor(() => witness.count('playerDisconnected') > seen, `${player.name} to be missed`);
        }
        await this.game.settle();
    }

    async leave(player) {
        await player.send('leaveLobby');
        this.players.splice(this.players.indexOf(player), 1);
        player.disconnect();
    }

    // Starts a game or its next turn, and waits for the word cards
    async startTurn(settings = {}) {
        const viewer = this.connected[0];
        const seen = viewer.count('roundStarted');
        this.host.emit('startGame', { ...this.settings, ...settings });
        await waitFor(() => viewer.count('roundStarted') > seen, 'the turn to start');
        await this.game.settle();
        return this.currentTurn();
    }

    // The same, and picks the first word
    async startDrawing(settings) {
        const turn = await this.startTurn(settings);
        await turn.choose();
        return turn;
    }

    // For turns that start by themselves: waits for the nth of the game
    async waitForTurn(number) {
        await waitFor(() => this.connected.some(p => p.count('roundStarted') >= number), `turn ${number}`);
        await this.game.settle();
        return this.currentTurn();
    }

    currentTurn() {
        return new Turn(this, this.connected.map(player => player.last('roundStarted')).find(Boolean));
    }

    // Plays to the end of the game. during(turn, index) can act in each turn once something is drawn
    async playGame(settings, during = async () => {}) {
        for (let index = 0; ; index++) {
            const turn = await this.startDrawing(settings);
            await turn.artist.send('drawBatch', { strokes: [line(1, 100 + index)] });
            await during(turn, index);
            await turn.solve();
            if (this.host.last('roundEnded').gameEnded) return;
        }
    }

    close() {
        this.players.forEach(player => player.disconnect());
    }
}

// Who does what in a turn. artist picks the word; partner is the other artist in Tag Team.
class Turn {
    constructor(lobby, round) {
        const byId = id => lobby.players.find(player => player.id === id);
        this.lobby = lobby;
        this.round = round;
        this.artistIds = round.players.filter(player => player.isArtist).map(player => player.id);
        this.artist = byId(round.sketcherId);
        this.partner = this.artistIds.map(byId).find(player => player && player !== this.artist);
        this.guessers = lobby.connected.filter(player => !this.artistIds.includes(player.id));
        this.choices = this.artist && this.artist.last('topicChoices');
    }

    // word: a topic, or the place of one among the choices
    async choose(word = 0) {
        this.topic = typeof word === 'number' ? this.choices.topics.at(word) : word;
        assert.ok(this.choices.topics.includes(this.topic), `${this.topic} is one of the choices`);
        await this.artist.send('selectTopic', { topic: this.topic });
    }

    // These players guess the word, one after the other
    async solve(guessers = this.guessers) {
        for (const guesser of guessers) await guesser.guess(this.topic);
    }
}

const scoreOf = (roundEnded, player) => roundEnded.scores.find(score => score.name === player.name).score;

// Starts a server for the tests of this file or describe block. After each test it checks that the
// server is still well and closes the players' connections.
function useGame(env) {
    const game = {
        players: [],

        async connect(name) {
            const player = new Player(game, name);
            game.players.push(player);
            await waitFor(() => player.connected, `${name} to connect`);
            return player;
        },

        // Returns once the server has handled everything sent so far and every player has received
        // the results. Twice, because the first answer may be ahead of what another player caused.
        async settle() {
            for (let round = 0; round < 2; round++) {
                const connected = game.players.filter(player => player.connected);
                await Promise.all(connected.map(async player => {
                    try {
                        await player.socket.timeout(5000).emitWithAck('latency');
                    } catch (error) {
                        if (player.connected) throw new Error(`No answer for ${player.name}`);
                    }
                }));
            }
        },

        // who: how many players (P0, P1, ...) or their names. words are the only ones in the game.
        async createLobby(who, { words, settings } = {}) {
            const names = typeof who === 'number' ? Array.from({ length: who }, (_, i) => `P${i}`) : who;
            const lobby = new Lobby(game, settings);
            for (const name of names) await lobby.join(name);
            if (words) await lobby.host.send('updateCustomWords', { words, useCustomWordsOnly: true });
            return lobby;
        }
    };

    before(async () => {
        game.server = await startGameServer(env);
    });
    afterEach(() => {
        game.players.splice(0).forEach(player => player.disconnect());
        assert.equal(game.server.takeProblems(), '', 'the server runs without errors');
    });
    after(() => game.server.stop());
    return game;
}

module.exports = { useGame, waitFor, sleep, line, scoreOf };
