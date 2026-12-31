// Runs the game in a process of its own on a free port.
const { spawn } = require('child_process');
const { once } = require('events');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const CARDS = { wobble: 0, swap: 1, fog: 2 };

// Long enough that nothing happens by itself. Tests about a time limit set a short one.
const SLOW_TIMERS = {
    CHOICE_SECONDS: 60,
    NEXT_TURN_SECONDS: 60,
    PEN_SECONDS: 60,
    WRITE_SECONDS: 60,
    TITLE_VOTE_SECONDS: 60,
    REVEAL_SECONDS: 60,
    ROLE_SECONDS: 60,
    GO_SECONDS: 60,
    ACCUSE_SECONDS: 60,
    LAST_GUESS_SECONDS: 60,
    UNMASK_SECONDS: 60,
    PASS_WRITE_SECONDS: 60,
    SHOW_TEXT_SECONDS: 60,
    SHOW_DRAWING_SECONDS: 60,
    VOTE_SECONDS: 60,
    AWAY_SECONDS: 60,
    SABOTAGE_COOLDOWN_SECONDS: 0.3,
    TEST_MODE: '',
    ALLOWED_ORIGINS: ''
};

// env overrides the timers; an empty string gives the game's own default
async function startGameServer(env = {}) {
    const child = spawn(process.execPath, ['-r', path.join(__dirname, 'preload.js'), 'server.js'], {
        cwd: ROOT,
        stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
        env: { ...process.env, ...SLOW_TIMERS, ...env, PORT: 0 }
    });
    let errors = '';
    let exited = false;
    child.stderr.on('data', data => (errors += data));
    const exit = once(child, 'exit').then(() => (exited = true));
    process.on('exit', () => child.kill());

    const [message] = await Promise.race([
        once(child, 'message'),
        exit.then(() => Promise.reject(new Error(`The server did not start: ${errors}`)))
    ]);

    return {
        port: message.port,
        url: `http://localhost:${message.port}`,
        // Crashes and anything printed as an error since the last call, or ''
        takeProblems() {
            const problems = (exited ? 'The server stopped. ' : '') + errors;
            errors = '';
            return problems;
        },
        // From now on a correct guess wins this card: 'wobble', 'swap' or 'fog'
        async forceCard(card) {
            const answer = once(child, 'message');
            child.send({ card: CARDS[card] });
            await answer;
        },
        async stop() {
            child.kill();
            await exit;
        }
    };
}

module.exports = { startGameServer, ROOT };
