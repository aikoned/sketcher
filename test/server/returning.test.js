// Refreshing, dropping and leaving in the middle of a turn: nobody loses their go, and nobody gets two
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const { useGame, waitFor, sleep, line, scoreOf } = require('./helpers');

const WORDS = ['Volcano', 'Submarine', 'Toothbrush', 'Kangaroo', 'Lighthouse', 'Pineapple', 'Umbrella', 'Trombone', 'Snowman'];
const RETURN_SECONDS = 0.6;
const clientId = name => name.padEnd(24, 'x');
const phase = player => (player.last('titlePhase') || player.last('impostorPhase'))?.phase;
const options = (mode, settings = {}) => ({ words: WORDS, settings: { rounds: 1, mode, ...settings } });
const accuse = (voter, target) => voter.send('accuse', { id: voter.last('impostorPhase').suspects.find(s => s.name === target.name).id });

// A lobby whose players each have a browser of their own
async function createLobby(game, count, { words, settings }) {
    const lobby = await game.createLobby(0, { settings });
    for (let i = 0; i < count; i++) await lobby.join(`P${i}`, { clientId: clientId(`P${i}`) });
    await lobby.host.send('updateCustomWords', { words, useCustomWordsOnly: true });
    return lobby;
}

async function leaveAndJoin(lobby, player) {
    await lobby.leave(player);
    return lobby.join(player.name, { clientId: clientId(player.name) });
}

async function startImpostor(game, count, { isDrawing = true } = {}) {
    const lobby = await createLobby(game, count, options('impostor'));
    await lobby.host.send('startGame', lobby.settings);
    const { players } = lobby;
    const impostor = players.find(player => player.last('role').isImpostor);
    const insiders = players.filter(player => player !== impostor);
    if (isDrawing) await waitFor(() => players.every(player => player.last('topicSelected')), 'the drawing to start');
    return { lobby, impostor, insiders, word: insiders[0].last('role').word };
}

const holderId = player => (player.last('pen') || player.last('topicSelected').pen).holderId;

async function drawAll(lobby) {
    for (let i = 0; !lobby.connected[0].last('impostorPhase'); i++) {
        assert.ok(i < 40, 'it ends');
        const player = lobby.players.find(({ id }) => id === holderId(lobby.connected[0]));
        await player.send('draw', line(i + 1, 100 + i));
        await player.send('finishDrawing');
    }
}

