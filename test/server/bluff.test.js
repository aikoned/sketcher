// Bluff: titles during the drawing, and writing the real one by accident
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const { useGame, line, scoreOf } = require('./helpers');

const WORDS = ['Penguin with a secret', 'Nervous purple sandwich', 'Moon taking a nap'];
const bluff = { words: WORDS, settings: { rounds: 1, mode: 'bluff' } };

describe('Bluff', () => {
    const game = useGame();

    const write = (player, title) => player.send('submitTitle', { title });
    const phase = player => player.last('titlePhase')?.phase;
    const vote = (player, title) => player.send('voteTitle', { id: player.last('titlePhase').options.find(o => o.title === title).id });
    const pointsOf = (reveal, player) => reveal.points.find(p => p.name === player.name)?.points || 0;

    async function begin(count = 5) {
        const lobby = await game.createLobby(count, bluff);
        const turn = await lobby.startDrawing();
        await turn.artist.send('draw', line());
        return { lobby, turn, guessers: turn.guessers };
    }

    test('titles can be written and changed during the drawing, and the drawing goes on', async () => {
        const { lobby, turn, guessers } = await begin();
        assert.equal(guessers[0].last('topicSelected').draft.triesLeft, 4);
        assert.equal(turn.artist.last('topicSelected').draft, undefined);
        for (const [i, player] of guessers.entries()) await write(player, `Tale number ${i}`);
        assert.equal(phase(turn.artist), undefined);
        assert.equal(turn.artist.last('titleProgress').waitingFor, 0);
        await write(guessers[0], 'Better idea');
        assert.equal(guessers[0].last('titleAccepted').triesLeft, 2);
        const back = await lobby.rejoin(guessers[1]);
        assert.equal(back.last('rejoinSuccess').draft.title, 'Tale number 1');
        await turn.artist.send('finishDrawing');
        assert.equal(phase(turn.artist), 'voting', 'all titles are in: no need for more time');
        assert.ok(turn.artist.last('titlePhase').options.some(o => o.title === 'Better idea'));
    });

    test('those without a title get the time to write one', async () => {
        const { turn, guessers } = await begin();
        for (const player of guessers.slice(1)) await write(player, `Tale by ${player.name.toLowerCase()}`);
        await turn.artist.send('finishDrawing');
        assert.equal(phase(turn.artist), 'writing');
        assert.equal(turn.artist.last('titlePhase').waitingFor, 1);
        await write(guessers[0], 'Late but great');
        assert.equal(phase(turn.artist), 'voting');
    });

    test('writing the real title: 100 points, no vote, and nobody else knows', async () => {
        const { turn, guessers } = await begin();
        const [winner, a, b, c] = guessers;
        await write(winner, 'My first idea');
        await write(winner, turn.topic.toUpperCase());
        assert.deepEqual(winner.last('titleNailed'), { topic: turn.topic, points: 100 });
        await winner.chat(`it is ${turn.topic}!`);
        await write(winner, 'And another one');
        assert.equal(winner.count('titleAccepted'), 1, 'they are done');
        for (const player of [a, b, c]) {
            assert.ok(!JSON.stringify(player.log).includes(turn.topic), 'the others learn nothing');
            assert.equal(player.count('titleNailed'), 0);
        }
        for (const player of [a, b, c]) await write(player, `Tale by ${player.name.toLowerCase()}`);
        await turn.artist.send('finishDrawing');
        const options = a.last('titlePhase').options.map(o => o.title);
        assert.ok(!options.includes('My first idea'), 'their fake is out');
        assert.equal(options.length, 4);
        const said = a.count('chatMessage');
        await winner.chat('it is the second one');
        assert.equal(a.count('chatMessage'), said, 'no hints during the vote');
        await winner.send('voteTitle', { id: 1 });
        assert.equal(winner.count('titleVoteCounted'), 0);

        const { title } = a.last('titlePhase').options.find(o => o.title === `Tale by ${a.name.toLowerCase()}`);
        const realTitle = options.find(o => !o.startsWith('Tale'));
        await vote(a, realTitle);
        await vote(b, title);
        await vote(c, title);
        const { reveal } = a.last('titlePhase');
        assert.deepEqual(reveal.nailers.map(p => p.name), [winner.name]);
        assert.equal(pointsOf(reveal, winner), 100);
        assert.equal(pointsOf(reveal, a), 100 + 2 * 75);
        assert.equal(pointsOf(reveal, turn.artist), 2 * 50, 'one in the vote, one who wrote it');
        await turn.lobby.host.send('skipReveal');
        assert.equal(scoreOf(a.last('roundEnded'), winner), 100);
    });

    test('everyone writes the real title: no vote, and nothing for the artist', async () => {
        const { turn, guessers } = await begin(4);
        for (const player of guessers) await write(player, turn.topic);
        await turn.artist.send('finishDrawing');
        const { phase: now, reveal } = guessers[0].last('titlePhase');
        assert.equal(now, 'reveal');
        assert.equal(pointsOf(reveal, turn.artist), 0);
        assert.ok(guessers.every(player => pointsOf(reveal, player) === 100));
    });

    test('a title that nailed it survives a refresh', async () => {
        const { lobby, turn, guessers } = await begin();
        await write(guessers[0], turn.topic);
        const back = await lobby.rejoin(guessers[0]);
        assert.equal(back.last('rejoinSuccess').draft.nailed, turn.topic);
        assert.equal(back.last('rejoinSuccess').currentTopic, turn.topic);
    });
});
