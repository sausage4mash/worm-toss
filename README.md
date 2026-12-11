# Worm Toss

[Play Worm Toss in your browser](https://sausage4mash.github.io/worm-toss/)

A 3D court game built with Three.js and Vite. You control the turquoise worm on the near half. Get the ball past the orange CPU and be first to **10 points**.

## Quick start

Use Node.js 22 and npm. From the project folder, run

```sh
npm install
npm run dev
```

Open the local URL that Vite prints in a browser with WebGL 2 support.

## Play a rally

1. Aim on the far half. The dotted arc shows your toss, and the turquoise ring marks where the ball will drop to cup height.
2. Hold and release to throw. A tap lobs the ball. Holding for 0.75 seconds gives you maximum speed. Try charging toward one corner, then switching sides just before you let go.
3. Watch for the gold ring on your half. Click it or move into it before the outer circle shrinks. Your cup catches automatically. Get your next toss away before the hold timer runs out.
4. The first floor contact awards a point to the other side. The winner of the point serves next. Both worms return to their starting positions.

| Action | Mouse or touch | Keyboard |
| --- | --- | --- |
| Move | Click, tap or drag on your half | WASD or arrow keys |
| Aim | Point or drag on the far half | IJKL |
| Charge and toss | Hold on the far half, then release | Hold and release Space |
| Pause or resume | Pause button, then Resume | Esc or P |
| Toggle sound | Speaker button | M |
| Rematch after a win or loss | Play again | R |

Choose **Easy**, **Normal** or **Hard** from the difficulty button. Faster opponents read your wind-up and cover more ground. Look for an opening on the opposite side after a winning shot.

**Hold time** in **Physics Lab** gives you 3 seconds by default. Choose 1–8 seconds or slide all the way left for **Off**. On your serve the timer starts when you begin charging. On a return it starts the moment you catch the ball. Watch the ring around your worm. When time runs low, the ring turns orange, the ball wobbles and a double beep warns you to toss. At zero the ball rolls off the cup and the CPU scores when it hits the floor.

Opening **Physics Lab** pauses play and freezes the countdown. Changing the hold limit restarts an active countdown. You can also adjust gravity, toss power, catch tolerance and movement speed. Gravity and power apply to the next toss. Reset physics restores the defaults. New matches keep your current settings until you reload the page.

## Development

- `npm test` runs gameplay regression tests with the Node.js test runner.
- `npm run build` creates the production files in `dist/`.
- `npm run preview` serves the most recent production build locally.

The match runs on a fixed 60 Hz simulation in `src/match.js`. The preview and actual flight share the same trajectory calculation in `src/physics.js`. Three.js renders the arena, worms and ball. The game draws its textures locally and synthesizes the sound effects with Web Audio.

## GitHub Pages

Select **GitHub Actions** under **Settings → Pages → Build and deployment → Source** in the repository. The [Pages workflow](.github/workflows/pages.yml) runs the tests, builds the game, and publishes `dist/` when you push to `main`. You can also start it manually from the Actions tab.

The build uses relative asset paths so the game works under a repository path such as `/worm-toss/`. Share the live URL shown in the Pages settings. Visitors only need a WebGL 2 browser.
