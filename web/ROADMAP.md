# Konark • From first sight to the sanctum

**Build one complete ten-minute homecoming to release quality.** Start on the Bali vessel, find the temple on the horizon, bring the crew ashore and light the lamps. Make this route convincing at sea level, at arm’s length and in motion before expanding to the other six voyages. Keep the first-person controls, open exploration and browser delivery.

[Play the game](https://konark.shibasis.dev/) · [Check the measured results](https://konark.shibasis.dev/benchmark/) · [Enter the hall](https://konark.shibasis.dev/#hall)

## What the current build can do

The published build was tested on an M4 Pro with Chrome 156 and Metal. The Dell U4025QW was set to 120 Hz. The open Chrome tab had a 3,304 × 1,418 viewport at 2× and a verified 7,680 × 3,296 WebGL buffer. Frame rates below count game updates in separate headless browser runs. They exclude physical panel presentation.

| Sailing test | Output pixels | Average fps | Mean frame interval | 95th percentile |
|---|---:|---:|---:|---:|
| Default 8K, Dell window dimensions | 7,680 × 3,296 | 55.5 | 18.00 ms | 25.9 ms |
| Default 8K, 16∶9 offshore | 7,680 × 4,320 | 51.4 | 19.46 ms | 26.8 ms |
| Fixed 8K, 16∶9 near the jetty | 7,680 × 4,320 | 23.7 | 42.13 ms | 51.9 ms |

The live routes differ. Compare the five matched cameras in the benchmark to isolate preset cost. Across those views, temporal 8K reduced render time by 40–53% at the initial sample grid. It reuses earlier detail while drawing fresh samples at 40–100% of each output dimension. Fixed 8K draws every pixel anew. At the jetty, reaching 60 fps at fixed 8K would require about 2.53× the measured throughput.

## 1. Get the slow frames under control

**First engineering milestone** — a repeatable 60 fps homecoming on the M4 Pro at both output shapes. A 60 Hz frame allows 16.67 ms. A 120 Hz frame allows 8.33 ms. These are proposed acceptance tests.

- Record a repeatable route with fast turns, a crowded landing, the stairs, a close look at a wheel, entry through the doors, a bell strike and the night shoreline. Run it three times from a cold cache and three times warm. Loop the route for 20 minutes with the browser visible on the Dell.
- Record CPU submission, GPU completion, texture uploads, sample size and actual presented frames. Use the [Chrome frame track](https://developer.chrome.com/docs/devtools/performance/reference#frames) to count missed presentations. Aim for a 14 ms GPU budget, a 16.67 ms 95th-percentile render time and a 20 ms 99th-percentile render time. On the 120 Hz panel, at least 99% of the 60 fps frames should arrive within two refreshes. Report loading stalls separately and include them in a whole-run result.
- **Start in the courtyard.** An interleaved GPU-fenced test measured 22.77 ms with 3,840 × 2,160 fresh samples. The lowest 8K setting, 3,072 × 1,728, still took 19.61 ms. Omitting both final 8K passes at the initial sample size still took 20.55 ms. The courtyard submitted about 6.53 million triangles for the main camera alone. Prioritise visibility and material cost. Keep the 8K output.
- Divide the temple and port into sectors in `src/temple.js`, `src/rooms.js` and `src/detail.js`. Use doorways to bound which rooms can be seen. Split the shared wheel and pedestrian batches by location. Select meshes by projected error, retaining fine silhouettes nearby. Compare the same routes with and without culling. Check mirrors and shadows separately so hidden objects can still cast visible shadows.
- The 27 original texture upgrades transfer about 94 MB. Build mipmapped [KTX2 textures](https://threejs.org/docs/pages/KTX2Loader.html), decode in workers and stream by projected size and likely destination. Prioritise the deck, then the pier, then the doorway. Evict distant top mip levels under memory pressure. Test carved stone, skin and normal maps for compression damage. Two full 8K RGBA8 history buffers already occupy about 253 MiB before other targets.
- For **more than 60 fps**, replace the explicit 60 fps gameplay cap in `src/main.js` and hard-coded timing thresholds in `src/pacing.js` with display-aware targets. Keep a fixed simulation clock and interpolate the camera and characters. The current movement code subdivides long frames but advances on render updates. Test 60 and 120 Hz separately. A [browser animation callback](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) normally follows display refresh. Verify the higher-rate setting on the physical panel.

**Engine decision.** Keep the current WebGL 2 build as the working control. Prototype a WebGPU courtyard and shoreline side by side. The source has 16 ShaderMaterial construction sites and 24 assignments to onBeforeCompile. [Three.js documents the required shader migration](https://threejs.org/manual/pages/webgpurenderer). Port one representative scene first. Expand only after image parity, stable memory and a repeatable improvement in slow frames. Treat native fixed 8K at 60 fps as a separate hardware target.

## 2. Build a measured reference corridor

**Start with the paving, one chariot wheel, a doorway and a pillar.** The current relief pipeline estimates depth from 14 individual pictures. The paving layout is generated. Increasing output resolution cannot reveal the backs of carvings or establish the historical positions of slabs.

1. Ask the Archaeological Survey of India and CSIR–Central Building Research Institute, Roorkee, for existing surveys. The [Ministry of Culture confirmed 3D investigations at Konark](https://sansad.in/getFile/loksabhaquestions/annex/174/AU91.pdf?source=pqals). Coverage, accuracy and reuse terms remain unverified. Obtain a small sample before scheduling new capture. A request draft follows below.
2. Catalogue each surface as measured, inferred from a surviving parallel, or designed for the story. Record capture dates, source IDs, permissions and errors. Separate modern repairs from historic fabric. A [parliamentary conservation record, page 3](https://sansad.in/getFile/loksabhaquestions/annex/184/AU1004_XBSQk4.pdf?source=pqals#page=3) documents resetting of the main path. Even an excellent present-day scan cannot settle every medieval joint.
3. For gaps, arrange approved overlapping photography from multiple heights and oblique angles, measured control points, colour targets, lighting references and close material studies. Use [Historic England’s heritage photogrammetry guide](https://historicengland.org.uk/images-books/publications/photogrammetric-applications-for-cultural-heritage) as a field checklist. Keep separate check points and photographs out of the reconstruction.
4. Align the survey, build dense geometry, remove captured lighting and bake base colour, normal, height, roughness and cavity maps. Preserve deep cuts, curved edges and undercuts in geometry. Give each slab its own measured boundary where evidence exists. Keep the medieval design layer independently editable. Have a Kalinga architecture specialist and an Odia stone carver review the models.
5. Validate the surviving forms against held-out views. Publish measured errors in millimetres for the surveyed patches and the fraction with usable coverage. Test at ankle height, at eye level and at grazing angles in daylight. Have reviewers compare moving footage against the references and name the first clue that breaks the illusion. Repeat under different lighting.

## 3. Make the scene hold up in motion

- Rebuild a single sail, hull, rope, mooring post and wet landing from measured materials. Give cloth actual seams, wind load and tension. Make the rudder, boat roll, wake, crew balance and docking ropes respond to the same wind and water state.
- Use measured sky illumination and an offline path-traced reference for sunrise, midday and lamplight. Bake static indirect light per room, blend probes at doors and reserve moving shadows for people, cloth, trees and boats. Check for light leaking through masonry, detached feet, identical stains and reflections that slide when turning.
- Track motion for all ships, deforming sails, skin and foliage. Mark water glints, thin ropes, spray and lamp flames for separate history rejection. Review fast pans and disocclusion at 1∶1. [AMD’s temporal reconstruction guidance](https://gpuopen.com/manuals/fidelityfx_sdk/techniques/super-resolution-upscaler/) describes the inputs. This is a design reference for the browser renderer.
- Record performances for a sailor, porter, merchant, family member and lamp keeper. Capture hands passing a parcel, climbing steps, tying a mooring line and carrying a flame. Add foot placement, hand contacts, gaze and responsive crowd paths. Record Odia dialogue, dock activity, surf and temple reverberation with local collaborators.

## 4. Give the player a reason to come home

**Playable brief.** Let the player recognise home from the tower before a marker appears. A damaged companion boat signals in the crosswind. The player can help it reach the sheltered channel, collect cargo or race the tide. At the jetty the crew react to the approach speed and throw a line. A rough arrival can spill cargo and still leave a recovery route.

Take that choice ashore. A rescued sailor’s family meets the player, or a trader asks for lost goods. The person who receives the cargo joins the temple procession. The final lamp and floating boat reflect who returned. Keep the voyage and ceremony clearly identified as an imagined homecoming. Offer an optional navigation assist throughout.

Implement helm feel and readable water cues first, then docking, persistent consequences, companion behaviour, dialogue, animation and spatial sound. Include remapping, controller support, checkpoint restores, subtitles and motion comfort. Give ten first-time players a build without verbal coaching. A proposed first gate is eight independent landings, eight players who can explain a consequence and zero unrecoverable states in automated replay. Watch where they hesitate and revise before adding more routes.

## What to start next

| Owner | First deliverable | Review decision |
|---|---|---|
| Rendering engineer | Replay harness, visible Dell traces and a courtyard culling experiment | Can we save at least 5.6 ms from the 19.61 ms courtyard sample while keeping the 8K picture stable? |
| Heritage specialist and environment artist | Survey inventory, a measured floor patch, wheel and door with held-out photos | What is accurately recoverable and where do we need a designed reconstruction? |
| Gameplay engineer and designer | Wind-driven approach, rescue choice, recoverable docking and a shore consequence | Can a first-time player learn the sea cues and influence the ending? |
| Character, animation and audio team | One complete crew-to-shore handoff in motion with local voices | Do feet, hands, cloth and sound all agree with the player’s actions? |

The first release review should use an uninterrupted playthrough, the same camera tests, an error report for the surveyed surfaces and a trace showing sustained performance. Expand route by route after that review.

### Draft survey request

> We are building an interactive historical interpretation of Konark for the web. Could you identify the custodian of any registered laser scans, photogrammetry, measured plans or conservation drawings for the Sun Temple? We would welcome a sample covering a chariot wheel, the southern steps, adjacent paving or the Jagamohana portal. If available, please include capture dates, units, control points, accuracy reports, camera positions and records of repairs. Please advise whether we may use the material to create and distribute derivative game meshes and textures, what attribution is required and whom to contact about any gaps. We can work from a reduced or redacted sample.

### Reproducing the diagnostics

Run `node benchmark.mjs costs8k --breakdown` after the build. The [timing file](benchmark/stages.json) contains five interleaved batches of 15 frames per condition. Each ends at an explicit WebGL fence. The diagnostic omits passes locally to estimate their potential savings. These differences can overlap and should not be added together. The separate [paired camera test](benchmark/paired.json) uses a pixel readback and compares the two 8K modes. Neither measures monitor presentation.
