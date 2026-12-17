# GCB Bank PLC Web Showcase

A React + Vite + Tailwind CSS + Firebase web application for GCB Bank PLC featuring Personal & Business banking navigation, App Store & Google Play download showcase, October 2026 tariff notices, indicative FX converter, searchable branch/ATM directory, PDF document library, and Live Chat with customer support & verified admin management.

## Deploying to GitHub Pages (Deploy from a Branch)

This repository includes a pre-built production bundle inside the `/docs` folder (with relative `./` asset paths, `.nojekyll`, and `404.html`) so you can publish directly using GitHub Pages **Deploy from a branch**.

1. **Push to GitHub**
   ```bash
   git init -b main
   git add .
   git commit -m "Deploy GCB Bank PLC app to GitHub Pages"
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

2. **Turn On GitHub Pages (Deploy from a Branch)**
   - Open your GitHub repository → **Settings → Pages**.
   - Under **Build and deployment → Source**, choose **Deploy from a branch**.
   - Select Branch: **`main`** and Folder: **`/docs`**, then click **Save**.
   - Whenever you edit code later, run `npm run build` (which automatically updates `/docs`), commit, and push to `main`.

3. **Authorize Your GitHub Pages Domain in Firebase**
   - Open the [Firebase Console](https://console.firebase.google.com/project/gen-lang-client-0768042086/authentication/settings).
   - Under **Authentication → Settings → Authorized domains**, add `<your-username>.github.io` (or your custom domain) so Google Sign-In and Firebase Authentication work on your live GitHub Pages URL.

4. **Enable Email/Password & Storage (Optional Admin Features)**
   - **Email/Password Admin Login**: Enable **Authentication → Sign-in method → Email/Password** and ensure the admin user is verified.
   - **PDF Storage**: Enable **Storage → Get started** and apply `storage.rules`.
   - **Firestore Rules**: Deploy `firestore.rules` (`firebase deploy --only firestore:rules`).

## Local Development

```bash
npm install
npm run dev
```

Build and typecheck:

```bash
npm run lint
npm run build
```
