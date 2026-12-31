# Sketcher

A multiplayer drawing game for the browser. Draw, guess, bluff and blame each other, with nothing to install and no accounts.

**Play it: https://sketcher-production.up.railway.app**

## Quick start

1. Enter your name, and tap the face above it to pick or doodle an avatar.
2. Create a lobby and share the code or invite link, or join a friend's.
3. The host picks a game mode and settings, then starts the game.

Works on desktops, tablets and phones. Press `?` in the game for help and keyboard shortcuts.

## Game modes

| Mode | Players | In short |
| --- | --- | --- |
| **Classic** | 2+ | One draws, everyone else guesses |
| **Tag Team** | 4+ | Two share a drawing and swap the pen |
| **Bluff** | 4+ | Fake the title, then spot the real one |
| **Impostor** | 4+ | All draw together, but one is faking it |
| **Telephone** | 3+ | Write, draw, describe and pass it on |

### Classic
The artist picks one of 3 topics and draws it while the others type guesses. Everyone draws once per round.

- **Guessers** get 100 points for being first, 80 for second, 60 for third and so on, down to 10. Guessing within 30 seconds adds 20.
- **The artist** gets up to 100 points: the share of players who guessed it.
- Once 75% of the guessers have the word, the others have 20 seconds left at most.

### Tag Team
Two partners draw the same word on the same canvas and swap the pen every 10 seconds. Undo and Clear only reach what you drew since you got the pen, so partners can't wipe out each other's work. Scoring is as in Classic, and both partners get the artist's points.

### Bluff
The artist draws something like "Penguin with a secret". The others write a fake title for it, then vote for the one they think is real.

- Finding the real title: 100 points
- Each player your fake fools: 75 points
- The artist: 50 points per player who finds the real title, but nothing if everyone or nobody does
- Writing the real title by accident: 100 points at once, but you sit out the vote

### Impostor
Everyone gets the same secret word, except for the impostor, who only gets its category. You take turns adding to one drawing, 8 seconds at a time, each in a colour of your own. Then talk it over and vote.

- Voting for the impostor: 100 points
- The impostor gets away, which includes a tied vote: 200 points
- The impostor is caught, but guesses the word: 100 points

### Telephone
Everyone writes something silly at the same time. The next player draws it, the one after that describes the drawing without seeing the words, and so on, for up to 7 steps. Then you watch every chain unfold. There are no points: the game ends in the gallery.

## Extras

**Settings for the host.** Not every setting applies to every mode.
- **Word packs**: about 1,300 topics in 10 categories and 3 difficulties, plus your own words
- **Mash-up words**: two words in one, such as "Penguin Piano", for 1.5x points
- **Chaos rounds**: Upside Down, Blindfold or One Colour, for a whole round
- **Sabotage**: a correct guess earns a card that wobbles the artist's view, swaps their colour or fogs the picture for the others
- **Throw stuff**: pelt the drawing with tomatoes, roses and confetti

**While playing**
- **Forgiving guesses**: capitals, accents, punctuation and "a/an/the" don't matter, and common alternatives count. Only you are told about a near miss
- **Drawing tools**: pen, eraser, fill, shapes, colour picker, opacity, grid, undo and redo
- **Join any time** with the lobby code. In Impostor and Telephone, you watch until the next drawing or game
- **Come back** after a refresh or a lost connection: your seat and score are kept until the game is over, also if you left and join again

**After the game**
- **Gallery**: replay every drawing and vote for a favourite
- **Awards**: Accidental Picasso, Best Wrong Guess, Most Pelted, Master Bluffer and more
- **Save** a drawing as a picture or a 6-second time-lapse clip

## Run it yourself

