# Compass Carillon

A single-file HTML5 Canvas nautical navigation prototype built on an aged parchment chart (`960×540` logical resolution) with brass azimuth aiming, rhumb-line wake trails, a dual-battery dash system, and a Web Audio API bell synthesizer.

## Controls

| Action | Input |
| :--- | :--- |
| Start | Click, `Enter`, or `Space` |
| Move | `WASD` or Arrow Keys |
| Aim Azimuth Needle | Mouse Cursor |
| High-Speed Dash | `Shift` or Right-Click |
| Toggle Mute | `M` or click the corner brass speaker icon |

## Development Phases

Each phase was developed and committed sequentially:

1. **Phase 1 — Project Scaffold & Parchment Canvas**: Responsive centered 16:9 canvas (`960×540`) on dark slate `#141A21`, aged parchment `#EEDCB8`, double-line ink border `#1B3249`, and faint compass-grid overlay.
2. **Phase 2 — Game State & Fixed-Timestep Loop**: `gameState` object (`mode`, `level`, `dt`, `time`, `score`, `restartCount`) and `requestAnimationFrame` loop with clamped `dt` (max `0.05s`) separating `update(dt)` and `render()`.
3. **Phase 3 — Player Rig & Movement Physics**: Smooth acceleration, water-like damping, and chart-bound clamping for the compass rig.
4. **Phase 4 — Azimuth Needle & Mouse Aiming**: Scaled mouse tracking, smooth angular interpolation for the brass azimuth needle, and a dashed sighting arc.
5. **Phase 5 — Rhumb-Line Wake Trail**: Rolling trail array drawing a fading, dotted Prussian-blue ink wake behind the rig.
6. **Phase 6 — Dual-Battery State Variables**: `batteries: [100, 100]` (Cell A & Cell B), `activeCell`, `dashActive`, `sputterTimer`, and low-speed recharge logic.
7. **Phase 7 — High-Speed Dash Mechanic**: `Shift` / Right-Click dash along the azimuth vector with sequential cell drain and sputter penalty when both cells deplete.
8. **Phase 8 — Dash Visual Feedback**: Brass thruster burst, cyan/verdigris afterimage ghosts, and miniature curved battery arcs flanking the player rig.
9. **Phase 9 — Web Audio API Bell Synthesizer**: Dual detuned sine/triangle oscillator bell engine mapped to `C4`, `E4`, `G4`, and `B4`.
10. **Phase 10 — Audio Mute Toggle & Chord Fanfare**: Brass mute toggle (`M` key + clickable icon), `playGateUnlockChord()`, and `playStormHit()`.

## Running Locally

Open [index.html](index.html) directly in any modern web browser—no build step or dependencies required.
