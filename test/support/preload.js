// Loaded into the game server before its own code (node -r). It tells the test which free port the
// server got, lets the test choose the next sabotage cards, and stops the server with the test.
const crypto = require('crypto');
const net = require('net');

const listen = net.Server.prototype.listen;
net.Server.prototype.listen = function (...args) {
    this.once('listening', () => process.send({ port: this.address().port }));
    return listen.apply(this, args);
};

// Cards are the only thing the game picks at random from exactly three (word lists are longer)
const randomInt = crypto.randomInt;
let forcedCard = null;
crypto.randomInt = (...args) => (args[0] === 3 && forcedCard !== null ? forcedCard : randomInt(...args));

process.on('message', ({ card }) => {
    forcedCard = card;
    process.send({ forced: card });
});
process.on('disconnect', () => process.exit());
