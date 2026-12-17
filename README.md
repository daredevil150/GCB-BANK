# GCB Bank PLC Web Showcase

A React + Vite + Tailwind CSS + Firebase web application for GCB Bank PLC featuring Personal & Business banking navigation, App Store & Google Play download showcase, October 2026 tariff notices, indicative FX converter, searchable branch/ATM directory, PDF document library, and Live Chat with customer support & verified admin management.

## Deploying to GitHub Pages (Automatic via GitHub Actions)

This repository includes `.github/workflows/deploy.yml`, which automatically installs dependencies, runs TypeScript checks, builds the Vite bundle (`dist/`), and deploys it to GitHub Pages on every push to `main`.

1. **Push / Sync to GitHub**
   - Push or sync your repository to `main` (including `.github/workflows/deploy.yml`).

2. **Turn On GitHub Pages (GitHub Actions)**
   - Open your GitHub repository → **Settings → Pages**.
   - Under **Build and deployment → Source**, choose **GitHub Actions**.
   - Every push to `main` (or a manual run from the **Actions** tab → **Deploy to GitHub Pages** → **Run workflow**) will automatically build and publish the live site.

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
