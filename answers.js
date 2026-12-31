// Whether a guess is right, nearly right or gives the answer away, and what to hide in chat.
const { wordAliases } = require('./word-packs');

const MIN_WORD_LENGTH_FOR_CENSORING = 3;
const MAX_EXTRA_WORDS = 2; // A guess at a phrase may have this many words the topic hasn't

// Calculate Levenshtein distance for near-miss detection
function levenshteinDistance(str1, str2) {
    const m = str1.length;
    const n = str2.length;
    const dp = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));
    
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    
    for (let i = 1; i <= m; i++) {
        for (let j = 1; j <= n; j++) {
            if (str1[i - 1] === str2[j - 1]) {
                dp[i][j] = dp[i - 1][j - 1];
            } else {
                dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
            }
        }
    }
    return dp[m][n];
}

// Guess matching. Case, accents, spaces, punctuation and the words a/an/the never matter.
const ARTICLES = new Set(['a', 'an', 'the']);

// The invisible parts of emoji: which style to draw them in, keycaps, and what joins several into one
const EMOJI_PARTS = /[\uFE0E\uFE0F\u20E3\u200D]/g;

function guessWords(text) {
    const plain = text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(EMOJI_PARTS, '').normalize('NFC').toLowerCase();
    return plain.split(/[\s\p{P}\p{S}]+/u).filter(Boolean);
}

// The emoji and other symbols of a text, in any skin tone and wherever the spaces are
const symbolsOf = text => text.replace(EMOJI_PARTS, '').replace(/\p{Emoji_Modifier}/gu, '').replace(/[\s\p{P}\p{L}\p{M}\p{N}]+/gu, '');

function normalizeAnswer(text) {
    const words = guessWords(text);
    // Fall back for text that is nothing but articles or symbols
    return words.filter(w => !ARTICLES.has(w)).join('') || words.join('') || symbolsOf(text) || text.toLowerCase().trim();
}

// Whether a text has one of the answers in it that consist of symbols only, such as an emoji
const hasSymbolAnswer = (text, accepted) => {
    const symbols = symbolsOf(text);
    return symbols !== '' && accepted.some(answer => guessWords(answer).length === 0 && symbols.includes(answer));
};

const aliasesOf = topic => (Object.hasOwn(wordAliases, topic) ? wordAliases[topic] : []);

// A word plus any other names for it, normalized
function acceptedNames(word) {
    return [...new Set([word, ...aliasesOf(word)].map(normalizeAnswer))];
}

// Phrases. "Duck in Boots" can be put in many ways: "duck wearing boots", "boots duck". So for topics
// with a word like "in" or a verb like "running", the words that matter are compared one by one, by
// their key: the same for "run", "runs" and "running". Other topics, such as "Ice Cream", are names
// with only one right form.
const SMALL_WORDS = new Set([...ARTICLES, 'in', 'on', 'with', 'of', 'at', 'to', 'for', 'from', 'by', 'into', 'onto',
    'over', 'under', 'out', 'off', 'and', 'its', 'his', 'her', 'their']);
const ING_NOUNS = new Set(['wedding', 'lightning', 'dumpling', 'sibling', 'thanksgiving', 'morning', 'evening', 'building',
    'ceiling', 'earring', 'herring', 'pudding', 'darling', 'clothing', 'viking', 'duckling', 'gosling', 'sapling',
    'something', 'anything', 'everything', 'nothing']);
// "fish" is no answer to "Fishing": it is a thing in the picture
const NOT_THE_VERB = new Set(['fishing', 'boxing', 'bowling']);

// "run" for "running"; null for a word that isn't a verb with -ing
function verbStem(word) {
    const stem = word.endsWith('ing') && !ING_NOUNS.has(word) ? word.slice(0, -3) : '';
    return stem.length >= 2 && /[aeiouy]/.test(stem) ? stem : null;
}

function keyOf(word) {
    let key = verbStem(word) || word;
    if (key === word && word.length > 3 && /[^sui]s$/.test(word)) key = word.slice(0, -1);
    if (key.length > 3) key = key.replace(/e$/, '');
    return key.length > 2 ? key.replace(/([^aeiou])\1$/, '$1') : key;
}

const withoutArticles = words => words.filter(w => !ARTICLES.has(w));

