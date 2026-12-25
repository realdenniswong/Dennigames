# Pulse Kit (DTX Web v0.2.9)
Browser-first drum rhythm game. This repository is the standalone source; the Dennigames Mini Games library keeps a synced copy at `games/dtx-web/` (see the Sync DTX Web workflow in Dennigames).
Source is TypeScript; build with Node 24's stripTypeScriptTypes using node build.mjs. Static output is dist.
DTX mapping adapted from DTXViewerTool; notice in dist/THIRD_PARTY_LICENSE.txt. Supports common drum channels, hexadecimal and referenced BPM changes, measure ratios, sample-backed hits and BGM. Uses original synthesized sounds for demo and missing samples. ZIP import supports stored and deflated entries, UTF-8 / Shift-JIS DTX. Does not support all legacy features, XA/AVI, permanent library, or MIDI. Current iOS versions need DecompressionStream deflate-raw for compressed ZIP files.

## Play and controls
Serve the dist directory over HTTP and open index.html. Use Node 24 and npm run build to regenerate the JavaScript from TypeScript.

Default keyboard keys in lane order: A, S, D, F, G, Space, H, J, K, L. The on-screen guide and lane labels reflect custom mappings. Press a key or tap anywhere on a lane as the note reaches the hit line. Free Play lets you practise.

Run node tools/test-touch-lanes.mjs after building to test the input and scoring paths.