describe('a refresh costs nothing', () => {
    const game = useGame({ ARTIST_RETURN_SECONDS: RETURN_SECONDS, ROLE_SECONDS: 0.4 });

    test('the last one guessing', async () => {
        const lobby = await createLobby(game, 3, options('classic'));
        const turn = await lobby.startDrawing();
        const [quick, slow] = turn.guessers;
        await quick.guess(turn.topic);
        await lobby.drop(slow);
        assert.equal(quick.count('roundEnded'), 0);
        const back = await lobby.rejoin(slow);
        await sleep(RETURN_SECONDS * 1000 + 100);
        assert.equal(quick.count('roundEnded'), 0, 'the wait is over once they are back');
        await back.guess(turn.topic);
        assert.ok(scoreOf(quick.last('roundEnded'), back) > 0);
    });

    test('the last one guessing stays away: the turn ends without them', async () => {
        const lobby = await createLobby(game, 3, options('classic'));
        const turn = await lobby.startDrawing();
        await turn.guessers[0].guess(turn.topic);
        await lobby.drop(turn.guessers[1]);
        await waitFor(() => turn.artist.count('roundEnded'), 'the end of the turn', 2000);
    });

    test('the artist choosing a word', async () => {
        const lobby = await createLobby(game, 3, options('classic'));
        const turn = await lobby.startTurn();
        await lobby.drop(turn.artist);
        const back = await lobby.rejoin(turn.artist);
        await sleep(RETURN_SECONDS * 1000 + 100);
        assert.equal(turn.guessers[0].count('roundSkipped'), 0);
        const { topicChoices } = back.last('rejoinSuccess');
        assert.deepEqual(topicChoices, turn.choices.topics);
        await back.send('selectTopic', { topic: topicChoices[0] });
        assert.equal(turn.guessers[0].count('topicSelected'), 1);
    });

    test('the artist choosing a word stays away: the next one is up', async () => {
        const lobby = await createLobby(game, 3, options('classic'));
        const turn = await lobby.startTurn();
        await lobby.drop(turn.artist);
        await waitFor(() => turn.guessers[0].count('roundSkipped'), 'the turn to be skipped', 2000);
        assert.match(turn.guessers[0].last('roundSkipped').reason, new RegExp(`^${turn.artist.name} left before`));
    });

    test('the last one to write a title, and to vote', async () => {
        const lobby = await createLobby(game, 4, options('bluff'));
        const turn = await lobby.startDrawing();
        await turn.artist.send('draw', line());
        const [a, b, c] = turn.guessers;
        await a.send('submitTitle', { title: 'A tale of soup' });
        await b.send('submitTitle', { title: 'Grandma on ice' });
        await turn.artist.send('finishDrawing');
        await lobby.drop(c);
        assert.equal(phase(a), 'writing');
        const writer = await lobby.rejoin(c);
        await writer.send('submitTitle', { title: 'Worst day ever' });
        assert.equal(phase(a), 'voting');
        const real = a.last('titlePhase').options.find(option => option.title === turn.topic);
        await a.send('voteTitle', { id: real.id });
        await b.send('voteTitle', { id: real.id });
        await lobby.drop(writer);
        assert.equal(phase(a), 'voting');
        const voter = await lobby.rejoin(writer);
        await voter.send('voteTitle', { id: real.id });
        assert.equal(phase(a), 'reveal');
    });

    test('the last go in Impostor', async () => {
        const { lobby } = await startImpostor(game, 4);
        const [viewer] = lobby.players;
        let last;
        for (let i = 0; ; i++) {
            last = lobby.players.find(({ id }) => id === holderId(viewer));
            const pen = viewer.last('pen') || viewer.last('topicSelected').pen;
            if (pen.queue.length === 0) break;
            await last.send('draw', line(i + 1, 100 + i));
            await last.send('finishDrawing');
        }
        await lobby.drop(last);
        const witness = lobby.connected[0];
        assert.equal(phase(witness), undefined);
        const back = await lobby.rejoin(last);
        assert.equal(phase(witness), undefined);
        await back.send('draw', line(99, 700));
        assert.match(await witness.drawing(), /700$/);
        await back.send('finishDrawing');
        assert.equal(phase(witness), 'accusing');
    });
});

