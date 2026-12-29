"""Scores a running copy of the server on 100 US spider photos posted to iNaturalist in December 2026.

    python evaluate.py http://localhost:8080 <key>

The names were confirmed by iNaturalist's community. The photos are newer than BioCLIP 2, so it can't have learned from them.
"""
import json, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

from vision import key

PHOTOS = [
    ("772668910", "Tmarus angulatus"), ("774196698", "Steatoda nobilis"), ("775715949", "Antrodiaetus pacificus"),
    ("770402461", "Neoscona crucifera"), ("770829359", "Araneus marmoreus"), ("778453996", "Holocnemus pluchei"),
    ("772551827", "Steatoda grossa"), ("778055075", "Steatoda nobilis"), ("773096678", "Gasteracantha cancriformis"),
    ("772171699", "Steatoda grossa"), ("774678873", "Trichonephila clavata"), ("772727950", "Phidippus audax"),
    ("770930851", "Pisaurina mira"), ("775999693", "Neoscona crucifera"), ("778315206", "Latrodectus hesperus"),
    ("770330037", "Tigrosa georgicola"), ("772439989", "Mangora placida"), ("771660382", "Herpyllus ecclesiasticus"),
    ("773172092", "Steatoda nobilis"), ("773401208", "Steatoda grossa"), ("774507021", "Platycryptus undatus"),
    ("772447927", "Lyssomanes viridis"), ("774855675", "Leucauge venusta"), ("772962944", "Neriene radiata"),
    ("778545585", "Eucteniza relata"), ("771665698", "Sassacus vitis"), ("773929224", "Antrodiaetus pacificus"),
    ("774332061", "Neoscona crucifera"), ("778434507", "Gasteracantha cancriformis"), ("778294967", "Argiope appensa"),
    ("775495730", "Oecobius navus"), ("770425340", "Araneus diadematus"), ("770130311", "Paraphidippus aurantius"),
    ("770963442", "Cesonia bilineata"), ("771590254", "Pholcus phalangioides"), ("771802025", "Araneus diadematus"),
    ("778586369", "Hogna antelucana"), ("774075397", "Neoscona oaxacensis"), ("770385490", "Falconina gracilis"),
    ("775836753", "Steatoda triangulosa"), ("775619065", "Dolomedes albineus"), ("774787576", "Argiope appensa"),
    ("770639135", "Hogna antelucana"), ("770953055", "Trichonephila clavata"), ("777034597", "Gasteracantha cancriformis"),
    ("776996609", "Eriophora ravilla"), ("772541495", "Metellina segmentata"), ("777889288", "Argiope appensa"),
    ("770968182", "Anasaitis canosus"), ("772991752", "Hentzia mitrata"), ("771446850", "Pholcus phalangioides"),
    ("776109448", "Coreorgonal monoceros"), ("771349015", "Araniella displicata"), ("777890668", "Leucauge argyra"),
    ("771644516", "Lyssomanes viridis"), ("773269377", "Trichonephila clavata"), ("771543695", "Latrodectus geometricus"),
    ("778601666", "Micrathena gracilis"), ("773286976", "Amaurobius ferox"), ("770947819", "Peucetia viridans"),
    ("771026744", "Lyssomanes viridis"), ("772174031", "Argiope trifasciata"), ("775790211", "Thelacantha brevispina"),
    ("776026515", "Tegenaria domestica"), ("772735960", "Anasaitis canosus"), ("776701070", "Herpyllus ecclesiasticus"),
    ("771332723", "Phidippus audax"), ("771665461", "Olios giganteus"), ("771193782", "Anasaitis canosus"),
    ("771112700", "Latrodectus geometricus"), ("776361296", "Aphonopelma iodius"), ("775445133", "Philodromus rufus"),
    ("771263352", "Phidippus audax"), ("773966549", "Phidippus otiosus"), ("772415223", "Larinioides cornutus"),
    ("775551828", "Steatoda triangulosa"), ("771598830", "Mangora placida"), ("773093786", "Hogna carolinensis"),
    ("775441972", "Araneus diadematus"), ("777529641", "Herpyllus ecclesiasticus"), ("770786942", "Steatoda triangulosa"),
    ("771308792", "Menemerus bivittatus"), ("775852173", "Salticus scenicus"), ("770430707", "Kukulcania hibernalis"),
    ("772212223", "Gladicosa gulosa"), ("773080709", "Oxyopes salticus"), ("778840210", "Trichonephila clavipes"),
    ("770934493", "Leucauge argyrobapta"), ("778205711", "Leucauge argyra"), ("777313221", "Barronopsis jeffersi"),
    ("774358238", "Dysdera crocata"), ("772717757", "Phidippus regius"), ("770696070", "Menemerus bivittatus"),
    ("770624935", "Phidippus regius"), ("772046141", "Menemerus bivittatus"), ("778862214", "Dysdera crocata"),
    ("771017951", "Steatoda borealis"), ("772088725", "Neoscona domiciliorum"), ("775032558", "Barronopsis texana"),
    ("772991055", "Aphonopelma anax"),
]


def ask(url, data=None, headers=None):
    with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers or {}), timeout=120) as r:
        return r.read()


def main(server, secret):
    with ThreadPoolExecutor(4) as pool:
        photos = list(pool.map(lambda p: ask(f"https://inaturalist-open-data.s3.amazonaws.com/photos/{p[0]}/large.jpg"), PHOTOS))
    rows, ms = [], []
    for (_, truth), photo in zip(PHOTOS, photos):
        t = time.time()
        a = json.loads(ask(f"{server}/identify", photo, {"x-spider-key": secret}))
        ms.append(1000 * (time.time() - t))
        top = a["us"]["species"]
        rows.append({"p": top[0]["p"], "gp": a["us"]["genus"]["p"], "truth": truth, "got": top[0]["name"], "spider": a["spider"], "other": a["nearest_other"],
                     "species": key(top[0]["name"]) == key(truth), "top5": any(key(s["name"]) == key(truth) for s in top),
                     "genus": a["us"]["genus"]["name"] == truth.split()[0], "world": key(a["world"]["species"][0]["name"]) == key(truth)})
    n = len(rows)
    count = lambda k, r=rows: sum(x[k] for x in r)
    print(f"species {count('species')}/{n}, in its top five {count('top5')}, genus {count('genus')}, species without the US list {count('world')}")
    for cut in (0.5, 0.6, 0.7, 0.8, 0.9):
        sure = [x for x in rows if x["p"] >= cut]
        g = [x for x in rows if x["gp"] >= cut]
        print(f"at least {cut:.0%} sure: species {count('species', sure)}/{len(sure)} right, genus {count('genus', g)}/{len(g)} right")
    print("sure but wrong:", [(x["truth"], x["got"], x["p"]) for x in rows if x["p"] >= 0.6 and not x["species"]])
    print("doubts it is a spider:", [(x["truth"], x["spider"], x["other"]) for x in rows if x["spider"] < 0.5])
    print(f"time per photo: median {sorted(ms)[n // 2]:.0f} ms, slowest {max(ms):.0f} ms")


if __name__ == "__main__":
    main(*sys.argv[1:3])
