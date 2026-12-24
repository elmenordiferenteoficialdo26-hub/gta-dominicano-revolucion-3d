# Project memory

## Product intent & audience

- "GTA DOMINICANO: LA REVOLUCIÓN" — open-world driving/action game set in the Dominican Republic, built with Vite + React Three Fiber.
- Goal: maximum realism achievable in Three.js/R3F — real motion-captured characters, realistic car fleet, solid physics, cinematic lighting.
- Player audience expects Dominican cultural landmarks and vehicles (Santo Domingo, Plaza de la Bandera, Obelisco del Malecón, Puente de Haina, Monumento de Santiago).

## Brand personality & voice

- Tone: playful GTA-style parody with strong Dominican identity (dembow/bachata radio, "Motor CG-150 Preparao", guagua pública, Policía Nacional).
- Spanish-language UI/HUD.

## Visual design & UX direction

- Models: local GLBs in `public/models/` from official Three.js repo — `player.glb` (Soldier), `npc.glb` (Michelle), `ferrari.glb`. Loaded with `useGLTF`; Michelle pedestrians retarget Soldier's Idle/Walk/Run via `AnimationMixer`; ground anchoring computed with `Box3` (y=0, no sinking/sliding).
- Supercars (Ferrari red, Bugatti blue/black, Lamborghini blue) use the ferrari.glb model with `MeshPhysicalMaterial` automotive paint (clearcoat 1.0, clearcoatRoughness 0.08, metalness 0.9), tinted reflective windows, LED headlights casting light, spinning wheels.
- Other fleet: Honda Civic Type-R, white Mercedes-AMG G63, red Guagua Pública, Policía Nacional patrol cars with functional red/blue sirens, Motor CG-150 (wheelie/calibrado on Q key). Sculpted curved bodies — no square boxes.
- Lighting/post: HDRI `<Environment preset="sunset" />`, 2048×2048 soft shadows, reflective Caribbean sea, subtle Bloom on headlights/neons.
- HUD: circular radar minimap bottom-left, money in RD$, police wanted stars, integrated Dominican radio.
- Strict collisions (AABB/sphere) on all buildings, walls, palms, and monuments — no pass-through for vehicles or people.

## Decisions, constraints & rationale

- Models must be downloaded/stored locally in `public/models/`, never fetched from remote at runtime.
- Exhibit row in Santo Domingo (near Plaza de la Bandera) is where the full vehicle fleet is displayed; Civic and G63 were added there this session (they existed but were never spawned).
- G63 palette was corrected from black to white per user request.
- Collision system uses sub-step sweeps with AABB/circle checks.

## Open questions & assumptions

- Game can't be visually tested in this environment (no runnable preview); only build verification was done — visual QA pending user preview.
- Assumed retargeting Soldier animations onto Michelle works acceptably for pedestrians.
- Physics is custom (bounding volumes), not a physics engine — user may later expect ragdolls/vehicle dynamics depth.