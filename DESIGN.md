# JOGJA LIFE Game UI Direction (v0.2 Street-Sim HUD Overhaul)

## Design Read
Reading this as: Authentic PC 3D Open-World Game UI for JOGJA LIFE (set in Condongcatur & Koridor Jakal, Yogyakarta), modeled after grounded open-world street-sim games (GTA V / Sleeping Dogs / Yakuza) rather than web app dashboards, dial ENERGY 2 / RHYTHM 2 / MOTION 1.

## Dial
Dial: ENERGY 2 / RHYTHM 2 / MOTION 1

## Palette (2 core neutrals + 1 primary accent + 2 functional HUD meter tones)
- Asphalt HUD Backing: `#121110` (high-contrast angled HUD plates over sunlit or night 3D canvas)
- Inner Game Frame: `#1D1B18`
- Warm Chalk Ink (primary): `#F5F0E6` (16.61:1 on `#121110`, 15.13:1 on `#1D1B18`)
- Stone Secondary Ink: `#C8C0B4` (10.47:1 on `#121110`, 9.54:1 on `#1D1B18`)
- Frame Rule / Border (non-text >= 3.0:1): `#80786E` (3.94:1 on `#1D1B18`)
- Primary Game Accent (Terracotta Soga): `#E87D4B` (6.71:1 on `#121110`, 6.11:1 on `#1D1B18`, `#121110` on `#E87D4B` = 6.71:1)
- Functional Cash Readout (Rupiah Green): `#7AD68C` (10.62:1 on `#121110`, 9.67:1 on `#1D1B18`)
- Functional Energy Meter (Amber): `#EAB34B` (9.92:1 on `#121110`)

## Typography & Identity Motif
- Condensed bold game headers (`'Segoe UI', 'Noto Sans', 'Ubuntu', sans-serif`, bold weight, crisp uppercase labels for HUD plates and zone tags) paired with `font-variant-numeric: tabular-nums` for cash, speed, clock, and timers.
- **Identity Motif:** Chamfered corner cuts (`clip-path: polygon(...)`) inspired by Yogyakarta street signs and classic motorcycle gauge housings, paired with a real 240-degree SVG analog-digital RX-King instrument dial.

## Open-World Game Layout Principles (Anti-Website Rules)
1. **Unobstructed 3D World First:** No top-left web toolbar rows or floating SaaS cards.
2. **Bottom-Left Tactical Radar Unit:** Landscape minimap radar with live rotating player directional arrow, district street label above, and Hunger + Energy status bars fused directly beneath the radar frame.
3. **Top-Right Game Telemetry:** Large Rupiah cash counter, compact clock/day strip, and active mission objective tracker (only visible when an order is active).
4. **Bottom-Right Motorcycle Instrument Cluster:** Authentic circular SVG speedometer/tachometer arc gauge with sweeping fill, gear indicator, curved fuel bar, and dashboard blinker/headlight/horn switches (only visible while riding RX-King).
5. **Contextual In-World Screens:**
   - **Full-Screen Tabbed Game Menu (`Tab / I / J / M`):** Unified pause/management screen (`Peta | Order | Tas | Status`) over a dark cinematic scrim.
   - **Left-Docked Live Vendor Panel (Bengkel, Warung, Kos, SPBU, Minimarket):** Leaves the right ~65% of the viewport open so the 3D RX-King, street, and paint changes stay live in view.
   - **Bottom-Third Cinematic RPG Dialogue Bar:** Leaves the upper ~70% clear so the player sees the NPC in 3D while choosing numbered dialogue options (`1`, `2`, `3`).
