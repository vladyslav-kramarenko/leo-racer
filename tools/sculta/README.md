# Sculta world-assets experiment

**Branch:** `experiment/sculta-world-assets`, based on DEV `0782f2502cd7411464c8d143d1a3dbfab7f75f6a`.
This is an original toy-like visual experiment, not a new engine or a production release.

## Play / compare

The experiment uses the authored models by default. Append `?assets=legacy` to the experiment preview to load the unmodified procedural models. Add `&graphics=low` or `&graphics=high` for the existing graphics profiles. Both modes retain the same collision, spawning, traffic spacing, controls and child-friendly behavior. If a generated asset chunk fails to load, the game falls back to its original art. The preview must keep the existing nonindexable branch behavior.

## Coverage

- All **15** road traffic types, including paint variants and both regional police light-bar frames. Existing single-mesh traffic pool remains intact. Wheel meshes on road traffic remain baked (no new per-wheel draw calls); dimensions are fitted to the DEV bounding boxes.
- All **9** standalone roadside animal species; wildlife keeps four stride-driven legs and moving heads. The crossing elk is also replaced, while the wildlife bridge structure and road clearance remain original.
- **69 of 69** roadside prop kinds receive full or partial new art (68 standalone assets, plus the elk inside the original wildlife bridge), including traffic fixtures, excavation machinery, breakable snowman, trees, rocks, fencing, farm produce, sailboat and buildings. The dump bed still tips, the excavator has three linked joints (boom, stick and bucket), crane slews, windmill spins and the snowman breaks into the same three authored sections.
- Sea to Sky steam engine, driver wheels, tender, ore wagon and caboose; City elevated train; Farm biplane and spinning propeller. Movement, crossing, sound and timing logic are unchanged.
- All 20 complex assemblies now have original baked body and moving-part meshes: open pipe trench, quarry/haul truck, building/hoist, waterfall, gondola/parking, chalet, ski slope/chairs/skiers, ice rink/skaters, sled hill, barn/mill, pumpkin patch, harvest stand, tractor ride with three passenger wagons and hitches, corn rows, glass tower, Science World (true faceted lattice), Canada Place, Harbour Centre, and steam clock. The terrain cutout, exclusion rectangles, part pivots, motions, duty cycles, unlit flags, and tower tint metadata match legacy. The 20 use five additional on-demand groups. Existing separate night glows stay in place.
- Deliberately retained: wildlife bridge structure, Santa/sleigh/reindeer flypast, player school bus, terrain, road, original user drawings, and night-glow overlay geometry. These are outside this follow-up's 20-assembly scope.

## Rebuild (development only)

