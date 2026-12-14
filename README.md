# Konark • The first sign of home

> **In this repository.** The web game lives in [`web/`](web/) and is played at [konark.shibasis.dev](https://konark.shibasis.dev/). Its own [notes](web/README.md) and [roadmap](web/ROADMAP.md) are the current ones. The stills are in [`8K/`](8K/). The offline `Konark.html` and the `Konark-source.zip` archive described below are build outputs and are not kept in version control: `node build.mjs` and `node offline.mjs` in `web/` write them again.

Open [Konark.html](Konark.html) in a desktop browser with WebGL 2 and hardware acceleration. Graphics, local reference photographs, plates and sound work offline. The first load decodes about 97 MiB of embedded code and assets. The external source links require a connection.

## Walk or sail

- Start with **Deck**, pull the timeline back to **Open sea**, then press Play. Look for a small shape above the water before the coastline appears. The sequence lasts about two and a half minutes at full playback speed. The opening frame starts partway through this approach.
- Use **Fleet** to switch between imagined arrivals from Bali, Champa, the Malay Peninsula, Java, Sumatra, Sri Lanka and the Nicobars. You can also click a ship from offshore. **Aerial** shows the full fleet.
- Drag to orbit. Scroll or pinch to change distance. Switch between the seven views with 1–7. R restores the current view, H hides the controls and Space toggles playback when focus is on the scene. Sound is optional.
- Choose **Court** to explore the south terrace. Drag to turn. Hold WASD or the arrow controls to walk. C or **Paving** lowers the camera to roughly 57 cm above the stones.
- Press **I** to open **Inspect**. Choose one of 14 studies or click a surface. Selecting a paving slab outlines its footprint and gives its model identifier, length and width. **Closer** orbits the selected position. Click **Photo** or **Plate** and then click the reference to magnify it.
- **Measure** reports straight-line distance between two picked mesh positions in model space. Click again to start a new pair. The triangular mesh supplies the hits. Fine shading, water and moving cloth deformations are outside the measurement. The ruler cannot establish physical dimensions at the site.

## Resolution

**Ultra** renders up to 8.3 megapixels during movement on capable displays. **Smooth** lowers the cost of motion. **8K** pauses sailing and refines a stationary view by rendering 16 overlapping sections. Moving cancels that pass. On desktop press **L** for the 8K lens. Move the pointer over the still image to see detail at native pixel density. Turn the lens off with L. Select Smooth or Ultra to stop automatic refinement.

Use the camera menu’s lower row to save a clean 4K or 8K widescreen JPEG. The renderer covers 7,680 × 4,320 pixels for 8K. The output can include more of the scene to either side on portrait displays. Texture information and underlying geometry vary by object. Resolution alone cannot establish archaeological accuracy.

## Reading the reconstruction

The date around 1280 CE is an artistic choice. The [Archaeological Survey of India](https://asi.nic.in/pages/WorldHeritageKonarak) describes the principal buildings and estimates the height of the lost tower. Compare [UNESCO’s description](https://whc.unesco.org/en/list/246/) and [Bishan Swarup’s reconstruction, plan and sections from 1910](https://ignca.gov.in/Asi_data/8428.pdf#page=114). The reconstruction covers exteriors and a walkable terrace. No surveyed interior, stone-by-stone volume model or site point cloud is included. [Laser investigations at Konark have been reported](https://sansad.in/getFile/loksabhaquestions/annex/174/AU91.pdf?source=pqals). Those data were unavailable for this work.

### Wheel dimensions used

[Manomohan Ganguly’s 1912 account, chapter X, pp. 498–500](https://www.wisdomlib.org/history/book/orissa-and-her-remains-district-puri/d/doc1883038.html) gives a consistent set of dimensions for the wheel. [Odisha Review, November 2015, p. 62](https://magazines.odisha.gov.in/orissareview/2015/Nov/engpdf/60-75.pdf#page=4) reports a diameter one inch greater. The table records nominal geometry targets converted from the early account. These numbers do not express a survey tolerance.

| Part | Historical dimension | Nominal target |
| --- | --- | --- |
| Outer diameter | 9 ft 8 in | 2.9464 m |
| Rim width | 8 in | 0.2032 m |
| Hub diameter | 1 ft 10 in | 0.5588 m |
| Axle diameter | 9 in | 0.2286 m |
| Forward projection | 11 in | 0.2794 m |

The 24 wheels share a detailed model. It uses eight broad and eight narrow spokes, bead mouldings, a projecting hub and separate carved bands. Photographs inform the ornament. The depth of individual cuts, locations of figures and repeated medallions are interpretive. The three side shrines use a period print of another Surya figure found here. The photograph panel and source links let you compare the model with surviving material.

### Paving

[Lok Sabha question 1004, annex III, page 3](https://sansad.in/getFile/loksabhaquestions/annex/184/AU1004_XBSQk4.pdf?source=pqals#page=3) identifies modern repairs and resetting of khondalite on the main path. It gives no medieval joint survey. The model varies slab aspect ratios, course widths, chamfers, slight tilts, colour, joint clearances and texture direction. Individual slabs and their identifiers are generated deterministically. The floor material uses a different photographed stone for surface grain. No model slab has been matched to a historical slab at the site.

### Homecoming and Bali Jatra

The voyage imagines returning merchants first recognising home by its skyline. [James Horsburgh’s 1829 sailing directions](https://darwin-online.org.uk/converted/Ancillary/BeagleLibrary/1829_Horsburgh_A784.01.html#:~:text=When%20the%20Black%20Pagoda%20bears) document later navigation by the Black Pagoda. They cannot establish a specific medieval sighting.

Bali Jatra recalls overseas trade. This scene imagines a return leg. [Tripati and Raut on seasonal winds](https://drs.nio.res.in/drs/bitstream/2264/33/1/Curr_Sci_90_864.pdf) and [the archaeological study of Khalkattapatna](https://doi.org/10.18520/CS/V109/I2/372-377) provide maritime context. The seven ships converge offshore for storytelling. Their destinations may represent stops on longer journeys. The scene does not assert a documented fleet, a festival arrival, or a port in the temple courtyard. Horizon visibility, shoreline and elapsed time are compressed. Crews, ship fittings, dune vegetation, subsidiary roofs and some reliefs are stylised or reconstructed. There is no magnetic navigation mechanism.

## Photographs and credits

[Photo-index.html](Photo-index.html) searches 2,225 distinct image file titles from 12 [Wikimedia Commons categories](https://commons.wikimedia.org/wiki/Category:Konark_Sun_Temple). It includes related material and near-duplicates. The Scene references filter lists ten files used directly. The search was broad and cannot establish that every photograph has been found, viewed or licensed. Open any file page for its description and terms.

Photographs were variously cropped, resized, colour adjusted and mapped into relief. Each photographic adaptation retains the licence attached to its source. Copyright and reuse terms for the underlying photographs remain with their respective authors.

- Bernard Gagnon, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Chariot wheel, Konârak [03](https://commons.wikimedia.org/wiki/File:Chariot_wheel,_Kon%C3%A2rak_03.jpg) (axle), [04](https://commons.wikimedia.org/wiki/File:Chariot_wheel,_Kon%C3%A2rak_04.jpg) and [05](https://commons.wikimedia.org/wiki/File:Chariot_wheel,_Kon%C3%A2rak_05.jpg) (spokes), [07](https://commons.wikimedia.org/wiki/File:Chariot_wheel,_Kon%C3%A2rak_07.jpg) (facade and wheel). Sculptures on Sun Temple, Konârak [02](https://commons.wikimedia.org/wiki/File:Sculptures_on_Sun_Temple,_Kon%C3%A2rak_02.jpg) and [03](https://commons.wikimedia.org/wiki/File:Sculptures_on_Sun_Temple,_Kon%C3%A2rak_03.jpg). [Mayadevi Temple, Konârak 03](https://commons.wikimedia.org/wiki/File:Mayadevi_Temple,_Kon%C3%A2rak_03.jpg).
- রবিরশ্মি রায়, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Sun Temple, Konark, Odisha [carved gallery](https://commons.wikimedia.org/wiki/File:Sun_Temple_-_Konark_-_Odisha_-_detail_-_compositeimage01.jpg) and [wall](https://commons.wikimedia.org/wiki/File:Sun_Temple_-_Konark_-_Odisha_-_compositeimage02_DxO.jpg).
- MadhuraMarathe, [Dance Floor at Sun Temple, Konark](https://commons.wikimedia.org/wiki/File:Dance_Floor_at_Sun_Temple,_Konark.JPG). Resized reference under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
- Bishan Swarup, *Konarka, The Black Pagoda of Orissa* (1910), [plates I–III](https://ignca.gov.in/Asi_data/8428.pdf#page=114) and [plate XIII](https://ignca.gov.in/Asi_data/8428.pdf#page=138), via IGNCA.
- [Poly Haven](https://polyhaven.com/license), CC0. [Sky](https://polyhaven.com/a/kloppenheim_06_puresky), [rock](https://polyhaven.com/a/rock_01), [stone](https://polyhaven.com/a/old_sandstone_02), [blocks](https://polyhaven.com/a/large_sandstone_blocks), [sand](https://polyhaven.com/a/coast_sand_03), [wood](https://polyhaven.com/a/brown_planks_04), [linen](https://polyhaven.com/a/rough_linen) and [palm bark](https://polyhaven.com/a/palm_bark).
- [Three.js](https://github.com/mrdoob/three.js/tree/r180), MIT, including OrbitControls, Water and the water normal map. The MIT notice is embedded in the scene and included in the source archive. The browser synthesises ambient sound.

## Rebuild from the source archive

Use Node.js 22. Run `npm ci` then `npm run build` to make both standalone HTML files. No server is required. Run `npm test` with Chrome installed, or set `CHROME_PATH` to a Chromium executable. The test uses Playwright and checks all 14 detail views, both display modes, a slab selection, the ruler, the 8K lens, ship changes, mobile widths and catalogue filtering. Capturing stills uses the in-scene camera menu. The prepared JPEGs are separate from the source bundle.

