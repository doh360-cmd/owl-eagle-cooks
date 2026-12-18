# The Owl & Eagle Cooks

An English-language, responsive family cookbook. The category **Goûter** is intentionally kept in French.

## Included
- Open public browsing: visitors do not need an account or login.
- Private admin login: only the person with the admin password can add, edit or delete recipes.
- Search recipe titles, categories, descriptions, ingredients and keywords.
- Categories: Main Dishes, Vegetarian Mains, Desserts, Goûter, Drinks.
- Recipe photos, ingredients, instructions and keywords.
- Netlify Blobs persistence and Netlify Functions backend.

## Deploy on Netlify
1. Upload this folder to a Git repository and import it into Netlify, or use Netlify's deploy workflow for a project containing these files.
2. In your Netlify site, open **Site configuration → Environment variables** and add:
   - `ADMIN_PASSWORD`: a long, unique password for your private admin area.
   - `SESSION_SECRET`: a long random secret (at least 32 characters). Keep it private.
3. Deploy/redeploy after adding the variables. Netlify Functions and Blobs are used for recipe storage and server-side authorization.
4. Open your site URL. Everyone can browse; use the **Admin** button to manage recipes.

## Local development
Install Node.js, run `npm install`, set `ADMIN_PASSWORD` and `SESSION_SECRET` in your shell, then run `npm run dev`.

## Notes
- The secrets must only be configured in Netlify environment variables. Never put them in browser JavaScript or HTML.
- Admin sessions last 24 hours and use an HttpOnly, Secure, SameSite cookie.
- Photos are stored with recipe data as data URLs; use images under 2 MB.
- Netlify feature availability and plan limits can change; check your Netlify dashboard for current usage and pricing.
