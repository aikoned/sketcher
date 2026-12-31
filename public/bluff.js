/*
 * bluff.js: Bluff mode once the drawing is done. Everyone writes a fake title, votes for the one
 * they think is real, and watches the reveal, all in the panel below the drawing.
 *
 *   Bluff.show(data, isArtist)  the server's "titlePhase" message. isArtist: whether we drew this
 *   Bluff.setTitle(data)        our title was accepted
 *   Bluff.refuse(data)          it wasn't
 *   Bluff.setVote(id)           our vote was counted
 *   Bluff.setWaiting(count)     how many still have to write or vote
 *   Bluff.remove(id)            the host removed a title
 *   Bluff.phase()               writing, voting, reveal or null
 *   Bluff.focus()               go to our title field. False if there is none
 *   Bluff.close()
 *
 * The reveal comes as one message with the time of every step, so all screens show the same thing
 * and someone who comes back in the middle of it catches up.
 */
const Bluff = (() => {
    'use strict';

    const $ = id => document.getElementById(id);
    const POINTS_LINE = 'Find the real title: 100. Fool someone: 50. Artist: 50 per finder, unless everyone finds it.';
    const MAX_NAMES = 5; // On one card
    const DRUMROLL_MS = 700; // A card shakes this long before it flips

    let phase = null;
    let isArtist = false;
    let myTitle = null;
    let options = [];
    let vote = null;
    let waitingFor = 0;
    let timers = [];

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function face({ name, avatar }) {
        const node = el('span');
        node.setAttribute('aria-hidden', 'true');
        if (window.SketcherAvatars) SketcherAvatars.renderFor(node, name, avatar);
        return node;
    }

    const nameOrYou = ({ id, name }) => (id !== null && id === myPlayerId ? 'you' : name);
    const weFirst = people => [...people].sort((a, b) => (b.id === myPlayerId) - (a.id === myPlayerId));

    // "you, Ann and Bob", or "you, Ann, Bob, Cy and 7 more"
    function listNames(people) {
        const names = weFirst(people).map(nameOrYou);
        if (names.length > MAX_NAMES) names.splice(MAX_NAMES - 1, names.length, `${names.length - MAX_NAMES + 1} more`);
        return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
    }

    const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
    const announce = (text) => { $('titleStatus').textContent = text; };

    function show(data, weDrew) {
        const isNew = phase !== data.phase;
        phase = data.phase;
        isArtist = weDrew;
        waitingFor = data.waitingFor;
        clearTimers();
        const panel = $('titlePanel');
        panel.classList.remove('hidden', 'is-writing', 'is-voting', 'is-reveal', 'has-truth');
        panel.classList.add(`is-${phase}`);
        $('titleForm').classList.toggle('hidden', phase !== 'writing' || isArtist);
        $('titleOptions').classList.toggle('hidden', phase === 'writing');
        $('titlePoints').classList.toggle('hidden', phase !== 'reveal');
        $('skipRevealBtn').classList.toggle('hidden', phase !== 'reveal');
        if (phase === 'writing') showWriting(data, isNew);
        else if (phase === 'voting') showVoting(data, isNew);
        else showReveal(data.reveal);
    }

    // Writing
    function showWriting(data, isNew) {
        $('titleHeading').textContent = isArtist ? 'The others are writing' : 'Make up a title';
        $('titleOptions').replaceChildren();
        if (isNew) {
            $('titleInput').value = data.title || '';
            announce(isArtist ? 'Time is up. The others are making up fake titles.' : 'Time to write! Make up a title that sounds real.');
        }
        myTitle = data.title;
        setTries(data.triesLeft);
        note(isArtist ? 'No chatting until the vote is over. Look innocent!' : POINTS_LINE);
        renderWaiting();
    }

    function setTries(triesLeft) {
        const isDone = triesLeft <= 0;
        $('titleInput').disabled = isDone;
        $('sendTitleBtn').disabled = isDone;
        $('sendTitleBtn').textContent = myTitle ? 'Change it' : 'Send it';
        $('titleForm').classList.toggle('is-in', myTitle !== null);
    }

    function note(text, type = '') {
        $('titleNote').textContent = text;
        $('titleNote').className = `title-note ${type}`;
    }

    function setTitle({ title, triesLeft }) {
        myTitle = title;
        $('titleInput').value = title;
        $('titleInput').removeAttribute('aria-invalid');
        setTries(triesLeft);
        note(triesLeft > 0 ? 'Your title is in! You can change it until everyone is done.' : 'Your title is in!', 'is-good');
    }

    function refuse({ message, triesLeft }) {
        setTries(triesLeft);
        note(triesLeft > 0 ? message : `${message}. ${myTitle ? 'Your last title stays.' : 'No tries left this turn.'}`, 'is-bad');
        $('titleInput').setAttribute('aria-invalid', 'true');
        shake($('titleInput'));
        if (!$('titleInput').disabled) $('titleInput').select();
    }

    function setWaiting(count) {
        waitingFor = count;
        renderWaiting();
    }

    function renderWaiting() {
        $('titleWaiting').textContent = phase === 'reveal' || waitingFor === 0 ? '' : `Waiting for ${waitingFor}`;
    }

    $('titleForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const title = $('titleInput').value.trim();
        if (title) socket.emit('submitTitle', { title });
        else shake($('titleInput'));
    });
    $('titleInput').addEventListener('input', () => $('titleInput').removeAttribute('aria-invalid'));

    // Voting
    function showVoting(data, isNew) {
        options = data.options;
        vote = data.vote;
        $('titleHeading').textContent = isArtist ? 'Will they find your title?' : 'Which title is real?';
        note(isArtist ? 'You get 50 for each player who finds it, unless all of them do.' : POINTS_LINE);
        $('titleOptions').replaceChildren(...options.map(votingCard));
        if (isNew) $('titleOptions').scrollTop = 0;
        renderVote();
        renderWaiting();
        if (isNew) announce(isArtist ? 'The vote is on.' : `Time to vote! Pick the real title out of ${options.length}.`);
    }

    function votingCard(option) {
        const card = el('li', 'title-card');
        card.dataset.id = option.id;
        const pick = el(isArtist ? 'div' : 'button', 'title-pick');
        pick.append(el('span', 'title-words', ''));
        if (option.isMine) pick.append(el('span', 'title-tag', 'Yours'));
        if (!isArtist) {
            pick.type = 'button';
            pick.setAttribute('aria-disabled', option.isMine);
            pick.addEventListener('click', () => {
                if (phase !== 'voting') return;
                if (option.isMine) shake(card);
                else socket.emit('voteTitle', { id: option.id });
            });
        }
        const remove = el('button', 'title-remove host-only');
        remove.type = 'button';
        remove.title = 'Remove a rude title for everyone';
        remove.textContent = '×';
        remove.addEventListener('click', () => confirmRemove(option));
        card.append(pick, remove);
        fillCard(card, option);
        return card;
    }

    function fillCard(card, option) {
        card.classList.toggle('is-removed', option.title === null);
        card.querySelector('.title-words').textContent = option.title === null ? 'Removed by the host' : option.title;
        const remove = card.querySelector('.title-remove');
        remove.classList.toggle('hidden', option.title === null);
        remove.setAttribute('aria-label', `Remove the title “${option.title}” for everyone`);
    }

    async function confirmRemove(option) {
        const agreed = await askConfirm({
            title: 'Remove this title?',
            text: 'Its words disappear for everyone, but it stays in the vote: it might be the real one. A removed fake earns no points.',
            action: 'Remove'
        });
        if (agreed) socket.emit('removeTitle', { id: option.id });
    }

    function remove(id) {
        const option = options.find(o => o.id === id);
        const card = document.querySelector(`.title-card[data-id="${Number(id)}"]`);
        if (phase !== 'voting' || !option || !card) return;
        option.title = null;
        fillCard(card, option);
    }

    function setVote(id) {
        if (phase !== 'voting') return;
        vote = id;
        renderVote();
        note('Vote counted! You can change it until everyone has voted.', 'is-good');
    }

    function renderVote() {
        for (const card of $('titleOptions').children) {
            const isVote = Number(card.dataset.id) === vote;
            card.classList.toggle('is-vote', isVote);
            if (!isArtist) card.firstChild.setAttribute('aria-pressed', isVote);
        }
    }

    // The reveal
    function showReveal(reveal) {
        const startedAt = performance.now() - reveal.elapsed;
        const later = (at, run) => {
            const wait = at - (performance.now() - startedAt);
            if (wait <= 0) run(true); // Already over: we are late
            else timers.push(setTimeout(run, wait));
        };
        $('titleHeading').textContent = 'And the real title is...';
        note('');
        $('titleWaiting').textContent = '';
        $('titlePoints').replaceChildren();
        if (reveal.elapsed < 1000) announce('The votes are in.');
        $('titleOptions').replaceChildren(...reveal.options.map(option => {
            const card = revealCard(option);
            later(option.at - DRUMROLL_MS, () => {
                card.classList.add('is-next');
                bringIntoView(card);
            });
            later(option.at, isLate => openCard(card, option, isLate === true));
            return card;
        }));
        later(reveal.pointsAt, () => {
            showPoints(reveal.points);
            bringIntoView($('titleOptions').querySelector('.is-real')); // The points took some of the room
        });
    }

    // By its place in the list: the box of a card that is flipping is no guide
    function bringIntoView(card) {
        const list = $('titleOptions');
        const top = card.offsetTop - 6;
        const bottom = card.offsetTop + card.offsetHeight + 10 - list.clientHeight;
        if (list.scrollTop > top) list.scrollTop = top;
        else if (list.scrollTop < bottom) list.scrollTop = bottom;
    }

    function revealCard(option) {
        const card = el('li', 'title-card');
        card.dataset.id = option.id;
        const front = el('div', 'title-pick');
        front.append(el('span', 'title-words', option.title === null ? 'Removed by the host' : option.title));
        card.append(front);
        card.classList.toggle('is-removed', option.title === null);
        return card;
    }

    function openCard(card, option, isLate) {
        const { title, isReal, authors, voters } = option;
        card.classList.remove('is-next');
        card.classList.add('is-open', isReal ? 'is-real' : 'is-fake');
        const by = isReal ? 'The real one!' : `Fake by ${listNames(authors)}`;
        const result = voters.length === 0 ? (isReal ? 'Nobody found it' : 'Fooled nobody') : `${isReal ? 'Found by' : 'Fooled'} ${listNames(voters)}`;
        const outcome = el('span', 'title-result');
        const people = el('span', 'title-faces');
        people.append(...weFirst(voters).slice(0, 4).map(face));
        outcome.append(people, el('span', '', result));
        card.firstChild.append(el('span', 'title-by', by), outcome);
        if (isReal) {
            $('titleHeading').textContent = `It was “${title}”`;
            $('titlePanel').classList.add('has-truth'); // Confetti: see ui-fx.js
            currentSketcherInfo.textContent = 'The real title';
            showTopic('', title);
        }
        bringIntoView(card); // Last: a long title above takes room from the list
        if (isLate) return;
        announce(isReal ? `The real title: ${title}. ${result}.` : `${title === null ? 'A removed title' : title}. ${by}. ${result}.`);
        playSound(isReal ? 'correctGuess' : voters.length > 0 ? 'splat' : 'reaction');
    }

    function showPoints(points) {
        const chips = weFirst(points).map(({ id, name, avatar, points: amount }) => {
            const chip = el('li', 'points-chip');
            chip.append(face({ name, avatar }), el('span', 'points-name', capital(nameOrYou({ id, name }))), el('span', '', ` +${amount}`));
            return chip;
        });
        $('titlePoints').replaceChildren(...(chips.length > 0 ? chips : [el('li', 'points-chip', 'No points this time')]));
        announce(points.length === 0 ? 'No points this time.' : `Points: ${points.map(p => `${nameOrYou(p)} ${p.points}`).join(', ')}.`);
        setPlayers(currentPlayers.map((player) => {
            const gain = points.find(p => p.id === player.id);
            return gain ? { ...player, score: gain.score } : player;
        }));
    }

    $('skipRevealBtn').addEventListener('click', () => socket.emit('skipReveal'));

    function clearTimers() {
        timers.forEach(clearTimeout);
        timers = [];
    }

    // What the word box says. The topic is only passed on to the artist.
    function headline(topic) {
        if (phase === 'reveal') return { info: 'The big reveal', text: 'Who fooled whom?' };
        if (isArtist) return { info: 'Keep it to yourself! You drew', text: topic };
        return phase === 'writing' ? { info: 'Fool the others', text: 'Write a fake title!' } : { info: 'One of these is no lie', text: 'Spot the real title!' };
    }

    function tabTitle() {
        if (phase === 'reveal') return 'The big reveal';
        if (isArtist) return phase === 'writing' ? 'They are writing' : 'They are voting';
        return phase === 'writing' ? 'Write a fake title' : 'Spot the real title';
    }

    function focus() {
        if (phase !== 'writing' || isArtist || $('titleInput').disabled) return false;
        $('titleInput').focus();
        return true;
    }

    function close() {
        clearTimers();
        phase = null;
        options = [];
        vote = null;
        myTitle = null;
        announce('');
        $('titlePanel').classList.add('hidden');
        $('titlePanel').classList.remove('has-truth');
        $('titleInput').value = '';
        $('titleInput').removeAttribute('aria-invalid');
        $('titleOptions').replaceChildren();
        $('titlePoints').replaceChildren();
    }

    return Object.freeze({ show, setTitle, refuse, setVote, setWaiting, remove, phase: () => phase, headline, tabTitle, focus, close });
})();