// { verbs, words, isOrdered } for a topic with a verb or a small word in it, otherwise null
//   verbs      keys of the whole topic, if it has a verb: "sneak out" is right for "Sneaking Out"
//   words      keys of the words that matter, if there are several
//   isOrdered  whether their order does too: "Dolphin Riding a Human" is not "human riding a dolphin"
function phraseOf(name) {
    const all = withoutArticles(guessWords(name));
    const words = all.filter(w => !SMALL_WORDS.has(w));
    const isVerb = word => verbStem(word) !== null;
    const hasVerb = all.some(isVerb);
    if (!hasVerb && (all.length === words.length || words.length < 2)) return null;
    return {
        verbs: hasVerb && !(all.length === 1 && NOT_THE_VERB.has(all[0])) ? all.map(keyOf).join(' ') : null,
        words: words.length > 1 ? words.map(keyOf) : [],
        isOrdered: words.slice(1, -1).some(isVerb)
    };
}

// Looks for the words of a phrase in a guess, where "jet pack" is as good as "jetpack"
function findPhrase(guess, { words, isOrdered }) {
    const guessed = guessWords(guess).filter(w => !SMALL_WORDS.has(w));
    const used = new Set();
    const places = words.map(word => {
        for (const length of [1, 2]) {
            for (let start = 0; start + length <= guessed.length; start++) {
                const span = Array.from({ length }, (_, i) => start + i);
                if (span.some(i => used.has(i)) || keyOf(span.map(i => guessed[i]).join('')) !== word) continue;
                span.forEach(i => used.add(i));
                return start;
            }
        }
        return -1;
    });
    const found = places.filter(place => place >= 0).length;
    const inOrder = !isOrdered || places.every((place, i) => i === 0 || place > places[i - 1]);
    return {
        hasAll: found === words.length,
        isRight: found === words.length && inOrder && guessed.length - used.size <= MAX_EXTRA_WORDS,
        hasPart: found > 0 && found >= words.length / 2
    };
}

const checkPhrases = (guess, answer, result) =>
    answer.phrases.some(phrase => phrase.words.length > 0 && findPhrase(guess, phrase)[result]);

// Whether a wrong guess has a good part of a phrase, or all of it with too much else or in the wrong order
const hasPartOfPhrase = (guess, answer) => checkPhrases(guess, answer, 'hasPart');
const hasWholePhrase = (guess, answer) => checkPhrases(guess, answer, 'hasAll');

// Everything that guesses and chat are checked against. parts are the two words of a mash-up.
//   accepted     normalized answers
//   plainWords   single words that give the topic away
//   phrases      looser forms of the topic: see phraseOf()
//   plainKeys    keys of the plain words of a phrase, which give it away in any form
//   partNames    for a mash-up, the normalized names of each of its words
function answerFor(topic, parts = null) {
    const plainWords = (parts || [topic]).flatMap(word => [word, ...aliasesOf(word)]).flatMap(guessWords)
        .filter(w => w.length >= MIN_WORD_LENGTH_FOR_CENSORING && !COMMON_WORDS.has(w));
    if (!parts) {
        const phrases = [topic, ...aliasesOf(topic)].map(phraseOf).filter(Boolean);
        const plainKeys = new Set(phrases.length > 0 ? plainWords.map(keyOf) : []);
        return { accepted: acceptedNames(topic), phrases, plainWords, plainKeys, partNames: [] };
    }
    
    const partNames = parts.map(acceptedNames);
    const [first, second] = partNames;
    const accepted = first.flatMap(a => second.flatMap(b => [a + b, b + a]));
    return { accepted: [...new Set(accepted)], phrases: [], plainWords, plainKeys: new Set(), partNames };
}

// The topic itself or another name for it, word for word
function isExactAnswer(guess, { accepted }) {
    // The second form keeps a lone "a", for answers that are spelled out ("c a t")
    return accepted.includes(normalizeAnswer(guess)) || accepted.includes(guessWords(guess).join(''));
}

function isCorrectGuess(guess, answer) {
    if (isExactAnswer(guess, answer) || checkPhrases(guess, answer, 'isRight')) return true;
    const keys = withoutArticles(guessWords(guess)).map(keyOf).join(' ');
    return answer.phrases.some(phrase => phrase.verbs === keys);
}

