# Konark · The homecoming

15 December 2026

[Play](https://konark.shibasis.dev/) · [Start at the market](https://konark.shibasis.dev/#market) · [Compare the frames](https://konark.shibasis.dev/benchmark/) · [Inspect the source photographs](https://konark.shibasis.dev/references/)

## Try the new details

Sail from one of the seven starting routes. Watch the print deform with the sail and listen to the hull as the rig takes the wind. Look along the deck for the turned jars, the ties on the chest and the brassware. After the rescue, watch the family as the fisher reaches the shore.

In free roam, take the elephant from the shore market. Climb the south steps, enter the great hall and leave it on the right-hand stand. Five wicks catch in sequence. Watch the light on the table and listen for the bell. Travel between rooms keeps the carving with you. A new game resets the offering.

Pause and open **Credits**. The five sections are Konark, World, Cast & sound, History and Tools. Arrow keys or the directional pad change sections and up and down scroll. Escape or the controller's back button returns to the pause menu. The text and notices are included in the offline game. External source pages require a connection.

## What went into the game

| Work | Source and treatment |
|---|---|
| Wheel and sculpted wall | Five wheel views by PJeganathan and three wall views by Pinakpani. Their two adapted reliefs are [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Aligned views supplied depth cues. We filtered the guard rail and outliers, filled gaps and fitted the results to the model. The wall panel repeats in the reconstructed hall. |
| Floor | Separate slab meshes choose among eight stone patches per material. The colour and normal maps use the same coordinates. The artist chose the stone proxies, joints and wear. The original floor has no centimetre-scale survey in these inputs. |
| Goods, materials and skies | All 20 [Poly Haven](https://polyhaven.com/license) sets in the new atlas were used. They add eight model sources, nine surface sources and three skies. The full game now credits 60 Poly Haven sets. The timber pier contributes two separate meshes and the broom contributes a handle. |
| Fleet | Boita carvings informed the prows. The [13th-century Vietnamese storage jar](https://www.metmuseum.org/art/collection/search/75915) informed the cut and decoration of the ceramic cargo. These are original models. The voyage and meeting of seven ships are fictional. |
| People | Core MakeHuman assets and CMU motion capture. The close crowd uses [Faceunits 01](https://static.makehumancommunity.org/assets/assetpacks/faceunits01.html) and [Visemes 01](https://static.makehumancommunity.org/assets/assetpacks/visemes01.html) by Mika Suominen. The mesh correspondence covers the visible skin. We packed a subset into 32,593 bytes and animate blinking, smiles and small mouth movements. Conversations have no recorded speech. |
| Audio | Four CC0 Freesound excerpts. Shore water by Alex_hears_things, ship timber by craigsmith, bells by ganiket and barryshamir. The game layers them with responsive synthesised sounds. |

The asset-by-asset links and authors live in [src/sources.json](src/sources.json), [the credit generator](credits.mjs) and [the field notes](src/page.html). The generator checks for missing authors, duplicate Poly Haven assets and external references missing from the credits. The credits distinguish original art, adaptations, source photos, tools and historical references. The full [research atlas](../asset-research/atlas/README.md) also includes leads without usable distribution permissions. They are excluded from the game.

## Reproduction

From the web directory, use the regular build in [README.md](README.md). It reads the prepared meshes, maps and audio directly. These commands regenerate the new derived data if the masters are available.

| Command | Source inputs |
|---|---|
| `node scan/trade.mjs` | The sibling research atlas, including the 8K brass and board masters. This calls the mesh packer after the atlas is ready. |
| `node scan/floors.mjs` | The 4K Diffuse, nor_gl and Rough masters of granite_tile_04 and red_sandstone_pavement in `review/trade/floors`. The script checks each against the atlas digest. |
| `node scan/stone-depth.mjs` | Local point sets in `../asset-research/atlas/Konark-atlas.html`. |
| `node scan/clouds.mjs` | Three RGBE sky maps from the atlas. |
| `node scan/foley.mjs` | FFmpeg and CC0 excerpts from 352356, 483355, 466652 and 876447 in `review/trade`, named by ID with the .mp3 extension. |
| `node scan/expression.mjs` | The correspondence files in `../asset-research/samples/expressions`. Put the pinned MPFB base.obj and the seven macrodetails target files referenced by the script in `review/trade/heads`. The script checks the body hash and recovers the scale used by the cast exporter. |

Run `node build.mjs` after changing maps and `node offline.mjs` after building. The focused tests are `node credits-test.mjs` and `node offering-test.mjs`. Both accept `--live`. The regular voyage, recovery, controls and photo checks remain in the project README.

## Frame times on the release build

Headless Chrome 159 used Metal on an Apple M4 Pro. The ultrawide window matches the Dell browser dimensions and pixel density. These intervals measure game updates, excluding display scanout. Temporal mode reconstructs the output using fresh samples and previous frames.

| Sailing test | Output | Average | Median | 95th percentile |
|---|---|---:|---:|---:|
| Temporal 8K, 940 updates | 7,680 × 3,296 | 56.5 fps | 15.9 ms | 26.5 ms |
| Fixed display resolution, 142 updates | 6,608 × 2,836 | 30.4 fps | 30.1 ms | 42.2 ms |

The ultrawide run sampled between 2,304 × 988 and 3,308 × 1,420 pixels per frame in temporal mode. In a separate run with another 3D session active, the ultrawide average fell to 31.7 fps. The [public report](https://konark.shibasis.dev/benchmark/) includes the 16∶9 run, downloadable intervals and seven before-and-after views.

The earlier matched-camera tests used all surface maps and preceded the last facial animation changes. At a 3,840 × 2,160 input and 7,680 × 4,320 output, the courtyard took 25.30 ms per frame, open water 16.55 ms and the great hall 13.32 ms. The courtyard needs to shed at least 8.63 ms per frame to fit a 60 Hz budget at this input size. These are median rendering times, excluding browser presentation. Compare them with the full voyage before setting a performance target for a device.

## Next work towards a photoreal game at 60 fps

1. Capture calibrated geometry and colour for a continuous route from the exterior wheel to the threshold and a set of intact floor slabs. Request the existing survey first. Record control distances, lens information and an independent holdout set. Measure geometric error against the holdout. Keep separate evidence layers for surviving, repaired and conjectural parts.
2. Replace the shared hull with several distinct hull and rig families. Have an Odia maritime specialist review the joinery, yards, handling of the cargo and geography. Match the wake and pitch to load, hull shape and speed.
3. Record consenting local performers with the props. Capture a complete rescue, unload, recognition and reunion with hand, foot and rope contacts, facial performances and Odia dialogue. Give the family and market distinct faces, clothing and daily activities. Test whether players can follow the story without the prompts.
4. Extend the landing into a persistent game. Allow cargo loss, a rescue and the selected route to change which traders arrive, what the crew unloads and who meets the player. Restore those consequences and the offering after a save.
5. Profile the courtyard and busy shoreline first. Separate CPU submission, shadow, reflection, shading and temporal resolve costs. Cull hidden rooms and redundant shadow casters before reducing visible geometry. Stream compressed texture mip levels according to camera distance. Compare glancing shots of carving edges and thin ropes before accepting any change.
6. Test a complete voyage on the target hardware. Record frame times during loading, turning, landing and entry to the hall. Aim for 95% of frames within 16.67 ms, inspect the slowest 1% and report the input resolution alongside the output resolution. Confirm on the physical panel as well as in headless Chrome. Keep fixed 8K and temporal 8K results separate. A single screenshot or similarity score cannot establish visual parity with a commercial game.