Pinned upstream [Sculta 0.6.0](https://www.npmjs.com/package/sculta-3d/v/0.6.0) ([source](https://github.com/wrong-nebula/sculta), MIT). Python 3 and NumPy are required only for the offline baker. Obtain the pinned CLI package, verify its npm tarball integrity, then run:

```sh
python3 tools/sculta/bake.py --cli /path/to/sculta-3d/bin/sculta.mjs --work /tmp/leo-sculta
```

`author.py` and `complex.py` author original named scenery in game metre coordinates and emits Sculta-Pipe recipes. The baker runs `eval --strict --scene`, validates each exported GLB mesh is watertight and has zero non-manifold edges, resolves GLB node transforms including instancing, converts materials to palette colors, and preserves the authored part pivots and optional placement/cutout/tint/unlit metadata. It packs indexed positions (millimetre precision for these models), normals, colors, and indices into generated TypeScript under `src/assets/sculta/`. Optional `--reuse` is for a known scratch directory using the same pinned tool and byte-identical recipe; omit it for a fresh reproducibility check. The GLBs and source previews are scratch outputs, not runtime downloads.

The client imports only needed asset categories at startup, then uses Three.js BufferGeometry and the existing pooling/instancing code. No Sculta package, WASM, GLTF loader, remote AI or runtime authoring dependency is bundled. No external services or paid credits are used. Catalog JSON `metrics.json` is generated from GLB index counts, not a browser/performance benchmark.

## Acceptance

- `npm run typecheck`, `npm run lint`, `npm run test`, `WORKERS_CI_BRANCH=experiment/sculta-world-assets npm run build`.
- `tests/unit/scultaAssets.test.ts`: all traffic variants, fitted bounds, palette frames, articulated legs and bucket motion, snowman fragments, rail/air meshes. Existing tests remain available.
- `tests/unit/scultaComplexAssets.test.ts`: all 69 prop kinds (bridge handled separately), exact legacy metadata and moving-part contracts across the 20, mesh integrity/envelope checks, and raycast tests for open trench, skiing/sled surfaces, gondola clearance, skating ellipse and harvest oval track.
- Real A/B smoke with a DEV server: `node tools/sculta/smoke.mjs http://localhost:5173 /tmp/leo-sculta-ab`. Optional `CHROMIUM_PATH`, otherwise Playwright Chromium. Check six worlds, graphics and shader errors. The sample FPS is desktop software-rendering evidence only, not a mobile benchmark.
- Compare actual model silhouette, spawn clearance, lighting, traffic, draw calls, triangle counts and FPS on the older Android device. The experiment is not a deployment or an acceptance decision.

The original Sculta pass reduced the single-model road traffic triangle sum from 26,742 to 18,448. The Jan 1 visual-quality pass increases it to 24,224 (9.4% below the original DEV sum), before color variants and excluding separate shadows/headlights. The catalog remains 91 unique scenes; see metrics.json for post-polish source geometry counts, not triangles per frame. For the 20 complex scenes, the sum is 68,032 low-detail legacy vs 76,900 Sculta (+13.0%); their existing animated-part draw-call counts are unchanged. Those figures describe the initial complex-scenery pass; the Jan 1 pass updates the parked cars in gondolaParking too. The more detailed landmarks and terrain have more triangles, while the ride, waterfall, pumpkin patch and stand are lighter. These are source geometry counts, not a frame or mobile benchmark. Some detailed props have more triangles than their previous forms and three excavator joints add two instanced draw calls; assess in the actual scene. Preview asset inputs use a magenta paint marker, recolored in the game, not a final exterior paint.


## Jan 1, 2027 quality pass

Phone screenshots revealed dark slab-like cabins and overly basic trucks. The pass builds on the authored catalog rather than adding new types. All 15 road vehicles (plus the BC police frame), the nine standalone animals and the standalone excavator are revised. Individual windshield and rear/side panes, painted cabs, contrast grilles/lights, roof curves, shaped tyre sidewalls and tractor treads/fenders are baked into the existing traffic mesh; mixer barrel is tapered and angled with matching painted bands, hopper, chute and ladder. The dump bed and excavator joints retain their pivots, and existing animated animal groups remain. Model-specific smoothing is done offline per curved primitive without crossing hard boundaries by averaging existing face normals within an angle threshold. Gondola parking inherits the car/pickup revisions. No new runtime model loader, material, texture, or per-vehicle draw call. Scene density and the player bus are unchanged. Geometry and software-WebGL smoke are not physical Android performance evidence.

## Jan 1 quarry and construction-neighborhood pass

The giant quarry hauler (not the road dump truck) has a new Sculta-authored cab, separate engine compartment, framed glazing, grille, lights, access ladder, rails, shaped ribbed open rock bed, visual hoist cylinders, rails and treaded tires. 2,020 → 2,528 triangles for the single moving group; the quarry terrain is byte-identical, maneuver pivot, radius, angle and period unchanged. The hoist cylinders are visual only; no new tipping animation. A two-triangle projected shadow follows its existing moving group (one instanced draw call; no shadow map).

Construction now alternates active sites and a fictional Lower Mainland suburban district. New original lightweight home blocks (finished detached houses and townhouses), paved sidewalks, lawns and tree belts are merged into static vertex-colored scenery with a fixed chunk pool. An occasional four-way junction has a transverse road, lane markings, side-street stop bars and a car/pickup reusing traffic geometry; no new route or steering behavior. Side traffic yields to the approaching player (including acceleration) and longitudinal NPCs, and main-traffic spawning is guarded during crossing. The traffic-off setting hides side traffic. Background composition is independent of the Sculta/legacy traffic model comparison. Other worlds are unchanged. The added district geometry is procedural static scenery, not another Sculta runtime dependency.

## Jan 1 connected Langley-inspired district

The experimental Construction world uses a fictional, deterministic 20-chunk (800 m) plan rather than alternating isolated suburban inserts and random desert props. Four cross streets separate blocks (first at 100 m); a continuous sidewalk, green verge and tree line join the finished and active parcels. A 3-storey timber-frame townhouse build and partially clad building share a site; a separate 10-storey skeleton has a crane and supporting material yard; foundation and pipe works occupy their own lots. Opposite the works are completed townhomes, midrise apartments and a 12-storey apartment tower fronted by a playground with slide, swings and bench. The quarry retains a three-chunk reserved industrial footprint on the outskirts. Interactive shoulder cones remain only on active work sides, away from intersections. The existing cross-traffic gap and traffic-off behavior is preserved. Twenty cached vertex-colored static block geometries replace random plot scenery without introducing a runtime Sculta dependency; the already-baked Sculta machinery is reused. The fictional district is not a map or exact replica of Langley.

Two finished apartment courtyards instead have stone fountains with painted pool surfaces, low planted beds and benches. Each fountain uses one shared, gently animated low-poly water-stream mesh (no particle system or transparent material); a separate landscaped park features a small decorative pond. The playground at the first completed 12-storey building stays intact.

Construction also has a silent distant twin-engine passenger-aircraft flypast, inspired by Lower Mainland airport traffic without claiming a real flight path. A single merged original silhouette follows the existing pooled RoadFlypast path above the tallest buildings, with no collision gameplay, sound, particles or airline markings.

### Construction visual follow-up

The transverse roads now physically clip the main road, grass verge, pavement and curb to the same crossing edges (including on curves) using pooled strip index buffers. The side-street asphalt is at the same elevation as the main road, with no grass or sidewalk intersections. Replaced the solid fountain tubes with a single shared bounded buffer of animated soft water droplets, splash and fading ripple points. The passenger jet now leaves two soft white contrails in world space, fading independently for about 5.3 seconds. The two effects use tiny procedural sprite textures, no external media, collision, or added audio; one point draw call per visible fountain or contrail.

### Jan 1 stable traffic and wooded Construction horizon

The shared soft-contact solver now plans against a straight NPC footprint with a safety margin, retains the selected bypass side until past the encounter (unless the bypass itself becomes obstructed), and rate-limits/eases the body yaw. Actual swept rotated-footprint contact checks remain in use; overtaking and stop-arm instructions still take precedence. Pooled traffic resets its remembered target on respawn. Regression tests cover boundary oscillation and bounded rotation.

Construction alone replaces the old independent faceted hills with three continuous, colored radial terrain layers: near wooded foothills, middle evergreen ridges and a muted distant mountain skyline. Hundreds of compact two-tier evergreen silhouettes are baked into the same static indexed geometry. The road-facing valley is intentionally open; distant fog begins farther away for clearer district landmarks. This fictional Lower Mainland profile uses one horizon mesh/draw call, no texture assets or dynamic shadows, with a tested maximum of 28,000 triangles. Physical mobile performance and visual acceptance remain playtest gates. No Sculta runtime dependency is introduced.

### Jan 1 articulated excavation and distant traffic

The standalone excavator and the open pipe-trench machine now share a ten-second dig, curl, lift, slew, dump and return cycle. Separate authored house/boom/stick/bucket/soil groups preserve articulated pivots through a two-link inverse-kinematics solution; the trench scoop reaches below ground and lifts clear of the retaining wall. A small pooled soil load grows during scooping and shrinks/falls during tipping; the terrain, trench cutout, and spoil pile stay static. Both original fallback and baked meshes use the same animation; no physics, audio, particles, or runtime Sculta dependency. The two strict offline exports increase source geometry from 2,204 to 2,304 and 5,196 to 5,308 triangles respectively. Extra groups are instanced, and inactive excavation groups and empty soil groups are hidden.

Only Construction extends the road pool by one forward chunk, camera far plane from 260 to 310 m, and fog end from 250 to 285 m. Subsequent traffic spawns 290–310 road metres ahead, beyond full fog, instead of appearing in the visible approach; the initial sparse traffic is seeded before the first rendered driving frame. Existing traffic density caps remain unchanged, and the age cutoff no longer removes Construction traffic in the visible approach. The extended foreground and horizon can add rendering work; physical Android FPS remains to be measured.

### Jan 1 rotating concrete mixer refinement

The road mixer has a separate Sculta-baked drum with a rounded 28-sided double-tapered shell, asymmetrical diagonal white paintwork, roller track and recessed rear opening. Fixed chassis now includes a water tank, drive/support assemblies and rear chute support. The drum rotates at 0.9 rad/s (about 8.6 RPM) around its inclined authored axle, independent of the chassis/vehicle motion. The fitted drum matrix applies rotation before the full-model non-uniform fit to avoid pivot drift, and the body uses the authored normals with a smooth shared Lambert material. Static joined geometry is retained for original collision dimensions and non-animated consumers. The original `?assets=legacy` comparison remains unchanged. No new objects during a drive: one additional shared-geometry mesh per preallocated slot in a mixer-enabled world, hidden except on active mixers; one extra draw call per visible mixer. Source geometry rises from 2,472 to 4,544 triangles, and the sum of the 15 unique road vehicle models remains below the original DEV total. Strict export, full-cycle axle/footprint and pool reuse tests, and local WebGL checks verify animation; physical mobile performance remains unmeasured.
