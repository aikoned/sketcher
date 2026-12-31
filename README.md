# Sketcher
A multiplayer drawing guessing game

## Overview
Sketcher is a real-time multiplayer web game where players take turns drawing and guessing topics. One player (the sketcher) draws while the others compete to guess what it is. Everyone draws once per round. In Tag Team, two players share each drawing. In Bluff, nobody guesses: everyone makes up a fake title for a strange drawing and tries to spot the real one. In Impostor, everyone adds to one drawing, but one player doesn't know what it is. In Telephone, everyone writes, draws and describes in turn, and then you watch how it all went wrong. The faster you guess correctly, the more points you earn!

## Features
- **Multiplayer Lobbies**: Create a lobby and share its code or an invite link
- **Five Modes**: Classic (one draws, 2+ players), Tag Team (two draw together, 4+ players), Bluff (fake titles and a vote, 4+ players), Impostor (all draw, one is faking it, 4+ players) and Telephone (write, draw, describe, pass it on, 3+ players)
- **Fair Rounds**: Every player draws once per round, in a random order (1 to 10 rounds, 2 by default)
- **Topic Choices**: Sketcher gets 3 topics and 15 seconds to choose; after that one is picked for them
- **Automatic Turns**: The next turn starts by itself after 10 seconds; the host can pause it or start early
- **Word Packs**: 10 categories in 3 difficulties, plus your own words, with no repeats until they run out
- **Forgiving Guesses**: Capitals, accents, spaces, punctuation and "a/an/the" don't matter, and common alternatives count. For topics like "Duck in Boots" other wordings do too, such as "duck wearing boots". A near miss or part of the answer tells only the player who guessed it
- **Hurry Up**: Once 75% of the guessers have the word, the others get 20 more seconds at most
- **Join Any Time**: Latecomers can join a running game with the code. They can guess right away and get their own turn to draw
- **Play Again**: Start another game with the same settings straight from the podium. The lobby suggests fewer rounds when a game would take over half an hour
- **Real-time Drawing**: All players see the drawing as it happens
- **Competitive Scoring**: 
  - Guessers earn points based on speed and order (100pts for first, decreasing by 20pts per position)
  - Bonus 20pts for guesses within 30 seconds
  - The sketcher earns up to 100pts: the share of the players who get it. In Tag Team both partners do
- **Drawing Tools**: Pen, eraser, fill, shapes, color picker, opacity, grid, undo and redo (including clear)
- **Keyboard Shortcuts**: Press `?` in the game for the list
- **Avatars**: Pick one of 12 faces or doodle your own; the host can swap a rude doodle for an ordinary face
- **Throw Stuff**: Guessers can throw tomatoes, roses and confetti at the drawing, 10 per turn. They splat, slide off and never touch the drawing itself. The host can turn it off, and muted players' throws are hidden
- **Tag Team**: Two partners draw the same word on the same canvas and swap the pen every 10 seconds, with a countdown and a sound so nobody misses their go. Undo and Clear only reach what you drew since you got the pen, so partners can't wipe each other's work. Both earn the sketcher's points
- **Chaos Rounds**: Optional silly rules that last a whole round, in Classic and Tag Team. Upside Down (guessers see the drawing on its head), Blindfold (artists can't see their own lines, 45 seconds at most) or One Colour
- **Bluff**: The artist draws something like "Penguin with a secret". Everyone else writes a fake title, during the drawing or after it, then votes for the one they think is real. The fakes are unmasked one at a time before the real title appears. Finding the real title is worth 100, each player your fake fools is worth 75, and the artist gets 50 per finder, but nothing if everyone or nobody finds it. Write the real title by accident and you get the 100 at once, but no vote. The host can remove a rude title
- **Mash-up Words**: Optional two-word mash-ups such as "Penguin Piano", worth 1.5x points to guessers and the sketcher. Either word order counts, and getting one word right tells only you
- **Sabotage**: Optional. A correct guess earns a random card for that turn: Wobble shakes the sketcher's view, Colour Swap changes their brush (in Tag Team, of whoever has the pen), Fog blurs the picture for players still guessing. Cards only change what people see, never the drawing. They need someone left to guess, so games of two never get any
- **Impostor**: Everyone gets a card with the same word, except for the impostor, who only gets its category. The pen goes round twice (once with more than 8 players), 8 seconds at a time, and everybody draws in a colour of their own. Then talk it over and vote. Spotting the impostor is worth 100. If they get away, they score 200. If they are caught, they have one guess at the word for 100 points. A tie means they got away
- **Telephone**: Everyone writes something silly, all at once. Pass it on: the next player draws it, the one after that describes the drawing without seeing the words, and so on, up to 7 steps. Then the show plays every chain back, step by step. There are no points, so the game ends in the gallery, where you vote for the best drawing. The host can hide a rude line
- **Gallery and Awards**: After the game, look through every drawing, replay or save any of them, and vote for a favourite. Then come the silly awards: Accidental Picasso, Speed Demon, So Close, Nobody Got It, Best Wrong Guess (the host can hide that one), Most Pelted for tomatoes and Crowd Favourite for roses. Bluff has its own: Master Bluffer, Human Lie Detector and Too Gullible, and the gallery shows each drawing's best fake. So does Impostor: Master of Disguise, Sherlock and Looked Guilty
- **Replays**: Watch a drawing again after each turn, or save it as a picture
- **Clips**: Save a 6-second time-lapse of a drawing with the word and the artist's name (MP4 or WebM, depending on the browser; a picture where video isn't supported)
- **Reconnecting**: Your seat, score and turn are kept until the game is over, whether you refresh, lose the connection or close the tab. After that, join with the same name in the same browser
- **Remembered Settings**: The host's game settings and custom words are saved in their browser
- **Responsive Design**: Works on desktop and mobile devices

