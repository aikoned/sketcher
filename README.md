# Sketcher
A multiplayer drawing guessing game

## Overview
Sketcher is a real-time multiplayer web game where players take turns drawing and guessing topics. One player (the sketcher) is randomly selected to draw while others compete to guess what they're drawing. The faster you guess correctly, the more points you earn!

## Features
- **Multiplayer Lobbies**: Create or join game lobbies with unique codes
- **Random Sketcher Selection**: Fair random selection of who draws each round
- **Topic Choices**: Sketcher gets 3 random topics to choose from
- **Real-time Drawing**: All players see the drawing as it happens
- **Competitive Scoring**: 
  - Guessers earn points based on speed and order (100pts for first, decreasing by 20pts per position)
  - Bonus 20pts for guesses within 30 seconds
  - Sketcher earns 25pts per correct guess
- **Drawing Tools**: Color picker, adjustable brush size, clear canvas
- **Responsive Design**: Works on desktop and mobile devices

## How to Play
1. Enter your name on the welcome screen
2. Create a new lobby or join an existing one with a lobby code
3. Wait for at least 2 players, then the host starts the game
4. If you're the sketcher:
   - Choose one of 3 random topics
   - Draw it using the canvas tools
   - Earn points when others guess correctly
5. If you're a guesser:
   - Watch the drawing and type your guesses
   - The faster you guess correctly, the more points you earn
6. After everyone guesses or the round ends, see the final scores
7. Start a new round to play again!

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

## Technology Stack
- **Backend**: Node.js, Express, Socket.io
- **Frontend**: HTML5, CSS3, JavaScript (vanilla)
- **Real-time Communication**: WebSockets via Socket.io
- **Drawing**: HTML5 Canvas API

## File Structure
```
Sketcher/
├── server.js           # Backend server and game logic
├── package.json        # Dependencies and scripts
├── public/
│   ├── index.html     # Main HTML structure
│   ├── style.css      # Styling and animations
│   └── game.js        # Client-side game logic
└── README.md          # This file
```

## Security Features
- Input validation on all user data
- Host-only game start authorization
- Drawing data validation to prevent malicious input
- Memory limits to prevent resource exhaustion
- Proper disconnection handling

## Topics Available
The game includes 40 different topics to draw including: Cat, Dog, House, Tree, Car, Flower, Sun, Moon, Mountain, Beach, Pizza, Hamburger, Ice Cream, Rainbow, Butterfly, Fish, Bird, Elephant, Castle, Robot, Rocket, Guitar, Piano, Camera, Book, Computer, Phone, Watch, Glasses, Hat, Shoe, Chair, Table, Cup, Bottle, Umbrella, Balloon, Clock, Key, and Heart.

## Contributing
This is a learning project demonstrating real-time multiplayer game development with WebSockets. Feel free to fork and extend it with new features!

## License
ISC
