#!/usr/bin/env python3
"""Build Nebraska Find Your Hunt public files from NGPC draw tables, harvest, and ArcGIS.

Public hunt files store result bands only. Applicant counts, drawn counts, and
exact rates stay out of the public files.
"""
from __future__ import annotations

import json
import math
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

from pyproj import Transformer
from shapely.geometry import mapping, shape
from shapely.ops import transform, unary_union
from shapely.strtree import STRtree
from shapely.validation import make_valid

ROOT = Path(__file__).resolve().parents[1]
SRC = Path("/tmp/ne-src")
GIS = SRC / "gis"
CACHE = Path("/tmp/ne-cache")
TO_5070 = Transformer.from_crs(4326, 5070, always_xy=True)
BASE = "https://services5.arcgis.com/IOshH1zLrIieqrNk/arcgis/rest/services/"
SMA = "https://gis.blm.gov/arcgis/rest/services/lands/BLM_Natl_SMA_Cached_with_PriUnk/MapServer"
NE_BBOX = "-104.1,39.9,-95.3,43.1"

DRAW_2025 = "https://outdoornebraska.gov/wp-content/uploads/2025/07/2025-Nebraska-Draw-Results-1.pdf"
DRAW_2024 = "https://outdoornebraska.gov/wp-content/uploads/2024/07/2024-Nebraska-Draw-Results.pdf"
DRAW_2023 = "https://outdoornebraska.gov/wp-content/uploads/2023/08/2023-Nebraska-Draw-Results.pdf.pdf"
DRAW_PAGE = "https://outdoornebraska.gov/permits/hunting-permits/big-game-permits/draw-results/"
REC_BOOK = "https://outdoornebraska.gov/wp-content/uploads/2026/03/2026-Big-Game-Recommendation-Book.pdf"
SEASON_CARD = "https://outdoornebraska.gov/wp-content/uploads/2026/01/Season-Dates-Card-2026.pdf"
GUIDE = "https://outdoornebraska.gov/guides-maps/hunting-guides/big-game-guide/"

ELK_UNITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "131", "132", "14"]
DEER_UNITS = [
    "Blue Northwest", "Blue Southeast", "Buffalo", "Calamus East", "Calamus West",
    "Elkhorn", "Frenchman", "Keya Paha", "Loup East", "Loup West", "Missouri",
    "Pine Ridge", "Plains", "Platte", "Republican", "Sandhills", "Upper Platte", "Wahoo",
]
ANT_FIREARM = [
    "Banner North", "Banner South", "Box Butte East", "Box Butte West", "Cherry",
    "Cheyenne", "Dismal", "Eastern Sandhills", "Garden", "North Sioux",
]

# 2022 named elk units that became numbers in 2023. Only the five names NGPC
# published as the rename are matched. Other 2022 names are not guessed.
ELK_2022 = {
    "Ash Creek": "1",
    "Bordeaux": "2",
    "Box Elder": "3",
    "Hat Creek": "5",
    "Niobrara East": "6",
}


def band_drew(rate):
    if rate is None or not math.isfinite(rate) or rate < 0:
        return None
    if rate >= 1:
        return 1
    if rate >= 0.75:
        return 0.75
    if rate >= 0.25:
        return 0.25
    if rate >= 0.05:
        return 0.05
    if rate > 0:
        return 0.01
    return 0


def rate_of(success, apps):
    if apps is None or success is None:
        return None
    if apps <= 0:
        return None
    return min(1.0, success / apps)


def num(cell):
    s = str(cell).strip().replace(",", "").replace("*", "")
    if s in {"", "-", "–", "—", "#DIV/0!"}:
        return None
    if s.endswith("%"):
        try:
            return float(s[:-1]) / 100.0
        except ValueError:
            return None
    try:
        return float(s)
    except ValueError:
        return None


def md_tables(text):
    tables = []
    lines = text.splitlines()
    i = 0
    while i < len(lines):
        if lines[i].startswith("|") and i + 1 < len(lines) and re.match(r"^\|\s*-+", lines[i + 1]):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                if not re.match(r"^\|\s*-+", lines[i]):
                    cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                    rows.append(cells)
                i += 1
            if rows:
                tables.append(rows)
            continue
        i += 1
    return tables


def fetch_json(url, cache_name, timeout=180):
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / cache_name
    if path.exists() and path.stat().st_size > 40:
        return json.loads(path.read_text())
    req = urllib.request.Request(url, headers={"User-Agent": "rokwilder-nebraska-build"})
    last = None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                raw = resp.read()
            data = json.loads(raw)
            if isinstance(data, dict) and data.get("error"):
                raise RuntimeError(json.dumps(data["error"])[:400])
            path.write_bytes(raw)
            return data
        except Exception as exc:  # noqa: BLE001
            last = exc
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"fetch failed {url}: {last}")


def arcgis_geojson(url, cache_name, where="1=1"):
    GIS.mkdir(parents=True, exist_ok=True)
    path = GIS / cache_name
    if path.exists() and path.stat().st_size > 80:
        return json.loads(path.read_text())
    features = []
    offset = 0
    while True:
        q = urllib.parse.urlencode({
            "where": where,
            "outFields": "*",
            "returnGeometry": "true",
            "outSR": "4326",
            "f": "geojson",
            "resultOffset": str(offset),
            "resultRecordCount": "1000",
        })
        data = fetch_json(url + "/query?" + q, f"{cache_name}.{offset}.json")
        batch = data.get("features") or []
        features.extend(batch)
        if len(batch) < 1000:
            break
        offset += len(batch)
        if offset > 20000:
            break
    fc = {"type": "FeatureCollection", "features": features}
    path.write_text(json.dumps(fc))
    return fc


def sma_geojson(layer, cache_name):
    GIS.mkdir(parents=True, exist_ok=True)
    path = GIS / cache_name
    if path.exists() and path.stat().st_size > 80:
        return json.loads(path.read_text())
    features = []
    offset = 0
    while True:
        q = urllib.parse.urlencode({
            "where": "1=1",
            "geometry": NE_BBOX,
            "geometryType": "esriGeometryEnvelope",
            "inSR": "4326",
            "spatialRel": "esriSpatialRelIntersects",
            "outFields": "*",
            "returnGeometry": "true",
            "outSR": "4326",
            "f": "geojson",
            "resultOffset": str(offset),
            "resultRecordCount": "1000",
        })
        data = fetch_json(f"{SMA}/{layer}/query?" + q, f"{cache_name}.{offset}.json")
        batch = data.get("features") or []
        features.extend(batch)
        if len(batch) < 1000:
            break
        offset += len(batch)
        if offset > 20000:
            break
    fc = {"type": "FeatureCollection", "features": features}
    path.write_text(json.dumps(fc))
    return fc


def project(geom):
    geom = make_valid(geom)
    return transform(TO_5070.transform, geom)


def band_of(p):
    if p >= 0.70:
        return "pub"
    if p >= 0.40:
        return "mix"
    return "priv"


