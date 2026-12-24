# OpenLF2 for the web

This directory contains the published OpenLF2 v1.2.0 WebAssembly build with a launcher that fills the browser viewport. The game engine and its scripts come from the [OpenLF2 source release](https://github.com/OpenLF2/OpenLF2/tree/v1.2.0). The original Little Fighter 2 v2.0a installer and game data are loaded separately by the browser.

## Run locally

From this directory, start a local HTTP server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/) and tap **Start game** to select your copy of `LF2_v2.0a.exe` or `lf2_v20a_Setup.exe`. You can also tap **Choose installer** first, then **Start game**. The selected installer stays in your browser. The launcher disappears when the game starts, and the game adjusts when you rotate your phone.

On a touchscreen, tap **LF2.NET** at the upper left of the character picker, including 1-on-1 and 2-on-2 Championship, to toggle the hidden fighters. The pixel controls put **Attack**, **Jump**, and **Defense** side by side at the lower right. You can hold the directional pad or buttons during play.

Press a button on your connected controller to activate it. The first unassigned controller can drive Player 1 in character selection and during matches. Use the D-pad or left stick to move, **A / Cross** to attack or confirm, **B / Circle** to jump, and **X / Square** to defend. To assign a controller to another player or change the bindings, open **Control Settings** on the title screen.

## Publish on GitHub Pages

1. Push this directory's contents to your repository's `main` branch. Keep `index.html`, `.nojekyll`, and the `openlf2.*` files in the repository root.
2. In the GitHub repository, open **Settings → Pages**. Under **Source**, select **Deploy from a branch**, choose `main` and `/(root)`, then save.
3. Open the site URL listed on the Pages settings screen and choose **Start game**.

The browser runs the JavaScript and WebAssembly files. GitHub Pages only needs to serve the files over HTTPS. [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Upstream release

- [OpenLF2 v1.2.0 release](https://github.com/OpenLF2/OpenLF2/releases/tag/v1.2.0)
- [Published browser archive](https://github.com/OpenLF2/OpenLF2/releases/download/v1.2.0/OpenLF2-Web.zip)
- SHA-256 `4336977c64a6c2674ae33a3a0a32807ce2ecaa68c9cec5f1a06ae52e6481af38`
- [OpenLF2 license](licenses/LICENSE-OpenLF2.txt) and [third-party notices](licenses/THIRD-PARTY-NOTICES.md)
