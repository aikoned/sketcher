// Joining in the middle of a game, seats that are kept, and players who were kicked
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const { useGame, waitFor, sleep, line, scoreOf } = require('./helpers');

const WORDS = ['Ice Cream', 'Hot Dog', 'Fire Truck', 'Rain Coat', 'Sea Horse', 'Moon Boots', 'Tea Pot', 'Door Bell', 'Snow Man'];
const oneRound = { words: WORDS, settings: { rounds: 1 } };
const clientId = name => `client-of-${name}-0123456789`;

describe('joining a game that is under way', () => {
    const game = useGame({ ARTIST_RETURN_SECONDS: 0.3 });

    test('a latecomer sees the drawing but not the word, can guess, and gets a turn', async () => {
        const lobby = await game.createLobby(2, oneRound);
        const turn = await lobby.startDrawing();
        await turn.artist.send('drawBatch', { strokes: [line(1, 100), line(1, 150)] });
        const late = await lobby.join('Late');
        const seat = late.last('lobbyJoined');
        assert.equal(seat.gameState, 'drawing');
        assert.equal(seat.drawingData.length, 2);
        assert.equal(seat.currentTopic, null);
        assert.ok(!JSON.stringify(late.log).includes(turn.topic));
        assert.equal(turn.artist.last('playerJoined').progress.turnsInRound, 3);
        await turn.solve([...turn.guessers, late]);
        assert.ok(scoreOf(late.last('roundEnded'), late) > 0);

        const drawn = [turn.artist.name];
        for (let i = 0; i < 2; i++) {
            const next = await lobby.startDrawing();
            drawn.push(next.artist.name);
            await next.solve();
        }
        assert.deepEqual(drawn.sort(), ['Late', 'P0', 'P1']);
        assert.ok(late.last('roundEnded').gameEnded);
    });

    test('joining while a word is chosen, in the break and after the game', async () => {
        const lobby = await game.createLobby(2, oneRound);
        const turn = await lobby.startTurn();
        const first = await lobby.join('First');
        assert.equal(first.last('lobbyJoined').gameState, 'choosing');
        assert.equal(first.last('lobbyJoined').topicChoices, null);
        await turn.choose();
        await turn.artist.send('draw', line());
        await turn.solve([...turn.guessers, first]);
        const second = await lobby.join('Second');
        assert.equal(second.last('lobbyJoined').gameState, 'finished');
        assert.equal(second.last('roundEnded').topic, turn.topic);
        assert.ok(second.count('nextTurnStatus'));
        await lobby.host.send('endGame');
        const third = await lobby.join('Third');
        assert.ok(third.last('roundEnded').gameEnded);
        assert.equal(third.last('gallery').drawings.length, 1);
        await lobby.host.send('returnToLobby');
        assert.equal(third.count('returnedToLobby'), 1);
    });

    test('a latecomer in Bluff writes and votes, and the vote waits for them', async () => {
        const lobby = await game.createLobby(4, { words: WORDS, settings: { rounds: 1, mode: 'bluff' } });
        const turn = await lobby.startDrawing();
        await turn.artist.send('draw', line());
        await turn.artist.send('finishDrawing');
        const late = await lobby.join('Late');
        assert.equal(late.last('lobbyJoined').titles.phase, 'writing');
        for (const [i, player] of turn.guessers.entries()) await player.send('submitTitle', { title: `Tale number ${i}` });
        assert.equal(turn.artist.last('titlePhase').phase, 'writing');
        await late.send('submitTitle', { title: 'Something else entirely' });
        assert.equal(late.last('titlePhase').phase, 'voting');
    });

    test('someone who was kicked is kept out, also with their old token', async () => {
        const lobby = await game.createLobby(3, oneRound);
        const rude = await lobby.join('Rude', { clientId: clientId('rude') });
        await lobby.startDrawing();
        await lobby.host.send('kickPlayer', { playerId: rude.id });
        lobby.players.pop();
        const back = await game.connect('Rude');
        await back.send('joinLobby', { lobbyId: lobby.id, playerName: 'Nice', clientId: clientId('rude') });
        assert.match(back.last('error').message, /removed you/);
        await back.send('rejoinLobby', { lobbyId: lobby.id, playerName: 'Nice', clientId: clientId('rude'), rejoinToken: rude.token });
        assert.ok(back.last('rejoinFailed'));
        assert.equal(lobby.host.last('playerKicked').players.length, 3);
        const other = await lobby.join('Other', { clientId: clientId('other') });
        assert.ok(other.last('lobbyJoined'));
    });
});