def geom_arcs(geom, arcs):
    def ring(coords):
        idx = len(arcs)
        arcs.append([[round(x, 5), round(y, 5)] for x, y in coords])
        return idx

    gtype = geom["type"]
    if gtype == "Polygon":
        return {"type": "Polygon", "arcs": [[ring(r)] for r in geom["coordinates"]]}
    if gtype == "MultiPolygon":
        return {"type": "MultiPolygon", "arcs": [[[ring(r)] for r in poly] for poly in geom["coordinates"]]}
    raise ValueError(gtype)


def write_topo(path, features):
    arcs = []
    geoms = []
    for feat in features:
        g = geom_arcs(feat["geometry"], arcs)
        g["properties"] = feat["properties"]
        geoms.append(g)
    topo = {
        "type": "Topology",
        "objects": {"area": {"type": "GeometryCollection", "geometries": geoms}},
        "arcs": arcs,
    }
    path.write_text(json.dumps(topo, separators=(",", ":")))


def parse_2025(text):
    hunts = {}
    tables = md_tables(text)

    def add(key, rec):
        hunts[key] = rec

    # General bull elk applicants and success.
    apps = next(t for t in tables if t[0][0] == "Unit" and "11" in t[0] and any("Unit 1 Bull" in r[0] for r in t))
    succ = next(t for t in tables if t[0][0] == "Unit" and any(r[0] == "Unit 1 Bull" and r[-1] == "12" for r in t[1:]))
    points = [c for c in apps[0][1:] if c != "Total"]
    app_map = {r[0]: r for r in apps[1:] if r[0].startswith("Unit ")}
    suc_map = {r[0]: r for r in succ[1:] if r[0].startswith("Unit ")}
    for label, row in app_map.items():
        unit = label.replace("Unit ", "").replace(" Bull", "")
        bp = {}
        rates = {}
        srow = suc_map[label]
        for i, p in enumerate(points):
            a = num(row[i + 1])
            s = num(srow[i + 1]) or 0
            if a is None:
                continue
            r = rate_of(s, a)
            rates[p] = r
            bp[p] = band_drew(r)
        add(f"elk|bull|gen|res|{unit}", {
            "sp": "elk", "sx": "M", "kind": "bull", "who": "general", "live": "res",
            "landowner": False, "resOnly": True, "points": "bonus",
            "unit": unit, "units": [unit], "name": f"Unit {unit} bull",
            "wpn": "any", "wlab": "Any legal weapon",
            "season": "Bull archery Sept. 1 to Oct. 31, 2026. Bull firearm Sept. 21 to Oct. 31, 2026. Bull season also includes Dec. 16 to 31, 2026.",
            "bp": bp, "_rates": rates,
        })

    # General antlerless elk.
    ant = next(t for t in tables if any("Unit 1 Early Antlerless" in (r[0] if r else "") for r in t))
    for row in ant[1:]:
        label = row[0]
        if not label.startswith("Unit "):
            continue
        m = re.match(r"Unit (\d+)(?: (Early|Late))? Antlerless", label)
        if not m:
            continue
        unit, when = m.group(1), (m.group(2) or "").lower()
        apps_n = num(row[1])
        drawn = num(row[3])
        r = rate_of(drawn, apps_n)
        # NGPC prints Draw Success as a whole percent. 24 of 489 is 4.9%, printed
        # as 5%. Band from that printed percent so a 5% row is Few, matching
        # other Nebraska rows that NGPC also printed as 5%.
        printed = next((num(cell) for cell in row[1:] if str(cell).strip().endswith("%")), None)
        if printed is not None and r is not None and r < 0.05 <= printed:
            r = printed
        key_when = when or "season"
        season = {
            "early": "Early general antlerless: Aug. 1 to Oct. 31, 2026. Private land only Aug. 1 to Sept. 20.",
            "late": "Late general antlerless: Nov. 1, 2026 to Jan. 31, 2027.",
            "season": "General antlerless: Aug. 1, 2026 to Jan. 31, 2027.",
        }[key_when]
        add(f"elk|antlerless|gen|res|{unit}|{key_when}", {
            "sp": "elk", "sx": "F", "kind": "antlerless", "who": "general", "live": "res",
            "landowner": False, "resOnly": True, "points": "lottery",
            "unit": unit, "units": [unit], "name": f"Unit {unit} {when + ' ' if when else ''}antlerless".replace("  ", " "),
            "wpn": "any", "wlab": "Any legal weapon",
            "season": season,
            "bp": {"0": band_drew(r)}, "_rates": {"0": r},
        })

    # Landowner bull elk.
    lo_apps = next(t for t in tables if t[0][0] == "Unit" and "0.9" in t[0] and any("Unit 1 - Bull" in r[0] for r in t))
    lo_succ = next(t for t in tables if t[0][0] == "Unit" and "0.9" in t[0] and any(r[0] == "Unit 1 - Bull" and r[-1] == "9" for r in t[1:]))
    lo_points = [c for c in lo_apps[0][1:] if c != "Total"]
    lo_app_map = {r[0]: r for r in lo_apps[1:] if r[0].startswith("Unit ")}
    lo_suc_map = {r[0]: r for r in lo_succ[1:] if r[0].startswith("Unit ")}
    for label, row in lo_app_map.items():
        unit = label.replace("Unit ", "").replace(" - Bull", "")
        bp, rates = {}, {}
        srow = lo_suc_map[label]
        for i, p in enumerate(lo_points):
            a = num(row[i + 1])
            s = num(srow[i + 1]) or 0
            if a is None:
                continue
            r = rate_of(s, a)
            rates[p] = r
            bp[p] = band_drew(r)
        add(f"elk|bull|lo|both|{unit}", {
            "sp": "elk", "sx": "M", "kind": "bull", "who": "landowner", "live": "both",
            "landowner": True, "resOnly": False, "points": "preference",
            "unit": unit, "units": [unit], "name": f"Unit {unit} landowner bull",
            "wpn": "any", "wlab": "Any legal weapon",
            "season": "Landowner bull follows the bull season for that unit. Qualifying landowners only.",
            "bp": bp, "_rates": rates,
        })

    lo_ant = next(t for t in tables if t[0][:2] == ["Unit", "Applications"] and any("Unit 1 - Antlerless" in r[0] for r in t))
    for row in lo_ant[1:]:
        if not row[0].startswith("Unit "):
            continue
        unit = row[0].replace("Unit ", "").replace(" - Antlerless", "")
        apps_n = num(row[1])
        issued = num(row[3])
        if not apps_n:
            continue
        r = rate_of(issued or 0, apps_n)
        add(f"elk|antlerless|lo|both|{unit}", {
            "sp": "elk", "sx": "F", "kind": "antlerless", "who": "landowner", "live": "both",
            "landowner": True, "resOnly": False, "points": "lottery",
            "unit": unit, "units": [unit], "name": f"Unit {unit} landowner antlerless",
            "wpn": "any", "wlab": "Any legal weapon",
            "season": "Landowner antlerless: Aug. 1, 2026 to Jan. 31, 2027. Qualifying landowners only.",
            "bp": {"0": band_drew(r)}, "_rates": {"0": r},
        })

    deer_apps = next(t for t in tables if t[0][0] == "Unit" and any("Frenchman MDCA - R" in r[0] for r in t) and "5" in t[0])
    deer_succ = next(t for t in tables if t[0][0] == "Unit" and any(r[0] == "Frenchman MDCA - R" for r in t) and "Total*" in t[0])
    dpoints = [c for c in deer_apps[0][1:] if not c.startswith("Total")]
    d_app = {r[0].replace("–", "-"): r for r in deer_apps[1:]}
    d_suc = {r[0].replace("–", "-"): r for r in deer_succ[1:]}
    deer_map = {
        "Frenchman MDCA - R": ("Frenchman", "res", "Frenchman MDCA", ["Frenchman"], "any"),
        "Platte MDCA - R": ("Platte", "res", "Platte MDCA", ["Platte"], "any"),
        "Buffalo MDCA - NR": ("Buffalo", "nr", "Buffalo MDCA", ["Buffalo"], "any"),
        "Calamus West - NR": ("Calamus West", "nr", "Calamus West", ["Calamus West"], "any"),
        "Frenchman MDCA - NR": ("Frenchman", "nr", "Frenchman MDCA", ["Frenchman"], "any"),
        "Loup West - NR": ("Loup West", "nr", "Loup West", ["Loup West"], "any"),
        "Pine Ridge MDCA - NR": ("Pine Ridge", "nr", "Pine Ridge MDCA", ["Pine Ridge"], "any"),
        "Plains - NR": ("Plains", "nr", "Plains", ["Plains"], "any"),
        "Platte MDCA - NR": ("Platte", "nr", "Platte MDCA", ["Platte"], "any"),
        "Republican MDCA - NR": ("Republican", "nr", "Republican MDCA", ["Republican"], "any"),
        "Sandhills - NR": ("Sandhills", "nr", "Sandhills", ["Sandhills"], "any"),
        "Upper Platte - NR": ("Upper Platte", "nr", "Upper Platte", ["Upper Platte"], "any"),
        "Statewide Archery - NR": ("Statewide", "nr", "Statewide archery", DEER_UNITS, "bow"),
        "Statewide Muzzleloader - NR": ("Statewide", "nr", "Statewide muzzleloader", DEER_UNITS, "muz"),
    }
    for label, meta in deer_map.items():
        unit, live, name, units, wpn = meta
        row = d_app[label]
        srow = d_suc[label]
        bp, rates = {}, {}
        for i, p in enumerate(dpoints):
            a = num(row[i + 1]) if i + 1 < len(row) else None
            s = num(srow[i + 1]) if i + 1 < len(srow) else None
            if a is None:
                continue
            r = rate_of(s or 0, a)
            rates[p] = r
            bp[p] = band_drew(r)
        season = {
            "bow": "Archery: Sept. 1 to Dec. 31, 2026.",
            "muz": "Muzzleloader: Dec. 1 to 31, 2026.",
            "any": "Season choice: archery Sept. 1 to Dec. 31, November firearm Nov. 14 to 22, muzzleloader Dec. 1 to 31, 2026.",
        }[wpn]
        add(f"deer|{live}|{name}|{wpn}", {
            "sp": "deer", "sx": "E", "kind": "deer", "who": "general", "live": live,
            "landowner": False, "resOnly": live == "res", "points": "preference",
            "unit": unit, "units": units, "name": name,
            "wpn": wpn, "wlab": {"bow": "Archery", "muz": "Muzzleloader", "any": "Season choice"}[wpn],
            "season": season,
            "bp": bp, "_rates": rates,
        })

    ant_apps = next(t for t in tables if t[0][0] == "Unit" and any("Firearm-Banner North" in r[0] for r in t))
    ant_pct = next(t for t in tables if t[0][0] == "Unit" and any(r[0] == "Firearm-Banner North" for r in t) and "Quota" in t[0])
    apoints = [c for c in ant_apps[0][1:] if c != "Total"]
    a_app = {r[0]: r for r in ant_apps[1:] if not r[0].startswith("Grand")}
    a_pct = {r[0]: r for r in ant_pct[1:]}
    ant_meta = {
        "Firearm-Banner North": ("Banner North", "res", "firearm", "Banner North firearm", ["Banner North"]),
        "Firearm-Banner South": ("Banner South", "res", "firearm", "Banner South firearm", ["Banner South"]),
        "Firearm-Box Butte East": ("Box Butte East", "res", "firearm", "Box Butte East firearm", ["Box Butte East"]),
        "Firearm-Box Butte West": ("Box Butte West", "res", "firearm", "Box Butte West firearm", ["Box Butte West"]),
        "Firearm-Cherry": ("Cherry", "res", "firearm", "Cherry firearm", ["Cherry"]),
        "Firearm-Cheyenne": ("Cheyenne", "res", "firearm", "Cheyenne firearm", ["Cheyenne"]),
        "Firearm-Dismal": ("Dismal", "res", "firearm", "Dismal firearm", ["Dismal"]),
        "Firearm-Eastern Sandhills": ("Eastern Sandhills", "res", "firearm", "Eastern Sandhills firearm", ["Eastern Sandhills"]),
        "Firearm-Garden": ("Garden", "res", "firearm", "Garden firearm", ["Garden"]),
        "Firearm-North Sioux": ("North Sioux", "res", "firearm", "North Sioux firearm", ["North Sioux"]),
        "North Sioux Muzzleloader": ("North Sioux", "res", "muz", "North Sioux muzzleloader", ["North Sioux Muzzleloader"]),
        "Prairie Muzzleloader": ("Prairie", "res", "muz", "Prairie muzzleloader", ["Prairie Muzzleloader"]),
        "NR-Statewide Archery Antelope": ("Statewide", "nr", "bow", "Statewide archery", ANT_FIREARM),
    }
    for label, meta in ant_meta.items():
        unit, live, wpn, name, units = meta
        row = a_app[label]
        prow = a_pct[label]
        bp, rates = {}, {}
        for i, p in enumerate(apoints):
            a = num(row[i + 1]) if i + 1 < len(row) else None
            pct = num(prow[i + 1]) if i + 1 < len(prow) else None
            if a is None or pct is None:
                continue
            r = min(1.0, pct)
            rates[p] = r
            bp[p] = band_drew(r)
        season = {
            "firearm": "Firearm: Oct. 10 to 25, 2026.",
            "muz": "Muzzleloader: Sept. 19 to Oct. 4, 2026.",
            "bow": "Archery: Aug. 20 to Dec. 31, 2026.",
        }[wpn]
        add(f"pronghorn|{live}|{name}|{wpn}", {
            "sp": "pronghorn", "sx": "E", "kind": "pronghorn", "who": "general", "live": live,
            "landowner": False, "resOnly": live == "res", "points": "preference",
            "unit": unit, "units": units, "name": name,
            "wpn": wpn, "wlab": {"firearm": "Firearm", "muz": "Muzzleloader", "bow": "Archery"}[wpn],
            "season": season,
            "bp": bp, "_rates": rates,
        })
    return hunts


