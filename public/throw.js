/*
 * throw.js: things that fly at the drawing, splat and slide off.
 *
 * They live in #throwLayer, above the canvas. It takes no pointer events and
 * is not part of the drawing, so replays and clips never include it.
 *
 *   ThrowLayer.show(item, x, y)          x and y in canvas units (800 x 600)
 *   ThrowLayer.clear()
 *   ThrowLayer.drawItem(element, item)   the item's picture, for its button
 *   ThrowLayer.cursor(item)              a CSS cursor of the item
 */
const ThrowLayer = (() => {
    'use strict';

    const layer = document.getElementById('throwLayer');
    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    const MAX_SHOWN = 6; // The oldest makes room
    const FLIGHT_MS = 380;
    const REST_MS = 900;
    const SLIDE_MS = 1100;
    const INK = '#1b1b3a';
    const PAPER = ['#ffd02e', '#ff6b5e', '#45b9f5', '#ff8fb8', '#8fdc4a'];

    const picture = art => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="40" height="40" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${art}</svg>`;
    const bit = (x, y, turn, color) => `<rect x="${x - 4}" y="${y - 2.5}" width="8" height="5" fill="${color}" stroke-width="1.5" transform="rotate(${turn} ${x} ${y})"/>`;

    // What is thrown, and what it leaves behind
    const ITEMS = {
        tomato: {
            whole: picture('<path d="M32 17c16-5 26 4 26 17S47 58 32 58 6 47 6 34s10-22 26-17z" fill="#ff6b5e"/><path d="M32 18c-4-6-9-7-14-6 3 5 7 8 14 6zM32 18c4-6 9-7 14-6-3 5-7 8-14 6zM32 17c0-5 1-8 4-11" fill="#8fdc4a"/><path d="M15 32q2-6 7-8" stroke="#fff"/>'),
            splat: picture('<g stroke="#c9382b" stroke-width="2"><path d="M31 9c5-1 6 7 11 6s8-8 12-4-3 9-1 14 9 4 9 9-8 3-11 7 1 6 0 12-6 5-7 0-3-7-6-6-2 12-6 12-3-9-7-11-8 6-12 3 2-8 0-12-9-3-9-8 8-4 10-8-4-9 0-12 8 5 12 4 2-6 5-6z" fill="#ff6b5e"/><circle cx="7" cy="14" r="3" fill="#ff6b5e"/><circle cx="58" cy="53" r="2.500" fill="#ff6b5e"/></g><path d="M25 26l2 3M38 24l-2 3M31 36v3M42 34l-3 1M21 37l3-1" stroke="#ffe08a"/>')
        },
        rose: {
            whole: picture('<path d="M32 34q3 14-2 27M32 48q9-9 16-5-5 9-16 5z" fill="#5fcf6b"/><path d="M32 4c9 0 17 6 17 15S42 36 32 36 15 28 15 19 23 4 32 4z" fill="#ff5b7f"/><path d="M15 18q8 12 17 5 9 7 17-5M32 23q-8-6-2-11 8-2 8 4"/>'),
            splat: picture('<g stroke="#b32a4e" stroke-width="2" fill="#ff8fb8"><path d="M32 32c-9-3-12-13-5-19 8 2 10 11 5 19zM32 32c3-9 13-12 19-5-2 8-11 10-19 5zM32 32c9 3 12 13 5 19-8-2-10-11-5-19zM32 32c-3 9-13 12-19 5 2-8 11-10 19-5z"/><path d="M8 11q6-3 7 3-5 3-7-3zM52 47q6-3 7 3-5 3-7-3zM50 12q2-6 7-3-1 6-7 3z"/></g><circle cx="32" cy="32" r="6" fill="#ff5b7f" stroke="#b32a4e" stroke-width="2"/>')
        },
        confetti: {
            whole: picture(`<path d="M8 58l12-33 21 21z" fill="#ffd02e"/><path d="M14 42l10 10M20 25q12 6 21 21" /><path d="M36 26q-3-9 4-12M42 32q8-6 14 0" />${bit(30, 12, 30, PAPER[1])}${bit(50, 16, -40, PAPER[2])}${bit(54, 44, 20, PAPER[4])}`),
            splat: picture([[32, 30], [18, 18], [46, 17], [12, 36], [52, 36], [24, 46], [42, 48], [32, 10], [6, 22], [58, 24], [33, 58], [14, 54], [54, 54]]
                .map(([x, y], i) => bit(x, y, i * 47, PAPER[i % PAPER.length])).join(''))
        }
    };

    function drawItem(element, item) {
        element.innerHTML = ITEMS[item].whole; // Only the constants above
    }

    function cursor(item) {
        return `url("data:image/svg+xml,${encodeURIComponent(ITEMS[item].whole)}") 20 20, pointer`;
    }

    function add(html, className, x, y) {
        const node = document.createElement('div');
        node.className = `thrown ${className}`;
        node.style.left = `${x / 8}%`;
        node.style.top = `${y / 6}%`;
        node.innerHTML = html;
        layer.append(node);
        return node;
    }

    function show(item, x, y) {
        if (!Object.hasOwn(ITEMS, item)) return;
        const { whole, splat } = ITEMS[item];
        const turn = Math.random() * 60 - 30;
        const still = `rotate(${turn}deg)`;
        while (layer.children.length >= MAX_SHOWN) layer.firstElementChild.remove();

        if (calm.matches) {
            const mark = add(splat, 'splat', x, y);
            mark.style.transform = still;
            mark.animate([{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 2200 })
                .onfinish = () => mark.remove();
            return;
        }

        // Comes up from the thrower's side, big and close, then shrinks as it reaches the sheet
        const flying = add(whole, 'flying', x, y);
        const fromX = (Math.random() - .5) * layer.clientWidth * .6;
        const fromY = layer.clientHeight * (1.15 - y / 600);
        flying.animate([
            { transform: `translate(${fromX}px, ${fromY}px) scale(2.2) rotate(0)`, easing: 'cubic-bezier(.2, .7, .5, 1)' },
            { transform: `translate(${fromX * .3}px, ${fromY * .15 - layer.clientHeight * .12}px) scale(1.3) rotate(260deg)`, offset: .65, easing: 'ease-in' },
            { transform: 'scale(.8) rotate(400deg)' }
        ], { duration: FLIGHT_MS, fill: 'forwards' }).onfinish = () => {
            if (!flying.isConnected) return; // Cleared, or made room for another
            flying.remove();
            const mark = add(splat, 'splat', x, y);
            const drop = layer.clientHeight * .22;
            const total = 300 + REST_MS + SLIDE_MS;
            mark.animate([
                { transform: `scale(.3) ${still}`, easing: 'cubic-bezier(.34, 1.8, .5, 1)' },
                { transform: `scale(1) ${still}`, offset: 300 / total },
                { transform: `scale(1) ${still}`, opacity: 1, offset: (300 + REST_MS) / total, easing: 'ease-in' },
                { transform: `translateY(${drop}px) scale(.94, 1.15) ${still}`, opacity: 0 }
            ], { duration: total, fill: 'forwards' }).onfinish = () => mark.remove();
        };
    }

    return Object.freeze({ show, clear: () => layer.replaceChildren(), drawItem, cursor });
})();
