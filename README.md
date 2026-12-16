# GCB Bank PLC Web Showcase

A React + Vite + Tailwind CSS + Firebase web application for GCB Bank PLC featuring Personal & Business banking navigation, App Store & Google Play download showcase, October 2026 tariff notices, indicative FX converter, searchable branch/ATM directory, PDF document library, and Live Chat with customer support & verified admin management.

## Deploying to GitHub Pages

This repository is pre-initialized on `main` and preconfigured with `.github/workflows/deploy.yml` and dynamic base-path Vite builds (`vite.config.ts`).

1. **Create an Empty GitHub Repository & Push**
   ```bash
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

2. **Turn On GitHub Pages**
   - Open your GitHub repository → **Settings → Pages**.
   - Under **Build and deployment → Source**, choose **GitHub Actions**.
   - If the first workflow ran before Pages was enabled, open the **Actions** tab → **Deploy to GitHub Pages** → **Re-run all jobs** (or **Run workflow**). Every push to `main` builds and publishes `./dist` automatically.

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
