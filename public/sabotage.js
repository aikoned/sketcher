/*
 * sabotage.js: the card a correct guess earns, and what it does to the screen.
 *
 * Only looks: the canvas is shaken or blurred with CSS, and pointers are measured against its
 * wrapper (getCanvasCoordinates in game.js), which never moves. The colour itself is swapped by
 * game.js.
 *
 *   Sabotage.setCard({ card, readyInMs })   show our card; card is null if we have none
 *   Sabotage.setTimeLeft(seconds)           of the turn: cards are void at the end of it
 *   Sabotage.show(effect, me)               an effect from the server; me is 'artist', 'guesser'
 *                                           or 'watcher'. Returns what happened, in words
 *   Sabotage.passTo(isArtist)               the pen changed hands: Wobble goes along with it
 *   Sabotage.stopEffects()
 *   Sabotage.clear()                        effects and card
 */
const Sabotage = (() => {
    'use strict';

    const FREE_SECONDS = 10; // The same as on the server
    const BANNER_MS = 2400;
    const CARDS = {
        wobble: { name: 'Wobble', hint: "Shakes the artist's canvas", icon: 'i-wobble' },
        swap: { name: 'Colour Swap', hint: "Changes the artist's colour", icon: 'i-swap' },
        fog: { name: 'Fog', hint: 'Blurs it for everyone still guessing', icon: 'i-fog' }
    };

    const wrapper = document.getElementById('canvasWrapper');
    const banner = document.getElementById('sabotageBanner');
    const bar = document.getElementById('sabotageBar');
    const button = document.getElementById('sabotageBtn');
    const playLabel = document.getElementById('sabotagePlay');

    let card = null;
    let readyAt = 0;
    let secondsLeft = Infinity;
    let cardTimer = null;
    let effectTimer = null;
    let bannerTimer = null;
    let wobblesUntil = 0; // Whoever's canvas it is

    const setIcon = (id, icon) => document.getElementById(id).setAttribute('href', `#${icon}`);

    function setCard({ card: next, readyInMs }) {
        card = Object.hasOwn(CARDS, next) ? next : null;
        readyAt = Date.now() + readyInMs;
        if (card) {
            document.getElementById('sabotageName').textContent = CARDS[card].name;
            document.getElementById('sabotageHint').textContent = CARDS[card].hint;
            setIcon('sabotageIcon', CARDS[card].icon);
        }
        renderCard();
    }

    function renderCard() {
        clearTimeout(cardTimer);
        const usable = card !== null && secondsLeft > FREE_SECONDS;
        bar.classList.toggle('hidden', !usable);
        if (!usable) return;
        const wait = readyAt - Date.now();
        button.setAttribute('aria-disabled', wait > 0);
        playLabel.textContent = wait > 0 ? `${Math.ceil(wait / 1000)}s` : 'Play!';
        if (wait > 0) cardTimer = setTimeout(renderCard, wait % 1000 + 20);
    }

    function setTimeLeft(seconds) {
        const wasFree = secondsLeft <= FREE_SECONDS;
        secondsLeft = seconds;
        if (wasFree !== (seconds <= FREE_SECONDS)) renderCard();
    }

    function describe({ kind, playerName, artistName }, me) {
        const whose = me === 'artist' ? 'your' : `${artistName}'s`;
        return {
            wobble: `${playerName} made ${whose} canvas wobble!`,
            swap: `${playerName} swapped ${whose} colour!`,
            fog: `${playerName} fogged up the drawing!`
        }[kind];
    }

    function show(effect, me) {
        stopEffects();
        readyAt = Date.now() + effect.readyInMs;
        renderCard();
        if (!Object.hasOwn(CARDS, effect.kind)) return '';

        if (effect.kind === 'wobble') wobblesUntil = Date.now() + effect.lastsMs;
        const className = { wobble: me === 'artist' && 'is-wobbling', fog: me === 'guesser' && 'is-foggy' }[effect.kind];
        if (className) startEffect(className, effect.lastsMs);
        const text = describe(effect, me);
        document.getElementById('sabotageBannerText').textContent = text;
        setIcon('sabotageBannerIcon', CARDS[effect.kind].icon);
        clearTimeout(bannerTimer);
        banner.classList.remove('hidden');
        bannerTimer = setTimeout(() => banner.classList.add('hidden'), BANNER_MS);
        return text;
    }

    function startEffect(className, lastsMs) {
        wrapper.style.setProperty('--lasts', `${lastsMs}ms`);
        wrapper.classList.add(className);
        effectTimer = setTimeout(stopEffects, lastsMs);
    }

    function passTo(isArtist) {
        const lastsMs = wobblesUntil - Date.now();
        if (lastsMs <= 0 || isArtist === wrapper.classList.contains('is-wobbling')) return;
        clearTimeout(effectTimer);
        wrapper.classList.remove('is-wobbling');
        if (isArtist) startEffect('is-wobbling', lastsMs);
    }

    function stopEffects() {
        clearTimeout(effectTimer);
        wobblesUntil = 0;
        wrapper.classList.remove('is-wobbling', 'is-foggy');
    }

    function clear() {
        stopEffects();
        clearTimeout(bannerTimer);
        banner.classList.add('hidden');
        card = null;
        readyAt = 0;
        secondsLeft = Infinity;
        renderCard();
    }

    return Object.freeze({ setCard, setTimeLeft, show, passTo, stopEffects, clear });
})();
