# Leo Racer

> **A little driving world for little drivers.**
> Drive. Draw. Watch your world come alive.

> ⚠️ **Public alpha.** Expect rough edges. AI processing is disabled in the public build; drawings stay on your device.

Leo Racer is a browser driving toy for children aged 2–4.

Tap Leo on the welcome screen for a little bounce and a friendly, synthesized cub roar. Start Driving remains the separate action to begin the game.

- **Always moving:** the yellow school bus is always driving.
- **Instant control:** the child takes the wheel at any moment, with keyboard, a real steering wheel, or a tablet tilted like a wheel.
- **Can't fail:** there are no crashes, no game over and no way off the road.
- **Autopilot:** when the child lets go, autopilot gently takes over again.
- **Drawings:** parents can photograph a child's drawing, and it shows up in the world, standing by the road or driving along it.

**Works with a keyboard or a real steering wheel. No hardware required.**

| Construction | Sea to Sky |
| --- | --- |
| ![Construction world](docs/images/construction.jpg) | ![Sea to Sky world](docs/images/nature.jpg) |
| **Farm** | **City** |
| ![Autumn Farm world](public/worlds/farm.jpg) | ![Night City world](public/worlds/city.jpg) |

**Nature — a Banff-inspired forest with wildlife overpasses.**

![Nature forest world](public/worlds/nature-forest.jpg)

**Winter — a ski village with snowy firs, chairlifts, skiers, a skating pond and chalets.**

![Winter ski village](public/worlds/winter.jpg)

| Brake: the tail lights flash | Gentle end of a timed session |
| --- | --- |
| ![Braking](docs/images/brake.jpg) | ![All done screen](docs/images/all-done.jpg) |

## Features

- **Six worlds:** Construction, Sea to Sky, Nature, Winter, Farm and City. All are endless and pure data presets on one engine. Props are animated: cranes turn, windmills spin, traffic lights cycle.
  Sea to Sky has the sea, snowy mountains, a gondola and a historical steam freight train. Nature is a forest with wild animals and wildlife overpasses.
  Winter has falling snow, a moving chairlift and skiers, ice skaters with hockey goals, a sled hill, warm chalet windows and chimney smoke, snowmen, snow forts, foxes and white hares. Snowplows and pickups carrying skis drive along the cleared road.
  Santa occasionally flies across the road in a red sleigh with four galloping reindeer and a stack of gifts, waving to the bus.
  Farm is an autumn harvest world: pumpkin patches with bunting and scarecrows, roadside produce stands, golden corn, fallen leaves and orange/red trees alongside barns, hay bales, cows and sheep.
  A yellow utility biplane with a spinning propeller occasionally flies across the Farm road above the fields.
  A harvest tractor pulls three open wagons of visitors around a dirt oval beside the road, with hay bales, pumpkins and autumn bunting.
  City is Vancouver-inspired at night: a moon and stars over the seawall, glowing tower windows, neon shop fronts, warm street lamps, bus headlights and illuminated SkyTrain windows. Cherry blossoms and simplified landmarks retain their toy silhouettes.
- **Many inputs:**
  - Keyboard steering, brake and horn.
  - Any gamepad or steering wheel via the Gamepad API, with a calibration wizard.
  - Tablet tilt steering.
  - A big touch brake zone at the bottom of the screen; tap elsewhere to honk (except the reserved parent-menu corner).
  - Parent Menu → Play → Default horn selects and previews the horn for touch and Space/H. The new two-tone Bus horn is the default; the original six wheel and number-key sounds remain unchanged.
- **Manual ↔ autopilot:** any steering takes over instantly. Autopilot blends back in after 8 s idle. There are no visible modes.
- **Haptic feedback:** on controllers exposing browser vibration, a short impulse marks a traffic overlap and gentle repeated pulses mark outward steering at the road boundary. Wheel torque effects require a native bridge; the browser feature is rumble only. Wheel setup has **Test vibration**, and Diagnostics shows its availability.
- **Built-in traffic:** cars, trucks, tractors and buses drive in their lanes and make way for the school bus. Parents set the density: Off, Low, Normal or Busy.
  - **Police:** a police SUV with a red/blue light bar flashing at 1.5 Hz (below the 3 Hz photosensitivity limit) drives in Sea to Sky and City.
  - **Sports car:** an 80s wedge supercar zooms past the bus on the Sea to Sky highway and drives calmly in City.
