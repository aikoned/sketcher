// What a turn is worth to the artist
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const { useGame, line, scoreOf } = require('./helpers');

const WORDS = ['Volcano', 'Submarine', 'Toothbrush', 'Kangaroo', 'Lighthouse', 'Pineapple'];
const classic = { words: WORDS, settings: { rounds: 1 } };

describe('artist points', () => {
    const game = useGame({ HURRY_SECONDS: 0.4 });

    for (const count of [2, 6]) {
        test(`everyone gets it: 100, with ${count} players`, async () => {
            const turn = await (await game.createLobby(count, classic)).startDrawing();
            await turn.solve();
            const end = turn.artist.last('roundEnded');
            assert.equal(scoreOf(end, turn.artist), 100);
            assert.equal(end.scores.find(score => score.name === turn.artist.name).gained, 100);
        });
    }

    test('otherwise the share who got it', async () => {
        const turn = await (await game.createLobby(5, classic)).startDrawing();
        await turn.solve(turn.guessers.slice(0, 3)); // The clock jumps ahead
        await new Promise(resolve => setTimeout(resolve, 500));
        assert.equal(scoreOf(turn.artist.last('roundEnded'), turn.artist), 75);
    });

    test('nobody: nothing', async () => {
        const turn = await (await game.createLobby(3, classic)).startDrawing();
        await turn.artist.send('draw', line());
        await turn.lobby.host.send('endGame');
        assert.equal(scoreOf(turn.artist.last('roundEnded'), turn.artist), 0);
    });

    test('latecomers and those who left do not lower it, and latecomers who get it count', async () => {
        const turn = await (await game.createLobby(4, classic)).startDrawing();
        const [a, b, c] = turn.guessers;
        const late = await turn.lobby.join('Late');
        await turn.lobby.leave(c);
        await a.guess(turn.topic);
        await b.guess(turn.topic);
        if (!turn.artist.last('roundEnded')) await turn.lobby.connected.find(p => p === turn.lobby.host).send('endGame');
        assert.equal(scoreOf(turn.artist.last('roundEnded'), turn.artist), 100);
        assert.equal(scoreOf(turn.artist.last('roundEnded'), late), 0);
    });

    test('what a player gained is counted from the start of the turn', async () => {
        const lobby = await game.createLobby(2, classic);
        const first = await lobby.startDrawing();
        await first.solve();
        const second = await lobby.startDrawing();
        await second.solve();
        const { scores } = lobby.host.last('roundEnded');
        assert.deepEqual(scores.map(p => p.score), [220, 220]);
        assert.equal(scores.find(p => p.name === second.artist.name).gained, 100);
        assert.equal(scores.find(p => p.name === second.guessers[0].name).gained, 120);
    });
});
