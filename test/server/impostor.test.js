// Impostor: one drawing by everyone, one player who doesn't know the word, and the vote
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const { useGame, waitFor, sleep, line, scoreOf } = require('./helpers');

const WORDS = ['Volcano', 'Submarine', 'Toothbrush', 'Kangaroo', 'Lighthouse', 'Pineapple'];
const impostorGame = { words: WORDS, settings: { rounds: 1, mode: 'impostor' } };

// Starts a game and waits for the cards. Knows who is who from what each player was told.
async function deal(game, count = 5, options = impostorGame) {
    const lobby = await game.createLobby(count, options);
    lobby.players.forEach(player => player.forget('customWordsUpdated'));
    await lobby.host.send('startGame', options.settings);
    return turnOf(lobby);
}

function turnOf(lobby) {
    const { players } = lobby;
    const impostor = players.find(player => player.last('role')?.isImpostor);
    const insiders = players.filter(player => player !== impostor);
    return { lobby, players, impostor, insiders, word: insiders[0].last('role').word };
}

const byId = (players, id) => players.find(player => player.id === id);
const holder = players => byId(players, players.find(p => p.connected).last('pen')?.holderId ?? players[0].last('topicSelected').pen.holderId);

async function startDrawing(turn) {
    await waitFor(() => turn.players.every(player => player.last('topicSelected')), 'the drawing to start');
    turn.players.forEach(player => player.forget('pen'));
    return turn;
}

// Everyone draws a line on each of their goes
async function drawAll({ players }) {
    for (let i = 0; !players[0].last('impostorPhase'); i++) {
        assert.ok(i < 40, 'it ends');
        const player = holder(players);
        await player.send('draw', line(i + 1, 100 + i));
        await player.send('finishDrawing');
    }
}

const phase = player => player.last('impostorPhase');
const accuse = (voter, target) => voter.send('accuse', { id: phase(voter).suspects.find(s => s.name === target.name).id });
const pointsOf = (player, name) => phase(player).result.points.find(p => p.name === name)?.points || 0;

async function toVote(game, count, options) {
    const turn = await startDrawing(await deal(game, count, options));
    await drawAll(turn);
    return turn;
}