- **Draw Your World:** the photo is resized and its metadata stripped on the device. Parents choose MOVES or STAYS. Optional AI cleanup is available only in explicitly enabled development builds.
  - A drawing that STAYS stands by the road.
  - A drawing that MOVES drives in a lane or alongside the road.
  - Each drawing has a frequency: Rare, Normal or Often.
- **Play-time limit:** Unlimited, or 5, 10, 15, 20 or 30 min. At the limit, the bus pulls over and stops softly, the engine fades, and the screen says "ALL DONE!". Only a parent can start another session.
- **Parent Menu:** hold `Esc` for 2 s or hold the top-left **Parents · Hold 2s** control until its progress ring fills. It has drawings, wheel calibration, tilt, play time, traffic, world, sound, fullscreen, diagnostics with export, and the privacy note.
- **Local-only diagnostics:** nothing is sent anywhere.

## Controls

Hold `↑` / `W` for **3× cruising speed**. The calibrated accelerator pedal varies the multiplier linearly from **1.5× to 3×** over its active travel (the first 10% ignores jitter). Pressing the accelerator produces a distinct rising engine sound. Release to return smoothly to normal speed. Braking takes priority. Configure pedals in Parent Menu → Calibrate Wheel → Calibrate brake pedal / Calibrate accelerator pedal.

The wheel can shift through five forward gears. Defaults are button 5 for up and button 4 for down (Gamepad API indices); use **Calibrate Wheel → Assign gear buttons** to bind your paddles or sequential shifter. A press shifts once, holding does not repeat, and shift buttons do not honk. Gear 3 is the default and preserves the original cruise speed. Gas multiplies the selected gear's base speed; braking still takes priority.

| Gear | Base speed multiplier | Engine pitch multiplier |
| --- | --- | --- |
| 1 | 0.65 | 1.45 |
| 2 | 0.85 | 1.20 |
| 3 | 1.00 | 1.00 |
| 4 | 1.20 | 0.84 |
| 5 | 1.45 | 0.72 |

| Who    | Action                         | Keyboard            | Wheel / gamepad   | Tablet                          |
| ------ | ------------------------------ | ------------------- | ----------------- | ------------------------------- |
| Child  | Steer                          | `←` `→` / `A` `D`   | Steering axis     | Tilt the tablet like a wheel    |
| Child  | Brake (hold; release to go on) | `↓` / `S`           | Calibrated brake pedal | Press the bottom of the screen  |
| Child  | Speed boost (hold)            | `↑` / `W`: 3×       | Accelerator: 1.5×–3× | —                               |
| Child  | Horn                           | `Space` / `H`       | Any button        | Tap above the brake zone (except parent corner) |
| Parent | Parent Menu                    | Hold `Esc` 2 s      | —                 | Hold Parents for 2 s          |

## Browser support and tested hardware

- **Browsers:** current Chrome, Edge, Firefox and Safari, desktop and tablet. WebGL is required.
- **Primary device:** Surface Book 3 with a Chromium-based browser.
- **Steering wheel:** tested with a **Logitech MOMO Racing**. Other wheels and gamepads work through the generic Gamepad API plus calibration. See [docs/hardware-testing.md](docs/hardware-testing.md).
- **Tablet tilt:** uses the DeviceOrientation API. iOS asks for motion permission when START is pressed.

## Quick start

Requires **Node.js 22.13+** (24 LTS recommended; see `.nvmrc`).

```bash
npm install
npm run dev                 # http://localhost:5173
```

The default development and production builds use local drawings only. For isolated AI development, run `npm run db:migrate:local` and `npm run dev:ai` (uses `wrangler.ai-dev.jsonc` and the mock provider by default). Never set `LEO_AI_DEV=1` in the public build.
In dev mode, `?debug` shows the diagnostics overlay.

| Script               | What it does                                           |
| -------------------- | ------------------------------------------------------ |
| `npm run dev`        | Vite dev server with the Worker running locally (Cloudflare Vite plugin) |
| `npm run build`      | Typecheck + production build                           |
| `npm run preview`    | Build and preview the production bundle locally        |
| `npm run typecheck`  | `tsc -b` for app, worker and tooling                   |
| `npm run lint`       | ESLint                                                 |
| `npm run test`       | Vitest unit tests                                      |
| `npm run test:e2e`   | Playwright browser tests (run `npx playwright install chromium` once) |
| `npm run deploy`     | Build and `wrangler deploy`                            |

## Architecture