def history_from_pct_tables():
    """Older years: published first-choice percents, capped at 100 percent.

    2025 rates come from the applicant and success counts in the 2025 report.
    2023 and 2024 publish the percent by point pool. A percent over 100 is
    stored as all drew, matching the report note that second-choice success
    can push the printed percent over 100.
    """
    years = {2023: {}, 2024: {}}

    # 2024 deer percents, Table 15.
    deer_2024 = {
        "deer|res|Frenchman MDCA|any": {"0": 0.29, "1": 1, "2": 1, "3": 1},
        "deer|res|Platte MDCA|any": {"0": 0.39, "1": 1, "2": 1},
        "deer|nr|Buffalo MDCA|any": {"0": 1, "1": 1},
        "deer|nr|Calamus West|any": {"0": 1, "1": 1},
        "deer|nr|Frenchman MDCA|any": {"0": 0, "1": 0.41, "2": 1, "3": 1, "4": 1},
        "deer|nr|Loup West|any": {"0": 1, "1": 1},
        "deer|nr|Pine Ridge MDCA|any": {"0": 0, "1": 0.99, "2": 1},
        "deer|nr|Plains|any": {"0": 0.86, "1": 1},
        "deer|nr|Platte MDCA|any": {"0": 0, "1": 0.84, "2": 1, "3": 1},
        "deer|nr|Republican MDCA|any": {"0": 0.05, "2": 1},
        "deer|nr|Sandhills|any": {"0": 0.39, "1": 1, "2": 1, "3": 1},
        "deer|nr|Upper Platte|any": {"0": 1, "1": 1},
        "deer|nr|Statewide archery|bow": {"0": 1, "1": 1},
        "deer|nr|Statewide muzzleloader|muz": {"0": 1, "1": 1},
    }
    # 2023 deer. Resident Pine Ridge existed in 2023 and is not a 2025 hunt, so it is not attached.
    deer_2023 = {
        "deer|res|Frenchman MDCA|any": {"0": 0.34, "1": 1, "2": 1},
        "deer|nr|Frenchman MDCA|any": {"0": 0, "1": 0.35, "2": 1, "3": 1},
        "deer|res|Platte MDCA|any": {"0": 0.57, "1": 1, "2": 1},
        "deer|nr|Platte MDCA|any": {"0": 0, "1": 0.93, "2": 1, "3": 1},
        "deer|nr|Pine Ridge MDCA|any": {"0": 0.29, "1": 1},
    }
    ant_2024 = {
        "pronghorn|res|Banner North firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0.33, "4": 1, "5": 1, "6": 1},
        "pronghorn|res|Banner South firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0.58, "4": 1},
        "pronghorn|res|Box Butte East firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0.67, "4": 1},
        "pronghorn|res|Box Butte West firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0, "4": 0.79, "5": 1},
        "pronghorn|res|Cherry firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0.61, "4": 1},
        "pronghorn|res|Cheyenne firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0.29, "4": 1, "5": 1},
        "pronghorn|res|Dismal firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0.13, "4": 1, "5": 1, "6": 1},
        "pronghorn|res|Eastern Sandhills firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 1},
        "pronghorn|res|Garden firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0.17, "4": 1, "5": 1},
        "pronghorn|res|North Sioux firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0, "4": 0, "5": 0.72, "6": 1, "7": 1},
        "pronghorn|res|North Sioux muzzleloader|muz": {"0": 0, "1": 0, "2": 0, "3": 0, "4": 0.20, "5": 1, "6": 1, "7": 1},
        "pronghorn|res|Prairie muzzleloader|muz": {"0": 0, "1": 0, "2": 0.02, "3": 1, "4": 1, "5": 1, "6": 1},
        "pronghorn|nr|Statewide archery|bow": {"0": 0.49, "1": 1, "4": 1},
    }
    ant_2023 = {
        "pronghorn|res|Banner North firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0.86, "4": 1, "5": 1},
        "pronghorn|res|Banner South firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0.82, "4": 1, "5": 1},
        "pronghorn|res|Box Butte East firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 1, "4": 1, "5": 1},
        "pronghorn|res|Box Butte West firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0, "4": 1, "5": 1},
        "pronghorn|res|Cherry firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 1, "4": 1, "5": 1},
        "pronghorn|res|Cheyenne firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0.52, "4": 1, "5": 1},
        "pronghorn|res|Dismal firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0.38, "4": 1, "5": 1},
        "pronghorn|res|Eastern Sandhills firearm|firearm": {"0": 0, "1": 0, "2": 0.41, "3": 1, "4": 1},
        "pronghorn|res|Garden firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0.51, "4": 1, "5": 1},
        "pronghorn|res|North Sioux firearm|firearm": {"0": 0, "1": 0, "2": 0, "3": 0, "4": 0, "5": 0.71, "6": 1, "7": 1},
        "pronghorn|res|North Sioux muzzleloader|muz": {"0": 0, "1": 0, "2": 0, "3": 0, "4": 0.06, "5": 1, "6": 1},
        "pronghorn|res|Prairie muzzleloader|muz": {"0": 0, "1": 0, "2": 0.34, "3": 1, "4": 1},
        "pronghorn|nr|Statewide archery|bow": {"0": 0.71, "1": 1, "2": 1, "3": 1},
    }
    # 2024 general bull: success / applicants from Tables 1 and 2.
    bull_2024_apps = {
        "1": [175, 143, 98, 116, 73, 63, 68, 57, 50, 50, 47],
        "2": [88, 67, 27, 35, 40, 35, 17, 19, 17, 13, 13],
        "3": [105, 69, 43, 47, 45, 30, 33, 38, 34, 26, 34],
        "4": [119, 73, 71, 44, 46, 51, 28, 28, 30, 26, 33],
        "5": [199, 171, 146, 128, 100, 105, 87, 65, 83, 53, 81],
        "6": [53, 32, 36, 38, 19, 20, 15, 11, 6, 7, 5],
        "7": [46, 50, 35, 31, 19, 19, 15, 8, 6, 2, 6],
        "8": [18, 8, 16, 4, 4, 3, 2, None, None, 3, 3],
        "9": [16, 8, 8, 3, 7, 4, 7, 1, 1, 2, 2],
        "10": [28, 14, 12, 6, 1, 6, 3, 5, 3, 4, 2],
        "11": [9, 7, 5, 3, 1, 2, 1, 2, 3, None, None],
        "12": [29, 30, 17, 13, 13, 12, 6, 5, 6, 2, 2],
        "14": [24, 12, 9, 5, 8, 3, 3, 1, None, None, None],
    }
    bull_2024_suc = {
        "1": [0, 2, 0, 1, 2, 1, 3, 3, 0, 1, 3],
        "2": [1, 2, 0, 0, 0, 1, 1, 2, 1, 0, 2],
        "3": [1, 1, 2, 1, 1, 0, 0, 1, 2, 5, 2],
        "4": [2, 1, 2, 3, 1, 4, 1, 0, 2, 2, 2],
        "5": [0, 1, 2, 1, 2, 2, 3, 4, 2, 1, 1],
        "6": [0, 0, 3, 2, 1, 2, 1, 0, 0, 0, 0],
        "7": [0, 3, 1, 2, 1, 3, 5, 0, 0, 0, 1],
        "8": [0, 0, 1, 0, 0, 1, 0, 0, 1, 3, 0],
        "9": [0, 0, 0, 0, 1, 1, 0, 0, 2, 2, 0],
        "10": [0, 0, 1, 0, 0, 1, 1, 2, 0, 0, 1],
        "11": [1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0],
        "12": [0, 0, 0, 1, 3, 0, 1, 0, 2, 0, 0],
        "14": [0, 0, 2, 0, 0, 1, 1, 0, 0, 0, 1],
    }
    bull_2023_apps = {
        "1": [187, 114, 117, 80, 97, 73, 70, 52, 71, 60],
        "2": [77, 46, 44, 38, 38, 16, 20, 18, 19, 15],
        "3": [89, 77, 51, 59, 33, 39, 40, 41, 26, 36],
        "4": [115, 84, 71, 51, 63, 42, 48, 32, 36, 40],
        "5": [248, 179, 161, 127, 125, 97, 82, 86, 72, 104],
        "6": [77, 42, 34, 19, 21, 24, 15, 13, 12, 5],
        "7": [112, 40, 48, 26, 24, 18, 11, 8, 4, 6],
        "8": [46, 20, 13, 15, 4, 8, 2, 4, 5, 3],
        "9": [20, 13, 5, 7, 4, 4, 3, 1, 2, 4],
        "10": [25, 13, 10, 7, 11, 4, 1, 4, 1, 2],
        "11": [7, None, 4, 5, 5, None, 1, 4, None, 3],
        "12": [38, 9, 15, 12, 13, 5, 9, 9, 4, 5],
        "14": [17, 10, 10, 7, 2, 6, 5, 2, None, 2],
    }
    bull_2023_suc = {
        "1": [2, 3, 2, 1, 0, 0, 1, 2, 2, 2],
        "2": [1, 0, 1, 0, 0, 1, 0, 3, 2, 2],
        "3": [0, 2, 3, 0, 3, 3, 3, 3, 1, 2],
        "4": [2, 1, 4, 0, 0, 4, 5, 2, 4, 3],
        "5": [0, 0, 1, 3, 2, 3, 1, 3, 4, 3],
        "6": [1, 0, 0, 2, 0, 6, 2, 1, 1, 0],
        "7": [1, 2, 2, 5, 0, 3, 1, 1, 1, 0],
        "8": [0, 0, 1, 2, 1, 2, 0, 0, 0, 0],
        "9": [1, 0, 0, 1, 2, 0, 0, 0, 0, 2],
        "10": [0, 0, 0, 1, 2, 0, 0, 0, 0, 1],
        "11": [1, 0, 0, 1, 0, 0, 0, 1, 0, 0],
        "12": [0, 0, 0, 1, 0, 0, 0, 1, 0, 2],
        "14": [1, 0, 1, 0, 0, 1, 1, 0, 1, 0],
    }
    antler_2024 = {
        "1|early": 0.23, "1|late": 0.23, "2|early": 0.36, "2|late": 0.28,
        "3|early": 0.45, "3|late": 0.30, "4|early": 0.40, "4|late": 0.28,
        "5|early": 0.09, "5|late": 0.07, "6|early": 0.52, "6|late": 0.37,
        "7|season": 0.23, "8|season": 1, "9|season": 0.53, "11|season": 1, "12|season": 0.23,
        "14|season": 0.53,
    }
    # 2024 unit 10 was a single antlerless hunt. 2025 split unit 10 into early and late,
    # so that 2024 row is not attached to the 2025 early or late hunt. Unit 11 stayed one hunt.
    antler_2023 = {
        "1|early": 0.19, "1|late": 0.22, "2|early": 0.25, "2|late": 0.25,
        "3|early": 0.42, "3|late": 0.30, "4|early": 0.39, "4|late": 0.24,
        "5|early": 0.09, "5|late": 0.11, "6|early": 0.44, "6|late": 0.36,
        "7|season": 0.19, "8|season": 0.51, "9|season": 0.59, "11|season": 0.50, "12|season": 0.21,
        "14|season": 0.53,
    }
    # Landowner bull: success / applicants from the preference-point tables.
    # Blank pools stay omitted. Unit 13 is not unit 131 or 132.
    lo_bull_2024 = {
        "1": {"0": 0, "0.9": 0, "1": 0, "1.8": 0, "2": 0, "2.7": 0, "3": 0.6, "3.6": 1, "4": 1},
        "2": {"0": 0.75, "1": 1, "2": 1},
        "3": {"0": 0, "0.9": 0, "1": 0, "1.8": 0, "2": 0, "2.7": 0, "3": 0, "3.6": 0, "4": 3/7, "5": 1},
        "4": {"0": 0, "0.9": 0, "1": 0.65, "2": 1, "3": 1},
        "5": {"0": 0, "1": 0, "1.8": 0, "2": 0, "3": 2/3, "4": 1, "5": 1},
        "6": {"0": 0, "1": 0, "1.8": 0, "2": 0.6, "3": 1},
        "7": {"0": 0, "1": 1, "2": 1},
        "8": {"0": 2/3, "1": 1},
        "9": {"0": 0, "1": 1, "1.8": 1, "2": 1},
        "10": {"0": 0, "1": 0.5, "2": 1},
        "11": {"0": 0.25, "1": 1},
        "12": {"0": 0.625},
        "14": {"0": 0, "0.9": 0, "1": 0.75},
    }
    lo_bull_2023 = {
        "1": {"0": 0, "0.9": 0, "1": 0, "1.8": 0, "2": 0, "2.7": 0, "3": 5/9, "3.6": 1, "4": 1, "4.6": 1},
        "2": {"0": 4/9, "1": 1, "2": 1},
        "3": {"0": 0, "1": 0, "1.8": 0, "2": 0, "2.7": 0, "3": 0, "4": 1/3, "4.5": 1, "5": 1, "6": 1},
        "4": {"0": 0, "1": 1, "1.8": 1, "2": 1},
        "5": {"0": 0, "0.9": 0, "1": 0, "2": 0, "2.7": 0, "3": 5/9, "4": 1},
        "6": {"0": 0, "0.9": 0, "1": 0.25, "2": 1},
        "7": {"0": 0, "1": 7/11, "2": 1, "3": 1},
        "8": {"0": 0, "1": 1, "3": 1},
        "9": {"0": 1/7, "1": 1},
        "10": {"0": 2/21, "1": 1},
        "11": {"0": 2/3},
        "12": {"0": 1},
        "14": {"0": 1/3},
    }
    lo_ant_2024 = {
        "1": 0.88, "2": 1, "3": 0.60, "4": 1, "5": 0.35, "6": 1, "7": 0.94,
        "8": 1, "9": 1, "10": 1, "11": 1, "12": 1, "14": 1,
    }
    lo_ant_2023 = {
        "1": 0.80, "2": 0.88, "3": 0.71, "4": 1, "5": 0.58, "6": 0.94, "7": 1,
        "8": 1, "9": 1, "10": 1, "11": 1, "12": 1, "14": 1,
    }

    def pack_points(table):
        out = {}
        for key, row in table.items():
            out[key] = {p: min(1.0, v) for p, v in row.items()}
        return out

    years[2024].update(pack_points(deer_2024))
    years[2023].update(pack_points(deer_2023))
    years[2024].update(pack_points(ant_2024))
    years[2023].update(pack_points(ant_2023))
    for unit, apps in bull_2024_apps.items():
        rates = {}
        for i, a in enumerate(apps):
            if a:
                rates[str(i)] = min(1.0, bull_2024_suc[unit][i] / a)
        years[2024][f"elk|bull|gen|res|{unit}"] = rates
    for unit, apps in bull_2023_apps.items():
        rates = {}
        for i, a in enumerate(apps):
            if a:
                rates[str(i)] = min(1.0, (bull_2023_suc[unit][i] or 0) / a)
        years[2023][f"elk|bull|gen|res|{unit}"] = rates
    for key, rate in antler_2024.items():
        unit, when = key.split("|")
        years[2024][f"elk|antlerless|gen|res|{unit}|{when}"] = {"0": min(1.0, rate)}
    for key, rate in antler_2023.items():
        unit, when = key.split("|")
        years[2023][f"elk|antlerless|gen|res|{unit}|{when}"] = {"0": min(1.0, rate)}
    for unit, row in lo_bull_2024.items():
        years[2024][f"elk|bull|lo|both|{unit}"] = {p: min(1.0, v) for p, v in row.items()}
    for unit, row in lo_bull_2023.items():
        years[2023][f"elk|bull|lo|both|{unit}"] = {p: min(1.0, v) for p, v in row.items()}
    for unit, rate in lo_ant_2024.items():
        years[2024][f"elk|antlerless|lo|both|{unit}"] = {"0": min(1.0, rate)}
    for unit, rate in lo_ant_2023.items():
        years[2023][f"elk|antlerless|lo|both|{unit}"] = {"0": min(1.0, rate)}
    return years