describe('seats', () => {
    const game = useGame({ AWAY_SECONDS: 0.4, ARTIST_RETURN_SECONDS: 0.2 });

    test('a player who was away for long has their score and their turn', async () => {
        const lobby = await game.createLobby(4, oneRound);
        const turn = await lobby.startDrawing();
        const [scorer, ...others] = turn.guessers;
        await scorer.guess(turn.topic);
        await lobby.drop(scorer);
        await sleep(700);
        await turn.solve(others);
        assert.ok(scoreOf(others[0].last('roundEnded'), scorer) > 0, 'the scores still list them');
        const back = await lobby.rejoin(scorer);
        assert.ok(back.last('rejoinSuccess').players.find(p => p.name === scorer.name).score > 0);
        assert.equal(back.last('rejoinSuccess').turnsInRound, 4);
    });

    test('a closed tab: joining with the same name in the same browser gets the seat back', async () => {
        const lobby = await game.createLobby(3, oneRound);
        const player = await lobby.join('Tab', { clientId: clientId('tab') });
        const turn = await lobby.startDrawing();
        const isArtist = turn.artist === player;
        if (!isArtist) await player.guess(turn.topic);
        await lobby.drop(player);
        await sleep(isArtist ? 100 : 700);
        const back = await game.connect('Tab');
        await back.send('joinLobby', { lobbyId: lobby.id, playerName: 'Tab', clientId: clientId('tab') });
        const { players } = back.last('rejoinSuccess');
        assert.equal(players.length, 4);
        assert.deepEqual(players.filter(p => p.name.startsWith('Tab')).map(p => p.id), [back.id]);
        for (const other of lobby.connected) assert.ok(!JSON.stringify(other.log).includes(clientId('tab')), 'the id stays secret');
    });

    test('nobody else gets that seat', async () => {
        const lobby = await game.createLobby(3, oneRound);
        const player = await lobby.join('Tab', { clientId: clientId('tab') });
        await lobby.startDrawing();
        await lobby.drop(player);
        const thief = await lobby.join('Tab', { clientId: clientId('thief') });
        assert.equal(thief.last('lobbyJoined').players.length, 5);
        const sibling = await lobby.join('Sis', { clientId: clientId('tab') });
        assert.equal(sibling.last('lobbyJoined').players.length, 6, 'another player on the same computer');
    });

    test('nothing waits for a player who is away, and the lobby lets go of their seat', async () => {
        const lobby = await game.createLobby(3, oneRound);
        const first = await lobby.startDrawing();
        const away = first.guessers.find(player => player !== lobby.host);
        await lobby.drop(away);
        await sleep(600);
        await first.solve(first.guessers.filter(player => player !== away));
        assert.equal(lobby.host.last('roundEnded').gameEnded, false);
        const next = await lobby.startDrawing();
        await next.solve();
        assert.ok(lobby.host.last('roundEnded').gameEnded, 'at once: no turn is owed');
        assert.equal(lobby.host.last('roundEnded').scores.length, 3);
        await lobby.host.send('returnToLobby');
        assert.equal(lobby.host.last('playerLeft').players.length, 2);
    });

    test('the game ends when too few are left for long', async () => {
        const lobby = await game.createLobby(2, { ...oneRound, settings: { rounds: 3 } });
        const turn = await lobby.startDrawing();
        await lobby.drop(turn.guessers[0]);
        assert.equal(turn.artist.count('roundEnded'), 0);
        await waitFor(() => turn.artist.count('roundEnded'), 'the end', 2000);
        assert.ok(turn.artist.last('roundEnded').gameEnded);
    });

    test('a lobby is gone once everyone has been away for long', async () => {
        const lobby = await game.createLobby(3, oneRound);
        await lobby.startDrawing();
        for (const player of lobby.players) await lobby.drop(player);
        await sleep(700);
        const back = await game.connect('P0');
        await back.send('rejoinLobby', { lobbyId: lobby.id, playerName: 'P0', rejoinToken: lobby.host.token });
        assert.match(back.last('rejoinFailed').message, /no longer exists/);
    });

    test('playing again starts afresh with everyone who is there', async () => {
        const lobby = await game.createLobby(3, oneRound);
        const seen = new Set();
        await lobby.playGame({}, async turn => seen.add(turn.topic));
        await lobby.drop(lobby.players[2]);
        await sleep(600);
        const turn = await lobby.startTurn();
        assert.equal(turn.round.currentRound, 1);
        assert.equal(turn.round.players.length, 2);
        assert.ok(turn.round.players.every(player => player.score === 0));
    });
});

describe('the last few guessers', () => {
    const game = useGame({ HURRY_SECONDS: 1 });

    test('the clock is cut short once 75% have the word', async () => {
        const lobby = await game.createLobby(5, oneRound);
        const turn = await lobby.startDrawing();
        await turn.solve(turn.guessers.slice(0, 2));
        assert.equal(turn.artist.count('hurryUp'), 0);
        await turn.solve(turn.guessers.slice(2, 3));
        const last = turn.guessers[3];
        assert.equal(last.last('hurryUp').timeRemaining, 1);
        assert.ok((await last.state()).drawTimeRemaining <= 1);
        await waitFor(() => last.count('roundEnded'), 'the end of the turn', 2000);
        assert.equal(last.count('hurryUp'), 1);
    });

    test('it counts those who are there: a departure can be what tips it', async () => {
        const lobby = await game.createLobby(6, oneRound);
        const turn = await lobby.startDrawing();
        await turn.solve(turn.guessers.slice(0, 3));
        assert.equal(turn.artist.count('hurryUp'), 0);
        await lobby.leave(turn.guessers[4]);
        assert.equal(turn.artist.count('hurryUp'), 1);
    });
});
