# WAN Replay

How long should a branch wait before returning to fiber after a fault? Replay the same probe history under two policies and inspect each route change. Runs entirely in the browser with no dependencies.

![WAN Replay showing a simulated unstable fiber connection](template/previews/preview.png)

## Try it in a minute

Run `pnpm dev` and visit http://localhost:8080.

1. Start with **Unstable fiber**. The default 2/12 policy loses 2 seconds and changes routes 4 times. The 3/5 baseline loses 6 seconds and switches 6 times.
2. Lower the restore threshold to see what happens when fiber briefly recovers. Compare route changes with time spent offline.
3. Choose **Both links down**. Even instant failover cannot avoid the 30-second shared outage.
4. Import [sample.csv](template/sample.csv) and set both sliders to 2. Export the route changes. Expect LTE at second 2 and fiber at second 5.

These are synthetic examples. A longer recovery window may reduce flapping while increasing use of metered LTE.

## Model and limits

Each row describes one second. Both links are probed independently. Start on fiber, process the probes, select a route, then count that second as offline if the selected route is down.

- After N consecutive failures on the active route, switch if the other route is up. If both fail, retain the route and continue counting misses.
- On LTE, return after M consecutive successful fiber probes. An LTE failure meeting N can trigger an earlier return.
- Switching is instantaneous. The model excludes session resets, routing convergence, latency and bandwidth. It does not configure or contact a router.

Use the exact CSV header `second,fiber,lte`, consecutive integer seconds from zero, and 1 for reachable or 0 for unavailable. Limit input to 86,400 rows and 1.2 MB. The event table shows up to 50 changes and the export includes all of them.

## Engineering notes

The deterministic state machine in [engine.js](frontend/src/engine.js) is separate from browser rendering and file handling in [app.js](frontend/src/app.js). Each policy uses one linear pass and stores a state per second for the timeline. Adjacent equal states render as a single SVG rectangle.

Run `pnpm test` with Node 24. Tests include malformed traces, emergency failback and all 256 four-second traces under immediate switching.

## Workspace

Use Node 24, pnpm 10.28.2 and Python 3 for local development. Run `pnpm install --frozen-lockfile` and `pnpm build` to combine `frontend/src` with `template/index.html` in `frontend/dist`. Alternatively serve the source with `docker compose up`. Both servers accept PORT from .env.
