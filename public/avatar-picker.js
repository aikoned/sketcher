/*
 * avatar-picker.js: choosing a face on the welcome screen, or doodling one.
 *
 * Loaded last. The choice lives in myAvatar (game.js), which is saved with the
 * other settings and sent when joining. Players who never open the picker get
 * the face that goes with their name.
 */
(() => {
    'use strict';

    const $ = id => document.getElementById(id);
    const { ids, renderFor, doodle: DOODLE, isDoodle } = window.SketcherAvatars;
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const SPRING = 'cubic-bezier(.34, 1.8, .5, 1)';

    const welcomeFace = $('fxWelcomeFace');
    const dialog = $('avatarDialog');

    // Whatever was saved in the browser may be out of date or damaged
    if (!ids.includes(myAvatar) && !isDoodle(myAvatar)) myAvatar = null;

    /* The face on the welcome screen --------------------------------------- */
    function showWelcomeFace(hop = true) {
        renderFor(welcomeFace, playerNameInput.value, myAvatar);
        if (hop && !calm.matches) {
            welcomeFace.animate([{ transform: 'scale(1.12, .84) translateY(6px)' }, { transform: 'none' }], { duration: 320, easing: SPRING });
        }
    }

    function choose(avatar) {
        myAvatar = avatar;
        savePersistentSettings();
        showWelcomeFace();
        markFace();
    }

    function shuffleFace() {
        const others = ids.filter(id => id !== welcomeFace.dataset.avatarShown);
        choose(others[Math.floor(Math.random() * others.length)]);
    }

    playerNameInput.addEventListener('input', () => showWelcomeFace());
    $('avatarShuffleBtn').addEventListener('click', shuffleFace);
    $('faceShuffleBtn').addEventListener('click', shuffleFace);
    // The host may have replaced our doodle since we were last here
    new MutationObserver(() => showWelcomeFace(false)).observe(welcomeScreen, { attributes: true, attributeFilter: ['class'] });

    /* The twelve faces ------------------------------------------------------ */
    const faceButtons = ids.map(id => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'face-btn';
        btn.dataset.face = id;
        btn.title = id[0].toUpperCase() + id.slice(1);
        btn.setAttribute('aria-label', btn.title);
        const picture = document.createElement('span');
        renderFor(picture, '', id);
        btn.append(picture);
        btn.addEventListener('click', () => choose(id));
        return btn;
    });
    $('faceGrid').append(...faceButtons);

    function markFace() {
        for (const btn of faceButtons) btn.setAttribute('aria-pressed', btn.dataset.face === myAvatar);
        $('openDoodleBtn').lastElementChild.textContent = strokes.length ? 'Your doodle' : 'Draw your own';
    }

    /* The doodle pad -------------------------------------------------------- */
    const pad = $('doodlePad');
    let strokes = loadDoodle(); // [colour, brush, x1, y1, x2, y2, ...]
    let undoSteps = []; // Earlier versions of strokes
    let color = 0;
    let brush = 1;
    let pointer = null; // Id of the pointer that is drawing

    // The last doodle is kept even while an ordinary face is in use
    function loadDoodle() {
        if (isDoodle(myAvatar)) return myAvatar;
        try {
            const saved = JSON.parse(localStorage.getItem('sketcher_doodle'));
            if (isDoodle(saved)) return saved;
        } catch (e) { /* Unreadable: start with a blank card */ }
        return [];
    }

    const pointCount = () => strokes.reduce((sum, stroke) => sum + (stroke.length - 2) / 2, 0);
    const isFull = () => strokes.length >= DOODLE.maxStrokes || pointCount() >= DOODLE.maxPoints;

    function showPad() {
        // A blank card is not a doodle, so it is drawn as one white dot
        window.SketcherAvatars.render(pad, strokes.length ? strokes : [[DOODLE.colors.length - 1, 0, 64, 64]]);
        const note = isFull() ? 'Out of ink! Undo or clear to make room.' : strokes.length ? '' : 'Draw your face here';
        if ($('doodleNote').textContent !== note) $('doodleNote').textContent = note;
        $('useDoodleBtn').disabled = strokes.length === 0;
        $('doodleClearBtn').disabled = strokes.length === 0;
        $('doodleUndoBtn').disabled = undoSteps.length === 0;
    }

    function padPoint(event) {
        const box = pad.getBoundingClientRect();
        const tidy = share => Math.min(Math.max(Math.round(share * DOODLE.grid), 0), DOODLE.grid - 1);
        return [tidy((event.clientX - box.left) / box.width), tidy((event.clientY - box.top) / box.height)];
    }

    pad.addEventListener('pointerdown', event => {
        if (pointer !== null || !event.isPrimary || event.button !== 0 || isFull()) return;
        pointer = event.pointerId;
        pad.setPointerCapture(pointer);
        undoSteps.push(strokes);
        strokes = [...strokes, [color, brush, ...padPoint(event)]];
        showPad();
    });
    pad.addEventListener('pointermove', event => {
        if (event.pointerId !== pointer || pointCount() >= DOODLE.maxPoints) return;
        const stroke = strokes[strokes.length - 1];
        const [x, y] = padPoint(event);
        // Nearby points add bytes, not detail
        if (Math.hypot(x - stroke[stroke.length - 2], y - stroke[stroke.length - 1]) < 3) return;
        stroke.push(x, y);
        showPad();
    });
    const lift = event => { if (event.pointerId === pointer) pointer = null; };
    pad.addEventListener('pointerup', lift);
    pad.addEventListener('pointercancel', lift);

    function undoDoodle() {
        if (pointer !== null || undoSteps.length === 0) return;
        strokes = undoSteps.pop();
        showPad();
    }
    $('doodleUndoBtn').addEventListener('click', undoDoodle);
    $('doodleClearBtn').addEventListener('click', () => {
        if (pointer !== null) return; // In the middle of a stroke
        undoSteps.push(strokes);
        strokes = [];
        showPad();
    });
    dialog.addEventListener('keydown', event => {
        if (event.key.toLowerCase() !== 'z' || !(event.ctrlKey || event.metaKey) || $('doodlePicker').classList.contains('hidden')) return;
        event.preventDefault();
        undoDoodle();
    });

    // A row of buttons of which one is on
    function choices(container, labels, className, decorate, current, onPick) {
        const buttons = labels.map((label, i) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = className;
            btn.title = label;
            btn.setAttribute('aria-label', label);
            decorate(btn, i);
            btn.addEventListener('click', () => { onPick(i); mark(i); });
            return btn;
        });
        const mark = picked => buttons.forEach((btn, i) => btn.setAttribute('aria-pressed', i === picked));
        mark(current);
        container.append(...buttons);
    }
    choices($('doodleColors'), DOODLE.colorNames, 'color-btn', (btn, i) => { btn.style.backgroundColor = DOODLE.colors[i]; }, color, i => { color = i; });
    choices($('doodleBrushes'), ['Thin', 'Medium', 'Thick'], 'tool-btn', (btn, i) => {
        const dot = document.createElement('span');
        dot.style.width = dot.style.height = `${[6, 12, 22][i]}px`;
        btn.append(dot);
    }, brush, i => { brush = i; });

    /* The dialog ------------------------------------------------------------ */
    function showPart(doodling) {
        $('facePicker').classList.toggle('hidden', doodling);
        $('doodlePicker').classList.toggle('hidden', !doodling);
        $('avatarTitle').textContent = doodling ? 'Doodle your face' : 'Pick your face';
        if (doodling) showPad();
        else markFace();
    }

    $('avatarBtn').addEventListener('click', () => {
        showPart(false);
        dialog.showModal();
        (faceButtons.find(btn => btn.dataset.face === welcomeFace.dataset.avatarShown) || $('openDoodleBtn')).focus();
    });
    $('openDoodleBtn').addEventListener('click', () => {
        showPart(true);
        $('doodleColors').querySelector('[aria-pressed="true"]').focus();
    });
    $('doodleBackBtn').addEventListener('click', () => {
        showPart(false);
        $('openDoodleBtn').focus();
    });
    $('avatarDoneBtn').addEventListener('click', () => dialog.close());
    $('useDoodleBtn').addEventListener('click', () => {
        try {
            localStorage.setItem('sketcher_doodle', JSON.stringify(strokes));
        } catch (e) { /* Still used, just not remembered */ }
        choose(strokes.map(stroke => [...stroke]));
        dialog.close();
    });

    showWelcomeFace(false);
    markFace();
})();
