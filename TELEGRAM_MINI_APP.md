# Leo Racer — Telegram Mini App

Status: **Planned / placeholder** (2026-12-09).

## Goal
Reuse the existing browser game as a Telegram Mini App, providing an additional distribution channel without requiring an App Store or Google Play release.

## Future work
- [ ] Register a bot and configure a Mini App via BotFather.
- [ ] Reuse the shared web game and existing Cloudflare hosting initially.
- [ ] Add a minimal Telegram WebApp integration and test fullscreen, safe areas, orientation, audio and touch controls.
- [ ] Verify WebView performance on Android and iOS, including existing quality settings.
- [ ] Preserve child-friendly controls, parental settings and play-time limits.
- [ ] Review child privacy and Telegram eligibility requirements; position the integration as a parent-launched experience.
- [ ] Evaluate Telegram Serverless only if a backend is needed; verify availability, quotas and limitations at implementation time.
- [ ] Test the bot launch flow and distribution links before release.

## References
- https://core.telegram.org/bots/webapps
- https://core.telegram.org/bots/serverless/

No implementation or production deployment is intended at this stage. Keep the branch as a reminder and sync with main before starting development.
