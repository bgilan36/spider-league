"""Runs once, while the container is being built. Turns BioCLIP 2 into a small spider identifier.

Writes to ./model:
  model.onnx   the part of BioCLIP 2 that looks at a photo, shrunk to 8-bit when that doesn't change its answers
  labels.npy   one direction per class: every spider species BioCLIP 2 knows, then one per family of everything else
  labels.json  names for those classes, and which spiders have been recorded in the US
"""
import io, json, os, shutil, time, urllib.request
from pathlib import Path

import numpy as np
import onnxruntime as ort
from PIL import Image

from vision import build_labels, prepare, top_species

MODEL, MODEL_REV = "imageomics/bioclip-2", "2957b322090f9cb17ae72c71981c7218a28d81e0"
DATA = "imageomics/TreeOfLife-200M"
OUT = Path(os.environ.get("OUT", "model"))
UA = {"User-Agent": "SpiderLeague/1.0 (https://spiderleague.app)"}

# Photos from iNaturalist with community-confirmed names, used to check that shrinking the model changed nothing.
CHECK = {
    774196698: "Steatoda nobilis", 770829359: "Araneus marmoreus", 772551827: "Steatoda grossa", 773096678: "Gasteracantha cancriformis",
    774678873: "Trichonephila clavata", 772727950: "Phidippus audax", 770930851: "Pisaurina mira", 771660382: "Herpyllus ecclesiasticus",
    772447927: "Lyssomanes viridis", 774855675: "Leucauge venusta", 770425340: "Araneus diadematus", 775836753: "Steatoda triangulosa",
    771446850: "Pholcus phalangioides", 771543695: "Latrodectus geometricus", 778601666: "Micrathena gracilis", 772174031: "Argiope trifasciata",
    770947819: "Peucetia viridans", 772415223: "Larinioides cornutus", 773080709: "Oxyopes salticus", 774358238: "Dysdera crocata",
    772717757: "Phidippus regius", 778315206: "Latrodectus hesperus", 773093786: "Hogna carolinensis",
}


def get(url: str, tries: int = 4) -> bytes:
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
                return r.read()
        except Exception as e:
            if i == tries - 1:
                raise
            print("retrying", url, e, flush=True)
            time.sleep(3 * (i + 1))


def export_onnx(path: Path):
    import open_clip, torch
    from huggingface_hub import snapshot_download

    local = snapshot_download(MODEL, revision=MODEL_REV, allow_patterns=["open_clip_config.json", "open_clip_model.safetensors", "*.json", "*.txt"])
    model = open_clip.create_model(f"local-dir:{local}").eval()

    class Photo(torch.nn.Module):
        def __init__(self, m):
            super().__init__()
            self.m = m

        def forward(self, x):
            return torch.nn.functional.normalize(self.m.encode_image(x), dim=-1)

    with torch.inference_mode():
        x = torch.randn(1, 3, 224, 224)
        torch.onnx.export(Photo(model), (x,), str(path), input_names=["photo"], output_names=["direction"],
                          dynamic_axes={"photo": {0: "n"}, "direction": {0: "n"}}, opset_version=17, dynamo=False)
        scale = float(model.logit_scale.exp())
        want = Photo(model)(x).numpy()
    got = ort.InferenceSession(str(path), providers=["CPUExecutionProvider"]).run(None, {"photo": x.numpy()})[0]
    assert np.abs(got - want).max() < 1e-3, "the exported model gives different answers"
    return scale


def shrink(src: Path, dst: Path):
    from onnxruntime.quantization import QuantType, quantize_dynamic
    quantize_dynamic(str(src), str(dst), weight_type=QuantType.QInt8, per_channel=True, op_types_to_quantize=["MatMul", "Gemm"])


def us_species() -> list[str]:
    names, page = [], 1
    while True:
        j = json.loads(get(f"https://api.inaturalist.org/v1/observations/species_counts?taxon_id=47118&place_id=1&quality_grade=research&per_page=500&page={page}"))
        names += [r["taxon"]["name"] for r in j["results"]]
        if page * 500 >= j["total_results"]:
            return names
        page += 1
        time.sleep(1)


def main():
    from huggingface_hub import HfApi, hf_hub_download

    OUT.mkdir(parents=True, exist_ok=True)
    rev = HfApi().dataset_info(DATA).sha
    names = json.load(open(hf_hub_download(DATA, "embeddings/txt_emb_bioclip-2.json", repo_type="dataset", revision=rev)))
    emb = np.load(hf_hub_download(DATA, "embeddings/txt_emb_bioclip-2.npy", repo_type="dataset", revision=rev), mmap_mode="r")
    labels, info = build_labels(names, emb, us_species())
    print({k: (len(v) if isinstance(v, list) else v) for k, v in info.items()}, labels.shape, flush=True)
    assert len(info["spiders"]) > 5000 and sum(s["us"] for s in info["spiders"]) > 1000

    full, small = Path("/tmp/full.onnx"), OUT / "model.onnx"
    info["scale"] = export_onnx(full)
    shrink(full, small)

    a, b = (ort.InferenceSession(str(p), providers=["CPUExecutionProvider"]) for p in (full, small))
    cos, same, right, n = [], 0, 0, 0
    for photo, truth in CHECK.items():
        x = prepare(Image.open(io.BytesIO(get(f"https://inaturalist-open-data.s3.amazonaws.com/photos/{photo}/large.jpg"))))
        u, v = a.run(None, {"photo": x})[0][0], b.run(None, {"photo": x})[0][0]
        tu, tv = (top_species(d, labels, info, us=True, k=1)[0] for d in (u, v))
        n += 1; same += tu["name"] == tv["name"]; right += tv["name"] == truth
        cos.append(float(u @ v / np.linalg.norm(v)))
        print(f"{truth:28} full: {tu['name']} {tu['p']:.2f}   small: {tv['name']} {tv['p']:.2f}   same direction {cos[-1]:.4f}", flush=True)
    keep_small = same >= n - 2 and min(cos) > 0.9
    print(f"small model agrees with the full one on {same}/{n}, right on {right}/{n}; using the {'small' if keep_small else 'full'} one", flush=True)
    if not keep_small:
        shutil.copyfile(full, small)
    info["model"] = {"name": MODEL, "revision": MODEL_REV, "labels": rev, "bits": 8 if keep_small else 32, "check": f"{right}/{n}"}
    np.save(OUT / "labels.npy", labels.astype(np.float32))
    info.pop("_us", None)  # scratch space, not part of the file
    json.dump(info, open(OUT / "labels.json", "w"), ensure_ascii=False, separators=(",", ":"))
    print({p.name: f"{p.stat().st_size / 1e6:.0f} MB" for p in OUT.iterdir()}, flush=True)


if __name__ == "__main__":
    main()
