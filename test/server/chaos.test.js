// Chaos rounds: one silly rule for everyone in a round. And the awards for what was thrown
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const { useGame, line } = require('./helpers');

const WORDS = ['Volcano', 'Submarine', 'Toothbrush', 'Kangaroo', 'Lighthouse', 'Pineapple', 'Umbrella', 'Snowman', 'Cactus', 'Rocket', 'Teapot', 'Anchor',
    'Dragon', 'Bicycle', 'Pumpkin', 'Octopus', 'Hammock', 'Penguin', 'Trumpet', 'Igloo'];
const chaotic = (rounds, chaos = 'always', extra = {}) => ({ words: WORDS, settings: { rounds, chaos, ...extra } });

describe('Chaos rounds', () => {
    const game = useGame();

    // The rule of every turn, round by round
    async function play(lobby) {
        const rounds = [];
        await lobby.playGame({}, async ({ round }) => {
            (rounds[round.currentRound - 1] ||= []).push(round.chaos ? round.chaos.id : null);
        });
        return rounds;
    }

    // Games until the rule comes up; the artist is in the middle of a drawing then
    async function drawWith(rule, count = 2, extra = {}) {
        for (let tries = 0; tries < 60; tries++) {
            const lobby = await game.createLobby(count, chaotic(1, 'always', extra));
            const turn = await lobby.startTurn();
            if (turn.round.chaos.id === rule) {
                await turn.choose();
                return turn;
            }
            lobby.close();
        }
        throw new Error(`${rule} never came up`);
    }

    test('off by default', async () => {
        const lobby = await game.createLobby(2, { words: WORDS, settings: { rounds: 1 } });
        assert.deepEqual(await play(lobby), [[null, null]]);
    });

    test('always: a rule per round, the same for everyone in it, and never twice in a row', async () => {
        const rounds = await play(await game.createLobby(3, chaotic(4)));
        assert.equal(rounds.length, 4);
        rounds.forEach((rules, i) => {
            assert.equal(rules.length, 3);
            assert.equal(new Set(rules).size, 1);
            assert.ok(rules[0]);
            if (i > 0) assert.notEqual(rules[0], rounds[i - 1][0]);
        });
    });

    test('sometimes: every other round, or the only one', async () => {
        const rounds = (await play(await game.createLobby(2, chaotic(4, 'sometimes')))).map(rules => rules[0] !== null);
        assert.equal(rounds.filter(Boolean).length, 2);
        assert.notEqual(rounds[0], rounds[1]);
        assert.ok((await play(await game.createLobby(2, chaotic(1, 'sometimes'))))[0][0]);
    });

    test('One Colour: lines, shapes and fills get that colour, the eraser still works', async () => {
        const turn = await drawWith('onecolor');
        const { color } = turn.round.chaos;
        await turn.artist.send('draw', { ...line(1), color: '#123456' });
        await turn.artist.send('drawBatch', { strokes: [{ ...line(2), color: '#ffffff' }, { ...line(3), color: '#00ff00' }] });
        await turn.artist.send('draw', { type: 'fill', strokeId: 4, x: 5, y: 5, color: '#ff0000' });
        const state = await turn.guessers[0].state();
        assert.deepEqual(state.drawingData.map(action => action.color), [color, '#ffffff', color, color]);
        assert.deepEqual(state.chaos, { id: 'onecolor', color });
    });

    test('Blindfold: 45 seconds at most', async () => {
        const turn = await drawWith('blindfold', 2, { drawTime: 120 });
        assert.equal(turn.artist.last('topicSelected').drawTime, 45);
        assert.ok((await turn.artist.state()).drawTimeRemaining <= 45);
        const other = await drawWith('upsidedown', 2, { drawTime: 120 });
        assert.equal(other.artist.last('topicSelected').drawTime, 120);
    });

    test('Blindfold: no card that shakes a canvas nobody sees', async () => {
        const turn = await drawWith('blindfold', 6, { sabotage: true });
        for (const guesser of turn.guessers.slice(0, 4)) {
            await guesser.guess(turn.topic);
            assert.ok(['swap', 'fog'].includes(guesser.last('sabotageCard').card));
        }
    });

    test('not in modes without it, and junk is ignored', async () => {
        const lobby = await game.createLobby(4, { words: WORDS, settings: { rounds: 1, chaos: 'always', mode: 'bluff' } });
        assert.equal((await lobby.startTurn()).round.chaos, null);
        const other = await game.createLobby(2);
        for (const chaos of ['more', 5, null, {}]) await other.host.send('updateGameSettings', { chaos });
        assert.equal(other.host.last('settingsChanged').settings.chaos, 'off');
    });
});

describe('crowd awards', () => {
    const game = useGame();

    test('the most pelted drawing and the crowd favourite; one player counts for three at most', async () => {
        const lobby = await game.createLobby(3, { words: WORDS, settings: { rounds: 1 } });
        const plan = [['tomato', 4, 0], ['tomato', 2, 2], ['rose', 2, 0]]; // What, and how many by each guesser
        const words = [];
        for (const [item, ...counts] of plan) {
            const turn = await lobby.startDrawing();
            words.push(turn.topic);
            await turn.artist.send('draw', line());
            for (const [i, count] of counts.entries()) for (let n = 0; n < count; n++) await turn.guessers[i].throwItem(item);
            await turn.solve();
        }
        const [drawing] = lobby.host.last('gallery').drawings;
        for (const player of lobby.players) await player.send('voteDrawing', { id: lobby.host.last('gallery').drawings.find((d, i) => !player.last('gallery').drawings[i].isMine).id });
        assert.ok(drawing);
        const { awards } = lobby.host.last('galleryAwards');
        const winners = id => awards.find(award => award.id === id).winners.map(({ word, count }) => [word, count]);
        assert.deepEqual(winners('pelted'), [[words[1], 4]]);
        assert.deepEqual(winners('roses'), [[words[2], 2]]);
    });
});
