# Spider identifier

A small server that names the spider in a photo. It runs [BioCLIP 2](https://huggingface.co/imageomics/bioclip-2) (MIT licence, Imageomics Institute), limited to the spiders it knows, with a second list of species recorded in the US from [iNaturalist](https://www.inaturalist.org).

It runs on Google Cloud Run, sleeps when nobody is uploading, and never runs more than one copy. `supabase/functions/spider-identify` asks it first and keeps every look in `species_model_comparisons`.

- When it's at least 80% sure of the species (an admin setting), 70% of the genus or 80% of the family, its answer goes straight to the player (`_shared/first-look.ts`).
- When the photo plainly isn't of a spider, it says so itself.
- When it isn't sure, or it could be a dangerous spider, one Gemini model gives a second opinion.
- When it hasn't answered within 3 seconds, or it's down, the two Gemini models take over.
- Opening the upload page wakes it, so it's usually ready by the time a photo is chosen.

- `POST /identify` with the photo as the body and the key in `x-spider-key`. The key lives in Supabase Vault as `spider_vision_key`; the server only holds its SHA-256.
- `GET /` says whether it is up and which model it has.
- Let the AI models lead again, with this one only watching: `UPDATE spider_vision_settings SET leads = false;`
- Turn it off completely: `UPDATE spider_vision_settings SET enabled = false;`
- Admins can try it on a photo while it isn't leading by sending `trial: true` to `spider-identify`.

## Build and deploy

    gcloud builds submit services/spider-vision --tag $IMAGE --timeout 50m
    gcloud run deploy spider-vision --image $IMAGE --region us-west1 --cpu 4 --memory 4Gi --concurrency 4 \
      --min-instances 0 --max-instances 1 --cpu-boost --timeout 60 --allow-unauthenticated --set-env-vars KEY_SHA256=$FINGERPRINT

The build downloads the model, shrinks it to 8 bits and checks that this doesn't change its answers on 23 photos with known names.
