# Spec: show the skull around the oral-cavity 3D model (gastro typing)

## Problem
The gastro 3D model (`site/gastro/models.json`, region `head` in `head.bin`) has only tongue, teeth, glands and pharyngeal muscles floating in space. The oral-cavity deck (`site/subjects/gastro/typing/oral_cavity.js`, sets with `d3ctx: CTX`) looks bad without bone around it.

## Asset available
`site/msk/models.json`, region `skull` (`skull.bin`), parts: frontal, parietal, temporal, occipital, sphenoid, ethmoid, maxilla, mandible, zygomatic, nasal, vomer, palatine.
Both files store vertices as normalized Int16 (`world = n/32767 * scale/2 + center`, per file's own `center`/`scale`) — verify this in `viewer.js` (~line 285-300 and the code that applies center/scale).

## Coordinate mismatch (measured, mm, world = n/32767*scale/2+center)
- gastro teeth: x -18..15, y -146..-117, z 1277..1306
- gastro tongue: x -11..8, y -139..-109, z 1279..1297
- msk maxilla: x -23..23, y -49..-22, z 1197..1231
- msk mandible: x -26..26, y -44..-3, z 1176..1218
Sizes are compatible; a rigid TRANSLATION should align them (rough guess: msk skull needs y ≈ -95, z ≈ +80 shift to land on the gastro teeth; x ≈ 0). Refine: the gastro teeth must sit in the alveolar arches of maxilla (upper) and mandible (lower), occlusal plane between them; front incisors just behind the front of maxilla/mandible. If my formula above is wrong, recompute bboxes with the correct formula first.

## What to build
1. A generic way for a typing deck (or set) to declare extra context meshes from another models file with an offset, e.g. in the deck: `d3extra: { models: 'msk/models.json', region: 'skull', parts: [...], offset: [dx, dy, dz], style: 'bone-ghost' }`. Implement in viewer.js / app wiring with minimal changes; follow existing patterns (how ctx/ghost parts are rendered). Lazy-load the msk skull.bin only when needed.
2. Style: neutral bone colour, translucent (opacity ~0.25–0.35), depthWrite false, not pickable, never highlighted, rendered behind the focus structures. Must not change the camera framing logic (d3frame) except that it should NOT frame on the skull.
3. Use it on all 4 sets of oral_cavity.js: maxilla, mandible, palatine, zygomatic, temporal, sphenoid, nasal, vomer, ethmoid, frontal, parietal, occipital (whole skull, ghosted). Only add the `d3extra` field (do not touch info/q/a — other agents are editing info strings in OTHER deck files; oral_cavity.js info must stay byte-identical).
4. Bump `?v=` cache numbers of every file you change and of the importers.

## Verification (required)
- `node --check` on changed JS.
- Open http://localhost:8765/typing.html?s=gastro&r=<random> (server already running on 8765), open Oral cavity → Start learning, take screenshots from front, side and below (rotate the model via mouse drag). Teeth must sit in the jaws; skull ghosted, structures visible. Iterate on the offset until aligned. Report final offset and the screenshots' paths.