// Every run of neighbouring words, joined: "is it ice cream" gives "is", "isit", ..., "icecream"
function wordRuns(words, maxLength) {
    const runs = [];
    for (let start = 0; start < words.length; start++) {
        let text = '';
        for (let end = start; end < words.length; end++) {
            text += words[end];
            if (text.length > maxLength) break;
            runs.push({ text, start, end });
        }
    }
    return runs;
}

function isNearMiss(text, answer) {
    const threshold = answer.length < 6 ? 1 : Math.max(2, Math.floor(answer.length * 0.2));
    if (Math.abs(text.length - answer.length) > threshold) return false;
    const distance = levenshteinDistance(text, answer);
    return distance > 0 && distance <= threshold && distance < answer.length;
}

// A wrong guess that is a typo away from the answer, on its own or inside a sentence
function isGuessTooClose(guess, accepted) {
    const normalized = normalizeAnswer(guess);
    const words = withoutArticles(guessWords(guess));
    return accepted.some(answer =>
        isNearMiss(normalized, answer) ||
        // Short words are a letter away from too many others to look for them in sentences
        (answer.length >= 5 && wordRuns(words, answer.length + 6).some(run => isNearMiss(run.text, answer))));
}

// Check if a wrong guess spells out the whole answer, e.g. "is it a cat"
function containsAnswer(guess, accepted) {
    const words = guessWords(guess);
    return hasSymbolAnswer(guess, accepted) || accepted.some(answer =>
        [words, withoutArticles(words)].some(list => wordRuns(list, answer.length).some(run => run.text === answer)));
}

// Too common to give a topic like "Beauty and the Beast" away on their own
const COMMON_WORDS = new Set(['the', 'and', 'for', 'with', 'from', 'into', 'out', 'off', 'you', 'your', 'are', 'all', 'its']);

// How many words of a mash-up a guess contains
const partsIn = (guess, { partNames }) => partNames.filter(names => containsAnswer(guess, names)).length;

// Mask the answer in chat sent by someone who already knows it. Whole tokens are masked so
// the surrounding letters don't give the word away. hidesLength: nor do the number and the length of
// the words, where the others don't know those
function maskAnswer(message, answer, hidesLength = false) {
    const accepted = [...answer.accepted, ...answer.partNames.flat()];
    const tokens = message.match(/\S+/g) || [];
    const plain = tokens.map(token => guessWords(token).join(''));
    
    const leaks = plain.map((text, i) => answer.plainWords.some(w => text.includes(w)) || answer.plainKeys.has(keyOf(text)) ||
        hasSymbolAnswer(tokens[i], accepted));
    // Runs of tokens that make up the answer, with or without articles in between
    for (const skipArticles of [false, true]) {
        const kept = plain.map((text, index) => ({ text, index }))
            .filter(({ text }) => text && !(skipArticles && ARTICLES.has(text)));
        for (const run of wordRuns(kept.map(k => k.text), Math.max(...accepted.map(a => a.length)))) {
            if (!accepted.includes(run.text)) continue;
            if (hidesLength) leaks.fill(true, kept[run.start].index, kept[run.end].index + 1); // Articles too
            else for (let i = run.start; i <= run.end; i++) leaks[kept[i].index] = true;
        }
    }
    if (hidesLength) {
        const shown = tokens.map((token, i) => (leaks[i] ? null : token)).filter((token, i, all) => token !== null || all[i - 1] !== null);
        const text = shown.map(token => token ?? HIDDEN_WORDS).join(' ');
        return isSpelledOut(shown.filter(token => token !== null).join(' '), accepted) ? HIDDEN_WORDS : text;
    }
    let index = 0;
    const masked = message.replace(/\S+/g, token => (leaks[index++] ? '#'.repeat(token.length) : token));
    
    return isSpelledOut(masked, accepted) ? masked.replace(/\S/g, '#') : masked;
}

const HIDDEN_WORDS = '###';

// Across tokens ("c a t", "c.a.t"): then everything has to be masked
function isSpelledOut(text, accepted) {
    const rest = guessWords(text).join('');
    return hasSymbolAnswer(text, accepted) || accepted.some(a => a.length >= MIN_WORD_LENGTH_FOR_CENSORING && rest.includes(a));
}

module.exports = {
    ARTICLES, COMMON_WORDS, guessWords, normalizeAnswer, answerFor, isExactAnswer, isCorrectGuess, isNearMiss,
    isGuessTooClose, containsAnswer, hasPartOfPhrase, hasWholePhrase, partsIn, maskAnswer
};
