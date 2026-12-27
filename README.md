# pygnsslab.github.io

The website of [PyGNSSLab](https://github.com/PyGnssLab/pygnsslab): plain HTML, CSS and JavaScript. GitHub Pages
publishes the `main` branch at https://pygnsslab.github.io.

| | |
|---|---|
| `index.html` | the page |
| `assets/style.css`, `assets/app.js` | styles with a light and a dark theme, the figures |
| `assets/data.js` | the data of the figures, computed with pygnsslab by `tools/make_data.py` |
| `assets/fonts` | Archivo, SIL Open Font License |
| `theory/` | the pages of the theory book. **Do not edit them here**: they are made from `theory/` of the pygnsslab repository by `tools/build_book.mjs` |
| `assets/book.css`, `assets/katex` | style of the book, [KaTeX](https://katex.org) for the formulas (MIT licence) |

To bring the book up to date after a change in pygnsslab:

```
cd tools
npm install
node build_book.mjs ../../pygnsslab/theory
```

When pygnsslab gets a new feature, check the overview, the table of accuracies and the sentence about the limits in
`index.html` as well.

To look at it locally: `python -m http.server`, then open http://localhost:8000.

The map in `assets/img/car-drive.webp` contains tiles © OpenStreetMap contributors.
