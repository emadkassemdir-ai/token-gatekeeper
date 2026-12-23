# Knockabout

**[Play it in your browser](https://emadkassemdir-ai.github.io/token-gatekeeper/)**. Free, nothing to install, works on desktop, tablet and phone.

Pick a hero and jump into five games set on sky islands, in a volcano and around a little city.

| Game | What you do |
| --- | --- |
| **Sky Dash** | Three obstacle courses with checkpoints, medals and best times |
| **Lava Climb** | Climb a different tower each time while the lava rises |
| **Bomb Tag** | Pass the bomb before it goes off, against bots or friends |
| **Coin Factory** | Build a coin factory pad by pad; progress is saved |
| **Build** | Build your own levels, test them, and share them as a link |

Coins you collect unlock heroes and items to carry. There is no real money anywhere in the game.

## Controls

| | Desktop | Touch |
| --- | --- | --- |
| Move | `WASD` or arrows | Slide your left thumb |
| Look | Mouse (click the game first), scroll to zoom | Slide your right thumb |
| Jump | `Space`, hold to go higher | Jump button |
| Emotes, last flag, chat | `1` to `4`, `R`, `T` | On-screen buttons |

In Build: drag to orbit, right-drag or Shift-drag to pan, arrows to nudge, `Q`/`E` for height, `R` to turn, `Ctrl+D` to copy, `Ctrl+Z` to undo.

## Playing together

**Play together** opens a room for up to eight people with a five-letter code. Browsers connect straight to each other over WebRTC, introduced by the free public PeerJS service, so players in a room can see each other's IP address: share codes only with people you know. Some strict school or office networks block these connections. Coin Factory and Build are single player.

## Working on it

```bash
npm install
npm run dev      # local server
npm test         # physics, levels and sharing
npm run build    # production build in dist/
```

The tests include bots that finish every built-in course and climb 25 random lava towers, so a layout change that makes a level impossible fails the build.

```
src/sim/       movement, collision, level format, bots (no graphics)
src/levels/    the built-in courses, lava tower generator and tag arena
src/games/     the rules of each game
src/workshop/  the level builder
src/view/      heroes, level pieces and scenery
src/net/       rooms
```

## Credits

Characters, city and props are by [KayKit](https://www.kaylousberg.com); platforms, clouds and recorded sounds are by [Kenney](https://www.kenney.nl). All of them are CC0. Details are in [CREDITS.txt](public/models/CREDITS.txt). The game, its name and its levels are original.

## Deploying

Pushing to the default branch tests, builds and deploys to GitHub Pages.