describe('leaving and joining again', () => {
    const game = useGame({ ARTIST_RETURN_SECONDS: RETURN_SECONDS, ROLE_SECONDS: 0.4 });

    test('the score and what was guessed are still there', async () => {
        const lobby = await createLobby(game, 4, options('classic'));
        const turn = await lobby.startDrawing();
        const player = turn.guessers.find(guesser => guesser !== lobby.host);
        await player.guess(turn.topic);
        const { score } = player.last('correctGuess').players.find(p => p.name === player.name);
        assert.ok(score > 0);
        const back = await leaveAndJoin(lobby, player);
        const seat = back.last('lobbyJoined').players.find(p => p.name === player.name);
        assert.deepEqual([seat.score, seat.hasGuessed], [score, true]);
        assert.equal(back.last('playerJoined').isBack, true);
        await back.guess(turn.topic);
        assert.equal(back.count('correctGuess'), 0, 'no points twice');
    });

    test('no second turn', async () => {
        const lobby = await createLobby(game, 3, options('classic'));
        const drawn = [];
        for (let number = 1; ; number++) {
            const turn = await lobby.startDrawing();
            await turn.artist.send('draw', line());
            drawn.push(turn.artist.name);
            await turn.solve();
            if (lobby.connected[0].last('roundEnded').gameEnded) break;
            if (number === 1) {
                await leaveAndJoin(lobby, turn.artist);
                const host = lobby.players.find(player => player === lobby.host || player.count('becameHost'));
                lobby.players = [host, ...lobby.players.filter(player => player !== host)]; // Who can start the next turn
            }
        }
        assert.deepEqual([...drawn].sort(), ['P0', 'P1', 'P2']);
    });

    test('a new game starts from zero for them too', async () => {
        const lobby = await createLobby(game, 4, options('classic'));
        const turn = await lobby.startDrawing();
        const player = turn.guessers.find(guesser => guesser !== lobby.host);
        await player.guess(turn.topic);
        await lobby.leave(player);
        await lobby.host.send('endGame');
        await lobby.host.send('returnToLobby');
        const back = await lobby.join(player.name, { clientId: clientId(player.name) });
        assert.equal(back.last('lobbyJoined').players.find(p => p.name === player.name).score, 0);
    });
});

describe('the impostor goes', () => {
    const game = useGame({ ARTIST_RETURN_SECONDS: RETURN_SECONDS, ROLE_SECONDS: 0.4 });

    test('while the cards are read: new cards, instead of a hunt for nobody', async () => {
        const { lobby, impostor, insiders } = await startImpostor(game, 4, { isDrawing: false });
        await lobby.drop(impostor);
        await waitFor(() => insiders[0].count('roundSkipped'), 'the turn to be skipped', 3000);
        assert.match(insiders[0].last('roundSkipped').reason, new RegExp(`impostor, ${impostor.name}, ran off`));
        assert.equal(insiders[0].count('impostorPhase'), 0);
    });

    test('once caught, leaving does not save them', async () => {
        const { lobby, impostor, insiders } = await startImpostor(game, 4);
        await drawAll(lobby);
        for (const player of insiders) await accuse(player, impostor);
        await accuse(impostor, insiders[0]);
        assert.equal(phase(insiders[0]), 'lastguess');
        await lobby.leave(impostor);
        assert.equal(phase(insiders[0]), 'unmasked');
        const { result } = insiders[0].last('impostorPhase');
        for (const player of insiders) assert.equal(result.points.find(p => p.name === player.name)?.points, 100);
    });
});

describe('points and secrets', () => {
    const game = useGame({ ARTIST_RETURN_SECONDS: RETURN_SECONDS, TITLE_VOTE_SECONDS: 1 });

    test('everyone finds the real title: nothing for the artist', async () => {
        const lobby = await createLobby(game, 4, options('bluff'));
        const turn = await lobby.startDrawing();
        await turn.artist.send('draw', line());
        for (const [i, player] of turn.guessers.entries()) await player.send('submitTitle', { title: ['Soup tale', 'Icy grandma', 'Bad day'][i] });
        await turn.artist.send('finishDrawing');
        const real = turn.artist.last('titlePhase').options.find(option => option.title === turn.topic);
        for (const player of turn.guessers) await player.send('voteTitle', { id: real.id });
        assert.equal(phase(turn.artist), 'reveal');
        assert.equal(turn.artist.last('titlePhase').reveal.points.find(p => p.name === turn.artist.name), undefined);
    });

    test('all votes right, but someone did not vote: the artist is paid', async () => {
        const lobby = await createLobby(game, 4, options('bluff'));
        const turn = await lobby.startDrawing();
        await turn.artist.send('draw', line());
        for (const [i, player] of turn.guessers.entries()) await player.send('submitTitle', { title: ['Soup tale', 'Icy grandma', 'Bad day'][i] });
        await turn.artist.send('finishDrawing');
        const real = turn.artist.last('titlePhase').options.find(option => option.title === turn.topic);
        for (const player of turn.guessers.slice(0, 2)) await player.send('voteTitle', { id: real.id });
        await waitFor(() => phase(turn.artist) === 'reveal', 'the reveal');
        assert.ok(turn.artist.last('titlePhase').reveal.points.find(p => p.name === turn.artist.name)?.points > 0);
    });

    test('writing the real title still pays if the turn is cut short', async () => {
        const lobby = await createLobby(game, 4, options('bluff'));
        const turn = await lobby.startDrawing();
        await turn.artist.send('draw', line());
        const [winner] = turn.guessers;
        await winner.send('submitTitle', { title: turn.topic });
        assert.equal(winner.count('titleNailed'), 1);
        await lobby.host.send('endGame');
        assert.equal(scoreOf(lobby.host.last('roundEnded') || lobby.host.last('gameEnded'), winner), 100);
    });

    test('chat before the word is chosen does not give the choices away', async () => {
        const lobby = await createLobby(game, 3, options('classic'));
        const turn = await lobby.startTurn();
        await turn.artist.chat(`${turn.choices.topics[1]} or something else?`);
        const [viewer] = turn.guessers;
        assert.equal(viewer.last('chatMessage').message, '### or something else?');
    });
});

