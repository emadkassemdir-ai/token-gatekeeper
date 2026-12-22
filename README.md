# Knockabout

**[Play it in your browser](https://emadkassemdir-ai.github.io/token-gatekeeper/)**. Free, nothing to install, works on desktop, tablet and phone.

You are a painted wooden peg doll, three inches tall, in a house full of giant toys.

| Game | What you do |
| --- | --- |
| **Shelf Scramble** | Three obstacle courses with checkpoints, medals and best times |
| **Bath Time** | Climb a new tower of toys each time while the water rises |
| **Jam Tag** | Pass the jam on before the timer runs out, against bots or friends |
| **Marble Works** | Build a marble factory pad by pad; progress is saved |
| **Workshop** | Build your own levels, test them, and share them as a link |

Buttons you collect buy hats. There is no real money anywhere in the game.

## Controls

| | Desktop | Touch |
| --- | --- | --- |
| Move | `WASD` or arrows | Slide your left thumb |
| Look | Mouse (click the game first), scroll to zoom | Slide your right thumb |
| Jump | `Space`, hold to go higher | Jump button |
| Emotes, last flag, chat | `1` to `4`, `R`, `T` | On-screen buttons |

In the Workshop: drag to orbit, right-drag or Shift-drag to pan, arrows to nudge, `Q`/`E` for height, `R` to turn, `Ctrl+D` to copy, `Ctrl+Z` to undo.

## Playing together

**Play together** opens a room for up to eight people with a five-letter code. Browsers connect straight to each other over WebRTC, introduced by the free public PeerJS service, so players in a room can see each other's IP address: share codes only with people you know. Some strict school or office networks block these connections. Marble Works is single player.

## Working on it

```bash
npm install
npm run dev      # local server
npm test         # physics, levels and sharing
npm run build    # production build in dist/
```

The tests include bots that finish every built-in course and climb 25 random bath towers, so a layout change that makes a level impossible fails the build.

```
src/sim/       movement, collision, level format, bots (no graphics)
src/levels/    the built-in courses, bath generator and tag arena
src/games/     the rules of each game
src/workshop/  the level builder
src/view/      toys, dolls, rooms and textures, all drawn in code
src/net/       rooms
```

Pushing to the default branch tests, builds and deploys to GitHub Pages.