You need [Node.js](https://nodejs.org) 18 or later.

```bash
npm install
npm start
```

Then open http://localhost:3000. Set `PORT` to use another port, for example `PORT=8080 npm start`.

There is no database: lobbies live in memory, so restarting the server ends any running games.

<details>
<summary>Other environment variables (all optional)</summary>

| Variable | Default | What it does |
| --- | --- | --- |
| `CHOICE_SECONDS` | 15 | Time the sketcher has to choose a topic |
| `NEXT_TURN_SECONDS` | 10 | Break between turns |
| `PEN_SECONDS` | 10 | Tag Team: how long each partner has the pen |
| `WRITE_SECONDS` | 30 | Bluff: time to write a fake title |
| `TITLE_VOTE_SECONDS` | 20 | Bluff: time to vote for the real title |
| `REVEAL_SECONDS` | 11.5 | Bluff: longest the reveal can take |
| `ROLE_SECONDS` | 6 | Impostor: time to read your card |
| `GO_SECONDS` | 8 | Impostor: how long each player has the pen |
| `ACCUSE_SECONDS` | 40 | Impostor: time to talk and vote |
| `LAST_GUESS_SECONDS` | 20 | Impostor: time for the last guess, once caught |
| `UNMASK_SECONDS` | 9 | Impostor: how long the result is shown |
| `PASS_WRITE_SECONDS` | 40 | Telephone: time to write something or describe a drawing |
| `SHOW_TEXT_SECONDS` | 3.5 | Telephone: how long the show rests on a line |
| `SHOW_DRAWING_SECONDS` | 6 | Telephone: how long the show rests on a drawing |
| `SHOW_PAUSE_SECONDS` | 3 | Telephone: extra time at the end of a chain |
| `HURRY_SECONDS` | 20 | Time left once 75% of the guessers have the word |
| `AWAY_SECONDS` | 30 | How long a dropped player counts as present; after that nothing waits for them |
| `ARTIST_RETURN_SECONDS` | 8 | How long a turn waits for a player who dropped: the artist, or the last one to guess, write or vote |
| `VOTE_SECONDS` | 60 | Time to vote in the gallery |
| `SABOTAGE_COOLDOWN_SECONDS` | 5 | Wait after one sabotage before the next |
| `ALLOWED_ORIGINS` | same origin only | Comma-separated list of other origins allowed to connect |

`TEST_MODE=1` adds a dummy game mode for the tests. Don't set it on a public server.

</details>

## Development

Built with Node.js, Express and Socket.IO, and plain HTML, CSS and JavaScript with Canvas in the browser. There is no build step.

```
server.js             Lobbies, turns, scoring and everything else the server decides
telephone.js          Telephone: the chains, and who does what in each step
answers.js            Which guesses count
word-packs.js         Topics, accepted alternatives and Bluff prompts
album.js              Compact copies of a game's drawings, for the gallery
public/
  index.html
  style.css
  game.js             The main client: lobby, canvas, turns and chat
  ui-fx.js            Avatars, animations and other effects
  avatar-picker.js    Choosing or doodling an avatar
  bluff.js, impostor.js, telephone.js
                      The screens of those modes
  throw.js, sabotage.js
                      Thrown things and sabotage cards
  gallery.js, clip.js
                      Gallery, awards and time-lapse clips
test/
  server/             The tests
  support/            Starts the server for a test
```

### Tests

```bash
npm test
```

This needs Node.js 22 or later. The tests start the real server on a free port and play against it over Socket.IO. They cover the server only, not the browser.

### Adding words

Edit the lists in `word-packs.js`:

- `wordPacks`: the topics, by category and difficulty
- `wordAliases`: other names to accept for a topic
- `notForMashups`: single words from General, Animals and Food that read badly in a mash-up
- `bluffPrompts`: for Bluff. They work best at 2 to 6 words, drawable but open to other readings

### How the modes work

<details>
<summary>Notes for changing or adding a mode</summary>

Modes are listed in `GAME_MODES` in `server.js`: a name, a one-line description, the fewest players to start and to carry on, how many draw together (`artists`), whether titles are written and voted on instead of guessed (`titles`), the seconds that follow the drawing (`afterDrawing`, for the estimated game length) and which settings apply. In `settings`, `packs` is the word packs and `words` is the host's own words. The lobby shows a picker when there is more than one.

- **Classic**: one player draws.
- **Tag Team**: players who haven't drawn this round are paired up, with new partners each round where possible. With an odd number, the last one draws with someone who has already had a turn. If a partner drops out, the other keeps the pen and swapping resumes when they return. With three players left the game goes on (a pair and one guesser); with two it ends.
- **Bluff**: a turn goes choosing, drawing, writing, voting, reveal. Each phase ends early once every player who has to act has done so, not counting those who dropped more than `ARTIST_RETURN_SECONDS` ago. Titles are accepted from the start of the drawing, and writing is skipped if everyone has one by the end of it. A title too close to the real one counts as finding it: that player gets their points, is told the title in private, and can't write, vote or chat until the reveal. Each player has 4 tries per turn. Matching fakes are merged and their authors all score. With fewer than 3 titles, made-up ones from "The house" are added. If the artist leaves, the turn carries on with what they drew, or is skipped if the canvas is empty. With two players left the game ends. Points are the `TITLE_POINTS` constants.
- **Impostor**: a turn goes choosing (reading the cards), drawing, accusing, lastguess (only if the impostor was caught) and unmasked. A round is one drawing. Everyone is an artist and the pen follows a queue. Only lines and shapes up to a certain size are allowed, in a colour the server sets. Someone who drops keeps their remaining goes. Latecomers watch until the next drawing. If the impostor leaves for good, the turn ends without points, or starts over with new cards if nothing has been drawn. Once caught, leaving doesn't save them. Points are the `IMPOSTOR_POINTS` constants.
- **Telephone**: `telephone.js` keeps the chains and says who has to do what; `server.js` has the clock and the connections. The states are passing (one step, for everyone at the same time) and showing. There are as many steps as players, up to 7, and nobody gets the same chain twice. Every player has a drawing of their own in a drawing step. A step ends when everyone is done or time runs out, and what was written or drawn by then counts. Missing lines are written by "The house"; a drawing nobody made stays blank. Latecomers watch and can chat until the next game.

To ask who may do what, use `isArtist(lobby, player)` (knows the word, doesn't guess) and `hasPen(lobby, player)` (may change the drawing).

</details>

### Security

- The server decides scores, votes, cards and turns, and checks everything players send.
- Secrets stay on the server until the reveal: Bluff's real title and who wrote what, who the impostor is, and the other chains in Telephone. The impostor's browser is never sent the word.
- Doodle avatars are lists of whole numbers, never images or markup.
- A lobby's drawings and gallery have size limits. There is no limit yet on the number of lobbies or on how fast someone can send chat messages.
- Kicked players can't rejoin that lobby from the same browser for 5 minutes.

## License

ISC
