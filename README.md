# Compass Carillon

A single-file HTML5 Canvas nautical navigation puzzle game built on an aged parchment chart (`960×540` logical resolution) with brass azimuth aiming, rhumb-line wake trails, a dual-battery dash system, harmonic bell gates, shifting declination storms, and a Web Audio API bell synthesizer.

## Controls

| Action | Input |
| :--- | :--- |
| Start / Next Chart | Click, `Enter`, or `Space` |
| Move | `WASD` or Arrow Keys |
| Aim Azimuth Needle | Mouse Cursor |
| Strike Bell (Acoustic Pulse) | Left-Click or `Space` |
| High-Speed Dash | `Shift` or Right-Click |
| Instant Restart | `R` |
| Switch Level | `1` (Chart I) / `2` (Chart II) |
| Toggle Mute | `M` or click the corner brass speaker icon |

## Development Phases (1–30)

- **Phases 1–5 (Core Setup & Movement)**: Responsive `960×540` parchment canvas, fixed-timestep loop (`dt <= 0.05s`), damped player rig, brass azimuth needle aiming, and dotted Prussian-blue rhumb-line wake trail.
- **Phases 6–10 (Battery, Dash & Audio)**: Dual-battery system (`batteries: [100, 100]`), `Shift` / Right-Click dash with sputter penalty, curved battery arcs & cyan afterimages, Web Audio API bell synthesizer (`C4`, `E4`, `G4`, `B4`), mute toggle, `playGateUnlockChord()`, and `playStormHit()`.
- **Phases 11–16 (Bells & Acoustic Gates)**: Bell nodes with `4.5s` decay arcs, azimuth striker cone pulse, expanding ink ripples, locked acoustic gates with etched double lines and note glyphs, harmonic link lines, chord detection, and circle-to-segment collision blocking.
- **Phases 17–22 (Levels & Flow)**: Spinning Lighthouse Beacon win state, `loadLevel(levelNum)` reset loader, **Chart I — The Calm Lagoon** (guided 3-bell starter with diegetic onboarding prompts), **Chart II — The Declination Squall** (2 sequential gates across opposite quadrants), instant `R` restart, and `1` / `2` level switching.
- **Phases 23–26 (Declination Storms)**: Swirling crimson ink vortices patrolling Chart II with `2.0s` dashed telegraph warning paths, `±25°` magnetic needle deflection, `3` hull integrity pips with `1.2s` invulnerability frames, crimson screen flash, and lose state.
- **Phases 27–30 (HUD, Juice & Polish)**: Brass instrument HUD (`CHART I/II`, chord note badges, dual-battery gauge, hull diamonds, timer), decaying screen shake, parchment stamp overlays (`CHART CLEARED`, `LOST TO DECLINATION`), and edge-case hardening.

## Running Locally

Open [index.html](index.html) directly in any modern web browser—no build step or dependencies required.