def trend_of(rates):
    vals = [round(v, 6) for v in rates if v is not None]
    if len(vals) < 2:
        return None
    if all(v == vals[0] for v in vals):
        return "Holding steady"
    non_inc = all(vals[i] <= vals[i - 1] for i in range(1, len(vals)))
    non_dec = all(vals[i] >= vals[i - 1] for i in range(1, len(vals)))
    if non_inc and vals[-1] < vals[0]:
        return "Getting harder"
    if non_dec and vals[-1] > vals[0]:
        return "Getting easier"
    if vals[0] == vals[-1]:
        return "One year stood out"
    return "Up and down"


def average_of(rates):
    vals = [v for v in rates if v is not None]
    if len(vals) < 2 or len(vals) > 4:
        return None
    mean = sum(vals) / len(vals)
    return {"band": band_drew(min(1.0, mean)), "n": len(vals)}


def build_history(hunts, older):
    years = [2023, 2024, 2025]
    out = {}
    for key, hunt in hunts.items():
        year_points = {2025: hunt["_rates"]}
        for year in (2023, 2024):
            if key in older[year]:
                year_points[year] = older[year][key]
        points = set()
        for row in year_points.values():
            points.update(row)
        y, a, n, t = {}, {}, {}, {}
        for year in years:
            row = year_points.get(year)
            if not row:
                continue
            bands = {}
            for p, rate in row.items():
                if rate is None:
                    continue
                bands[str(p)] = band_drew(rate)
            if bands:
                y[str(year)] = bands
        if not y:
            continue
        for p in points:
            rates = []
            for year in years:
                row = year_points.get(year) or {}
                rates.append(row.get(str(p), row.get(p)))
            avg = average_of(rates)
            tr = trend_of(rates)
            if avg:
                a[str(p)] = avg["band"]
                n[str(p)] = avg["n"]
            if tr:
                t[str(p)] = tr
        rec = {"y": y}
        if a:
            rec["a"] = a
            rec["n"] = n
        if t:
            rec["t"] = t
        out[key] = rec
    return {
        "state": "nebraska",
        "words": "drew",
        "years": years,
        "note": "Each mark is the 2023, 2024, or 2025 draw result at that point level. A missing level is not a zero. 2026 draw results were not posted. Not a forecast.",
        "hunts": out,
    }


