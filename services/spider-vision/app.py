"""Spider League's own spider identifier: BioCLIP 2, limited to spiders. Send a photo, get likely species back."""
import hashlib, hmac, io, json, os, threading, time

import numpy as np
import onnxruntime as ort
from PIL import Image
from starlette.applications import Starlette
from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse
from starlette.routing import Route

from vision import groups_of, prepare, spider_share, top_species

STARTED = time.time()
KEY_SHA256 = os.environ.get("KEY_SHA256", "").strip().lower()  # Only a fingerprint of the key lives here, never the key.
MAX_BYTES = 9_000_000
HERE = os.environ.get("MODEL_DIR", "model")

info = json.load(open(f"{HERE}/labels.json"))
labels = np.load(f"{HERE}/labels.npy")
opts = ort.SessionOptions()
opts.intra_op_num_threads = os.cpu_count() or 1
model = ort.InferenceSession(f"{HERE}/model.onnx", opts, providers=["CPUExecutionProvider"])
model.run(None, {"photo": np.zeros((1, 3, 224, 224), np.float32)})
READY = time.time()
one_at_a_time = threading.Lock()
answered = 0


def allowed(request) -> bool:
    sent = hashlib.sha256(request.headers.get("x-spider-key", "").encode()).hexdigest()
    return len(KEY_SHA256) == 64 and hmac.compare_digest(sent, KEY_SHA256)


def look(photo: bytes) -> dict:
    global answered
    t0 = time.perf_counter()
    im = Image.open(io.BytesIO(photo), formats=["JPEG", "PNG", "WEBP"])
    x = prepare(im)
    with one_at_a_time:
        d = model.run(None, {"photo": x})[0][0]
        first, answered = answered == 0, answered + 1
    share, nearest = spider_share(d, labels, info)
    return {
        "spider": share, "nearest_other": nearest,
        "us": {"species": top_species(d, labels, info, us=True), **groups_of(d, labels, info, us=True)},
        "world": {"species": top_species(d, labels, info), **groups_of(d, labels, info)},
        "ms": round(1000 * (time.perf_counter() - t0)), "first": first, "model": info.get("model"),
    }


async def identify(request):
    if not allowed(request):
        return JSONResponse({"error": "Not allowed"}, 401)
    photo = bytearray()
    async for part in request.stream():
        photo += part
        if len(photo) > MAX_BYTES:
            return JSONResponse({"error": "Photo too large"}, 413)
    try:
        return JSONResponse(await run_in_threadpool(look, bytes(photo)))
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError):
        return JSONResponse({"error": "Unreadable photo"}, 422)


async def health(_):
    return JSONResponse({"ok": True, "load_s": round(READY - STARTED, 1), "spiders": len(info["spiders"]), "model": info.get("model")})


app = Starlette(routes=[Route("/identify", identify, methods=["POST"]), Route("/", health)])
