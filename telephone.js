// One game of Telephone: write something, draw what the player before you wrote, describe what the
// player before you drew, and so on, all at the same time. Every player starts a chain, and nobody
// gets the same chain twice. This keeps track of who has to do what; server.js has the clock and the
// connections. Players are compared by identity only.
const MAX_STEPS = 7; // Odd, so that long chains end in words

const isTextStep = step => step % 2 === 0;

class Telephone {
    // players: in a random order. spareText(): something to write for whoever didn't. maxActions: how
    // much one drawing may hold
    constructor(players, spareText, maxActions = Infinity) {
        this.players = players;
        this.spareText = spareText;
        this.maxActions = maxActions;
        this.steps = Math.min(players.length, MAX_STEPS);
        this.step = -1;
        this.chains = players.map(starter => ({ starter, entries: [] }));
        this.nextStep();
    }
    
    get isOver() {
        return this.step >= this.steps;
    }
    
    get kind() {
        return this.step === 0 ? 'write' : isTextStep(this.step) ? 'describe' : 'draw';
    }
    
    nextStep() {
        this.step++;
        this.done = new Set(); // Players
        this.texts = new Map(); // Player -> what they have written so far
        this.ideas = new Map(); // Player -> something to start from, in the first step
        this.sheets = new Map(); // Player -> their drawing
        if (this.isOver) return;
        for (const player of this.players) {
            if (this.kind === 'write') this.ideas.set(player, this.spareText());
            if (this.kind === 'draw') this.sheets.set(player, { drawingData: [], undoneActions: [], from: 0, maxActions: this.maxActions });
        }
    }
    
    isPlaying(player) {
        return this.players.includes(player);
    }
    
    chainOf(player) {
        const { length } = this.players;
        return this.chains[(this.players.indexOf(player) - this.step % length + length) % length];
    }
    
    // What a player has to do in this step. prompt: the entry before theirs; null in the first step
    taskOf(player) {
        return {
            kind: this.kind,
            prompt: this.chainOf(player).entries.at(-1) || null,
            idea: this.ideas.get(player) || null,
            text: this.texts.get(player) || '',
            sheet: this.sheets.get(player) || null,
            isDone: this.done.has(player)
        };
    }
    
    // isFinal: they pressed the button, rather than still typing. False if it was not taken.
    write(player, text, isFinal) {
        if (this.isOver || this.kind === 'draw' || !this.isPlaying(player)) return false;
        this.texts.set(player, text);
        this.setDone(player, isFinal && text !== '');
        return true;
    }
    
    // The sheet a player may draw on right now, or null
    openSheet(player) {
        return this.isOver || this.done.has(player) ? null : this.sheets.get(player) || null;
    }
    
    setDone(player, isDone) {
        if (this.isOver || !this.isPlaying(player)) return;
        if (isDone) this.done.add(player);
        else this.done.delete(player);
    }
    
    isWaitingFor(player) {
        return !this.isOver && this.isPlaying(player) && !this.done.has(player);
    }
    
    // Adds everyone's work to the chains and moves on. keepDrawing(actions, player, word) stores a
    // drawing and returns what to remember it by.
    closeStep(keepDrawing) {
        const { kind } = this;
        for (const player of this.players) {
            const { entries } = this.chainOf(player);
            const last = entries.at(-1);
            if (kind === 'draw') {
                entries.push({ type: 'drawing', by: player, drawing: keepDrawing(this.sheets.get(player).drawingData, player, last.text) });
            } else {
                const text = this.texts.get(player);
                entries.push({ type: 'text', by: text ? player : null, text: text || this.ideas.get(player) || this.spareText() });
            }
        }
        this.nextStep();
    }
}

module.exports = { Telephone, MAX_STEPS };
