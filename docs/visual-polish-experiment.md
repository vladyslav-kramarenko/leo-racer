# Visual polish experiment

Scope: independent branch from DEV. General rendering principles rather than a recreation of any reference game. Preserve toy-like readability, input, sessions and existing worlds. No new audio or collection of data.

## Phase 1 — Winter, baked art direction (implemented here)
- Periodic deterministic multi-scale snow and asphalt/slush color tiles. Same 256×256 terrain and 256×512 road RGBA textures, same geometry, material model, draw calls and texture count by design. No extra render pass or real-time noise.
- Warm/cool lighting balance in Winter only, existing lane markings on top.
- In this branch select Winter; compare default with `?visual=classic`. Both can be combined with `graphics=low`, `noshadows` or `high`. Other worlds retain classic visuals.
- Measure on real mobile after warm-up; compare equal route, graphics profile, traffic and viewport.

## Next independent increments
1. Construction: natural terrain/grass transitions and pooled roadside scenery.
2. Distance layers and instanced variants, use LOD only where profiling demonstrates benefit.
3. Bake/localize light halos and contact shadows; test City and Winter.
4. Selective material roughness/reflection for vehicles and landmarks; keep low mode fallback.
5. Optional real postprocess bloom and grading on capable devices only, with explicit opt-out if needed.
6. Adaptive device profiling, after measurements. Preserve 30 FPS old/60 FPS capable targets; no unsupported promises.

Measurement: same device and route, 30–60 s steady runs after warm-up, median FPS and p95 frame time, draw calls, triangles, buffer size, shader errors and temperatures if available. Compare screenshots at matching locations. Verify brake/steering/world changes and timed session. Do not merge or release until approval. See [master #15](https://github.com/vladyslav-kramarenko/master/issues/15).
