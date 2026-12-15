# AGENTS.md

Konark · The first sign of home is a browser game, live at https://konark.shibasis.dev. The game is in `web/`. `web/README.md` says how it is built, checked and deployed, and `web/ROADMAP.md` says where it stands.

Claude, Codex (Astra) and Gemini (Neon) all work in this folder. The owner's standing instructions below are for every one of them. Follow them, and do not undo them without the owner's word.

## Highest settings are the default on every platform

The owner, 15 Dec 2026: "highest settings needs to be the default on all platforms".

- Desktops, laptops, phones, tablets and foldables all open at the highest settings the device can draw: **Graphics · 8K** wherever an 8K surface can be made, the original textures, every detail, and the 8K photo and frame options.
- Never give a kind of device a lower default to buy frame rate. A lighter picture is the player's own choice in the pause menu: **Graphics · Auto** paces a phone, and **Picture · Light** leaves out the film.
- A device starts lower only where it cannot draw the highest settings (no 8K surface, no float render targets), where the player has turned on Data Saver, or in a desktop window as narrow as a phone.
- `node mobile.mjs` and `node play.mjs --phone` in `web/` fail when a phone or tablet opens on anything less.

This extends the owner's earlier ruling, "8k is the default" (14 Dec 2026). On a Galaxy S23 Ultra the default 8K sails at about 25 fps, and Auto at 57 (15 Dec 2026). That trade is the owner's to make.