describe('Impostor', () => {
    const game = useGame({ ROLE_SECONDS: 0.15 });

    test('one player is not told the word, and nothing they are sent gives it away', async () => {
        const turn = await startDrawing(await deal(game));
        const { impostor, insiders, word } = turn;
        assert.equal(insiders.length, 4);
        assert.ok(WORDS.includes(word));
        for (const player of insiders) {
            assert.equal(player.last('role').word, word);
            assert.equal(player.last('topicSelected').role.word, word);
            assert.ok(!JSON.stringify(player.log).includes('"isImpostor":true'), 'and nobody learns who it is');
        }
        assert.equal(impostor.last('role').word, null);
        assert.equal(impostor.count('topicChoices'), 0);
        await insiders[0].chat(`it is a ${word}!`);
        assert.equal((await impostor.state()).currentTopic, null);
        await drawAll(turn);
        await insiders[1].chat(word.toLowerCase());
        const back = await turn.lobby.rejoin(impostor);
        assert.equal(back.last('rejoinSuccess').role.isImpostor, true);
        delete back.last('rejoinSuccess').customWords; // Sent to the host, who wrote them
        for (const player of [impostor, back]) assert.ok(!JSON.stringify(player.log).toLowerCase().includes(word.toLowerCase()));
    });

    test('the word can come from the packs: everyone is told the category', async () => {
        const { players } = await deal(game, 4, { settings: { rounds: 1, mode: 'impostor' } });
        await waitFor(() => players.every(player => player.last('role')), 'the cards');
        assert.equal(new Set(players.map(player => player.last('role').category)).size, 1);
        assert.ok(players[0].last('role').category);
    });

    test('everyone draws twice in a fixed order, only on their go, and in their own colour', async () => {
        const turn = await startDrawing(await deal(game));
        const { players } = turn;
        const order = [];
        while (!phase(players[0])) {
            const player = holder(players);
            order.push(player.name);
            const other = players.find(p => p !== player);
            await other.send('draw', line(99, 700));
            await player.send('finishDrawing');
            assert.equal(player.last('error').message, 'Draw something first!');
            await player.send('draw', { ...line(1, 100 + order.length), size: 50, opacity: 0.2, color: '#ffffff' });
            await player.send('draw', { type: 'fill', strokeId: 2, x: 5, y: 5, color: '#ff0000' });
            const { drawingData } = await player.state();
            assert.equal(drawingData.length, order.length, 'no fills, nothing from the others');
            const { color, size, opacity } = drawingData.at(-1);
            assert.deepEqual([color.toLowerCase(), size, opacity], [player.last('role').color.toLowerCase(), 14, 1]);
            await player.send('finishDrawing');
        }
        assert.equal(order.length, 10);
        assert.deepEqual(order.slice(0, 5), order.slice(5));
        assert.equal(new Set(order).size, 5);
        assert.equal(new Set(players.map(player => player.last('role').color)).size, 5);
    });

    test('a big group draws once each', async () => {
        const turn = await startDrawing(await deal(game, 9));
        assert.equal(turn.players[0].last('topicSelected').pen.queue.length, 8);
    });

    test('caught without knowing the word: 100 for each who voted for them', async () => {
        const turn = await toVote(game);
        const { impostor, insiders: [a, b, c, d] } = turn;
        assert.equal(phase(a).phase, 'accusing');
        await accuse(a, a);
        assert.equal(a.count('accusationCounted'), 0, 'not yourself');
        await accuse(a, b);
        await accuse(a, impostor);
        for (const player of [b, c]) await accuse(player, impostor);
        await accuse(impostor, d);
        assert.equal(a.last('accusationProgress').waitingFor, 1);
        assert.ok(!JSON.stringify(a.all('accusationProgress')).includes('vote'), 'votes are secret');
        await accuse(d, a);
        assert.equal(phase(a).phase, 'lastguess');
        assert.equal(phase(a).impostor.name, impostor.name);
        assert.equal(phase(impostor).role.word, null);
        const heard = impostor.count('chatMessage');
        await a.chat('psst');
        assert.equal(impostor.count('chatMessage'), heard, 'no whispering');
        await a.send('impostorGuess', { guess: turn.word });
        assert.equal(phase(a).phase, 'lastguess', 'only the impostor guesses');
        await impostor.send('impostorGuess', { guess: 'A shoe' });
        const { result } = phase(d);
        assert.deepEqual([result.caught, result.guessedIt, result.guess, result.word], [true, false, 'A shoe', turn.word]);
        assert.deepEqual([a, b, c, d, impostor].map(player => pointsOf(a, player.name)), [100, 100, 100, 0, 0]);
        await turn.lobby.host.send('skipReveal');
        const end = a.last('roundEnded');
        assert.equal(end.sketcherName, 'Everyone');
        assert.deepEqual(end.impostor, { name: impostor.name, caught: true, guessedIt: false, hasLeft: false });
        assert.equal(scoreOf(end, a), 100);
        assert.ok(end.gameEnded, 'a round is one drawing');
        const [drawing] = a.last('gallery').drawings;
        assert.equal(drawing.isMine, false);
        for (const player of turn.players) await player.send('voteDrawing', { id: drawing.id });
        const { awards } = a.last('galleryAwards');
        assert.equal(awards.find(award => award.id === 'picasso').winners[0].votes, 5, 'everyone may vote for it');
        assert.equal(awards.find(award => award.id === 'sleuth').winners.length + awards.find(award => award.id === 'sleuth').more, 3);
        assert.ok(awards.some(award => award.id === 'blamed') && !awards.some(award => award.id === 'escape'));
    });

    test('caught, but the impostor names the word: 100 for them too', async () => {
        const { impostor, insiders, word } = await toVote(game, 4);
        for (const player of insiders) await accuse(player, impostor);
        await accuse(impostor, insiders[0]);
        await impostor.send('impostorGuess', { guess: ` ${word.toUpperCase()} ` });
        assert.equal(phase(impostor).result.guessedIt, true);
        assert.deepEqual([impostor, ...insiders].map(player => pointsOf(impostor, player.name)), [100, 100, 100, 100]);
    });

    test('a tie: the impostor gets away with 200', async () => {
        const { impostor, insiders: [a, b, c] } = await toVote(game, 4);
        await accuse(a, impostor);
        await accuse(b, impostor);
        await accuse(c, a);
        await accuse(impostor, a);
        assert.equal(phase(a).phase, 'unmasked');
        assert.equal(phase(a).result.caught, false);
        assert.deepEqual([impostor, a, b, c].map(player => pointsOf(a, player.name)), [200, 100, 100, 0]);
    });

    test('the impostor leaves: the turn ends without points', async () => {
        const turn = await startDrawing(await deal(game));
        await holder(turn.players).send('draw', line());
        const [witness] = turn.insiders;
        await turn.lobby.leave(turn.impostor);
        const end = witness.last('roundEnded');
        assert.equal(end.impostor.hasLeft, true);
        assert.ok(end.scores.every(({ score }) => score === 0));
    });

    test('someone who leaves is skipped, and their votes and the votes for them are void', async () => {
        const turn = await startDrawing(await deal(game, 6));
        const { impostor, insiders } = turn;
        const gone = insiders.find(player => player !== holder(turn.players));
        await turn.lobby.leave(gone);
        const left = turn.players.filter(player => player !== gone);
        assert.ok(!left[0].last('pen').queue.includes(gone.id));
        await drawAll({ players: left });
        assert.equal(phase(left[0]).suspects.length, 5);
        const [a, b, c, d] = insiders.filter(player => player !== gone);
        await accuse(a, b);
        await accuse(b, a);
        await accuse(c, impostor);
        await accuse(impostor, a);
        await turn.lobby.leave(b);
        assert.equal(phase(a).phase, 'accusing');
        await accuse(d, impostor);
        assert.equal(phase(a).phase, 'accusing', "a's vote is void, but they can cast another");
        await accuse(a, impostor);
        assert.equal(phase(a).phase, 'lastguess');
    });

    test('whoever has the pen drops: the next one draws, and they get their go when they return', async () => {
        const turn = await startDrawing(await deal(game));
        const first = holder(turn.players);
        const others = turn.players.filter(player => player !== first);
        await turn.lobby.drop(first);
        await waitFor(() => others[0].last('pen')?.holderId !== first.id && others[0].last('pen'), 'the pen to move on');
        const back = await turn.lobby.rejoin(first);
        assert.equal(others[0].last('pen').queue.filter(id => id === back.id).length, 2);
        assert.equal(back.last('rejoinSuccess').role.color, first.last('role').color);
        await drawAll({ players: [...others, back] });
        assert.equal(phase(back).suspects.length, 5);
    });

    test('a latecomer watches: no word, no pen, no vote', async () => {
        const turn = await startDrawing(await deal(game));
        const late = await turn.lobby.join('Late');
        assert.equal(late.last('lobbyJoined').role, null);
        assert.equal(late.last('lobbyJoined').currentTopic, null);
        await drawAll({ players: turn.players.filter(player => player !== late) });
        assert.equal(phase(late).role, null);
        assert.equal(phase(late).waitingFor, 5);
        await late.send('accuse', { id: 0 });
        assert.equal(late.count('accusationCounted'), 0);
        assert.ok(!JSON.stringify(late.log).includes(turn.word));
    });

    test('too few players', async () => {
        const lobby = await game.createLobby(3, impostorGame);
        await lobby.host.send('startGame', impostorGame.settings);
        assert.equal(lobby.host.count('roundStarted'), 0);
    });
});

describe('Impostor with everything on time', () => {
    const game = useGame({ ROLE_SECONDS: 0.1, GO_SECONDS: 0.1, ACCUSE_SECONDS: 0.2, LAST_GUESS_SECONDS: 0.2, UNMASK_SECONDS: 0.2, NEXT_TURN_SECONDS: 0.2, VOTE_SECONDS: 0.2 });

    test('a game in which nobody does anything still gets to its end, one drawing per round', async () => {
        const { players: [a] } = await deal(game, 4, { ...impostorGame, settings: { rounds: 3, mode: 'impostor' } });
        await waitFor(() => a.last('roundEnded')?.gameEnded, 'the end', 15000);
        assert.equal(a.count('roundEnded'), 3);
        assert.deepEqual(a.all('roundStarted').map(round => [round.currentRound, round.turnsInRound]), [[1, 1], [2, 1], [3, 1]]);
        await sleep(50);
    });
});
