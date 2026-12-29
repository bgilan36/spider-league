"""Turning a photo into species. Shared by the build and the running server."""
import re

import numpy as np
from PIL import Image, ImageOps

MEAN = np.array([0.48145466, 0.4578275, 0.40821073], np.float32)
STD = np.array([0.26862954, 0.26130258, 0.27577711], np.float32)
Image.MAX_IMAGE_PIXELS = 60_000_000


def prepare(im: Image.Image) -> np.ndarray:
    """The same steps as the BioCLIP 2 demo: the whole picture, resized to 224 x 224."""
    if im.format == "JPEG":
        im.draft("RGB", (896, 896))
    im = ImageOps.exif_transpose(im).convert("RGB").resize((224, 224), Image.Resampling.BILINEAR)
    x = (np.asarray(im, np.float32) / 255 - MEAN) / STD
    return x.transpose(2, 0, 1)[None].astype(np.float32)


def key(name: str) -> str:
    """Lists disagree on Latin endings (canosa, canosus), so names are matched without them."""
    genus, _, rest = name.lower().partition(" ")
    return genus + " " + re.sub(r"(us|um|is|er|ra|a|e|i)$", "", rest)


def build_labels(names, emb, us_names):
    """`names` is [[kingdom, phylum, class, order, family, genus, epithet], common name] per column of `emb`."""
    us = {key(n) for n in us_names}
    spiders, cols, others, seen = [], [], {}, set()
    for i, (t, common) in enumerate(names):
        if len(t) < 7 or not t[5] or not t[6]:
            continue
        if t[3] == "Araneae":
            name = f"{t[5]} {t[6]}"
            if name in seen:  # The same species listed twice would split its own vote.
                continue
            seen.add(name)
            spiders.append({"name": name, "family": t[4], "common": common or "", "us": key(name) in us})
            cols.append(i)
        else:
            others.setdefault((t[2] or t[1], t[3], t[4]), []).append(i)
    unit = lambda m: m / np.maximum(np.linalg.norm(m, axis=0, keepdims=True), 1e-9)
    keep = np.any(np.asarray(emb[:, cols]), axis=0)
    spiders = [s for s, k in zip(spiders, keep) if k]
    parts = [unit(np.asarray(emb[:, cols], np.float32)[:, keep])]
    order = sorted(i for v in others.values() for i in v)
    where = {i: g for g, v in others.items() for i in v}
    groups = list(others)
    at = {g: n for n, g in enumerate(groups)}
    total = np.zeros((emb.shape[0], len(groups)), np.float32)
    for s in range(0, len(order), 50_000):
        chunk = order[s:s + 50_000]
        np.add.at(total.T, [at[where[i]] for i in chunk], unit(np.asarray(emb[:, chunk], np.float32)).T)
    if groups:
        parts.append(unit(total))
    info = {"spiders": spiders, "others": [" ".join(x for x in g if x) for g in groups]}
    return np.concatenate(parts, axis=1).T.astype(np.float32), info


def softmax(z: np.ndarray) -> np.ndarray:
    e = np.exp(z - z.max())
    return e / e.sum()


def top_species(direction, labels, info, us=False, k=5):
    """The likeliest spider species. With `us`, only species recorded in the US are considered."""
    n = len(info["spiders"])
    z = info.get("scale", 100.0) * (labels[:n] @ direction)
    if us:
        z = np.where(info.setdefault("_us", np.array([s["us"] for s in info["spiders"]])), z, -1e9)
    p = softmax(z)
    best = np.argsort(-p)[:k]
    return [{"name": info["spiders"][i]["name"], "family": info["spiders"][i]["family"], "common": info["spiders"][i]["common"], "p": round(float(p[i]), 4)} for i in best if p[i] > 0]


def groups_of(direction, labels, info, us=False):
    """How sure it is of the genus and family once every species in them is added up."""
    n = len(info["spiders"])
    z = info.get("scale", 100.0) * (labels[:n] @ direction)
    if us:
        z = np.where(info.setdefault("_us", np.array([s["us"] for s in info["spiders"]])), z, -1e9)
    p, out = softmax(z), {}
    for rank, of in (("genus", lambda s: s["name"].split(" ")[0]), ("family", lambda s: s["family"])):
        sums = {}
        for i in np.nonzero(p > 1e-5)[0]:
            g = of(info["spiders"][i])
            sums[g] = sums.get(g, 0.0) + float(p[i])
        name = max(sums, key=sums.get)
        out[rank] = {"name": name, "p": round(sums[name], 4)}
    return out


def spider_share(direction, labels, info):
    """How much the photo looks like any spider rather than any other family of living things, and the closest other."""
    n = len(info["spiders"])
    p = softmax(info.get("scale", 100.0) * (labels @ direction))
    other = int(np.argmax(p[n:])) if len(p) > n else None
    return round(float(p[:n].sum()), 4), (info["others"][other] if other is not None else None)
