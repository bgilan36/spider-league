# Spider identifier

A small server that names the spider in a photo. It runs [BioCLIP 2](https://huggingface.co/imageomics/bioclip-2) (MIT licence, Imageomics Institute), limited to the spiders it knows, with a second list of species recorded in the US from [iNaturalist](https://www.inaturalist.org).

It runs on Google Cloud Run, sleeps when nobody is uploading, and never runs more than one copy. `supabase/functions/spider-identify` calls it in the background and stores its answer in `species_model_comparisons`. Players don't see it.

- `POST /identify` with the photo as the body and the key in `x-spider-key`. The key lives in Supabase Vault as `spider_vision_key`; the server only holds its SHA-256.
- `GET /` says whether it is up and which model it has.
- Turn it off: `UPDATE spider_vision_settings SET enabled = false;`

## Build and deploy

    gcloud builds submit services/spider-vision --tag $IMAGE --timeout 50m
    gcloud run deploy spider-vision --image $IMAGE --region us-west1 --cpu 4 --memory 4Gi --concurrency 4 \
      --min-instances 0 --max-instances 1 --cpu-boost --timeout 60 --allow-unauthenticated --set-env-vars KEY_SHA256=$FINGERPRINT

The build downloads the model, shrinks it to 8 bits and checks that this doesn't change its answers on 23 photos with known names.