def harvest_tables():
    text = (SRC / "rec-book.md").read_text()
    deer = {}
    for line in text.splitlines():
        m = re.match(r"\| ([^|]+) \| (\d+) \| (\d+) \| [^|]+ \| (\d+) \|", line)
        if not m:
            continue
        name = m.group(1).strip()
        # November firearm success is the integer before the last empty bonus cell, from the first harvest table.
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) >= 10 and cells[9].isdigit() and name in {
            "Frenchman MDCA", "Platte MDCA", "Buffalo MDCA", "Calamus West", "Loup West",
            "Pine Ridge MDCA", "Plains", "Republican MDCA", "Sandhills", "Upper Platte",
        }:
            deer[name] = int(cells[9])
    # statewide archery and muzzleloader
    for line in text.splitlines():
        if line.startswith("| Archery | UNL |"):
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            deer["Statewide archery"] = int(cells[9])
        if line.startswith("| Muzzleloader | UNL |"):
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            deer["Statewide muzzleloader"] = int(cells[9])

    elk = {}
    in_bull = False
    in_ant = False
    for line in text.splitlines():
        if line.startswith("| Bull Permits | Unit 1 |"):
            in_bull = True
        if line.startswith("| Antlerless Permits | Unit 1 |"):
            in_bull = False
            in_ant = True
        if in_bull or in_ant:
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            unit = None
            if cells and cells[0] == "" and len(cells) > 1 and cells[1].startswith("Unit "):
                unit = cells[1].replace("Unit ", "")
            elif cells and cells[1].startswith("Unit ") if len(cells) > 1 else False:
                unit = cells[1].replace("Unit ", "")
            if unit and unit in ELK_UNITS:
                # % Succ is near the end. Bull rows have MBL after it.
                pct = None
                for c in cells:
                    if c.endswith("%") and pct is None:
                        pct = c
                if pct:
                    elk[("bull" if in_bull else "antlerless", unit)] = int(pct[:-1])
        if line.startswith("| **Total** |") and in_ant:
            in_ant = False

    prong = {}
    unit = None
    seen = set()
    lines = text.splitlines()
    for i, line in enumerate(lines):
        m = re.match(r"^# ([A-Z0-9 ]+ MANAGEMENT UNIT)", line)
        if m:
            unit = m.group(1).replace(" MANAGEMENT UNIT", "").title().replace("Box Butte", "Box Butte")
            unit = {
                "Banner North": "Banner North",
                "Banner South": "Banner South",
                "Box Butte East": "Box Butte East",
                "Box Butte West": "Box Butte West",
                "Cherry": "Cherry",
                "Cheyenne": "Cheyenne",
                "Dismal": "Dismal",
                "East Sandhills": "Eastern Sandhills",
                "EAST SANDHILLS": "Eastern Sandhills",
                "Garden": "Garden",
            }.get(unit, unit)
        if unit and line.startswith("| Gen Oct Firearm |") and unit not in seen:
            cells = [c.strip() for c in line.strip().strip("|").split("|")]
            pct = next((c for c in cells if c.endswith("%")), None)
            if pct:
                prong[unit] = int(pct[:-1])
                seen.add(unit)
    # North Sioux firearm success from the later table if present.
    if "North Sioux" not in prong:
        for line in lines:
            if line.startswith("| Gen Oct Firearm | 100 |"):
                cells = [c.strip() for c in line.strip().strip("|").split("|")]
                pct = next((c for c in cells if c.endswith("%")), None)
                if pct:
                    prong["North Sioux"] = int(pct[:-1])
                    break
    prong["North Sioux muzzleloader"] = 68
    prong["Prairie muzzleloader"] = 64
    prong["Statewide archery"] = 12
    if "Eastern Sandhills" not in prong:
        prong["Eastern Sandhills"] = 60
    return {"deer": deer, "elk": {f"{k[0]}|{k[1]}": v for k, v in elk.items()}, "pronghorn": prong}


