// Which guesses count, and what chat hides
const assert = require('node:assert/strict');
const { describe, test } = require('node:test');
const {
    answerFor, containsAnswer, hasPartOfPhrase, hasWholePhrase, isCorrectGuess, isExactAnswer, maskAnswer, normalizeAnswer
} = require('../../answers');
const { wordPacks, wordAliases, bluffPrompts } = require('../../word-packs');

const topics = [...new Set(Object.values(wordPacks).flatMap(pack => Object.values(pack).flat()))];
const isRight = (guess, topic) => isCorrectGuess(guess, answerFor(topic));

const RIGHT = {
    'Ice Cream': ['ice cream', 'icecream', 'the ice-cream'],
    'Duck in Boots': ['duck wearing boots', 'duck with boots', 'boots duck', 'a duck in big yellow boots', 'duck boot'],
    'Cow on a Skateboard': ['skateboarding cow', 'cow skateboarding', 'cow riding a skate board'],
    'Dog with a Mustache': ['mustache dog', 'dog with moustache'],
    'Snail with a Jetpack': ['jet pack snail'],
    'Dolphin Riding a Human': ['dolphin rides human', 'dolphin riding on a human'],
    'Monkey Stealing a Phone': ['monkey steals the phone'],
    'Nose Picking': ['picking nose', 'pick nose'],
    'Walking the Dog': ['dog walking', 'walk the dog'],
    'Sneaking Out': ['sneak out'],
    'Skipping Rope': ['jump rope', 'skip rope', 'jumping rope'],
    'Buff Chicken': ['muscle chicken'],
    Sleeping: ['sleep', 'sleeps'],
    Running: ['run'],
    Dancing: ['dance'],
    Kissing: ['kiss'],
    Hiding: ['hide']
};
const WRONG = {
    'Ice Cream': ['cream ice', 'ice', 'is it ice cream'],
    'Horse Race': ['race horse'],
    'Duck in Boots': ['duck', 'boots', 'duck in shoes', 'duck and cat and dog and boots and hat'],
    'Dolphin Riding a Human': ['human riding a dolphin', 'riding human dolphin', 'dolphin human'],
    'Toilet Eating a Man': ['man eating a toilet'],
    'Cat Stuck in a Tree': ['cat in a tree'],
    'King Kong': ['kong king', 'k kong'],
    'Wedding Cake': ['wed cake', 'cake wedding'],
    'Sneaking Out': ['sneak', 'out'],
    Fishing: ['fish'],
    Boxing: ['box'],
    Bowling: ['bowl'],
    Running: ['fun', 'runny'],
    Earring: ['ear'],
    Cat: ['cats', 'is it a cat']
};

describe('guesses', () => {
    for (const [topic, guesses] of Object.entries(RIGHT)) {
        for (const guess of guesses) test(`${topic}: "${guess}" is right`, () => assert.ok(isRight(guess, topic)));
    }
    for (const [topic, guesses] of Object.entries(WRONG)) {
        for (const guess of guesses) test(`${topic}: "${guess}" is wrong`, () => assert.ok(!isRight(guess, topic)));
    }

    // One picture could be either
    const SAME_PICTURE = ['Crying Onion for Crying Over Onions', 'Crying Over Onions for Crying Onion',
        'Hot Dog Eating Contest for Eating Contest', 'Fish Walking a Dog for Walking the Dog'];

    test('no topic is the answer to another one', () => {
        // Names of the same thing, or one inside the other
        const names = topic => [topic, ...(wordAliases[topic] || [])].map(normalizeAnswer);
        const mixedUp = [];
        for (const topic of topics) {
            const answer = answerFor(topic);
            if (answer.phrases.length === 0) continue; // Only exact answers count
            for (const other of topics) {
                if (other === topic || !isCorrectGuess(other, answer) || isExactAnswer(other, answer)) continue;
                if (names(other).some(name => names(topic).includes(name))) continue;
                mixedUp.push(`${other} for ${topic}`);
            }
        }
        assert.deepEqual(mixedUp.sort(), [...SAME_PICTURE].sort());
    });

    test('every topic is its own answer', () => {
        for (const topic of [...topics, ...bluffPrompts]) assert.ok(isRight(topic, topic), topic);
    });

    test('part of a phrase', () => {
        const part = (guess, topic) => hasPartOfPhrase(guess, answerFor(topic));
        assert.ok(part('duck', 'Duck in Boots'));
        assert.ok(part('cat in a tree', 'Cat Stuck in a Tree'));
        assert.ok(!part('cat', 'Cat Stuck in a Tree'), 'one word of three is too little');
        assert.ok(!part('goose in shoes', 'Duck in Boots'));
        assert.ok(!part('cream', 'Ice Cream'), 'names are not phrases');
    });

    test('the whole phrase, but wrong', () => {
        assert.ok(hasWholePhrase('human riding a dolphin', answerFor('Dolphin Riding a Human')));
        assert.ok(hasWholePhrase('duck and cat and dog and boots and hat', answerFor('Duck in Boots')));
        assert.ok(!hasWholePhrase('duck', answerFor('Duck in Boots')));
    });

    test('mash-ups still need both words', () => {
        const answer = answerFor('Cat Pizza', ['Cat', 'Pizza']);
        assert.ok(isCorrectGuess('pizza cat', answer));
        assert.ok(!isCorrectGuess('cat', answer));
        assert.ok(containsAnswer('a cat', answer.partNames[0]));
    });
});

describe('chat', () => {
    const mask = (message, topic) => maskAnswer(message, answerFor(topic));

    test('hides other forms that would be right', () => {
        assert.equal(mask('they sleep', 'Sleeping'), 'they #####');
        assert.equal(mask('one boot and ducks', 'Duck in Boots'), 'one #### and #####');
    });

    test('leaves the rest alone', () => {
        assert.equal(mask('nice one, in time', 'Duck in Boots'), 'nice one, in time');
        assert.equal(mask('well done', 'Ice Cream'), 'well done');
    });

    test('hides the length where that is a secret', () => {
        const hide = message => maskAnswer(message, answerFor('Duck in Boots'), true);
        assert.equal(hide('it is a duck in boots, really'), 'it is a ### really');
        assert.equal(hide('nice one'), 'nice one');
    });

    test('emoji', () => {
        assert.ok(isRight('🐱', '🐱'));
        assert.ok(isRight('👍🏽', '👍'));
        assert.ok(isRight('❤', '❤️'));
        assert.ok(!isRight('🐶', '🐱'));
        assert.ok(!mask('look: 🐱!', '🐱').includes('🐱'));
        assert.equal(mask('look: 🐶', '🐱'), 'look: 🐶');
    });
});
