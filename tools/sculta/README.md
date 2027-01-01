# Sculta world-assets experiment

**Branch:** `experiment/sculta-world-assets`, based on DEV `0782f2502cd7411464c8d143d1a3dbfab7f75f6a`.
This is an original toy-like visual experiment, not a new engine or a production release.

## Play / compare

The experiment uses the authored models by default. Append `?assets=legacy` to the experiment preview to load the unmodified procedural models. Add `&graphics=low` or `&graphics=high` for the existing graphics profiles. Both modes retain the same collision, spawning, traffic spacing, controls and child-friendly behavior. If a generated asset chunk fails to load, the game falls back to its original art. The preview must keep the existing nonindexable branch behavior.

## Coverage

- All **15** road traffic types, including paint variants and both regional police light-bar frames. Existing single-mesh traffic pool remains intact. Wheel meshes on road traffic remain baked (no new per-wheel draw calls); dimensions are fitted to the DEV bounding boxes.
- All **9** standalone roadside animal species; wildlife keeps four stride-driven legs and moving heads. The crossing elk is also replaced, while the wildlife bridge structure and road clearance remain original.
- **49 of 69** roadside prop kinds receive full or partial new art, including traffic fixtures, excavation machinery, breakable snowman, trees, rocks, fencing, farm produce, sailboat and buildings. The dump bed still tips, the excavator has three linked joints (boom, stick and bucket), crane slews, windmill spins and the snowman breaks into the same three authored sections.
- Sea to Sky steam engine, driver wheels, tender, ore wagon and caboose; City elevated train; Farm biplane and spinning propeller. Movement, crossing, sound and timing logic are unchanged.
- Deliberately retained: specialized scene assemblies and landmarks (quarry, trench, unfinished building, waterfall, gondola/parking, chalet, ski slope, rink, sled hill, barn, pumpkin patch, harvest stand/ride, corn rows, glass tower, Science World, Canada Place, Harbour Centre, Steam Clock), Santa/sleigh/reindeer flypast, player school bus, terrain, road, and original user drawings. They need dedicated animation/clearance/placement and visual review rather than blanket replacement.

## Rebuild (development only)

Pinned upstream [Sculta 0.6.0](https://www.npmjs.com/package/sculta-3d/v/0.6.0) ([source](https://github.com/wrong-nebula/sculta), MIT). Python 3 and NumPy are required only for the offline baker. Obtain the pinned CLI package, verify its npm tarball integrity, then run:

```sh
python3 tools/sculta/bake.py --cli /path/to/sculta-3d/bin/sculta.mjs --work /tmp/leo-sculta
```

`author.py` authors original named scenery in game metre coordinates and emits Sculta-Pipe recipes. The baker runs `eval --strict --scene`, validates each exported GLB mesh is watertight and has zero non-manifold edges, resolves GLB node transforms including instancing, converts materials to palette colors, and preserves the authored part pivots. It packs indexed positions (millimetre precision for these models), normals, colors, and indices into generated TypeScript under `src/assets/sculta/`. Optional `--reuse` is for a known scratch directory using the same pinned tool and byte-identical recipe; omit it for a fresh reproducibility check. The GLBs and source previews are scratch outputs, not runtime downloads.

The client imports only needed asset categories at startup, then uses Three.js BufferGeometry and the existing pooling/instancing code. No Sculta package, WASM, GLTF loader, remote AI or runtime authoring dependency is bundled. No external services or paid credits are used. Catalog JSON `metrics.json` is generated from GLB index counts, not a browser/performance benchmark.

## Acceptance

- `npm run typecheck`, `npm run lint`, `npm run test`, `WORKERS_CI_BRANCH=experiment/sculta-world-assets npm run build`.
- `tests/unit/scultaAssets.test.ts`: all traffic variants, fitted bounds, palette frames, articulated legs and bucket motion, snowman fragments, rail/air meshes. Existing tests remain available.
- Real A/B smoke with a DEV server: `node tools/sculta/smoke.mjs http://localhost:5173 /tmp/leo-sculta-ab`. Optional `CHROMIUM_PATH`, otherwise Playwright Chromium. Check six worlds, graphics and shader errors. The sample FPS is desktop software-rendering evidence only, not a mobile benchmark.
- Compare actual model silhouette, spawn clearance, lighting, traffic, draw calls, triangle counts and FPS on the older Android device. The experiment is not a deployment or an acceptance decision.

The single-model road traffic triangle sum falls from 26,742 to 18,448 across the 15 kinds (31.0% fewer, before color variants, excluding separate shadows/headlights). The full 71-model catalog totals 61,078 triangles across unique generated scenes, not triangles per frame. Some detailed props have more triangles than their previous forms and three excavator joints add two instanced draw calls; assess in the actual scene. Preview asset inputs use a magenta paint marker, recolored in the game, not a final exterior paint.