describe('long and strange texts', () => {
    const game = useGame();

    test('a huge line of accents does not hold up the server', async () => {
        const settings = { mode: 'telephone', drawTime: 60 };
        const lobby = await game.createLobby(3, { settings });
        await lobby.host.send('startGame', settings);
        const started = Date.now();
        await lobby.host.send('passText', { step: 0, text: `a${'\u0301\u0327'.repeat(60000)}`, isFinal: true });
        assert.ok(Date.now() - started < 400, `${Date.now() - started} ms`);
    });

    test('names: nothing invisible, and no half emoji', async () => {
        const lobby = await game.createLobby(['Host', 'A\u202Enn\u200B', `${'x'.repeat(19)}😀`, '👩‍🚀']);
        const names = lobby.host.last('playerJoined').players.map(player => player.name);
        assert.deepEqual(names, ['Host', 'Ann', `${'x'.repeat(19)}😀`, '👩‍🚀']);
        const ghost = await game.connect('ghost');
        await ghost.send('joinLobby', { lobbyId: lobby.id, playerName: '\u3164\u200B' });
        assert.equal(ghost.count('lobbyJoined'), 0);
        assert.equal(ghost.count('error'), 1);
    });
});

describe('Telephone drawings', () => {
    const game = useGame();
    const settings = { mode: 'telephone', drawTime: 60 };

    async function startDrawing() {
        const lobby = await game.createLobby(3, { settings });
        await lobby.host.send('startGame', settings);
        for (const player of lobby.players) await player.send('passText', { step: 0, text: `Line by ${player.name}`, isFinal: true });
        return lobby;
    }

    test('a full sheet: the client knows how much fits, and Clear makes room', async () => {
        const lobby = await startDrawing();
        const [player] = lobby.players;
        const { maxActions } = player.last('passTask');
        assert.equal(maxActions, 12000);
        const strokes = Array.from({ length: 2000 }, (_, i) => line(1, i % 700));
        for (let i = 0; i < 7; i++) await player.send('drawBatch', { strokes });
        assert.equal((await player.state()).passTask.sheet.length, maxActions);
        await player.send('draw', { type: 'clear', strokeId: 2 });
        await player.send('draw', line(3, 333));
        assert.deepEqual((await player.state()).passTask.sheet.map(action => action.type), ['clear', 'line']);
    });

    test('ended while everyone draws: what there is goes to the gallery', async () => {
        const lobby = await startDrawing();
        await lobby.players[0].send('draw', line());
        await lobby.players[1].send('draw', line());
        await lobby.host.send('endGame');
        assert.equal(lobby.host.last('gallery').drawings.length, 2);
    });
});