def load_polys(fc, name_field):
    simple = []
    projected = {}
    for feat in fc["features"]:
        props = feat.get("properties") or {}
        name = str(props.get(name_field) or props.get("UnitName") or "").strip()
        if not name or not feat.get("geometry"):
            continue
        geom = shape(feat["geometry"])
        if geom.is_empty:
            continue
        if not geom.is_valid:
            geom = make_valid(geom)
        web = geom.simplify(0.002, preserve_topology=True)
        uid = name.replace("Unit ", "") if name.startswith("Unit ") else name
        simple.append({"type": "Feature", "properties": {"u": uid, "n": name}, "geometry": mapping(web)})
        projected[uid] = project(geom)
    return simple, projected


def public_geoms():
    layers = []
    for url, cache, counted in [
        (BASE + "OFW_2026_2027_QA_Web_Map_View/FeatureServer/0", "ofw.geojson", True),
        (BASE + "StateLands/FeatureServer/0", "state.geojson", True),
        (BASE + "Managed_Access_Program_Boundaries/FeatureServer/22", "map.geojson", True),
    ]:
        fc = arcgis_geojson(url, cache)
        for feat in fc["features"]:
            if not feat.get("geometry"):
                continue
            geom = shape(feat["geometry"])
            if geom.is_empty:
                continue
            layers.append(project(geom))
    for layer, cache in [(22, "sma-blm.geojson"), (24, "sma-usfs.geojson"), (25, "sma-fws.geojson")]:
        fc = sma_geojson(layer, cache)
        for feat in fc["features"]:
            if not feat.get("geometry"):
                continue
            geom = shape(feat["geometry"])
            if geom.is_empty:
                continue
            # FWS refuges are uncertain: some are closed to hunting.
            layers.append(("fws" if layer == 25 else "open", project(geom)))
    open_geoms = []
    unsure = []
    for item in layers:
        if isinstance(item, tuple):
            unsure.append(item[1])
        else:
            open_geoms.append(item)
    return open_geoms, unsure


