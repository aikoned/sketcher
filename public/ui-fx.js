/*
 * ui-fx.js: presentation only.
 *
 * Loaded after game.js. It watches the DOM that game.js renders and decorates
 * it: avatars, letter tiles, score pops, confetti. It never reads game state,
 * never touches sockets, and the game works the same without it.
 *
 * Loop safety: every observer goes through watch(), which discards the
 * mutation records caused by its own decoration (takeRecords) before returning.
 *
 * Public API: window.SketcherAvatars (see "Avatars").
 */
(() => {
    'use strict';

    const $ = id => document.getElementById(id);
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const MARKERS = ['#ffd02e', '#ff6b5e', '#45b9f5', '#ff8fb8', '#8fdc4a', '#ffffff'];
    const INK = '#1b1b3a';
    const SPRING = 'cubic-bezier(.34, 1.8, .5, 1)';
    const SETTLE = 'cubic-bezier(.2, 1.3, .4, 1)';

    function watch(target, options, fn) {
        if (!target) return;
        const run = () => { try { fn(target); } catch (e) { console.warn('ui-fx:', e); } };
        const observer = new MutationObserver(() => { run(); observer.takeRecords(); });
        observer.observe(target, options);
        run();
        observer.takeRecords();
    }
    const CHILDREN = { childList: true };
    const TEXT = { childList: true, characterData: true, subtree: true };
    const CLASS = { attributes: true, attributeFilter: ['class'] };

    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }
    function animate(node, frames, options) {
        if (!calm.matches && node && node.animate) return node.animate(frames, options);
    }
    const visible = node => node && !node.classList.contains('hidden');

    /* Avatars ------------------------------------------------------------
     * Twelve fixed characters. The ids are stable: safe to store or send.
     *
     *   SketcherAvatars.ids                    every id, in picker order
     *   SketcherAvatars.render(element, id)    draw one into any element; it
     *                                          fills the element's own size
     *   SketcherAvatars.renderFor(element, name, avatar)
     *                                          the same, or the name's face if
     *                                          the avatar is empty or unknown
     *   SketcherAvatars.idForName(name)        fallback for players with no pick
     *   SketcherAvatars.replace(old, avatar)   swap one wherever it is on screen
     *   SketcherAvatars.doodle                 limits and colours of doodles
     *
     * An avatar is a face id, a doodle's list of strokes, or the key of a doodle
     * in window.SketcherDoodles ("doodle:3"). To show a player's pick in the
     * lists, set data-avatar="<id or key>" on the row (li, .podium-place or
     * .chat-message) when rendering it; without it the name decides.
     * BODY is the character's main colour and can be re-tinted.
     */
    const EYES = (x1, x2, y) => `<circle cx="${x1}" cy="${y}" r="3.2" fill="INK" stroke="none"/><circle cx="${x2}" cy="${y}" r="3.2" fill="INK" stroke="none"/>`;
    const GOGGLE = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + 1.5}" cy="${y + 1}" r="${r * .42}" fill="INK" stroke="none"/>`;
    const AVATARS = {
        sunny: ['#ffd02e', '<path d="M32 3v7M32 54v7M3 32h7M54 32h7M11.500 11.500l5 5M47.500 47.500l5 5M11.500 52.500l5-5M47.500 16.500l5-5"/><circle cx="32" cy="32" r="19" fill="BODY"/>' + EYES(25, 39, 29) + '<path d="M22 36q10 13 20 0z" fill="#ff6b5e"/>'],
        cyclops: ['#8fdc4a', '<path d="M20 15L15 4M44 15L49 4"/><path d="M32 11c14 0 20 10 20 24 0 9 1 15 3 22-6-3-9 2-13 0s-6 2-10 0-6 2-10 0-7 3-13 0c2-7 3-13 3-22 0-14 6-24 20-24z" fill="BODY"/>' + GOGGLE(32, 28, 9.5) + '<path d="M22 44q10 6 20 0"/><path d="M27 46v4h4v-3" fill="#fff"/>'],
        cat: ['#ff9d4d', '<path d="M11 32L10 8l13 9q9-3 18 0l13-9-1 24q2 25-21 25T11 32z" fill="BODY"/><path d="M22 31q3-5 6 0M36 31q3-5 6 0"/><path d="M29.500 38h5L32 41z" fill="#ff8fb8"/><path d="M32 41q-3 6-7 3M32 41q3 6 7 3M4 36l9 2M5 46l9-2M60 36l-9 2M59 46l-9-2"/>'],
        ghost: ['#ffffff', '<path d="M32 5c13 0 20 10 20 23v30l-7-6-6 6-7-6-7 6-6-6-7 6V28C12 15 19 5 32 5z" fill="BODY"/><ellipse cx="25" cy="26" rx="3.500" ry="5" fill="INK" stroke="none"/><ellipse cx="40" cy="26" rx="3.500" ry="5" fill="INK" stroke="none"/><ellipse cx="32.500" cy="39" rx="4" ry="5.500" fill="#ff6b5e"/>'],
        robot: ['#9fd6ee', '<path d="M32 14V6M6 30v12M58 30v12"/><circle cx="32" cy="5" r="3" fill="#ff6b5e"/><rect x="10" y="14" width="44" height="42" rx="7" fill="BODY"/><rect x="17" y="22" width="30" height="13" rx="6" fill="INK"/><circle cx="25" cy="28.500" r="2.600" fill="#8fdc4a" stroke="none"/><circle cx="39" cy="28.500" r="2.600" fill="#8fdc4a" stroke="none"/><path d="M20 43h24v7H20zM28 43v7M36 43v7" fill="#fff"/>'],
        toast: ['#ffcf87', '<path d="M12 27C4 22 7 9 20 9h24c13 0 16 13 8 18v26q0 4-4 4H16q-4 0-4-4z" fill="BODY" stroke="INK"/><path d="M19 15h26q7 1 5 7l-1 3v24q0 2-2 2H17q-2 0-2-2V25l-1-3q-2-6 5-7z" fill="#fff" fill-opacity=".45" stroke="none"/>' + EYES(24, 40, 32) + '<path d="M27 40q5 6 10 0"/><path d="M17 39h4M43 39h4" stroke="#ff6b5e"/>'],
        frog: ['#5fcf6b', '<path d="M32 18c17 0 26 8 26 21S47 58 32 58 6 52 6 39s9-21 26-21z" fill="BODY"/><circle cx="18" cy="17" r="10" fill="BODY"/><circle cx="46" cy="17" r="10" fill="BODY"/>' + GOGGLE(18, 17, 5.5) + GOGGLE(46, 17, 5.5) + '<path d="M13 38q19 14 38 0"/><path d="M32 45h8v7q-4 5-8 0z" fill="#ff8fb8"/>'],
        pirate: ['#ffb98f', '<circle cx="32" cy="35" r="22" fill="BODY"/><path d="M8 27q24-9 48 0l4 7-4-20Q32-3 8 14L5 32z" fill="#ff6b5e"/><path d="M20 15v.1M32 11v.1M44 15v.1" stroke="#fff" stroke-width="5"/><path d="M34 25l14 14M34 30h14v8q-7 6-14-1z" fill="INK"/><circle cx="23" cy="34" r="3.200" fill="INK" stroke="none"/><path d="M23 47q9 5 17-2"/><path d="M29 48.500v3.500h4v-3.500" fill="#ffd02e"/>'],
        octopus: ['#ff8fb8', '<path d="M32 5c14 0 21 9 21 21 0 7-3 10-3 15 0 6 8 3 8 9s-11 7-14 1c-1 8-9 8-12 1-3 7-11 7-12-1-3 6-14 5-14-1s8-3 8-9c0-5-3-8-3-15C11 14 18 5 32 5z" fill="BODY"/>' + GOGGLE(24, 25, 6.5) + GOGGLE(41, 25, 6.5) + '<circle cx="32" cy="38" r="3" fill="INK"/>'],
        alien: ['#b6a2ff', '<path d="M22 12Q18 3 11 6M42 12q4-9 11-6"/><circle cx="10" cy="7" r="3" fill="#8fdc4a"/><circle cx="54" cy="7" r="3" fill="#8fdc4a"/><path d="M32 9c16 0 24 9 22 22S40 59 32 59 12 44 10 31 16 9 32 9z" fill="BODY"/><path d="M17 27q12 0 11 13-12 0-11-13zM47 27q-12 0-11 13 12 0 11-13z" fill="INK"/><path d="M27 50h10"/>'],
        cloud: ['#cfe9f7', '<path d="M17 52C4 52 3 36 13 34 10 20 26 14 32 21c7-11 24-4 20 10 11 2 10 21-4 21z" fill="BODY"/><path d="M20 32l8 4M43 32l-8 4"/>' + EYES(25, 38, 39) + '<path d="M26 47q5.500-5 11 0"/><path d="M22 57l-2 5M33 57l-2 5M44 57l-2 5" stroke="#45b9f5"/>'],
        pencil: ['#45b9f5', '<path d="M15 25L32 3l17 22v30q0 4-4 4H19q-4 0-4-4z" fill="#ffe3b8"/><path d="M26.500 10L32 3l5.500 7q-5.500 3-11 0z" fill="INK"/><path d="M15 25q4.500 5 8.500 0 4.500 5 8.500 0 4.500 5 8.500 0 4 5 8.500 0v30q0 4-4 4H19q-4 0-4-4z" fill="BODY"/>' + GOGGLE(25, 37, 5.5) + GOGGLE(39, 37, 5.5) + '<path d="M25 48q7 7 14 0"/>']
    };
    const AVATAR_IDS = Object.freeze(Object.keys(AVATARS));
    const TINTS = ['', '#ffd02e', '#ff8a7f', '#6cc8f7', '#ffa9c8', '#a4e368', '#ffb35c', '#7fe0c8'];

    function hash(text) {
        let h = 2166136261;
        for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
        h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
        return h >>> 0;
    }
    const nameHash = name => hash(String(name || '').trim().toLowerCase());
    const idForName = name => AVATAR_IDS[nameHash(name) % AVATAR_IDS.length];

    function renderAvatar(element, id, tint) {
        const known = Object.hasOwn(AVATARS, id) ? id : AVATAR_IDS[0];
        const [body, art] = AVATARS[known];
        // Built from the constants above only; names never reach the markup
        element.innerHTML = '<svg viewBox="0 0 64 64" fill="none" stroke="INK" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
            .concat(art, '</svg>').replaceAll('BODY', TINTS.includes(tint) && tint || body).replaceAll('INK', INK);
        element.classList.add('fx-face');
        element.dataset.avatarShown = known;
        return element;
    }

    // Doodles: strokes of [colour, brush, x1, y1, x2, y2, ...] on a square grid. The server
    // enforces the same limits.
    const DOODLE = Object.freeze({
        colors: Object.freeze([INK, '#ff6b5e', '#ffd02e', '#5fcf6b', '#45b9f5', '#ff8fb8', '#9a5b34', '#ffffff']),
        colorNames: Object.freeze(['Ink', 'Red', 'Yellow', 'Green', 'Blue', 'Pink', 'Brown', 'White']),
        brushes: Object.freeze([4, 9, 20]),
        grid: 128,
        maxStrokes: 40,
        maxPoints: 600
    });
    function isDoodle(strokes) {
        const below = (value, limit) => Number.isInteger(value) && value >= 0 && value < limit;
        return Array.isArray(strokes) && strokes.length > 0 && strokes.length <= DOODLE.maxStrokes &&
            strokes.every(s => Array.isArray(s) && s.length >= 4 && s.length % 2 === 0 &&
                below(s[0], DOODLE.colors.length) && below(s[1], DOODLE.brushes.length) &&
                s.slice(2).every(value => below(value, DOODLE.grid))) &&
            strokes.reduce((sum, s) => sum + (s.length - 2) / 2, 0) <= DOODLE.maxPoints;
    }
    // A smooth line through whole-number points
    function strokePath(points) {
        let d = `M${points[0]} ${points[1]}`;
        if (points.length === 2) return d + 'h.01'; // A dot
        for (let i = 2; i < points.length - 2; i += 2) {
            d += `Q${points[i]} ${points[i + 1]} ${(points[i] + points[i + 2]) / 2} ${(points[i + 1] + points[i + 3]) / 2}`;
        }
        return d + `L${points[points.length - 2]} ${points[points.length - 1]}`;
    }
    function svg(tag, attributes, ...children) {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
        node.append(...children);
        return node;
    }
    let clipCount = 0;
    function renderDoodle(element, strokes) {
        const clip = `fxClip${++clipCount}`;
        const card = { x: 4, y: 4, width: 120, height: 120, rx: 30 };
        element.replaceChildren(svg('svg', { viewBox: '0 0 128 128', fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
            svg('clipPath', { id: clip }, svg('rect', card)),
            svg('rect', { ...card, fill: '#ffffff' }),
            svg('g', { 'clip-path': `url(#${clip})` }, ...strokes.map(([color, brush, ...points]) =>
                svg('path', { d: strokePath(points), stroke: DOODLE.colors[color], 'stroke-width': DOODLE.brushes[brush] }))),
            svg('rect', { ...card, stroke: INK, 'stroke-width': 6 })));
        element.classList.add('fx-face');
        element.dataset.avatarShown = 'doodle';
        return element;
    }

    function renderFor(element, name, avatar) {
        const strokes = Array.isArray(avatar) ? avatar : window.SketcherDoodles && window.SketcherDoodles.get(avatar);
        if (isDoodle(strokes)) return renderDoodle(element, strokes);
        if (Object.hasOwn(AVATARS, avatar)) return renderAvatar(element, avatar);
        // The name also varies the colour, so two "cat" players still differ
        return renderAvatar(element, idForName(name), TINTS[(nameHash(name) >>> 9) % TINTS.length]);
    }
    window.SketcherAvatars = Object.freeze({
        ids: AVATAR_IDS,
        render: (element, avatar) => renderFor(element, '', avatar),
        renderFor,
        idForName,
        replace(previous, avatar) {
            for (const row of document.querySelectorAll('[data-avatar]')) {
                if (row.dataset.avatar !== previous) continue;
                row.dataset.avatar = avatar;
                const shown = row.querySelector('.fx-face');
                if (shown) pop(renderFor(shown, '', avatar));
            }
        },
        doodle: DOODLE,
        isDoodle
    });
    function face(name, chosen) {
        const node = el('span');
        node.setAttribute('aria-hidden', 'true');
        return renderFor(node, name, chosen);
    }

    // The name the lobby knows us by, which nobody else has: a second Ann is called "Ann 2"
    const myName = () => (currentPlayers.find(player => player.id === myPlayerId) || { name: null }).name;

    /* Player lists ------------------------------------------------------- */
    const pop = node => animate(node, [
        { transform: 'scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }
    ], { duration: 380, easing: SPRING });

    let lobbyNames = new Set();
    watch($('playersListItems'), CHILDREN, list => {
        const names = new Set();
        for (const li of list.children) {
            const nameEl = li.querySelector('.player-name');
            if (!nameEl) continue;
            const name = nameEl.textContent;
            names.add(name);
            if (li.querySelector('.fx-face')) continue;
            li.prepend(face(name, li.dataset.avatar));
            if (name === myName() && !li.querySelector('.badge-you')) nameEl.after(el('span', 'badge-you', 'You'));
            const kick = li.querySelector('.kick-btn');
            if (kick) kick.setAttribute('aria-label', `Kick ${name}`);
            if (!lobbyNames.has(name)) pop(li);
        }
        lobbyNames = names;
    });

    // "Ann: 120 pts" becomes name + score spans with the same text content
    function splitScore(nameEl) {
        const match = /^(.*)(: )(-?\d+) pts$/s.exec(nameEl.textContent);
        if (!match) return null;
        nameEl.replaceChildren(el('span', 'p-name', match[1]), el('span', 'p-sep', match[2]), el('span', 'p-score', `${match[3]} pts`));
        nameEl.title = match[1];
        return match[1];
    }

    const scoreList = $('playersScoresList');
    const sketcherInfo = $('currentSketcherInfo');
    let seen = new Map(); // name -> { score, top, left }
    watch(scoreList, CHILDREN, list => {
        const next = new Map();
        for (const li of list.children) {
            const nameEl = li.querySelector('.player-name');
            if (!nameEl || li.dataset.fxName !== undefined) continue;
            const name = splitScore(nameEl);
            if (name === null) continue;
            li.dataset.fxName = name;
            li.prepend(face(name, li.dataset.avatar));
            li.classList.toggle('is-you', name === myName());
        }
        for (const li of list.children) {
            const name = li.dataset.fxName;
            if (name === undefined) continue;
            const score = parseInt(li.querySelector('.p-score').textContent, 10);
            const before = seen.get(name);
            const top = li.offsetTop, left = li.offsetLeft;
            next.set(name, { score, top, left });
            if (!before) { pop(li); continue; }
            // slide to the new rank
            const dx = before.left - left, dy = before.top - top;
            if (dx || dy) animate(li, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 420, easing: SETTLE });
            if (score > before.score) {
                const badge = el('span', 'score-pop', `+${score - before.score}`);
                badge.setAttribute('aria-hidden', 'true');
                li.append(badge);
                animate(badge, [
                    { transform: 'scale(0) rotate(-20deg)' }, { transform: 'scale(1.1) rotate(4deg)', offset: .2 },
                    { transform: 'none', opacity: 1, offset: .8 }, { transform: 'translateY(-10px)', opacity: 0 }
                ], { duration: 1500, easing: 'ease-out' });
                setTimeout(() => badge.remove(), 1450);
                animate(li.querySelector('.fx-face'), [
                    { transform: 'none' }, { transform: 'translateY(-14px) rotate(-12deg)' }, { transform: 'scale(1.15, .85)' }, { transform: 'none' }
                ], { duration: 450 });
            }
        }
        seen = next;
    });

    /* HUD ---------------------------------------------------------------- */
    // One tile per letter. Stands aside if game.js already renders .letter-tile.
    const topicInfo = $('topicInfo');
    let lastHint = '';
    watch(topicInfo, TEXT, () => {
        const hint = topicInfo.querySelector('.word-hint');
        if (!hint) {
            // We got it: the blanks turn into the word
            const solved = lastHint && topicInfo.querySelector('.word-revealed strong');
            lastHint = '';
            if (solved) flipIn(solved);
            return;
        }
        if (hint.querySelector('.letter-tile')) return;
        const chars = [...hint.textContent];
        const previous = [...lastHint];
        const continuing = previous.length === chars.length;
        hint.setAttribute('role', 'img');
        // Word lengths as in a crossword: "(3 5)", or "(6-3)" for a hyphenated word
        const lengths = hint.textContent.trim().split(/\s+/)
            .map(word => word.replace(/[^\p{P}]|_/gu, 'x').replace(/x+/g, run => run.length).replace(/[^\d-]/g, '')).join(' ');
        hint.setAttribute('aria-label', `Word (${lengths} letters): ` + chars.map(c => c === '_' ? 'blank' : c === ' ' ? ',' : c).join(' '));
        hint.classList.toggle('long', chars.length > 18);
        const count = el('span', 'letter-count', `(${lengths})`);
        const words = [el('span', 'letter-word')]; // Long topics wrap between words
        chars.forEach((ch, i) => {
            if (ch === ' ') {
                words.push(el('span', 'letter-gap', ch), el('span', 'letter-word'));
                return;
            }
            const tile = el('span', 'letter-tile', ch);
            if (ch !== '_') tile.classList.add('revealed');
            if (ch !== '_' && !/[\p{L}\p{N}]/u.test(ch)) tile.classList.add('punct');
            if (!continuing) {
                animate(tile, [{ transform: 'translateY(14px) scale(.4)', opacity: 0 }, { transform: 'none', opacity: 1 }],
                    { duration: 300, delay: Math.min(i, 14) * 15, easing: SPRING, fill: 'backwards' });
            } else if (previous[i] === '_' && ch !== '_') {
                animate(tile, [{ transform: 'rotateX(90deg) scale(1.6)' }, { transform: 'scale(1.5)', offset: .4 }, { transform: 'none' }],
                    { duration: 500, easing: SPRING });
            }
            words[words.length - 1].append(tile);
        });
        hint.replaceChildren(...words, count);
        lastHint = chars.join('');
    });

    // Clock ring: full at the time it started with, or the largest seen since
    const timer = $('timerDisplay');
    let fullTime = 0;
    let started = ''; // The start that fullTime belongs to
    watch(timer, TEXT, () => {
        const clock = timer.closest('.clock');
        const match = /(\d+):(\d+)/.exec(timer.textContent);
        if (!match || timer.dataset.full !== started) fullTime = 0;
        started = timer.dataset.full;
        const seconds = match ? match[1] * 60 + Number(match[2]) : 0;
        fullTime = Math.max(fullTime, seconds, match ? Math.ceil(Number(timer.dataset.full)) || 0 : 0);
        if (clock) clock.style.setProperty('--p', fullTime ? seconds / fullTime : 1);
    });

    // Something to look at while the drawer is choosing
    const note = $('fxCanvasNote');
    watch(sketcherInfo, TEXT, () => {
        const text = sketcherInfo.textContent;
        const waiting = / (?:is|are) choosing a word\.\.\.$/.test(text);
        if (note) {
            note.classList.toggle('show', waiting);
            if (waiting) {
                const faces = el('span', 'note-faces');
                faces.append(...JSON.parse(sketcherInfo.dataset.artists || '[]').map(({ name, avatar }) => face(name, avatar)));
                note.replaceChildren(faces, el('span', '', text));
            }
        }
    });

    /* Tools -------------------------------------------------------------- */
    const TOOL_IDS = ['penBtn', 'eraserBtn', 'fillBtn', 'eyedropperBtn', 'gridToggleBtn'];
    const shapeSelect = $('shapeSelect');
    const shapeTool = $('fxShapeTool');
    const shapeIcon = $('fxShapeIcon');
    function syncTools() {
        for (const id of TOOL_IDS) {
            const btn = $(id);
            if (btn) btn.setAttribute('aria-pressed', btn.classList.contains('active-tool'));
        }
        if (!shapeSelect || !shapeTool || !shapeIcon) return;
        shapeTool.classList.toggle('active-tool', shapeSelect.value !== 'none');
        if ($('i-shape-' + shapeSelect.value)) shapeIcon.setAttribute('href', '#i-shape-' + shapeSelect.value);
    }
    for (const id of TOOL_IDS) watch($(id), CLASS, syncTools);
    if (shapeSelect) shapeSelect.addEventListener('change', syncTools);

    for (const btn of document.querySelectorAll('.toggle-btn, .speed-btn')) {
        watch(btn, CLASS, () => btn.setAttribute('aria-pressed', btn.classList.contains('active')));
    }

    const soundBtn = $('soundToggleBtn');
    watch(soundBtn, TEXT, () => {
        const muted = soundBtn.textContent.includes('🔇');
        soundBtn.parentElement.classList.toggle('is-muted', muted);
        soundBtn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute sound');
    });

    // − and + on number settings: same as typing a value and leaving the field
    document.addEventListener('click', event => {
        const btn = event.target.closest('.step-btn');
        const input = btn && $(btn.dataset.stepFor);
        if (!input || input.disabled) return;
        const value = (parseInt(input.value, 10) || 0) + Number(btn.dataset.step);
        input.value = Math.min(Number(input.max), Math.max(Number(input.min), value));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        animate(input, [{ transform: 'scale(1.12, .9)' }, { transform: 'none' }], { duration: 250, easing: SPRING });
    });

    /* Topic cards: keyboard access ---------------------------------------- */
    watch($('topicChoices'), CHILDREN, list => {
        for (const card of list.children) {
            if (card.tagName === 'BUTTON') continue;
            if (list.classList.contains('is-view-only')) continue; // A partner's pick
            card.setAttribute('role', 'button');
            card.tabIndex = 0;
        }
    });
    document.addEventListener('keydown', event => {
        const card = event.target;
        if ((event.key === 'Enter' || event.key === ' ') && card.matches && card.matches('.topic-choice:not(button)')) {
            event.preventDefault();
            card.click();
        }
    });

    /* Confetti ----------------------------------------------------------- */
    let confettiCanvas = null, bits = [], confettiFrame = 0, confettiLast = 0;
    function confettiStep(now) {
        const dt = Math.min(2.5, Math.max(0, now - confettiLast) / 16.7);
        confettiLast = now;
        const c = confettiCanvas.getContext('2d');
        c.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
        c.lineWidth = 2;
        c.strokeStyle = INK;
        for (const b of bits) {
            b.vx *= Math.pow(.97, dt);
            b.vy = b.vy * Math.pow(.97, dt) + .42 * dt;
            b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.vr * dt; b.life -= .013 * dt;
            c.save();
            c.globalAlpha = Math.max(0, Math.min(1, b.life * 4));
            c.translate(b.x, b.y);
            c.rotate(b.r);
            c.fillStyle = b.color;
            c.beginPath();
            if (b.round) c.arc(0, 0, b.size / 2, 0, 7); else c.rect(-b.size / 2, -b.size / 3, b.size, b.size / 1.5);
            c.fill();
            c.stroke();
            c.restore();
        }
        bits = bits.filter(b => b.life > 0 && b.y < innerHeight + 30);
        confettiFrame = bits.length ? requestAnimationFrame(confettiStep) : 0;
        if (!bits.length) c.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
    function burstAt(node, count, power, at) {
        const box = at || (node && node.getBoundingClientRect());
        if (calm.matches || !box || !box.width) return;
        if (!confettiCanvas) {
            confettiCanvas = el('canvas');
            confettiCanvas.id = 'fxConfetti';
            confettiCanvas.setAttribute('aria-hidden', 'true');
            document.body.append(confettiCanvas);
        }
        if (!bits.length) { confettiCanvas.width = innerWidth; confettiCanvas.height = innerHeight; }
        for (let i = 0; i < count; i++) {
            const angle = -Math.PI / 2 + (Math.random() - .5) * 2.4;
            const speed = power * (.4 + Math.random() * .6);
            bits.push({
                x: box.left + box.width / 2, y: box.top + box.height / 2,
                vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
                r: Math.random() * 6, vr: (Math.random() - .5) * .4, size: 6 + Math.random() * 7,
                color: MARKERS[i % MARKERS.length], round: Math.random() < .35, life: 1
            });
        }
        if (!confettiFrame) { confettiLast = performance.now(); confettiFrame = requestAnimationFrame(confettiStep); }
    }

    // Big burst from the word when you get it; a small one on the row of anyone else
    let lastWin = null;
    watch($('chatMessages'), CHILDREN, log => {
        for (const message of log.querySelectorAll('.chat-message[data-player-name]')) {
            if (!message.querySelector('.fx-face')) message.prepend(face(message.dataset.playerName, message.dataset.avatar));
        }
        const wins = log.querySelectorAll('.chat-message.correct-guess');
        const win = wins[wins.length - 1] || null;
        if (win && win !== lastWin) {
            const match = /^\S+ (.*) guessed the word/s.exec(win.textContent);
            const name = match && match[1];
            requestAnimationFrame(() => { // rows are re-rendered just after the message is added
                if (name && name === myName()) burstAt($('wordBar'), 70, 17);
                else for (const li of scoreList.children) {
                    if (li.dataset.fxName !== name) continue;
                    // where the row will settle, not where its slide starts
                    const box = scoreList.getBoundingClientRect();
                    burstAt(li, 14, visible($('drawingTools')) ? 5 : 8, {
                        left: box.left + li.offsetLeft - scoreList.scrollLeft, top: box.top + li.offsetTop - scoreList.scrollTop,
                        width: li.offsetWidth, height: li.offsetHeight
                    });
                }
            });
        }
        lastWin = win;
    });

    // The real title comes out (Bluff), or the impostor was caught
    let truthShown = false;
    watch($('titlePanel'), CLASS, panel => {
        const isOut = panel.classList.contains('has-truth');
        if (isOut && !truthShown) burstAt(panel.querySelector('.is-real, .is-culprit'), 80, 18);
        truthShown = isOut;
    });

    /* Round end and podium ------------------------------------------------ */
    // The word comes in letter by letter. It is plain text again afterwards.
    function flipIn(node) {
        const text = node.textContent;
        if (calm.matches || !text || text.length > 60) return;
        let count = 0;
        node.replaceChildren(...text.split(/( )/).map((word) => {
            if (word === ' ') return word;
            const span = el('span', 'flip-word');
            span.append(...[...word].map((letter) => {
                const tile = el('span', 'flip-letter', letter);
                animate(tile, [{ transform: 'translateY(-.7em) rotateX(90deg) scale(1.4)', opacity: 0 }, { transform: 'translateY(.08em) scale(1.1, .85)', opacity: 1, offset: .6 }, { transform: 'none' }],
                    { duration: 420, delay: 120 + Math.min(count++, 24) * 45, easing: 'ease-out', fill: 'backwards' });
                return tile;
            }));
            return span;
        }));
        const shown = node.firstChild;
        setTimeout(() => { if (node.firstChild === shown) node.textContent = text; }, 700 + Math.min(count, 24) * 45);
    }
    let endShown = false;
    watch($('roundEndScreen'), CLASS, (screen) => {
        if (visible(screen) && !endShown) flipIn($('revealedTopic'));
        endShown = visible(screen);
    });
    for (const id of ['finalScoresList', 'gameEndRest']) watch($(id), CHILDREN, list => {
        [...list.children].forEach((li, i) => {
            if (li.querySelector('.fx-face')) return;
            const match = /^(\d+)(\. )(.*)(: )(-?\d+ pts)$/s.exec(li.textContent);
            if (!match) return;
            const rank = el('span', 'f-rank', match[1]);
            const name = el('span', 'f-name', match[3]);
            rank.append(el('i', '', match[2]));
            name.append(el('i', '', match[4]));
            li.replaceChildren(rank, face(match[3], li.dataset.avatar), name, el('span', 'f-score', match[5]));
            if (li.dataset.gained) {
                const gain = el('span', 'f-gain', `+${li.dataset.gained}`);
                name.after(gain);
                animate(gain, [{ transform: 'scale(0) rotate(-25deg)' }, { transform: 'none' }], { duration: 450, delay: 550 + Math.min(i, 6) * 90, easing: SPRING, fill: 'backwards' });
            }
            animate(li, [{ transform: 'translateX(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
                { duration: 350, delay: 150 + Math.min(i, 6) * 50, easing: SETTLE, fill: 'backwards' });
        });
    });
    for (const id of ['podiumFirst', 'podiumSecond', 'podiumThird']) {
        watch($(id), CHILDREN, place => {
            const name = place.querySelector('.podium-name');
            if (name && !place.querySelector('.fx-face')) place.prepend(face(name.textContent, place.dataset.avatar));
        });
    }
    let podiumShown = false;
    watch($('gameEndScreen'), CLASS, screen => {
        if (visible(screen) && !podiumShown) {
            setTimeout(() => { if (visible(screen)) burstAt($('podiumFirst'), 90, 19); }, 1400);
        }
        podiumShown = visible(screen);
    });

    /* Toasts -------------------------------------------------------------- */
    watch($('gameMessages'), CHILDREN, box => {
        for (const message of box.children) {
            if (message.dataset.fxToast) continue;
            message.dataset.fxToast = '1';
            setTimeout(() => message.classList.add('leaving'), 3200);
            setTimeout(() => message.remove(), 3500);
        }
        while (box.children.length > 3) box.firstElementChild.remove();
    });

    /* Doodling on the desk (any screen except the game itself) ------------- */
    const desk = el('canvas');
    desk.id = 'fxDesk';
    desk.setAttribute('aria-hidden', 'true');
    document.body.prepend(desk);
    const deskCtx = desk.getContext('2d');
    const HOLD = 4000, FADE = 900;
    const NOT_DESK = '.panel, .ticket, .name-badge, .join-ticket, .topic-choice, .btn, button, input, label, dialog, #gameScreen, .global-settings, .connection-overlay';
    let strokes = [], current = null, deskFrame = 0, deskColor = 0;
    function sizeDesk() {
        const scale = devicePixelRatio || 1;
        desk.width = innerWidth * scale;
        desk.height = innerHeight * scale;
        deskCtx.scale(scale, scale);
    }
    // Curves from halfway one step to halfway the next, so a fast pointer leaves no corners
    function traceDesk(points) {
        deskCtx.beginPath();
        deskCtx.moveTo(...points[0]);
        for (let i = 1; i < points.length - 1; i++) {
            const [[x, y], [nextX, nextY]] = [points[i], points[i + 1]];
            deskCtx.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
        }
        deskCtx.lineTo(...points[points.length - 1]);
    }
    function paintDesk(now) {
        deskCtx.globalAlpha = 1;
        deskCtx.clearRect(0, 0, innerWidth, innerHeight);
        deskCtx.lineCap = deskCtx.lineJoin = 'round';
        strokes = strokes.filter(s => s === current || now - s.end < HOLD + FADE);
        for (const s of strokes) {
            deskCtx.globalAlpha = s === current ? 1 : Math.min(1, (HOLD + FADE - (now - s.end)) / FADE);
            for (const [width, color] of [[13, INK], [7, s.color]]) {
                deskCtx.lineWidth = width;
                deskCtx.strokeStyle = color;
                traceDesk(s.points);
                deskCtx.stroke();
            }
        }
        deskFrame = strokes.length ? requestAnimationFrame(paintDesk) : 0;
    }
    addEventListener('resize', sizeDesk);
    sizeDesk();
    document.addEventListener('pointerdown', event => {
        if (event.button !== 0 || !event.target.closest || event.target.closest(NOT_DESK)) return;
        current = { points: [[event.clientX, event.clientY]], color: MARKERS[deskColor++ % MARKERS.length], end: 0 };
        strokes.push(current);
        document.body.classList.add('is-doodling'); // Nothing it passes gets selected
        if (!deskFrame) deskFrame = requestAnimationFrame(paintDesk);
    });
    document.addEventListener('pointermove', event => { if (current) current.points.push([event.clientX, event.clientY]); });
    const endStroke = () => { if (current) { current.end = performance.now(); current = null; document.body.classList.remove('is-doodling'); } };
    addEventListener('pointerup', endStroke);
    addEventListener('pointercancel', endStroke);
})();
