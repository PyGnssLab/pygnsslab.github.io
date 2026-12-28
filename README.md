# pygnsslab.github.io

The website of [PyGNSSLab](https://github.com/PyGnssLab/pygnsslab): plain HTML, CSS and JavaScript. GitHub Pages
publishes the `main` branch at https://pygnsslab.github.io.

| | |
|---|---|
| `index.html` | the page |
| `tr/index.html` | the same page in Turkish. **Do not edit it here**: `tools/build_book.mjs` makes it from `index.html` and the texts in `tools/start_tr.json` |
| `assets/style.css`, `assets/app.js` | styles with a light and a dark theme, the figures |
| `assets/data.js` | the data of the figures, computed with pygnsslab by `tools/make_data.py` |
| `assets/video` | the film of the start page (H.264, 1080p), its still picture and the Turkish subtitles, which are on by default on the Turkish page |
| `assets/fonts` | Archivo, SIL Open Font License; `archivo-tr.woff2` contains only the letters Ğ ğ İ Ş ş of the same font |
| `theory/`, `tr/theory/` | the pages of the theory book in English and in Turkish. **Do not edit them here**: they are made from `theory/` and `theory/tr/` of the pygnsslab repository by `tools/build_book.mjs` |
| `assets/book.css`, `assets/katex` | style of the book, [KaTeX](https://katex.org) for the formulas (MIT licence) |

To bring the book up to date after a change in pygnsslab, and the Turkish start page after a change of `index.html`:

```
cd tools
npm install
node build_book.mjs ../../pygnsslab/theory
```

The builder reports every text of `index.html` that `start_tr.json` does not contain. The texts of the animations are at the top of
`assets/app.js` in both languages.

When pygnsslab gets a new feature, check the overview, the table of accuracies and the sentence about the limits in
`index.html` as well.

To look at it locally: `python -m http.server`, then open http://localhost:8000.

The map in `assets/img/car-drive.webp` contains tiles © OpenStreetMap contributors.
