# The Owl & Eagle Cooks — Cloudflare edition

A cozy, public family cookbook. Visitors can browse and search without signing in. Only the Kitchen keeper can add, edit or delete recipes.

## What this version uses
- Cloudflare Worker for the private API and login.
- Cloudflare D1 for recipe storage.
- Cloudflare Worker Static Assets for the website.
- Signed, HttpOnly admin session cookies (24 hours).
- Recipe categories: Main Dishes, Vegetarian Mains, Desserts, **Goûter**, Drinks.

The recipe database starts empty. The old Netlify site and its backup are not changed.

## First deployment
1. In Cloudflare, connect this GitHub repository to a Worker and choose the **cloudflare-migration** branch.
2. Keep the deploy command as `npx wrangler deploy`. No separate build command is needed.
3. Deploy. The Wrangler configuration automatically provisions the D1 database named **owl-eagle-cooks** and connects it to the Worker.

## Finish the database setup
1. In the Cloudflare dashboard, open **Workers & Pages → D1 SQL Database** (or **D1** from the storage menu) and open **owl-eagle-cooks**.
2. Choose **Console**. Paste the contents of `schema.sql` and run it. This creates the empty recipes table.
3. Open **Workers & Pages**, select the **owl-eagle-cooks** Worker, then **Settings → Variables and Secrets**.
4. Add these two values as **Secrets** (not plain text variables):
   - `ADMIN_PASSWORD`: your existing Kitchen keeper password.
   - `SESSION_SECRET`: a new, long random secret (at least 32 characters). Keep it private and do not reuse your admin password for this.
5. Save and deploy the Worker again if Cloudflare asks you to.

## Photo handling
Photos are resized in the browser before saving, then stored with the recipe in D1. Choose a clear photo; the app resizes it automatically.

## Safety and fallback
- Never put either secret in GitHub or browser code.
- The old Netlify deployment remains separate and can be used as a fallback until the Cloudflare site has been tested.
- Do not change your domain/DNS or delete the Netlify site until you are happy with the Cloudflare version.
