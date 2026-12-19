# Deploying to Google Cloud Run

The app runs as a single container: Express serves the API and the built React client.
Auth stays on Firebase and the database stays on MongoDB Atlas.

## Option A: no CLI, auto-deploy from GitHub (recommended)

Works like Render: every push to `main` builds the `Dockerfile` and deploys it.

1. In https://console.cloud.google.com, sign in with your **personal** account and select your Firebase project (billing must be enabled).
2. **Secret Manager** → create `MONGODB_URI` and `OPENAI_API_KEY`.
3. **Cloud Run → Deploy container → Service** → choose *Continuously deploy from a repository* → **Set up with Cloud Build**:
   - Connect GitHub and choose `lu22do/langlearn`, branch `^main$`
   - Build type: **Dockerfile**, source location `/Dockerfile`
4. Service settings:
   - Region: the one closest to your Atlas cluster
   - Authentication: **Allow public access** (unauthenticated)
   - Scaling: min instances `0`, max instances `2`
   - Container: port `8080`, memory `512 MiB`, **Startup CPU boost** on, request timeout `300`
   - Variables & Secrets: env vars `FIREBASE_PROJECT_ID`, `OPENAI_MODEL`, plus secrets `MONGODB_URI` and `OPENAI_API_KEY` exposed as environment variables (accept the prompt to grant access)
5. **Create**, then do the "After the first deploy" steps below.

## Option B: gcloud CLI

## One-time setup

1. **Install and sign in to the gcloud CLI**
   ```sh
   brew install --cask google-cloud-sdk
   gcloud auth login
   ```

2. **Use your Firebase project** (Firebase projects are Google Cloud projects; billing must be
   enabled, but low traffic stays within the free tier)
   ```sh
   gcloud config set project YOUR_FIREBASE_PROJECT_ID
   gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com
   ```

3. **Store secrets in Secret Manager**
   ```sh
   printf '%s' 'mongodb+srv://...' | gcloud secrets create MONGODB_URI --data-file=-
   printf '%s' 'sk-...'            | gcloud secrets create OPENAI_API_KEY --data-file=-
   ```
   Let Cloud Run read them (find PROJECT_NUMBER with `gcloud projects describe YOUR_FIREBASE_PROJECT_ID --format='value(projectNumber)'`):
   ```sh
   for s in MONGODB_URI OPENAI_API_KEY; do
     gcloud secrets add-iam-policy-binding $s \
       --member=serviceAccount:PROJECT_NUMBER-compute@developer.gserviceaccount.com \
       --role=roles/secretmanager.secretAccessor
   done
   ```

4. **MongoDB Atlas → Network Access**: Cloud Run has no fixed outgoing IP, so allow `0.0.0.0/0`
   (you probably already do for Render).

5. **Firebase web config**: `client/.env.production` holds the `VITE_FIREBASE_*` values that get
   built into the client. These values are public by design, so it's fine to commit this file.

## Deploy (and redeploy)

Pick the region closest to your Atlas cluster (e.g. Atlas in Frankfurt → `europe-west3`, Belgium → `europe-west1`).

```sh
gcloud run deploy langlearn \
  --source . \
  --region europe-west1 \
  --allow-unauthenticated \
  --set-secrets MONGODB_URI=MONGODB_URI:latest,OPENAI_API_KEY=OPENAI_API_KEY:latest \
  --set-env-vars FIREBASE_PROJECT_ID=YOUR_FIREBASE_PROJECT_ID,OPENAI_MODEL=gpt-6-luna \
  --memory 512Mi --cpu 1 --cpu-boost \
  --min-instances 0 --max-instances 2 \
  --timeout 300
```

The command prints the service URL (`https://langlearn-xxxx.europe-west1.run.app`).
Run the same command again to deploy new code.

## After the first deploy

- **Firebase Console → Authentication → Settings → Authorized domains**: add the `*.run.app`
  domain, otherwise Google Sign-In will be rejected.
- **Restrict who can use the app**: set the env var `ALLOWED_EMAILS` to a comma-separated list
  of Google account emails (e.g. `me@gmail.com,friend@gmail.com`). To change it: Cloud Run →
  your service → **Edit & deploy new revision** → Variables & Secrets → edit → **Deploy**.
  If it's empty or missing, **any** Google account can sign in.
- Optional: set a **budget alert** in Google Cloud Billing (e.g. €5) for peace of mind.
- Optional: `--min-instances 1` removes cold starts entirely, but you pay for the idle instance.

## Local check of the production build

```sh
npm run build
PORT=8080 npm start
```
