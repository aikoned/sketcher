/*
 * impostor.js: Impostor mode, after the drawing. Everyone votes for who was faking it, the impostor
 * gets one guess at the word if they are caught, and then the mask comes off. Uses the same panel
 * below the drawing as bluff.js; only one of the two is ever open.
 *
 *   Impostor.show(data)         the server's "impostorPhase" message
 *   Impostor.setVote(id)        our vote was counted
 *   Impostor.setWaiting(count)  how many still have to vote
 *   Impostor.handIn()           the time is up: send the guess we have typed
 *   Impostor.phase()            accusing, lastguess, unmasked or null
 *   Impostor.isHidden(data)     whether the result is still a secret on this screen
 *   Impostor.headline(), tabTitle()  for the word box and the browser tab
 *   Impostor.caption(outcome)   one line about how it went, for the turn's end and the gallery
 *   Impostor.focus()            go to the field for the last guess. False if there is none
 *   Impostor.close()
 */
const Impostor = (() => {
    'use strict';

    const $ = id => document.getElementById(id);
    const UNMASK_MS = 2200; // The votes are on the table; who was it?
    const POINTS_MS = 1200; // After that
    const PHASE_CLASSES = { accusing: 'is-voting', lastguess: 'is-writing', unmasked: 'is-reveal' };

    let phase = null;
    let role = null; // Ours. null if we came too late for this drawing
    let impostor = null; // Known from lastguess on
    let result = null;
    let suspects = [];
    let vote = null;
    let isOut = false; // The mask is off
    let hasSent = false;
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

    const isMe = person => person.id === myPlayerId;
    const announce = (text) => { $('titleStatus').textContent = text; };
    const isImpostor = () => role !== null && role.isImpostor;

    function note(text, type = '') {
        $('titleNote').textContent = text;
        $('titleNote').className = `title-note ${type}`;
    }

    function show(data) {
        const isNew = phase !== data.phase;
        clearTimers();
        ({ phase, role, suspects, vote } = data);
        impostor = data.impostor || null;
        result = data.result || null;
        isOut = false;
        if (isNew) hasSent = false;
        const panel = $('titlePanel');
        panel.classList.remove('hidden', 'has-truth', ...Object.values(PHASE_CLASSES));
        panel.classList.add('is-impostor', PHASE_CLASSES[phase]);
        const isGuessing = phase === 'lastguess' && isImpostor();
        $('titleForm').classList.toggle('hidden', !isGuessing);
        $('titleOptions').classList.toggle('hidden', phase === 'lastguess');
        $('titlePoints').classList.toggle('hidden', phase !== 'unmasked');
        $('skipRevealBtn').classList.toggle('hidden', phase !== 'unmasked');
        $('titleWaiting').textContent = '';
        if (phase === 'accusing') showAccusing(data, isNew);
        else if (phase === 'lastguess') showLastGuess(isNew);
        else showUnmasking();
    }

    // The vote
    function showAccusing(data, isNew) {
        $('titleHeading').textContent = isImpostor() ? 'Blame someone, quick!' : 'Who is the impostor?';
        note(role === null ? 'You came in halfway, so you can only watch.'
            : vote !== null ? VOTED
            : isImpostor() ? 'Talk your way out of it in the chat, and vote for somebody else.'
            : 'Talk it over in the chat, but never say the word!');
        $('titleOptions').replaceChildren(...suspects.map(suspectCard));
        if (isNew) {
            $('titleOptions').scrollTop = 0;
            announce(role === null ? 'The vote is on.' : `Time to vote! Who of these ${suspects.length} is the impostor?`);
        }
        renderVote();
        setWaiting(data.waitingFor);
    }

    const VOTED = 'Vote counted! You can change it until everyone has voted.';

    function suspectCard(suspect) {
        const card = el('li', 'title-card suspect');
        card.dataset.id = suspect.id;
        const canVote = phase === 'accusing' && role !== null;
        const isOwn = suspect.playerId === myPlayerId;
        const pick = el(canVote ? 'button' : 'div', 'title-pick');
        pick.append(face(suspect), el('span', 'title-words', isOwn ? 'You' : suspect.name), ink(suspect.color));
        if (canVote) {
            pick.type = 'button';
            pick.setAttribute('aria-disabled', isOwn);
            pick.addEventListener('click', () => {
                if (phase !== 'accusing') return;
                if (isOwn) shake(card);
                else socket.emit('accuse', { id: suspect.id });
            });
        }
        card.append(pick);
        return card;
    }

    // Which lines are theirs
    function ink(color) {
        const dot = el('i', 'player-ink');
        dot.style.backgroundColor = color;
        dot.setAttribute('aria-hidden', 'true');
        return dot;
    }

    function setVote(id) {
        if (phase !== 'accusing') return;
        vote = id;
        renderVote();
        note(VOTED, 'is-good');
    }

    function renderVote() {
        for (const card of $('titleOptions').children) {
            const isVote = Number(card.dataset.id) === vote;
            card.classList.toggle('is-vote', isVote);
            if (role !== null) card.firstChild.setAttribute('aria-pressed', isVote);
        }
    }

    function setWaiting(count) {
        if (phase === 'accusing') $('titleWaiting').textContent = count === 0 ? '' : `Waiting for ${count}`;
    }

    // Caught, but not beaten yet
    function showLastGuess(isNew) {
        $('titleOptions').replaceChildren();
        if (isImpostor()) {
            $('titleHeading').textContent = 'Busted! What were they drawing?';
            note(hasSent ? 'Sent!' : 'You get one guess. Name the word and you still get 100 points.');
            if (isNew) $('titleInput').value = '';
            $('titleInput').placeholder = 'Your one guess';
            $('titleInput').setAttribute('aria-label', 'Your one guess at the word');
            $('sendTitleBtn').textContent = 'Guess!';
            $('titleForm').classList.remove('is-in');
            setFormEnabled(!hasSent);
        } else {
            $('titleHeading').textContent = `It was ${impostor.name}!`;
            note(`But ${impostor.name} gets one guess at the word, for 100 points. Not a peep!`);
        }
        if (isNew) announce(`${$('titleHeading').textContent} ${$('titleNote').textContent}`);
    }

    function setFormEnabled(isEnabled) {
        $('titleInput').disabled = !isEnabled;
        $('sendTitleBtn').disabled = !isEnabled;
    }

    $('titleForm').addEventListener('submit', (e) => {
        e.preventDefault();
        if (phase !== 'lastguess') return;
        const guess = $('titleInput').value.trim();
        if (!guess) {
            shake($('titleInput'));
            return;
        }
        sendGuess(guess);
    });

    function sendGuess(guess) {
        hasSent = true;
        setFormEnabled(false);
        socket.emit('impostorGuess', { guess });
    }

    function handIn() {
        const guess = $('titleInput').value.trim();
        if (phase === 'lastguess' && isImpostor() && !hasSent && guess) sendGuess(guess);
    }

    // The mask comes off. If they were caught, everyone knows who it is already.
    const unmaskAt = ({ caught }) => (caught ? 0 : UNMASK_MS);
    const isHidden = ({ phase: next, result: outcome }) => next === 'unmasked' && outcome.elapsed < unmaskAt(outcome) + POINTS_MS;

    function showUnmasking() {
        const startedAt = performance.now() - result.elapsed;
        const later = (at, run) => {
            const wait = at - (performance.now() - startedAt);
            if (wait <= 0) run(true); // Already over: we are late
            else timers.push(setTimeout(run, wait));
        };
        $('titleHeading').textContent = 'And the impostor is...';
        note('');
        $('titlePoints').replaceChildren();
        const votesFor = suspect => result.votes.filter(({ targetId }) => targetId === suspect.id).map(({ voter }) => voter);
        // The most suspicious first
        const ranked = [...suspects].sort((a, b) => votesFor(b).length - votesFor(a).length);
        $('titleOptions').replaceChildren(...ranked.map((suspect) => {
            const card = suspectCard(suspect);
            const voters = votesFor(suspect);
            const people = el('span', 'title-faces');
            people.append(...voters.slice(0, 5).map(face));
            const line = el('span', 'title-result');
            line.append(people, el('span', '', voters.length === 0 ? 'No votes' : `${voters.length} ${voters.length === 1 ? 'vote' : 'votes'}`));
            card.firstChild.append(line);
            return card;
        }));
        $('titleOptions').scrollTop = 0;
        if (!result.caught && result.elapsed < UNMASK_MS) for (const card of $('titleOptions').children) card.classList.add('is-next');
        later(unmaskAt(result), unmask);
        later(unmaskAt(result) + POINTS_MS, showPoints);
    }

    function unmask(isLate) {
        isOut = true;
        const who = isMe(impostor) ? 'you' : impostor.name;
        for (const card of $('titleOptions').children) {
            card.classList.remove('is-next');
            if (Number(card.dataset.id) !== result.impostorId) continue;
            card.classList.add('is-open', 'is-culprit');
            card.firstChild.append(el('span', 'title-tag', 'Impostor'));
            const list = $('titleOptions');
            list.scrollTop = Math.max(0, card.offsetTop - 6);
        }
        $('titleHeading').textContent = `It was ${who}!`;
        note(outcomeText(who), 'is-good');
        currentSketcherInfo.textContent = 'The word was';
        showTopic('', result.word);
        if (result.caught && !result.guessedIt) $('titlePanel').classList.add('has-truth'); // Confetti: see ui-fx.js
        if (isLate === true && result.elapsed > 1000) return;
        announce(`It was ${who}. ${outcomeText(who)} The word was ${result.word}.`);
        playSound(result.caught && !result.guessedIt ? 'correctGuess' : 'splat');
    }

    function outcomeText(who) {
        if (!result.caught) return who === 'you' ? 'You fooled them all and got away with it!' : `${who} got away with it!`;
        if (result.guessedIt) return `Caught, but still guessed “${result.guess}”. Points stolen!`;
        return result.guess === null ? 'Caught, and without a clue what you were drawing.' : `Caught, and the last guess was “${result.guess}”. Nope!`;
    }

    function showPoints() {
        const points = [...result.points].sort((a, b) => isMe(b) - isMe(a));
        const chips = points.map((person) => {
            const chip = el('li', 'points-chip');
            chip.append(face(person), el('span', 'points-name', isMe(person) ? 'You' : person.name), el('span', '', ` +${person.points}`));
            return chip;
        });
        $('titlePoints').replaceChildren(...(chips.length > 0 ? chips : [el('li', 'points-chip', 'No points this time')]));
        announce(points.length === 0 ? 'No points this time.' : `Points: ${points.map(p => `${isMe(p) ? 'you' : p.name} ${p.points}`).join(', ')}.`);
        revealScores();
    }

    function clearTimers() {
        timers.forEach(clearTimeout);
        timers = [];
    }

    function headline() {
        if (phase === 'unmasked') return isOut ? { info: 'The word was', text: result.word } : { info: 'The votes are in', text: 'Who was faking it?' };
        if (phase === 'lastguess') return isImpostor() ? { info: 'One last chance', text: 'Name the word!' } : { info: 'Caught!', text: 'Do they know the word?' };
        if (role === null) return { info: 'One of them is faking it', text: 'Who is it?' };
        return isImpostor() ? { info: 'You are the impostor', text: 'Act natural!' } : { info: 'Keep it to yourself! You drew', text: role.word };
    }

    const tabTitle = () => ({ accusing: 'Who is the impostor?', lastguess: 'One last guess', unmasked: 'The impostor is...' })[phase];

    function caption(outcome) {
        if (!outcome) return '';
        const { name, caught, guessedIt, hasLeft } = outcome;
        if (hasLeft) return `The impostor, ${name}, ran off`;
        if (caught === null) return `The impostor was ${name}`;
        return `The impostor, ${name}, ${!caught ? 'got away with it' : guessedIt ? 'was caught but knew the word' : 'was caught'}`;
    }

    function focus() {
        if (phase !== 'lastguess' || !isImpostor() || hasSent) return false;
        $('titleInput').focus();
        return true;
    }

    function close() {
        clearTimers();
        if (phase === null) return;
        phase = null;
        role = null;
        impostor = null;
        result = null;
        suspects = [];
        vote = null;
        hasSent = false;
        announce('');
        const panel = $('titlePanel');
        panel.classList.add('hidden');
        panel.classList.remove('is-impostor', 'has-truth', ...Object.values(PHASE_CLASSES));
        $('titleInput').value = '';
        $('titleInput').placeholder = 'Your fake title';
        $('titleInput').setAttribute('aria-label', 'Your fake title');
        setFormEnabled(true);
        $('titleOptions').replaceChildren();
        $('titlePoints').replaceChildren();
    }

    return Object.freeze({ show, setVote, setWaiting, handIn, phase: () => phase, isHidden, headline, tabTitle, caption, focus, close });
})();
