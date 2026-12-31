// Turns, rounds and the end of the game when players come and go at bad moments
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const { useGame, waitFor, sleep, line } = require('./helpers');

const WORDS = ['Ice Cream', 'Hot Dog', 'Fire Truck', 'Rain Coat', 'Sea Horse', 'Moon Boots', 'Tea Pot', 'Door Bell', 'Snow Man'];

describe('turns', () => {
    const game = useGame({ NEXT_TURN_SECONDS: 1, ARTIST_RETURN_SECONDS: 0.5 });
    const oneRound = { words: WORDS, settings: { rounds: 1 } };

    // Plays until one player is left who hasn't drawn, and starts the drawing before theirs
    async function reachLastButOne(lobby) {
        const drawn = new Set();
        for (let number = 1; ; number++) {
            const turn = number === 1 ? await lobby.startTurn() : await lobby.waitForTurn(number);
            await turn.choose();
            drawn.add(turn.artist.name);
            if (drawn.size === lobby.players.length - 1) {
                return { turn, last: lobby.players.find(player => !drawn.has(player.name)) };
            }
            await turn.solve();
        }
    }

    test('a refresh while the others finish the last turn but one does not cost the last turn', async () => {
        const lobby = await game.createLobby(3, oneRound);
        const { turn, last } = await reachLastButOne(lobby);
        await lobby.drop(last);
        await turn.solve(turn.guessers.filter(player => player !== last));
        await waitFor(() => turn.artist.count('roundEnded') === 2, 'the end of the turn');
        assert.equal(turn.artist.last('roundEnded').gameEnded, false, 'the game waits for the break to be over');
        await lobby.rejoin(last);
        const next = await lobby.waitForTurn(3);
        assert.equal(next.artist.name, last.name);
    });

    test('the game ends after the break if the last player stays away', async () => {
        const lobby = await game.createLobby(3, oneRound);
        const { turn, last } = await reachLastButOne(lobby);
        await lobby.drop(last);
        await turn.solve(turn.guessers.filter(player => player !== last));
        await waitFor(() => turn.artist.last('roundEnded').gameEnded, 'the end of the game');
    });

    test('two clicks on "next" at the end of the game do not start a new one', async () => {
        const lobby = await game.createLobby(3, oneRound);
        const { turn, last } = await reachLastButOne(lobby);
        await lobby.drop(last);
        await turn.solve(turn.guessers.filter(player => player !== last));
        const host = lobby.connected.find(player => player === lobby.host || player.count('becameHost'));
        const started = host.count('roundStarted');
        await waitFor(() => host.count('roundEnded') === started, 'the end of the turn');
        host.emit('nextTurn');
        await host.send('nextTurn');
        assert.ok(host.last('roundEnded').gameEnded);
        await sleep(200);
        assert.equal(host.count('roundStarted'), started);
    });

    test('"next" goes on to the next turn', async () => {
        const lobby = await game.createLobby(3, oneRound);
        const turn = await lobby.startDrawing();
        await turn.solve();
        await lobby.host.send('nextTurn');
        assert.equal(lobby.host.last('roundStarted').turn, 2);
    });

    test('an artist who refreshes goes on drawing', async () => {
        const lobby = await game.createLobby(3, oneRound);
        const turn = await lobby.startDrawing();
        await turn.artist.send('drawBatch', { strokes: [line(1, 100)] });
        await lobby.drop(turn.artist);
        assert.equal(turn.guessers[0].count('roundEnded'), 0);
        const artist = await lobby.rejoin(turn.artist);
        assert.equal(artist.last('rejoinSuccess').gameState, 'drawing');
        await artist.send('drawBatch', { strokes: [line(2, 200)] });
        assert.equal(await turn.guessers[0].drawing(), '100,200');
        await sleep(700); // Longer than the drawing would have waited
        assert.equal(turn.guessers[0].count('roundEnded'), 0);
    });

    test('the turn ends if the artist stays away, and at once if they leave', async () => {
        const lobby = await game.createLobby(4, oneRound);
        const turn = await lobby.startDrawing();
        await turn.artist.send('drawBatch', { strokes: [line(1, 100)] });
        await lobby.drop(turn.artist);
        await waitFor(() => turn.guessers[0].count('roundEnded'), 'the end of the turn', 1500);

        const next = await lobby.waitForTurn(2);
        await next.choose();
        await lobby.leave(next.artist);
        assert.equal(next.guessers[0].count('roundEnded'), 2);
    });

    test('the guess in other words, and part of it', async () => {
        const lobby = await game.createLobby(3, { words: ['Duck in Boots', 'Cow in Boots', 'Cat in Boots'], settings: { rounds: 1 } });
        const turn = await lobby.startDrawing();
        const animal = turn.topic.split(' ')[0].toLowerCase();
        const [first, second] = turn.guessers;
        await first.guess(animal);
        assert.equal(first.last('partialGuess').isPhrase, true);
        assert.equal(second.count('partialGuess'), 0, 'nobody else is told');
        assert.equal(second.last('guessAttempt').guess, animal);
        await first.guess(`${animal} and some very big old boots`);
        assert.ok(first.count('closeGuess'));
        assert.equal(second.count('guessAttempt'), 1, 'the whole topic is hidden from the others');
        await first.guess(`${animal} wearing boots`);
        assert.equal(first.last('correctGuess').topic, turn.topic);
    });

    test('a lobby whose host is gone gets the next player to join as its host', async () => {
        const lobby = await game.createLobby(2);
        const [first, second] = lobby.players;
        await lobby.drop(second);
        await first.send('leaveLobby');
        const newcomer = await game.connect('New');
        await newcomer.send('joinLobby', { playerName: 'New', lobbyId: lobby.id });
        assert.ok(newcomer.count('becameHost'));
        await newcomer.send('updateGameSettings', { rounds: 5 });
        assert.equal(newcomer.last('settingsChanged').settings.rounds, 5);
    });

    test('a host who drops alone gets the lobby back from whoever joined meanwhile', async () => {
        const lobby = await game.createLobby(1);
        await lobby.drop(lobby.host);
        const newcomer = await game.connect('New');
        await newcomer.send('joinLobby', { playerName: 'New', lobbyId: lobby.id });
        assert.ok(newcomer.count('becameHost'));
        const host = await lobby.rejoin(lobby.host);
        assert.ok(host.last('rejoinSuccess').isHost);
    });

    test('a stand-in host is not shown the custom words during the game', async () => {
        const lobby = await game.createLobby(3, oneRound);
        await lobby.startTurn();
        await lobby.drop(lobby.host);
        const standIn = lobby.connected.find(player => player.count('becameHost'));
        assert.equal(standIn.last('becameHost').customWords, null);
    });
});

describe('turns in Tag Team', () => {
    const game = useGame({ PEN_SECONDS: 0.4, ARTIST_RETURN_SECONDS: 2.5, NEXT_TURN_SECONDS: 1 });
    const tagTeam = { words: WORDS, settings: { rounds: 1, mode: 'tagteam' } };

    test('both artists drop: the drawing waits, and the pen goes to whoever returns', async () => {
        const lobby = await game.createLobby(4, tagTeam);
        const turn = await lobby.startDrawing();
        await lobby.drop(turn.artist);
        await lobby.drop(turn.partner);
        await sleep(1700); // Past a swap of pens, had one still been planned
        const artist = await lobby.rejoin(turn.artist);
        assert.equal((await artist.state()).pen.holderId, artist.id);
        await artist.send('drawBatch', { strokes: [line(1, 300)] });
        assert.equal(await turn.guessers[0].drawing(), '300');
    });

    test('both artists drop and stay away: the turn ends', async () => {
        const lobby = await game.createLobby(4, tagTeam);
        const turn = await lobby.startDrawing();
        await lobby.drop(turn.artist);
        await lobby.drop(turn.partner);
        await waitFor(() => turn.guessers[0].count('roundEnded'), 'the end of the turn', 4000);
    });
});
