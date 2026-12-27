# pygnsslab.github.io

The website of [PyGNSSLab](https://github.com/PyGnssLab/pygnsslab): plain HTML, CSS and JavaScript,
no build step. GitHub Pages publishes the `main` branch at https://pygnsslab.github.io.

| | |
|---|---|
| `index.html` | the page |
| `assets/style.css`, `assets/app.js` | styles with a light and a dark theme, the figures |
| `assets/data.js` | the data of the figures, computed with pygnsslab by `tools/make_data.py` |
| `assets/fonts` | Archivo, SIL Open Font License |

To look at it locally: `python -m http.server`, then open http://localhost:8000.

The map in `assets/img/car-drive.webp` contains tiles © OpenStreetMap contributors.