## How to Play
1. Enter your name on the welcome screen. Tap the face above it to change your avatar
2. Create a new lobby, or join one with a lobby code or an invite link
3. Once there are at least 2 players (3 for Telephone, 4 for Tag Team, Bluff and Impostor), the host picks the settings and starts the game
4. If you're the sketcher:
   - Choose one of 3 topics
   - Draw it using the canvas tools
   - Earn points when others guess correctly
5. If you're a guesser:
   - Watch the drawing and type your guesses
   - The faster you guess correctly, the more points you earn
   - Pick a tomato, a rose or confetti and tap the drawing to throw it
6. In Tag Team, one of you picks the word and starts drawing. When the countdown reaches zero the pen moves on: finish your line and get your next colour ready while your partner draws
7. In Bluff, the artist draws and presses Done. The others write a fake title, then vote for the one they think is real (not their own), and then the lies come out
8. In Impostor, read your card, add a few lines when it is your go, and vote for whoever seemed not to know what they were drawing
9. In Telephone, write, draw or describe whatever you are handed and press Done. You can still change it until everyone is ready. After the last step, sit back and watch the chains
10. In the other modes, the turn ends when everyone has guessed or time runs out. The next player then draws
11. A round is over once everyone has drawn. After the last round, the podium shows who won
12. Open the gallery to vote for your favourite drawing, then see the awards. The host can go back to the lobby at any time

## Installation & Setup

### Prerequisites
- Node.js 18 or higher
- npm (comes with Node.js)

### Running the Game
```bash
# Install dependencies
npm install

# Start the server
npm start
```

The game will be available at https://sketcher-production.up.railway.app

### For Development
The server runs on port 3000 by default. You can change this by setting the PORT environment variable:
```bash
PORT=8080 npm start
```

Other optional environment variables:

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
| `ARTIST_RETURN_SECONDS` | 8 | How long a drawing waits for an artist who dropped |
| `VOTE_SECONDS` | 60 | Time to vote in the gallery |
| `SABOTAGE_COOLDOWN_SECONDS` | 5 | Wait after one sabotage before the next |
| `ALLOWED_ORIGINS` | same origin only | Comma-separated list of other origins allowed to connect |

`TEST_MODE=1` adds a game mode with other requirements and fewer settings, for testing the mode picker. Don't set it on a public server.

### Testing
```bash
npm install
npm test
```

The tests are in `test/server/` and need Node.js 22 or later. They start the real server on a free port and play against it with `socket.io-client`. So far they cover lobbies (joining, settings, the host, rejoining, starting over, malformed messages), players who come and go during turns, joining late, seats, the hurry-up, artist points, Chaos Rounds, crowd awards, Bluff's titles, Impostor, Telephone, and which guesses count.

### Game modes
Modes are listed in `GAME_MODES` in `server.js`: a name, a one-line description, the fewest players to start and to carry on, how many draw together (`artists`), whether titles are written and voted on instead of guessed (`titles`), the seconds that follow the drawing (`afterDrawing`, for the estimated game length) and which settings apply. In `settings`, `packs` is the word packs and `words` is the host's own words. The lobby shows a picker when there is more than one.