```mermaid
flowchart LR
  subgraph DRIVE
    K[Keyboard] --> IM[InputManager<br/>steering -1..1 · brake · horn]
    G[Gamepad / wheel] --> IM
    T[Tablet tilt] --> IM
    TB[Touch brake] --> IM
    IM --> MX[SteeringMixer<br/>manual ↔ autopilot]
    AP[Autopilot] --> MX
    MX --> VC[VehicleController<br/>soft + hard lane limits]
  end
  subgraph WORLD
    P[World preset data] --> WM[WorldManager<br/>road · chunks · props · bands]
    TR[TrafficManager]
  end
  subgraph CREATE
    D[Photo] --> PP[Resize + strip EXIF] --> DM[DrawingManager<br/>IndexedDB] --> SP[Drawing sprites]
  end
  S[SessionManager<br/>play-time limit] --> MX
  VC --> WM
```

The game core is fully client-side. If the network, the AI service or D1 fails, driving keeps working.
Details: [docs/architecture.md](docs/architecture.md) · [docs/ai-processing.md](docs/ai-processing.md).

## Privacy

The public build has no accounts, analytics, ads, AI provider or drawing upload endpoint. Drawings are resized and stored locally in IndexedDB and can be deleted from Manage Drawings. The optional AI development build is separate and must not be enabled in public deployments.

**Privacy-first by design.** Because Leo Racer is intended for young children, Google Analytics (GA4), advertising trackers and visitor-level tracking are intentionally excluded. The game does not need analytics to function. Any future audience measurement should be aggregate, avoid persistent visitor identifiers, and be reviewed for child-privacy requirements before enabling it. Cloudflare Web Analytics is a candidate, not an enabled feature.

[Play Leo Racer](https://leo-racer.kramarenko.info/) · An independent project by [Vladyslav Kramarenko](https://kramarenko.info/).

## Deploying to Cloudflare (public alpha)

Connect the repository to a Worker named `leo-racer` in Cloudflare Workers & Pages. Use production branch `main`, build command `npm run build`, deploy command `npx wrangler deploy`. Do not set `LEO_AI_DEV` or any AI secrets. The default Wrangler config needs no D1 database. Attach the production custom domain `leo-racer.kramarenko.info` in the Cloudflare dashboard after deployment. CI runs typecheck, lint, unit tests, production build and browser tests on pull requests.

### Separate development Worker

Connect `dev-leo-racer` to the same repository with production branch `dev`, build command `npm run build`, deploy command `npx wrangler deploy`, and build variable `CLOUDFLARE_ENV=dev`. Set this in Workers Builds, not runtime variables. The `dev` environment in `wrangler.jsonc` targets `dev.leo-racer.kramarenko.info` with workers.dev and preview URLs disabled. Leave `CLOUDFLARE_ENV` unset on the production Worker. Neither public environment uses AI or D1. The production HTML is indexable; the DEV and local development HTML retain `noindex, nofollow`. Both use the production canonical URL and social preview metadata.

## Testing with families

See [docs/family-testing.md](docs/family-testing.md) for what to observe and how to share diagnostics without personal data.

## Roadmap

The next steps are tracked in [leo-racer-post-mvp-roadmap.md](leo-racer-post-mvp-roadmap.md).
After that come Color Your Vehicle (printable templates), more animation and weather. Phone-to-TV drawing upload comes only once families use drawings regularly.

## License

There is no open-source license yet: all rights reserved.
Third-party components are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). All 3D models, textures and synthesized sounds are original and procedurally generated. Santa's recorded voice is by Bollenator (CC0), bundled locally.

**Nature weather:** a gentle first shower after 15 seconds of active driving, followed by a rainbow. Later showers occur after 60–120 seconds of clear weather, with a 50% rainbow chance. Weather is cosmetic only, uses a small particle pool, respects pause and sound settings, and never changes steering or road grip.

**Character sounds:** Leo's welcome-screen roar uses a rough vocal-formant synthesis. In Sea to Sky the steam locomotive chuffs and gives a double whistle once per pass; Winter's Santa greets the player with a magical chime followed by Bollenator's recorded voice (CC0). All audio is local, respects mute, and fades with distance and pause where applicable.

## Sculta visual experiment (this branch only)

Original offline-authored assets replace road traffic, roadside wildlife, and all 69 roadside prop kinds (including the elk inside the original wildlife bridge). Compare with the existing visual models using `?assets=legacy`. See [authoring, coverage and acceptance](tools/sculta/README.md). Sculta is not included in the running game.
