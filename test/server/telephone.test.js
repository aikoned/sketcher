// Telephone: everyone writes, draws and describes at the same time, then all chains are shown
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const { Telephone } = require('../../telephone');
const { useGame, waitFor, sleep, line } = require('./helpers');

describe('who does what in Telephone', () => {
    for (const count of [2, 3, 4, 7, 12]) {
        test(`${count} players: nobody gets the same chain twice, and every chain grows at each step`, () => {
            const players = Array.from({ length: count }, (_, i) => ({ name: i }));
            const game = new Telephone(players, () => 'spare');
            const seen = new Map(players.map(player => [player, new Set()]));
            while (!game.isOver) {
                const chains = players.map(player => game.chainOf(player));
                assert.equal(new Set(chains).size, count);
                chains.forEach((chain, i) => {
                    assert.ok(!seen.get(players[i]).has(chain));
                    seen.get(players[i]).add(chain);
                });
                game.closeStep(() => null);
            }
            assert.equal(game.steps, Math.min(count, 7));
            for (const { entries } of game.chains) {
                assert.deepEqual(entries.map(entry => entry.type), entries.map((_, i) => (i % 2 ? 'drawing' : 'text')));
            }
        });
    }
});

const settings = { mode: 'telephone', drawTime: 60 };

describe('Telephone', () => {
    const game = useGame();

    async function begin(count = 3) {
        const lobby = await game.createLobby(count, { settings });
        await lobby.host.send('startGame', settings);
        return lobby;
    }
    const task = player => player.last('passTask');
    const write = (player, text, isFinal = true) => player.send('passText', { step: task(player).step, text, isFinal });
    const finish = (player, isDone = true) => player.send('passDrawing', { step: task(player).step, isDone });

    async function writeAll(players, prefix) {
        for (const player of players) await write(player, `${prefix} by ${player.name}`);
    }
    async function drawAll(players) {
        for (const [i, player] of players.entries()) {
            await player.send('draw', line(1, 100 + i * 10));
            await finish(player);
        }
    }
    // Clicks through the show, and returns the chains as everyone saw them
    async function watchShow(lobby) {
        const [viewer] = lobby.connected;
        while (!viewer.last('roundEnded')) {
            const { chain, shown } = viewer.last('passEntry');
            await lobby.host.send('showNext', { chain, shown });
        }
        const chains = [];
        for (const { chain, entry } of viewer.all('passEntry')) (chains[chain] ||= []).push(entry);
        return chains;
    }

    test('from the first line to the gallery', async () => {
        const lobby = await begin(3);
        const { players } = lobby;
        assert.ok(players.every(player => task(player).kind === 'write' && task(player).idea && task(player).prompt === null));
        await writeAll(players, 'Line');
        for (const player of players) {
            assert.equal(task(player).kind, 'draw');
            assert.match(task(player).prompt.text, /^Line by /);
            assert.notEqual(task(player).prompt.text, `Line by ${player.name}`);
            assert.equal(task(player).prompt.by, undefined, 'who wrote it is a surprise');
        }
        await drawAll(players);
        assert.ok(players.every(player => player.count('drawing') === 0 && player.count('drawingBatch') === 0), 'drawings are private');
        for (const player of players) {
            assert.equal(task(player).kind, 'describe');
            assert.equal(JSON.parse(task(player).prompt.data).length, 1);
        }
        await writeAll(players, 'Saw');
        const chains = await watchShow(lobby);
        assert.equal(chains.length, 3);
        for (const entries of chains) {
            assert.deepEqual(entries.map(entry => entry.type), ['text', 'drawing', 'text']);
            assert.equal(new Set(entries.map(entry => entry.by.name)).size, 3);
            assert.equal(entries[0].text, `Line by ${entries[0].by.name}`);
            assert.equal(entries[2].text, `Saw by ${entries[2].by.name}`);
        }
        const end = players[0].last('roundEnded');
        assert.ok(end.gameEnded && end.scores.every(({ score }) => score === 0));
        const { drawings } = players[0].last('gallery');
        assert.deepEqual(drawings.map(d => [d.word, d.became]), chains.map(entries => [entries[0].text, entries[2].text]));
        const mine = drawings.find(d => d.isMine);
        await players[0].send('voteDrawing', { id: drawings.find(d => d !== mine).id });
        assert.equal(players[0].count('voteCounted'), 1);
        await lobby.host.send('startGame', settings);
        assert.equal(task(players[1]).step, 0, 'and again');
    });

    test('changing your mind, drafts, and messages that come too late', async () => {
        const lobby = await begin(3);
        const [a, b, c] = lobby.players;
        await write(a, '  A   cat\non a roof ');
        assert.deepEqual(a.last('passAccepted'), { text: 'A cat on a roof', isDone: true });
        assert.equal(b.last('passProgress').waitingFor, 2);
        await write(a, 'x'.repeat(200));
        assert.equal(a.last('passAccepted').text.length, 80);
        await write(a, '   ');
        assert.equal(a.last('passAccepted').isDone, false);
        await write(a, 'Half a thou', false);
        await write(b, 'Done');
        await write(c, 'Done too');
        assert.equal(task(a).step, 0, 'a draft is not final');
        assert.equal((await a.state()).passTask.text, 'Half a thou');
        await write(a, 'A whole thought');
        assert.equal(task(a).step, 1);
        await a.send('passText', { step: 0, text: 'Too late', isFinal: true });
        for (const junk of [null, 5, {}, { step: 1 }, { step: 1, text: 5 }, { step: 1, text: 'Not now', isFinal: true }]) await a.send('passText', junk);
        await finish(a);
        assert.equal(a.last('error').message, 'Draw something first!');
        await a.send('drawBatch', { strokes: [line(1, 100), line(2, 200)] });
        await a.send('draw', { type: 'undo' });
        await finish(a);
        await a.send('draw', line(3, 300));
        assert.deepEqual((await a.state()).passTask.sheet.map(action => action.x1), [100], 'nothing is added once it is handed in');
        await finish(a, false);
        await a.send('draw', line(3, 300));
        assert.deepEqual((await a.state()).passTask.sheet.map(action => action.x1), [100, 300]);
    });

    test('a refresh keeps your work; someone who leaves is filled in for', async () => {
        const lobby = await begin(4);
        const [a, b, c, d] = lobby.players;
        await writeAll(lobby.players, 'Line');
        await a.send('draw', line(1, 111));
        const back = await lobby.rejoin(a);
        const restored = back.last('rejoinSuccess').passTask;
        assert.deepEqual(restored.sheet.map(action => action.x1), [111]);
        await back.send('passDrawing', { step: 1, isDone: true });
        await b.send('draw', line());
        await finish(b);
        await c.send('draw', line());
        await finish(c);
        assert.equal(task(b).step, 1);
        await lobby.leave(d);
        assert.equal(task(b).step, 2, 'nobody waits for them');
        const left = [back, b, c];
        const blank = left.filter(player => task(player).prompt.data === '[]');
        assert.ok(blank.length <= 1);
        await writeAll(left, 'Saw');
        await drawAll(left);
        const chains = await watchShow(lobby);
        assert.equal(chains.length, 4);
        assert.ok(chains.flat().some(entry => entry.type === 'text' && entry.by === null), 'the house wrote a line');
    });

    test('a latecomer watches, and sees the show', async () => {
        const lobby = await begin(3);
        const { players } = lobby;
        const late = await lobby.join('Late');
        assert.deepEqual([late.last('lobbyJoined').passTask.kind, late.last('lobbyJoined').passTask.prompt], ['watch', undefined]);
        const drawers = players.filter(player => player !== late);
        await writeAll(drawers, 'Line');
        assert.equal(task(late).kind, 'watch');
        await late.send('draw', line());
        await drawAll(drawers);
        await writeAll(drawers, 'Saw');
        assert.equal(late.last('passEntry').entry.type, 'text');
        const later = await lobby.join('Later');
        assert.equal(later.last('lobbyJoined').passShow.entries.length, 1);
    });

    test('the host can hide a line, and only the host', async () => {
        const lobby = await begin(3);
        const [host, b] = lobby.players;
        await writeAll(lobby.players, 'Line');
        await drawAll(lobby.players);
        await writeAll(lobby.players, 'Saw');
        await b.send('hideLine', { chain: 0, index: 0 });
        await b.send('showNext', { chain: 0, shown: 1 });
        await host.send('hideLine', { chain: 0, index: 1 });
        assert.equal(b.count('lineHidden'), 0);
        assert.equal(b.count('passEntry'), 1);
        await host.send('hideLine', { chain: 0, index: 0 });
        assert.equal(b.count('lineHidden'), 1);
        await watchShow(lobby);
        assert.equal(b.last('gallery').drawings[0].word, '(hidden by the host)');
    });

    test('the host ends it early: the drawings so far are in the gallery', async () => {
        const lobby = await begin(3);
        await writeAll(lobby.players, 'Line');
        await drawAll(lobby.players);
        await lobby.host.send('endGame');
        assert.equal(lobby.host.last('gallery').drawings.length, 3);
        await lobby.host.send('returnToLobby');
        assert.equal((await lobby.host.state()).passTask, null);
    });
});

describe('Telephone with everything on time', () => {
    const game = useGame({ PASS_WRITE_SECONDS: 0.2, SHOW_TEXT_SECONDS: 0.05, SHOW_DRAWING_SECONDS: 0.05, SHOW_PAUSE_SECONDS: 0.05 });

    test('nobody writes anything: the house does, and what was typed so far counts', async () => {
        const lobby = await game.createLobby(3, { settings });
        await lobby.host.send('startGame', settings);
        const [a] = lobby.players;
        a.emit('passText', { step: 0, text: 'Unfinished sente', isFinal: false });
        await waitFor(() => a.last('passTask').step === 1, 'the drawing');
        await sleep(20);
        const prompts = lobby.players.map(player => player.last('passTask').prompt.text);
        assert.ok(prompts.includes('Unfinished sente'));
        assert.ok(prompts.every(text => text.length > 3));
    });
});
