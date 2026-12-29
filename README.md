# ValveCost Register

Gram-based Valve Manufacturing Cost Calculator & Register built with React, TypeScript, Vite, Tailwind CSS, and Firebase (Auth + Cloud Firestore), with full English and Gujarati (ગુજરાતી) language and pronunciation support.

## Deploy to Vercel via GitHub

1. Push this repository to GitHub.
2. In [Vercel](https://vercel.com), click **Add New Project** and import your GitHub repository.
3. Vercel will automatically detect the Vite settings from `vercel.json`:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Click **Deploy**.

### Important: Enable Google Sign-In on your Vercel domain

After your first deploy, copy your live Vercel domain (for example, `your-app.vercel.app`) and add it in Firebase:

1. Open the [Firebase Console](https://console.firebase.google.com/) and select your project.
2. Go to **Authentication → Settings → Authorized domains**.
3. Click **Add domain** and paste your Vercel domain (and any custom domain you connect).

Without this step, Google Sign-In popups will be blocked on the live Vercel URL.

### Optional Environment Variables

The app works out of the box using `firebase-applet-config.json`. If you prefer configuring Firebase through Vercel Environment Variables instead, add the `VITE_FIREBASE_*` keys listed in `.env.example` under **Project Settings → Environment Variables** and redeploy.

## Local Development

```bash
npm install
npm run dev
```

Build and type-check:

```bash
npm run lint
npm run build
```
