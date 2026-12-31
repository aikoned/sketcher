// Creating and joining lobbies, settings, the host, and anything malformed
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const { useGame, waitFor, sleep } = require('./helpers');
const { wordPacks } = require('../../word-packs');

const WORDS = ['Ice Cream', 'Hot Dog', 'Fire Truck'];

describe('lobby', () => {
    const game = useGame();

    test('settings reach the guests', async () => {
        const lobby = await game.createLobby(2);
        await lobby.host.send('updateGameSettings', { rounds: 7, drawTime: 44, maxHints: 1 });
        const { settings } = lobby.players[1].last('settingsChanged');
        assert.equal(settings.rounds, 7);
        assert.equal(settings.drawTime, 44);
    });

    test('a settings change is answered with its number, if it has a sensible one', async () => {
        const lobby = await game.createLobby(2);
        await lobby.host.send('updateGameSettings', { rounds: 3, change: 12 });
        assert.equal(lobby.host.last('settingsChanged').change, 12);
        await lobby.host.send('updateGameSettings', { rounds: 4, change: { a: 1 } });
        assert.equal(lobby.host.last('settingsChanged').settings.rounds, 4);
        assert.equal(lobby.host.last('settingsChanged').change, undefined);
    });

    test('default settings, and at most 10 rounds', async () => {
        const lobby = await game.createLobby(2);
        const { settings } = lobby.players[1].last('lobbyJoined');
        assert.equal(settings.rounds, 2);
        assert.deepEqual(settings.categories, ['general', 'actions', 'cursed']);
        assert.deepEqual(settings.difficulties, ['easy', 'medium']);

        await lobby.host.send('updateGameSettings', { rounds: 15 });
        assert.equal(lobby.players[1].last('settingsChanged').settings.rounds, 10);
    });

    test('word packs: unknown ones are ignored, words come from the chosen one', async () => {
        const lobby = await game.createLobby(2);
        await lobby.host.send('updateWordPacks', { difficulties: ['hard'], categories: ['cursed', 'nope'] });
        assert.deepEqual(lobby.players[1].last('settingsChanged').settings.categories, ['cursed']);
        const turn = await lobby.startTurn();
        for (const topic of turn.choices.topics) assert.ok(wordPacks.cursed.hard.includes(topic), topic);
    });

    test('players with the same name are told apart', async () => {
        const lobby = await game.createLobby(['Bob', 'Bob', 'bob']);
        const names = lobby.host.last('playerJoined').players.map(player => player.name.toLowerCase());
        assert.equal(new Set(names).size, 3, names.join());
    });

    test('creating a second lobby closes the first', async () => {
        const host = await game.connect('A');
        host.emit('createLobby', { playerName: 'A' });
        await host.send('createLobby', { playerName: 'A' });
        const [first] = host.all('lobbyCreated');
        const guest = await game.connect('B');
        await guest.send('joinLobby', { playerName: 'B', lobbyId: first.lobbyId });
        assert.ok(guest.last('error'), 'the abandoned lobby cannot be joined');
    });

    test('a host who comes back is the host again', async () => {
        const lobby = await game.createLobby(3);
        const guest = lobby.players[1];
        await lobby.drop(lobby.host);
        assert.ok(guest.count('becameHost'), 'someone stands in');
        const host = await lobby.rejoin(lobby.host);
        assert.ok(host.last('rejoinSuccess').isHost);
        assert.equal(guest.last('hostChanged').newHostId, host.id);
    });

    test('when everyone drops, the first to return is the host', async () => {
        const lobby = await game.createLobby(2);
        await lobby.drop(lobby.players[1]);
        await lobby.drop(lobby.host);
        const returned = await lobby.rejoin(lobby.players[1]);
        assert.ok(returned.last('rejoinSuccess').isHost);
    });

    test('a name alone is not enough to take over a player', async () => {
        const lobby = await game.createLobby(2, { words: WORDS });
        const turn = await lobby.startDrawing();
        const stranger = await game.connect('Stranger');
        await stranger.send('rejoinLobby', { lobbyId: lobby.id, playerName: turn.artist.name });
        const seat = stranger.last('rejoinSuccess');
        assert.equal(seat.isSketcher, false, 'they are someone new');
        assert.equal(seat.currentTopic, null);
        assert.ok(turn.artist.connected && !turn.artist.count('kicked'));

        const personal = ['lobbyCreated', 'lobbyJoined', 'rejoinSuccess'];
        for (const player of lobby.players) {
            const others = player.log.filter(entry => !personal.includes(entry.event));
            assert.ok(!JSON.stringify(others).includes('rejoinToken'), 'rejoin tokens are never broadcast');
        }
    });

    test('back to the lobby in the middle of a turn', async () => {
        const lobby = await game.createLobby(2, { words: WORDS });
        await lobby.startDrawing({ rounds: 3 });
        await lobby.host.send('returnToLobby');
        const guest = lobby.players[1];
        const ticks = guest.count('timerTick');
        await sleep(6500); // The clock ticks every 5 seconds
        assert.equal(guest.count('timerTick'), ticks, 'the clock has stopped');

        const { round } = await lobby.startDrawing({ rounds: 4 });
        assert.equal(round.currentRound, 1);
        assert.equal(round.totalRounds, 4);
    });

    test('a second game starts from zero', async () => {
        const lobby = await game.createLobby(2, { words: WORDS });
        for (let count = 0; count < 2; count++) {
            for (const isLastTurn of [false, true]) {
                const turn = await lobby.startDrawing({ rounds: 1 });
                if (!isLastTurn) {
                    assert.ok(turn.round.players.every(player => player.score === 0), 'no old scores');
                }
                await turn.solve();
                assert.equal(lobby.host.last('roundEnded').gameEnded, isLastTurn);
            }
            await lobby.host.send('returnToLobby');
        }
    });

    test('the game ends when one player is left between turns', async () => {
        const lobby = await game.createLobby(2, { words: WORDS });
        const turn = await lobby.startDrawing({ rounds: 5 });
        await turn.solve();
        assert.equal(lobby.host.last('roundEnded').gameEnded, false);
        await lobby.leave(lobby.players[1]);
        assert.equal(lobby.host.last('roundEnded').gameEnded, true);
    });

    // Every event with every kind of junk, from both players in the middle of a turn
    const EVENTS = [
        'createLobby', 'joinLobby', 'startGame', 'selectTopic', 'endGame', 'pauseNextTurn', 'returnToLobby',
        'draw', 'drawBatch', 'penDown', 'ping', 'latency', 'requestCanvasState', 'requestTimerResync',
        'requestGameStateResync', 'guess', 'updateCustomWords', 'updateGameSettings', 'updateWordPacks',
        'kickPlayer', 'resetAvatar', 'chatMessage', 'emojiReaction', 'throwItem', 'finishDrawing',
        'submitTitle', 'voteTitle', 'removeTitle', 'skipReveal', 'hideFake', 'playSabotage',
        'requestDrawing', 'voteDrawing', 'hideWrongGuess', 'leaveLobby', 'rejoinLobby'
    ];
    const JUNK = [
        null, undefined, 5, 'x', [], {},
        { strokes: [null, 5, {}] },
        { type: 'line' },
        { type: 'fill', x: NaN, y: 1e400, color: '#000000' },
        { lobbyId: {}, playerName: [] },
        { words: [null, {}], difficulties: [{}], categories: [1] },
        { guess: {}, message: [], topic: {}, playerId: {}, emoji: {} }
    ];
    for (const event of EVENTS) {
        test(`malformed payloads: ${event}`, async () => {
            const lobby = await game.createLobby(2, { words: WORDS });
            await lobby.startDrawing();
            for (const extra of [[], [1]]) {
                for (const junk of JUNK) {
                    for (const player of lobby.players) player.emit(event, junk, ...extra);
                }
                await game.settle();
            }
            const newcomer = await game.connect('C');
            newcomer.emit('createLobby', { playerName: 'C' });
            await waitFor(() => newcomer.last('lobbyCreated'), 'the server to go on working');
        });
    }
});
