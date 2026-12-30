# Sketcher
A multiplayer drawing guessing game

## Overview
Sketcher is a real-time multiplayer web game where players take turns drawing and guessing topics. One player (the sketcher) draws while the others compete to guess what it is. Everyone draws once per round. The faster you guess correctly, the more points you earn!

## Features
- **Multiplayer Lobbies**: Create a lobby and share its code or an invite link
- **Fair Rounds**: Every player draws once per round, in a random order (1 to 10 rounds, 2 by default)
- **Topic Choices**: Sketcher gets 3 topics and 15 seconds to choose; after that one is picked for them
- **Automatic Turns**: The next turn starts by itself after 10 seconds; the host can pause it or start early
- **Word Packs**: 10 categories in 3 difficulties, plus your own words, with no repeats within a game
- **Forgiving Guesses**: Capitals, accents, spaces, punctuation and "a/an/the" don't matter, and common alternatives count. A near miss tells only the player who guessed it
- **Real-time Drawing**: All players see the drawing as it happens
- **Competitive Scoring**: 
  - Guessers earn points based on speed and order (100pts for first, decreasing by 20pts per position)
  - Bonus 20pts for guesses within 30 seconds
  - Sketcher earns 25pts per correct guess
- **Drawing Tools**: Pen, eraser, fill, shapes, color picker, opacity, grid, undo and redo (including clear)
- **Keyboard Shortcuts**: Press `?` in the game for the list
- **Avatars**: Pick one of 12 faces or doodle your own; the host can swap a rude doodle for an ordinary face
- **Throw Stuff**: Guessers can throw tomatoes, roses and confetti at the drawing, 10 per turn. They splat, slide off and never touch the drawing itself. The host can turn it off, and muted players' throws are hidden
- **Replays**: Watch a drawing again after each turn, or save it as a picture
- **Clips**: Save a 6-second time-lapse of a drawing with the word and the artist's name (MP4 or WebM, depending on the browser; a picture where video isn't supported)
- **Reconnecting**: Rejoin after a dropped connection or a refresh with your score and your turn kept
- **Remembered Settings**: The host's game settings and custom words are saved in their browser
- **Responsive Design**: Works on desktop and mobile devices

## How to Play
1. Enter your name on the welcome screen. Tap the face above it to change your avatar
2. Create a new lobby, or join one with a lobby code or an invite link
3. Once there are at least 2 players, the host picks the settings and starts the game
4. If you're the sketcher:
   - Choose one of 3 topics
   - Draw it using the canvas tools
   - Earn points when others guess correctly
5. If you're a guesser:
   - Watch the drawing and type your guesses
   - The faster you guess correctly, the more points you earn
   - Pick a tomato, a rose or confetti and tap the drawing to throw it
6. The turn ends when everyone has guessed or time runs out. The next player then draws
7. A round is over once everyone has drawn. After the last round, the podium shows who won

## Installation & Setup

### Prerequisites
- Node.js (v14 or higher)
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
| `ALLOWED_ORIGINS` | same origin only | Comma-separated list of other origins allowed to connect |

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
├── package.json        # Dependencies and scripts
├── public/
│   ├── index.html     # Main HTML structure
│   ├── style.css      # Styling and animations
│   ├── game.js        # Client-side game logic
│   ├── ui-fx.js       # Drawing avatars, animations and other visual effects
│   ├── avatar-picker.js # Choosing or doodling an avatar
│   ├── clip.js        # Time-lapse video of a drawing
│   ├── throw.js       # Things thrown at the drawing
│   ├── doodles.svg    # Background pattern
│   ├── favicon.svg
│   └── fonts/         # Self-hosted fonts and their licenses
└── README.md          # This file
```

## Security Features
- Input validation on all user data
- Host-only game start authorization
- Drawing data validation to prevent malicious input
- Doodle avatars are small lists of whole numbers, never images or markup
- Limits on how often and how much players can throw
- Memory limits to prevent resource exhaustion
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

To add topics, edit the lists in `word-packs.js`. Other spellings or names to accept go in `wordAliases` in the same file.

## Contributing
This is a learning project demonstrating real-time multiplayer game development with WebSockets. Feel free to fork and extend it with new features!

## License
ISC