- **Classic**: one player draws.
- **Tag Team**: players who haven't drawn this round are paired up, with new partners each round where possible. With an odd number, the last one draws with someone who has already had a turn. If a partner drops out, the other keeps the pen and swapping resumes when they return. With three players left the game goes on (a pair and one guesser); with two it ends.
- **Bluff**: a turn goes choosing, drawing, writing, voting, reveal. Each phase ends early once every connected player who has to act has done so. Titles are accepted from the start of the drawing, and writing is skipped if everyone has one by the end of it. A title too close to the real one counts as finding it: that player gets their points, is told the title in private, and can't write, vote or chat until the reveal. Each player has 4 tries per turn. Matching fakes are merged and their authors all score. With fewer than 3 titles, made-up ones from "The house" are added. If the artist leaves, the turn carries on with what they drew, or is skipped if the canvas is empty. With two players left the game ends. Points are the `TITLE_POINTS` constants.
- **Impostor**: a turn goes choosing (reading the cards), drawing, accusing, lastguess (only if the impostor was caught) and unmasked. A round is one drawing. Everyone is an artist and the pen follows a queue. Only lines and shapes up to a certain size are allowed, in a colour the server sets. Someone who drops keeps their remaining goes. Latecomers watch until the next drawing. If the impostor leaves for good, the turn ends without points. Points are the `IMPOSTOR_POINTS` constants.
- **Telephone**: `telephone.js` keeps the chains and says who has to do what; `server.js` has the clock and the connections. The states are passing (one step, for everyone at the same time) and showing. There are as many steps as players, up to 7, and nobody gets the same chain twice. Every player has a drawing of their own in a drawing step. A step ends when everyone is done or time runs out, and what was written or drawn by then counts. Missing lines are written by "The house"; a drawing nobody made stays blank. Latecomers watch and can chat until the next game.

The rest of the server doesn't look at the mode by name. It asks `isArtist(lobby, player)` (knows the word, doesn't guess) and `hasPen(lobby, player)` (may change the drawing).

## Technology Stack
- **Backend**: Node.js, Express, Socket.io
- **Frontend**: HTML5, CSS3, JavaScript (vanilla)
- **Real-time Communication**: WebSockets via Socket.io
- **Drawing**: HTML5 Canvas API

## File Structure
```
Sketcher/
├── server.js           # Backend server and game logic
├── word-packs.js       # Topics by category and difficulty, and accepted alternatives
├── telephone.js        # Telephone: the chains, and who does what in each step
├── album.js            # Compact copies of a game's drawings, for the gallery
├── package.json        # Dependencies and scripts
├── public/
│   ├── index.html     # Main HTML structure
│   ├── style.css      # Styling and animations
│   ├── game.js        # Client-side game logic
│   ├── ui-fx.js       # Drawing avatars, animations and other visual effects
│   ├── avatar-picker.js # Choosing or doodling an avatar
│   ├── clip.js        # Time-lapse video of a drawing
│   ├── throw.js       # Things thrown at the drawing
│   ├── sabotage.js    # Sabotage cards and their effects
│   ├── bluff.js       # Bluff: writing, voting on and revealing titles
│   ├── impostor.js    # Impostor: the vote, the last guess and the result
│   ├── telephone.js   # Telephone: writing, describing and the show
│   ├── gallery.js     # Gallery, voting and awards after a game
│   ├── doodles.svg    # Background pattern
│   ├── favicon.svg
│   └── fonts/         # Self-hosted fonts and their licenses
├── test/
│   ├── server/        # Server tests and their shared helpers
│   └── support/       # Starts the server for a test
└── README.md          # This file
```

## Security Features
- Input validation on all user data
- Host-only game start authorization
- Players who were kicked can't rejoin that lobby from the same browser for 5 minutes
- Drawing data validation to prevent malicious input
- Doodle avatars are small lists of whole numbers, never images or markup
- Limits on how often and how much players can throw
- Memory limits to prevent resource exhaustion. A game's gallery takes at most 2 MB; very detailed drawings lose some detail to fit, and it is freed when the host returns to the lobby
- Sabotage cards and votes are handed out and checked by the server
- In Bluff, the real title, who wrote what and who voted for what stay on the server until the reveal
- In Impostor, the word is never sent to the impostor or to latecomers, and nobody else is told who the impostor is, until the result
- In Telephone, players are only sent the entry they have to work from until the show
- Proper disconnection handling

## Topics Available
The game includes about 1,300 topics in `word-packs.js`, each split into easy, medium and hard:

- **General**, **Animals**, **Food**, **Gaming**, **Anime**
- **Doing Stuff**: actions
- **Awkward Moments**: everyday embarrassments
- **Movies & Characters**
- **Internet & Memes**
- **Cursed Combos**: things that should not go together

New lobbies start with General, Doing Stuff and Cursed Combos on easy and medium. The host can change that, add their own words, or play with only their own words (at least 3 are needed).

To add topics, edit the lists in `word-packs.js`. Other spellings or names to accept go in `wordAliases` in the same file. Mash-ups use the single words from General, Animals and Food; add any that read badly to `notForMashups`.

Bluff has its own list of over 170 prompts, `bluffPrompts` in the same file. They work best at 2 to 6 words, drawable but open to other readings. The host's own words can be used as prompts too.

## Contributing
This is a learning project demonstrating real-time multiplayer game development with WebSockets. Feel free to fork and extend it with new features!

## License
ISC
