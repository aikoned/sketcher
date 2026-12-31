/*
 * telephone.js: Telephone mode. Everyone writes, draws and describes at the same time, then watches
 * the chains unfold. The writing and the show use the panel below the drawing, like bluff.js.
 * Drawing is the ordinary canvas: see showPassTask() in game.js.
 *
 *   Telephone.showTask(data)     the server's "passTask" message
 *   Telephone.refresh(data)      the same task again, after a while in another tab
 *   Telephone.accept(data)       what we handed in was taken, or we took it back
 *   Telephone.setWaiting(count)  how many are still busy
 *   Telephone.handIn()           the time is up: send what we have typed
 *   Telephone.showChain(data)    the show starts, or we came in during it ("passShow")
 *   Telephone.addEntry(data)     the next entry ("passEntry")
 *   Telephone.hideLine(data)     the host took a line away
 *   Telephone.task(), isDone()   what we are doing, or null
 *   Telephone.isShowing()
 *   Telephone.headline()         for the word box: { info, text }
 *   Telephone.focus()            go to the text field. False if there is none
 *   Telephone.close()
 */
const Telephone = (() => {
    'use strict';

    const $ = id => document.getElementById(id);
    const DRAFT_MS = 400; // How often half-written text is sent, in case we drop
    const REPLAY_MS = 3000;
    const calm = matchMedia('(prefers-reduced-motion: reduce)');

    let task = null;
    let isDone = false;
    let show = null; // Where the show is: { chain, chains, starter, shown, isChainOver, isLastChain }
    let entries = [];
    let draftTimeout = null;
    let sentText = null; // Handed in, but not confirmed yet
    let replay = 0; // Goes up with every drawing on stage, so an unfinished replay knows to stop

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

    const isMe = person => person !== null && person.id === myPlayerId;
    const announce = (text) => { $('titleStatus').textContent = text; };
    const isWriting = () => task !== null && (task.kind === 'write' || task.kind === 'describe');

    function note(text, type = '') {
        $('titleNote').textContent = text;
        $('titleNote').className = `title-note ${type}`;
    }

    function openPanel(className) {
        const panel = $('titlePanel');
        panel.classList.remove('hidden', 'is-writing', 'is-reveal');
        panel.classList.add('is-telephone', className);
        $('titleForm').classList.toggle('hidden', className !== 'is-writing');
        $('titleOptions').classList.toggle('hidden', className === 'is-writing');
        $('titlePoints').classList.add('hidden');
        $('skipRevealBtn').classList.add('hidden');
        $('nextLineBtn').classList.toggle('hidden', className === 'is-writing');
        note('');
    }

    // Working on our part
    function showTask(data) {
        task = data;
        isDone = data.isDone === true;
        stopDraft();
        sentText = null;
        show = null;
        if (!isWriting()) {
            $('titlePanel').classList.add('hidden');
            announce(data.kind === 'draw' ? `Draw this: ${data.prompt.text}` : '');
            return;
        }
        openPanel('is-writing');
        const isFirst = data.kind === 'write';
        $('titleHeading').textContent = isFirst ? 'Write something to draw' : 'What is this?';
        $('titleInput').maxLength = 80;
        $('titleInput').placeholder = isFirst ? `Like: ${data.idea}` : 'It looks like...';
        $('titleInput').setAttribute('aria-label', isFirst ? 'Something for the next player to draw' : 'What you see in the drawing');
        $('titleInput').value = data.text;
        renderDone();
        setWaiting(data.waitingFor);
        announce(isFirst ? 'Write something for the next player to draw.' : 'Describe the drawing you were given.');
    }

    function renderDone() {
        if (!isWriting()) return;
        $('titleForm').classList.toggle('is-in', isDone);
        $('sendTitleBtn').textContent = isDone ? 'Change it' : 'Done!';
        note(isDone ? 'Passed on! You can still change it until everyone is ready.'
            : task.kind === 'write' ? 'The stranger, the better. The next player has to draw it.' : 'Write what you see. The next player only gets your words.',
            isDone ? 'is-good' : '');
    }

    function refresh(data) {
        task = data;
        isDone = data.isDone === true;
        renderDone();
        setWaiting(data.waitingFor);
    }

    function accept(data) {
        isDone = data.isDone;
        // A draft would take back what was just handed in
        if (isDone) stopDraft();
        // Unless we typed on meanwhile
        if (data.text !== undefined && isWriting() && $('titleInput').value === sentText) $('titleInput').value = data.text;
        sentText = null;
        renderDone();
    }

    function setWaiting(count) {
        if (isWriting()) $('titleWaiting').textContent = count === 0 ? '' : `Waiting for ${count}`;
    }

    function stopDraft() {
        clearTimeout(draftTimeout);
        draftTimeout = null;
    }

    function send(isFinal) {
        stopDraft();
        if (isFinal) sentText = $('titleInput').value;
        if (isWriting()) socket.emit('passText', { step: task.step, text: $('titleInput').value, isFinal });
    }

    const isTyping = () => isWriting() && !isDone && sentText === null;
    const handIn = () => { if (isTyping()) send(false); };

    $('titleForm').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!isWriting()) return; // The panel is shared with bluff.js and impostor.js
        if ($('titleInput').value.trim()) send(true);
        else shake($('titleInput'));
    });
    $('titleInput').addEventListener('input', () => {
        // Once it is handed in, changes count when we press the button again
        if (isTyping() && draftTimeout === null) draftTimeout = setTimeout(send, DRAFT_MS, false);
    });

    // The show
    function showChain(data) {
        task = null;
        isDone = false;
        show = data;
        entries = data.entries;
        openPanel('is-reveal');
        $('titleWaiting').textContent = '';
        $('titleOptions').replaceChildren(...entries.map(line));
        renderShow();
        const lastDrawing = entries.findLast(entry => entry.type === 'drawing');
        stage(lastDrawing ? lastDrawing.data : '[]', true);
        scrollToEnd();
    }

    function addEntry({ entry, ...status }) {
        if (!show || status.chain !== show.chain) {
            entries = [];
            $('titleOptions').replaceChildren();
            stage('[]', true);
        }
        show = status;
        entries.push(entry);
        $('titleOptions').append(line(entry, entries.length - 1));
        renderShow();
        if (entry.type === 'drawing') stage(entry.data, calm.matches);
        scrollToEnd();
        const who = author(entry);
        announce(entry.type === 'drawing' ? `${who} drew that.` : `${who}: ${shownText(entry)}`);
        playSound(entry.type === 'drawing' ? 'reaction' : entries.length === 1 ? 'roundStart' : 'splat');
    }

    const author = entry => (entry.by === null ? 'The house' : isMe(entry.by) ? 'You' : entry.by.name);
    const shownText = entry => (entry.by && mutedPlayers.has(entry.by.id) ? '(someone you muted)' : entry.text);

    function renderShow() {
        $('titleHeading').textContent = `${show.starter === undefined ? '' : `${show.starter}'s chain`}`;
        $('titleWaiting').textContent = `${show.chain + 1} of ${show.chains}`;
        $('nextLineBtn').textContent = !show.isChainOver ? 'Next' : show.isLastChain ? 'Finish' : 'Next chain';
    }

    // One line of the chain. For a drawing it only says whose it is: the drawing itself is on the canvas
    function line(entry, index) {
        const item = el('li', `title-card pass-line is-${entry.type}`);
        const box = el('div', 'title-pick');
        if (entry.by) box.append(face(entry.by));
        if (entry.type === 'drawing') {
            const again = el('button', 'pass-again', 'See it again');
            again.type = 'button';
            again.addEventListener('click', () => stage(entry.data, calm.matches));
            box.append(el('span', 'title-words', `${author(entry)} drew this`), again);
        } else {
            const words = el('span', 'title-words', shownText(entry));
            box.append(words, el('span', 'title-by', author(entry)));
            const hide = el('button', 'title-remove host-only', '×');
            hide.type = 'button';
            hide.title = 'Hide a rude line for everyone';
            hide.setAttribute('aria-label', `Hide the line “${entry.text}” for everyone`);
            hide.addEventListener('click', () => socket.emit('hideLine', { chain: show.chain, index }));
            item.append(hide);
        }
        item.prepend(box);
        return item;
    }

    function hideLine({ chain, index, text }) {
        if (!show || chain !== show.chain || !entries[index]) return;
        entries[index].text = text;
        const item = $('titleOptions').children[index];
        item.replaceWith(line(entries[index], index));
        $('titleOptions').children[index].querySelector('.title-remove').classList.add('hidden');
        showTopic('', headline().text);
    }

    function scrollToEnd() {
        const list = $('titleOptions');
        list.scrollTop = list.scrollHeight;
    }

    // The latest line stays in view when the window turns or shrinks
    new ResizeObserver(() => { if (show) scrollToEnd(); }).observe($('titleOptions'));

    // Puts a drawing on the canvas, stroke by stroke unless atOnce
    async function stage(data, atOnce) {
        const run = ++replay;
        const actions = Gallery.unpack(data);
        if (atOnce) {
            setDrawing(actions);
            return;
        }
        setDrawing([]);
        const startedAt = performance.now();
        const length = Math.min(REPLAY_MS, 600 + actions.length * 30);
        for (let painted = 0; painted < actions.length;) {
            await new Promise(resolve => setTimeout(resolve, 33));
            if (replay !== run) return;
            const due = Math.min(actions.length, Math.ceil(actions.length * (performance.now() - startedAt) / length));
            if (due > painted) addActions(actions.slice(painted, due));
            painted = Math.max(painted, due);
        }
    }

    $('nextLineBtn').addEventListener('click', () => {
        if (show) socket.emit('showNext', { chain: show.chain, shown: show.shown });
    });

    function headline() {
        if (show) {
            const last = entries.at(-1);
            if (!last) return { info: 'Time for the show!', text: 'What became of it?' };
            return last.type === 'drawing' ? { info: `${author(last)} drew`, text: shownText(entries.at(-2)) }
                : { info: entries.length === 1 ? `${author(last)} started with` : `${author(last)} saw`, text: shownText(last) };
        }
        switch (task.kind) {
            case 'write': return { info: 'Start a chain', text: 'Write something silly!' };
            case 'describe': return { info: 'Somebody drew this for you', text: 'What do you see?' };
            case 'draw': return { info: isDone ? 'Passed on! Waiting for the others' : 'Draw this for the next player', text: task.prompt.text };
            default: return { info: 'Everyone is busy', text: 'The show starts soon!' };
        }
    }

    function focus() {
        if (!isWriting()) return false;
        $('titleInput').focus();
        return true;
    }

    function close() {
        stopDraft();
        sentText = null;
        replay++;
        if (task === null && show === null) return;
        task = null;
        show = null;
        isDone = false;
        entries = [];
        announce('');
        $('titlePanel').classList.add('hidden');
        $('titlePanel').classList.remove('is-telephone', 'is-writing', 'is-reveal');
        $('nextLineBtn').classList.add('hidden');
        $('titleInput').value = '';
        $('titleInput').maxLength = 60;
        $('titleInput').placeholder = 'Your fake title';
        $('titleInput').setAttribute('aria-label', 'Your fake title');
        $('titleForm').classList.remove('is-in');
        $('titleOptions').replaceChildren();
    }

    return Object.freeze({
        showTask, refresh, accept, setWaiting, handIn, showChain, addEntry, hideLine, headline, focus, close,
        task: () => task, isDone: () => isDone, isShowing: () => show !== null
    });
})();
