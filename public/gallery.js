/*
 * gallery.js: the end of the game after the podium. Every drawing, the vote for a favourite, and
 * the awards.
 *
 *   Gallery.show(data)            the server's "gallery" message
 *   Gallery.addDrawing(data)      a drawing we asked for ("galleryDrawing")
 *   Gallery.setVote(id)           our vote was counted
 *   Gallery.setWaiting(count)     how many still have to vote
 *   Gallery.showAwards(data)      voting is over, or the host hid an award
 *   Gallery.hideFake(id)          the host took a made-up title away (Bluff)
 *   Gallery.isVoting()            whether there is a vote going on
 *   Gallery.close()
 *
 * The list arrives first; a drawing is only fetched once it is on screen. Paints with
 * createBoard() from game.js.
 */
const Gallery = (() => {
    'use strict';

    const SHAPES = ['rectangle', 'circle', 'line', 'triangle', 'arrow', 'star']; // As in album.js
    const REPLAY_MS = 5000;
    const MAX_FACES = 4;
    const SLICE_MS = 10; // Longest stretch of painting before the page gets a turn
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const $ = id => document.getElementById(id);

    const times = count => (count === 1 ? 'once' : count === 2 ? 'twice' : `${count} times`);
    const AWARDS = {
        picasso: { title: 'Accidental Picasso', icon: '🎨', text: w => `“${w.word}” got ${w.votes} ${w.votes === 1 ? 'vote' : 'votes'}` },
        pelted: { title: 'Most Pelted', icon: '🍅', text: w => `“${w.word}” took ${w.count} tomatoes` },
        roses: { title: 'Crowd Favourite', icon: '🌹', text: w => `“${w.word}” got ${w.count} roses` },
        speed: { title: 'Speed Demon', icon: '⚡', text: w => `Got “${w.word}” in ${(w.timeTaken / 1000).toFixed(1)} seconds` },
        close: { title: 'So Close', icon: '🔥', text: w => `${w.count} near ${w.count === 1 ? 'miss' : 'misses'}` },
        nobody: { title: 'Nobody Got It', icon: '🤷', text: w => `“${w.word}” stumped everyone` },
        wrong: { title: 'Best Wrong Guess', icon: '💬', text: w => `“${w.guess}” for “${w.word}”` },
        bluffer: { title: 'Master Bluffer', icon: '🎭', text: w => `Fooled other players ${times(w.count)}` },
        detector: { title: 'Human Lie Detector', icon: '🕵️', text: w => `Found ${w.count} real ${w.count === 1 ? 'title' : 'titles'}` },
        escape: { title: 'Master of Disguise', icon: '🥸', text: w => `Got away with it ${times(w.count)}` },
        sleuth: { title: 'Sherlock', icon: '🔎', text: w => `Spotted the impostor ${times(w.count)}` },
        blamed: { title: 'Looked Guilty', icon: '😇', text: w => `${w.count} ${w.count === 1 ? 'vote' : 'votes'} against them, all wrong` },
        gullible: { title: 'Too Gullible', icon: '🐟', text: w => `Fell for a fake ${times(w.count)}` }
    };

    let drawings = [];
    let phase = null; // voting or awards
    let vote = null;
    let votes = {};
    let waitingFor = 0;
    let deadline = 0;
    let clock = null;
    let visit = 0; // Goes up when the gallery closes, so unfinished work knows to stop
    let waiting = new Map(); // Drawing id -> the promise of its data, and how to keep it
    let thumbQueue = Promise.resolve();
    let watcher = null;
    let open = null; // The drawing in the dialog
    let replay = 0; // Goes up with every replay

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function face(name, avatar, className = '') {
        const node = el('span', className);
        node.setAttribute('aria-hidden', 'true');
        if (window.SketcherAvatars) SketcherAvatars.renderFor(node, name, avatar);
        node.dataset.avatar = avatar || '';
        return node;
    }

    const faces = people => people.map(({ name, avatar }) => face(name, avatar));
    // "Ann & Bob", with ourselves as "You"
    const artistNames = (drawing, me) => (drawing.artists.length > 2 ? drawing.artist : null) || drawing.artists.map(({ name, isMe }) => (isMe ? me : name)).join(' & ');

    // Back to the actions the drawing was made of. See album.js for the format.
    function unpack(text) {
        const actions = [];
        JSON.parse(text).forEach(([type, color, ...rest], i) => {
            const strokeId = i + 1;
            if (type === 0) {
                const [size, opacity, startX, startY, ...steps] = rest;
                let [x, y] = [startX, startY];
                if (steps.length === 0) steps.push(0, 0); // A dot
                for (let s = 0; s < steps.length; s += 2) {
                    const [x1, y1] = [x, y];
                    x += steps[s];
                    y += steps[s + 1];
                    actions.push({ type: 'line', strokeId, color, size, opacity, x1: x1 / 10, y1: y1 / 10, x2: x / 10, y2: y / 10 });
                }
            } else if (type === 1) {
                const [size, opacity, shape, ...corners] = rest;
                const [x1, y1, x2, y2] = corners.map(value => value / 10);
                actions.push({ type: 'shape', strokeId, color, size, opacity, shapeType: SHAPES[shape], x1, y1, x2, y2 });
            } else if (type === 2) {
                actions.push({ type: 'fill', strokeId, color, x: rest[0] / 10, y: rest[1] / 10 });
            } else {
                actions.push({ type: 'clear', strokeId });
            }
        });
        return actions;
    }

    function fetchDrawing(id) {
        if (!waiting.has(id)) {
            const entry = {};
            entry.promise = new Promise(resolve => { entry.resolve = resolve; });
            waiting.set(id, entry);
            socket.emit('requestDrawing', { id });
        }
        return waiting.get(id).promise;
    }

    function addDrawing({ id, data }) {
        if (waiting.has(id)) waiting.get(id).resolve(data);
    }

    // Paint a whole drawing without freezing the page. False if it was interrupted.
    async function paintAll(board, actions, isWanted) {
        for (let next = 0; next < actions.length;) {
            const sliceEnd = performance.now() + SLICE_MS;
            while (next < actions.length && performance.now() < sliceEnd) board.apply(actions.slice(next, next += 20));
            await new Promise(resolve => setTimeout(resolve));
            if (!isWanted()) return false;
        }
        return true;
    }

    // One at a time, on a board of their own
    let thumbBoard = null;
    function drawThumb(canvas, id) {
        const thisVisit = visit;
        const isWanted = () => visit === thisVisit;
        thumbQueue = thumbQueue.then(async () => {
            if (!isWanted()) return;
            const data = await fetchDrawing(id);
            if (!isWanted()) return;
            thumbBoard = thumbBoard || createBoard(document.createElement('canvas'), CANVAS_SCALE);
            thumbBoard.clear();
            if (!await paintAll(thumbBoard, unpack(data), isWanted)) return;
            canvas.getContext('2d').drawImage(thumbBoard.canvas, 0, 0, canvas.width, canvas.height);
            canvas.classList.add('is-painted');
        }).catch(e => console.warn('Could not show a drawing:', e));
    }

    function thumb(drawing) {
        const canvas = el('canvas', 'thumb');
        canvas.width = 320;
        canvas.height = 240;
        canvas.dataset.id = drawing.id;
        canvas.setAttribute('aria-hidden', 'true');
        watcher.observe(canvas);
        return canvas;
    }

    function show(data) {
        close();
        drawings = data.drawings;
        phase = data.phase;
        vote = data.vote;
        votes = data.votes;
        waitingFor = data.waitingFor;
        deadline = Date.now() + data.secondsLeft * 1000;
        watcher = new IntersectionObserver(entries => {
            for (const { target, isIntersecting } of entries) {
                if (!isIntersecting) continue;
                watcher.unobserve(target);
                drawThumb(target, Number(target.dataset.id));
            }
        }, { rootMargin: '150px' });

        $('galleryGrid').replaceChildren(...drawings.map(galleryCard));
        $('tabGallery').classList.toggle('hidden', drawings.length === 0);
        renderAwards(data.awards);
        $('endTabs').classList.toggle('hidden', drawings.length === 0);
        if (phase === 'voting') clock = setInterval(renderClock, 250);
        renderVoting();
        // Without points there is no podium
        $('tabPodium').classList.toggle('hidden', isTelephone() && drawings.length > 0);
        if (isTelephone() && drawings.length > 0) showTab($('tabGallery'));
    }

    function galleryCard(drawing) {
        const card = el('li', 'gallery-card');
        card.dataset.id = drawing.id;
        const watch = el('button', 'polaroid');
        watch.type = 'button';
        watch.setAttribute('aria-label', `Watch “${drawing.word}” by ${drawing.artist}`);
        const by = el('span', 'polaroid-artist');
        by.append(...faces(drawing.artists.slice(0, MAX_FACES)), el('span', 'polaroid-name', artistNames(drawing, 'You')));
        const word = el('span', 'polaroid-word', drawing.word);
        word.classList.toggle('long', drawing.word.length > 16);
        watch.append(thumb(drawing), word, by);
        if (drawing.isMashup) watch.append(el('span', 'mashup-badge', 'Mash-up'));
        if (showsFake(drawing)) watch.append(el('span', 'polaroid-fake', fakeCaption(drawing)));
        if (drawing.became) watch.append(el('span', 'polaroid-fake', `Became: “${drawing.became}”`));
        if (drawing.impostor) watch.append(el('span', 'polaroid-fake', Impostor.caption(drawing.impostor)));
        watch.addEventListener('click', () => openDrawing(drawing));
        card.append(watch, voteButton(drawing));
        if (showsFake(drawing)) {
            const hide = el('button', 'fake-hide host-only', 'Hide fake');
            hide.type = 'button';
            hide.title = 'Hide this made-up title for everyone';
            hide.setAttribute('aria-label', `Hide the fake title “${drawing.bestFake.title}” for everyone`);
            hide.addEventListener('click', () => socket.emit('hideFake', { id: drawing.id }));
            card.append(hide);
        }
        return card;
    }

    // Bluff: the made-up title that fooled the most players. Not from someone we muted.
    const showsFake = ({ bestFake }) => Boolean(bestFake) && !bestFake.playerIds.some(id => mutedPlayers.has(id));
    const fakeCaption = ({ bestFake: { title, by, fooled } }) => `Best fake: “${title}” by ${by}, fooled ${fooled}`;

    function hideFake(id) {
        const drawing = drawings.find(d => d.id === id);
        if (!drawing) return;
        drawing.bestFake = null;
        const card = document.querySelector(`.gallery-card[data-id="${Number(id)}"]`);
        for (const part of card.querySelectorAll('.polaroid-fake, .fake-hide')) part.remove();
        if (open && open.drawing === drawing) $('drawingFake').classList.add('hidden');
    }

    function voteButton(drawing) {
        const button = el('button', 'vote-btn');
        button.type = 'button';
        button.dataset.vote = drawing.id;
        button.addEventListener('click', () => castVote(drawing));
        return button;
    }

    function castVote(drawing) {
        if (phase === 'voting' && !drawing.isMine) socket.emit('voteDrawing', { id: drawing.id });
    }

    const canVote = () => drawings.some(d => !d.isMine);

    function renderVoting() {
        for (const button of document.querySelectorAll('.vote-btn')) {
            const drawing = drawings.find(d => d.id === Number(button.dataset.vote));
            if (!drawing) continue;
            const count = votes[drawing.id] || 0;
            const isVote = drawing.id === vote;
            button.classList.toggle('hidden', phase === 'voting' ? drawing.isMine : count === 0);
            button.classList.toggle('is-vote', isVote || phase !== 'voting');
            button.disabled = phase !== 'voting';
            if (phase === 'voting') {
                button.textContent = isVote ? '♥' : '♡';
                button.setAttribute('aria-pressed', isVote);
                button.setAttribute('aria-label', `Vote for “${drawing.word}” by ${drawing.artist}`);
            } else {
                button.textContent = `♥ ${count}`;
                button.removeAttribute('aria-pressed');
                button.setAttribute('aria-label', `${count} ${count === 1 ? 'vote' : 'votes'}`);
            }
        }
        $('voteStatus').textContent = phase !== 'voting' ? 'The votes are in! Tap a drawing to watch it again.'
            : !canVote() ? 'Tap a drawing to watch it.'
            : vote === null ? 'Tap a drawing to watch it, and give your favourite a heart!'
            : `Vote counted! Waiting for ${waitingFor} more. You can still change your mind.`;
        renderClock();
    }

    function renderClock() {
        const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        $('voteClock').textContent = phase === 'voting' ? `${seconds}s` : '';
        $('tabGallery').classList.toggle('needs-you', phase === 'voting' && vote === null && canVote());
    }

    function setVote(id) {
        vote = id;
        renderVoting();
    }

    function setWaiting(count) {
        waitingFor = count;
        renderVoting();
    }

    function showAwards(data) {
        const wasVoting = phase === 'voting';
        phase = 'awards';
        votes = data.votes;
        clearInterval(clock);
        renderVoting();
        renderAwards(data.awards);
        if (!wasVoting) return;
        // Everyone gets to see the awards, unless they are in the middle of a drawing
        if ($('drawingDialog').open) $('drawingNote').textContent = 'The votes are in! Close this to see the awards.';
        else if (data.awards.length > 0) showTab($('tabAwards'));
    }

    function renderAwards(awards) {
        // The quote of someone we muted stays out of sight
        const shown = awards.filter(a => Object.hasOwn(AWARDS, a.id) && !(a.id === 'wrong' && mutedPlayers.has(a.winners[0].playerId)));
        $('tabAwards').classList.toggle('hidden', shown.length === 0);
        if (shown.length === 0 && $('tabAwards').getAttribute('aria-selected') === 'true') showTab($('tabGallery'));
        $('awardsList').replaceChildren(...shown.map(award => {
            const { title, icon, text } = AWARDS[award.id];
            const card = el('li', `award award-${award.id}`);
            const heading = el('h3', '', title);
            const badge = el('span', 'award-icon', icon);
            badge.setAttribute('aria-hidden', 'true');
            card.append(badge, heading);
            for (const winner of award.winners) {
                const row = el('div', 'award-winner');
                const words = el('div', 'award-words');
                words.append(el('b', '', winner.name), el('span', '', text(winner)));
                const people = el('span', 'award-faces');
                people.append(...faces(winner.faces));
                row.append(people, words);
                const drawing = drawings.find(d => d.id === winner.drawingId);
                if (drawing) {
                    const watch = el('button', 'award-drawing');
                    watch.type = 'button';
                    watch.setAttribute('aria-label', `Watch “${drawing.word}” by ${drawing.artist}`);
                    watch.append(thumb(drawing));
                    watch.addEventListener('click', () => openDrawing(drawing));
                    row.append(watch);
                }
                card.append(row);
            }
            if (award.more > 0) card.append(el('p', 'award-more', `and ${award.more} more`));
            if (award.id === 'wrong') {
                const hide = el('button', 'award-hide host-only', 'Hide');
                hide.type = 'button';
                hide.title = 'Hide this quote for everyone';
                hide.addEventListener('click', () => socket.emit('hideWrongGuess'));
                card.append(hide);
            }
            return card;
        }));
    }

    // The dialog: one drawing, large
    async function openDrawing(drawing) {
        const thisVisit = visit;
        open = { drawing, actions: null };
        $('drawingWord').textContent = drawing.word;
        $('drawingArtist').replaceChildren(...faces(drawing.artists.slice(0, MAX_FACES)), el('span', '', `drawn by ${artistNames(drawing, 'you')}`));
        $('drawingFake').textContent = showsFake(drawing) ? fakeCaption(drawing) : drawing.became ? `Became: “${drawing.became}”` : Impostor.caption(drawing.impostor);
        $('drawingFake').classList.toggle('hidden', !$('drawingFake').textContent);
        $('drawingVote').replaceChildren(voteButton(drawing));
        $('drawingNote').textContent = '';
        for (const id of ['prevDrawingBtn', 'nextDrawingBtn']) $(id).disabled = drawings.length < 2;
        setReady(false);
        renderVoting();
        stopReplay();
        $('drawingView').getContext('2d').clearRect(0, 0, $('drawingView').width, $('drawingView').height);
        if (!$('drawingDialog').open) $('drawingDialog').showModal();

        const mine = open;
        const data = await fetchDrawing(drawing.id);
        if (visit !== thisVisit || open !== mine) return;
        open.actions = unpack(data);
        setReady(true);
        play(calm.matches);
    }

    function setReady(isReady) {
        for (const id of ['replayDrawingBtn', 'saveDrawingPictureBtn']) $(id).disabled = !isReady;
        updateClipButtons();
    }

    // Always takes a few seconds, however long the drawing took
    async function play(atOnce = false) {
        const { actions } = open;
        const run = ++replay;
        const isWanted = () => replay === run;
        const board = createBoard($('drawingView'), CANVAS_SCALE);
        if (atOnce) {
            await paintAll(board, actions, isWanted);
            return;
        }
        const startedAt = performance.now();
        const length = Math.min(REPLAY_MS, 800 + actions.length * 40);
        for (let painted = 0; painted < actions.length;) {
            await new Promise(resolve => setTimeout(resolve, 33));
            if (!isWanted()) return;
            const due = Math.min(actions.length, Math.ceil(actions.length * (performance.now() - startedAt) / length));
            if (due > painted) board.apply(actions.slice(painted, due));
            painted = Math.max(painted, due);
        }
    }

    const stopReplay = () => { replay++; };

    function step(by) {
        if (!open || drawings.length < 2) return;
        const index = drawings.indexOf(open.drawing);
        openDrawing(drawings[(index + by + drawings.length) % drawings.length]);
    }

    // What the save buttons need, or null while the drawing is on its way
    const openedDrawing = () => open && open.actions && { actions: open.actions, topic: open.drawing.word, artist: open.drawing.artist };

    $('replayDrawingBtn').addEventListener('click', () => play());
    $('prevDrawingBtn').addEventListener('click', () => step(-1));
    $('nextDrawingBtn').addEventListener('click', () => step(1));
    $('saveDrawingPictureBtn').addEventListener('click', () => {
        savePicture(open.actions);
        $('drawingNote').textContent = 'Picture saved!';
    });
    $('saveDrawingClipBtn').addEventListener('click', () => saveClip($('saveDrawingClipBtn'), openedDrawing(), text => {
        if ($('drawingDialog').open) $('drawingNote').textContent = text;
        else addGameMessage(text);
    }));
    $('drawingDialog').addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft') step(-1);
        if (e.key === 'ArrowRight') step(1);
    });
    $('drawingDialog').addEventListener('close', () => {
        stopReplay();
        open = null;
    });

    function close() {
        visit++;
        clearInterval(clock);
        if (watcher) watcher.disconnect();
        if ($('drawingDialog').open) $('drawingDialog').close();
        stopReplay();
        open = null;
        phase = null;
        drawings = [];
        waiting = new Map();
        thumbQueue = Promise.resolve();
        $('galleryGrid').replaceChildren();
        $('awardsList').replaceChildren();
        $('endTabs').classList.add('hidden');
        showTab($('tabPodium'));
    }

    return Object.freeze({ show, addDrawing, setVote, setWaiting, showAwards, hideFake, close, openedDrawing, unpack, isVoting: () => phase === 'voting' && canVote() });
})();