def union_or_empty(geoms):
    if not geoms:
        return None
    merged = unary_union(geoms)
    if merged.is_empty:
        return None
    if not merged.is_valid:
        merged = make_valid(merged)
    return merged


def measure(unit, open_union, unsure_union):
    area = unit.area
    if area <= 0:
        return {"status": "skipped", "reason": "empty unit", "band": None}

    def share(merged):
        if merged is None:
            return 0.0
        inter = unit.intersection(merged)
        return max(0.0, min(1.0, inter.area / area))

    low = share(open_union)
    extra = share(unsure_union)
    high = min(1.0, low + extra)
    if abs(high - low) <= 0.002:
        mid = (low + high) / 2
        return {"status": "computed", "band": band_of(mid), "pct": round(mid, 6), "low": round(low, 6), "high": round(high, 6), "acres": round(area / 4046.8564224, 1)}
    if band_of(low) == band_of(high):
        return {"status": "computed", "band": band_of(low), "pct": None, "low": round(low, 6), "high": round(high, 6), "acres": round(area / 4046.8564224, 1)}
    return {"status": "skipped", "reason": "uncertain land could move the band", "band": None, "pct": None, "low": round(low, 6), "high": round(high, 6)}


def main():
    SRC.mkdir(parents=True, exist_ok=True)
    text = (SRC / "2025.md").read_text()
    hunts = parse_2025(text)
    print("hunts", len(hunts))
    counts = {}
    for h in hunts.values():
        counts[h["sp"]] = counts.get(h["sp"], 0) + 1
    print(counts)
    general = [h for h in hunts.values() if not h["landowner"]]
    print("general", len(general), "landowner", len(hunts) - len(general))
    deer_nr = sum(1 for h in hunts.values() if h["sp"] == "deer" and h["live"] == "nr")
    deer_r = sum(1 for h in hunts.values() if h["sp"] == "deer" and h["live"] == "res")
    pr_r = sum(1 for h in hunts.values() if h["sp"] == "pronghorn" and h["live"] == "res")
    pr_nr = sum(1 for h in hunts.values() if h["sp"] == "pronghorn" and h["live"] == "nr")
    elk_gen = sum(1 for h in hunts.values() if h["sp"] == "elk" and h["who"] == "general")
    elk_lo = sum(1 for h in hunts.values() if h["sp"] == "elk" and h["who"] == "landowner")
    print("deer", deer_r, deer_nr, "prong", pr_r, pr_nr, "elk", elk_gen, elk_lo)
    if (deer_r, deer_nr, pr_r, pr_nr, elk_gen, elk_lo) != (2, 12, 12, 1, 37, 29):
        raise SystemExit("hunt counts do not match the 2025 draw")

    print("maps", flush=True)
    deer_fc = arcgis_geojson(BASE + "Deer_Mangement_Units_2022/FeatureServer/0", "deer.geojson")
    elk_fc = arcgis_geojson(BASE + "Elk_Hunting_Units_2022/FeatureServer/0", "elk.geojson")
    ant_fc = arcgis_geojson(BASE + "Antelope_Hunting_Units_2022/FeatureServer/0", "antelope.geojson")
    deer_simple, deer_proj = load_polys(deer_fc, "UnitName")
    elk_simple, elk_proj = load_polys(elk_fc, "UnitName")
    ant_simple, ant_proj = load_polys(ant_fc, "UnitName")
    out = ROOT / "nebraska"
    out.mkdir(exist_ok=True)
    write_topo(out / "deer.json", deer_simple)
    write_topo(out / "elk.json", elk_simple)
    write_topo(out / "pronghorn.json", ant_simple)
    (out / "bounds-sources.json").write_text(json.dumps({
        "retrieved": "2026-12-23",
        "credit": "Hunt unit boundaries: Nebraska Game and Parks Commission.",
        "deer": BASE + "Deer_Mangement_Units_2022/FeatureServer/0",
        "elk": BASE + "Elk_Hunting_Units_2022/FeatureServer/0",
        "pronghorn": BASE + "Antelope_Hunting_Units_2022/FeatureServer/0",
        "note": "Lines are simplified. The written boundary in the current Commission order is the one that counts. Elk unit 15 is on the 2022 elk layer and is not a 2025 general draw unit.",
        "units": {"deer": len(deer_simple), "elk": len(elk_simple), "pronghorn": len(ant_simple)},
    }, indent=1))

    print("land", flush=True)
    open_geoms, unsure = public_geoms()
    print("  union public land", len(open_geoms), "open", len(unsure), "unsure", flush=True)
    open_union = union_or_empty(open_geoms)
    unsure_union = union_or_empty(unsure)
    results = {}
    bands = {}
    for prefix, projected in [("deer", deer_proj), ("elk", elk_proj), ("pronghorn", ant_proj)]:
        for uid, geom in projected.items():
            key = f"{prefix}:{uid}"
            results[key] = measure(geom, open_union, unsure_union)
            if results[key].get("status") == "computed" and results[key].get("band"):
                bands[key] = results[key]["band"]
            print(" ", key, results[key].get("band"), results[key].get("pct"), flush=True)

    exact_path = ROOT / "data/public-land/exact.json"
    exact = json.loads(exact_path.read_text())
    exact["ne"] = results
    exact_path.write_text(json.dumps(exact))
    cov_path = ROOT / "data/public-land/coverage.json"
    cov = json.loads(cov_path.read_text())
    computed = sum(1 for v in results.values() if v.get("status") == "computed")
    skipped = sum(1 for v in results.values() if v.get("status") != "computed")
    reasons = {}
    for v in results.values():
        if v.get("status") != "computed":
            reasons[v.get("reason") or "skipped"] = reasons.get(v.get("reason") or "skipped", 0) + 1
    cov["ne"] = {"computed": computed, "skipped": skipped, "skip_reasons": reasons}
    cov_path.write_text(json.dumps(cov, indent=1) + "\n")
    prov_path = ROOT / "data/public-land/provenance.json"
    prov = json.loads(prov_path.read_text())
    prov["policy"] = [row for row in prov.get("policy", []) if row.get("state") != "NE"]
    prov["policy"].append({
        "state": "NE",
        "rule": "Counted land is BLM, U.S. Forest Service, Nebraska Game and Parks public recreation land, Open Fields and Waters, and Managed Access Program boundaries. National wildlife refuges are an uncertain share. The band is omitted when that share would change it.",
        "url": BASE + "OFW_2026_2027_QA_Web_Map_View/FeatureServer/0",
    })
    prov.setdefault("sources", {})["ne"] = [
        {"name": "NGPC deer units", "url": BASE + "Deer_Mangement_Units_2022/FeatureServer/0"},
        {"name": "NGPC elk units", "url": BASE + "Elk_Hunting_Units_2022/FeatureServer/0"},
        {"name": "NGPC antelope units", "url": BASE + "Antelope_Hunting_Units_2022/FeatureServer/0"},
        {"name": "Open Fields and Waters 2026-2027", "url": BASE + "OFW_2026_2027_QA_Web_Map_View/FeatureServer/0"},
        {"name": "NGPC public recreation lands", "url": BASE + "StateLands/FeatureServer/0"},
        {"name": "Managed Access Program", "url": BASE + "Managed_Access_Program_Boundaries/FeatureServer/22"},
        {"name": "BLM national surface management", "url": SMA},
    ]
    prov_path.write_text(json.dumps(prov, indent=1) + "\n")
    land_path = ROOT / "find/land-data.js"
    land_text = land_path.read_text()
    start = land_text.index("{")
    end = land_text.rindex("}")
    land = json.loads(land_text[start:end + 1])
    land["ne"] = dict(sorted(bands.items()))
    header = land_text[:start]
    header = header.replace("window.RW_LAND_DATA=", "").rstrip() + "\n"
    if "Nebraska" not in header:
        header += "// Nebraska bands come from NGPC unit maps, Open Fields and Waters, public recreation land, Managed Access, BLM, and Forest Service.\n"
    land_path.write_text(header + "window.RW_LAND_DATA=" + json.dumps(land, separators=(",", ":")) + ";\n")

    older = history_from_pct_tables()
    history = build_history(hunts, older)
    (ROOT / "find/history/nebraska.json").write_text(json.dumps(history, separators=(",", ":")))
    (ROOT / "find/history/nebraska.sources.json").write_text(json.dumps({
        "state": "nebraska",
        "yearsAdded": [2023, 2024, 2025],
        "unavailable": [{"year": 2026, "why": "NGPC had not posted 2026 draw results. The newest posted report is the 2025 draw."}],
        "match": "A prior year is attached only when the 2025 hunt name, residency, and weapon still match. Elk unit 13 is not treated as unit 131 or 132. A 2024 antlerless hunt that was not split into early and late is not attached to a 2025 early or late hunt.",
        "band": "drew",
        "hunts": len(history["hunts"]),
        "sources": [
            {"year": 2025, "url": DRAW_2025},
            {"year": 2024, "url": DRAW_2024},
            {"year": 2023, "url": DRAW_2023},
            {"year": 2025, "url": DRAW_PAGE},
        ],
    }, indent=1))
    prov_h = json.loads((ROOT / "find/history/provenance.json").read_text())
    prov_h["states"]["nebraska"] = {
        "state": "nebraska",
        "yearsAdded": [2023, 2024, 2025],
        "unavailable": [{"year": 2026, "why": "NGPC had not posted 2026 draw results. The newest posted report is the 2025 draw."}],
        "match": "Hunt name, residency, and weapon must match. Elk units numbered in 2023 are not matched to a 2022 name unless the Commission published that rename. Unit 13 is not unit 131 or 132.",
        "band": "drew",
        "sources": [
            {"year": 2025, "url": DRAW_2025},
            {"year": 2024, "url": DRAW_2024},
            {"year": 2023, "url": DRAW_2023},
        ],
    }
    (ROOT / "find/history/provenance.json").write_text(json.dumps(prov_h, indent=1) + "\n")

    public = {}
    for key, hunt in hunts.items():
        rec = {k: v for k, v in hunt.items() if not k.startswith("_")}
        public[key] = rec
    meta = {
        "year": 2025,
        "draw": "2025 Nebraska big game draw",
        "retrieved": "2026-12-23",
        "samples": ["Frenchman", "5"],
        "pages": {
            "draw": DRAW_PAGE,
            "results2025": DRAW_2025,
            "results2024": DRAW_2024,
            "results2023": DRAW_2023,
            "harvest": REC_BOOK,
            "seasons": SEASON_CARD,
            "guide": GUIDE,
        },
    }
    (out / "data.js").write_text(
        "// Nebraska public draw bands. 2025 draw results. Generated by scripts/build-nebraska.py.\n"
        "// Bands only. Applicant counts, drawn counts, and exact rates are not in this file.\n"
        "const NE_META=" + json.dumps(meta, separators=(",", ":")) + ";\n"
        "const EH=" + json.dumps(public, separators=(",", ":")) + ";\n"
    )
    if (SRC / "rec-book.md").exists():
        harv = harvest_tables()
        (out / "harvest.js").write_text(
            "// 2025 harvest success from the 2026 Big Game Recommendations. Exact percents are for the Research Pass view.\n"
            "const NE_HARV=" + json.dumps(harv, separators=(",", ":")) + ";\n"
        )
        print("harvest", {k: len(v) for k, v in harv.items()})
    print("wrote nebraska", len(public), "history", len(history["hunts"]), "land", len(bands))


if __name__ == "__main__":
    main()
