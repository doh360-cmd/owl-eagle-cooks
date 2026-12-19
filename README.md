# The Owl & Eagle Cooks — Cloudflare edition

A cozy, public family cookbook. Visitors can browse and search without signing in. Only the Kitchen keeper can add, edit or delete recipes.

## What this version uses
- Cloudflare Worker for the private API and login.
- Cloudflare D1 for recipe storage.
- Cloudflare Worker Static Assets for the website.
- Signed, HttpOnly admin session cookies (24 hours).
- Recipe categories: Main Dishes, Vegetarian Mains, Desserts, **Goûter**, Drinks.

The recipe database starts empty. The old Netlify site and its backup are not changed.

## One-time Cloudflare setup
1. In the Cloudflare dashboard, open **Workers & Pages** and create a D1 database named **owl-eagle-cooks**.
2. Open that D1 database, choose **Console**, paste the contents of `schema.sql`, and run it. This creates the recipes table.
3. In the GitHub repository, open `wrangler.toml` on the `cloudflare-migration` branch. Replace `REPLACE_WITH_YOUR_D1_DATABASE_ID` with the database ID shown on the D1 database overview page, then save the file.
4. In your Worker settings, open **Settings → Variables and Secrets** and add these as secrets:
   - `ADMIN_PASSWORD`: your existing Kitchen keeper password.
   - `SESSION_SECRET`: a new, long random secret (at least 32 characters). Keep it private and do not reuse your admin password for this.
5. Connect the Cloudflare Worker to this GitHub repository and select the `cloudflare-migration` branch. The build/deploy command is `npx wrangler deploy`. No build command is needed.
6. Once the D1 database binding and both secrets are configured, deploy the Worker.

## Photo handling
Photos are resized in the browser before saving, then stored with the recipe in D1. Choose a clear photo; the app resizes it automatically.

## Safety and fallback
- Never put either secret in GitHub or browser code.
- The old Netlify deployment remains separate and can be used as a fallback until the Cloudflare site has been tested.
- Do not change your domain/DNS or delete the Netlify site until you are happy with the Cloudflare version.
