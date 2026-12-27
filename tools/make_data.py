"""Compute the data of the figures on the page with pygnsslab.

    pip install "pygnsslab[all] @ git+https://github.com/PyGnssLab/pygnsslab.git"
    python tools/make_data.py PATH_TO/pygnsslab/studies/coordinate_series/results/positions/PTVL.csv

Writes assets/data.js.  The files needed are downloaded into the cache of
pygnsslab (about 100 MB).
"""

import json
import sys
import warnings
from pathlib import Path

import numpy as np

from pygnsslab import io, pipeline
from pygnsslab.atmosphere import roti
from pygnsslab.coords import ecef_to_enu, ecef_to_geodetic
from pygnsslab.download import Downloader
from pygnsslab.orbits.broadcast import BroadcastEphemeris
from pygnsslab.positioning.ppp import PPPConfig
from pygnsslab.timeseries import CoordinateSeries

MINUTES = 120


def sky(dl, station="WTZR", day="2024-04-09"):
    """Satellites and position error during the first two hours of a day."""
    cfg = PPPConfig(systems="GE", mode="static", ambiguity_resolution=True, smoothing=False)
    sol = pipeline.ppp_auto(station, day, ac="COD", config=cfg, downloader=dl, blq=True)
    ref = pipeline.reference_position(station, day, dl)
    lat, lon, _ = (float(v) for v in ecef_to_geodetic(ref))
    error = 1e3 * np.linalg.norm(ecef_to_enu(sol.xyz - ref, lat, lon), axis=1)
    n = 2 * MINUTES + 1                                   # one epoch every 30 s
    az, el = np.degrees(sol.residuals["azimuth"][:n:4]), np.degrees(sol.residuals["elevation"][:n:4])
    sats = {}
    for j, name in enumerate(sol.residuals["satellites"]):
        if np.isfinite(az[:, j]).sum() > 3:
            sats[str(name)] = [[round(float(a), 1), round(float(e), 1)] if np.isfinite(a) else None for a, e in zip(az[:, j], el[:, j])]
    fixed = sol.extra["fixed"][:n]
    return {"minutes": MINUTES, "sats": sats, "error": [round(float(e), 1) for e in error[:n]],
            "fixedAt": float(np.argmax(fixed)) / 2.0}


def ground_track(path):
    """East and north [mm] of the station, one position per month."""
    s = CoordinateSeries.read_csv(path)
    return [[str(e)[:10], round(float(1e3 * x[0]), 1), round(float(1e3 * x[1]), 1)] for e, x in zip(s.epochs, s.enu)]


def disturbance(dl, station="NKLG", day="2026-10-13"):
    """Mean rate of TEC index of all satellites, every five minutes."""
    r = roti(io.read_rinex_obs(dl.obs(station, day)), BroadcastEphemeris(io.read_rinex_nav(dl.nav(day))), systems="GE")
    return [None if not np.isfinite(v) else round(float(v), 3) for v in r.station()]


def main():
    warnings.simplefilter("ignore")
    dl = Downloader()
    data = {"sky": sky(dl), "track": ground_track(sys.argv[1]), "roti": disturbance(dl)}
    out = Path(__file__).resolve().parent.parent / "assets" / "data.js"
    out.write_text("window.PYGNSSLAB = " + json.dumps(data, separators=(",", ":")) + ";\n")
    print(f"{out}: {out.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
