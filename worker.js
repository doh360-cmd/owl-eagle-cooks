const COOKIE = "owl_eagle_admin";
const DAY = 24 * 60 * 60 * 1000;
const CATEGORIES = ["Main Dishes", "Vegetarian Mains", "Desserts", "Goûter", "Drinks"];

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });

function constantTimeEqual(a, b) {
  const x = new TextEncoder().encode(String(a));
  const y = new TextEncoder().encode(String(b));
  let diff = x.length ^ y.length;
  const length = Math.max(x.length, y.length);
  for (let i = 0; i < length; i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
}

function fromBase64Url(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - value.length % 4) % 4);
  const binary = atob(base64);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}

async function signature(payload, secret) {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  return toBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload))));
}

function cookieValue(request) {
  return (request.headers.get("cookie") || "").split(";").map(v => v.trim())
    .find(v => v.startsWith(COOKIE + "="))?.slice(COOKIE.length + 1) || "";
}

async function authorized(request, env) {
  try {
    const [payload, supplied] = cookieValue(request).split(".");
    if (!payload || !supplied) return false;
    const expected = await signature(payload, env.SESSION_SECRET);
    if (!constantTimeEqual(supplied, expected)) return false;
    const session = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    return Number(session.exp) > Date.now();
  } catch {
    return false;
  }
}

async function makeSession(env) {
  const payload = toBase64Url(new TextEncoder().encode(JSON.stringify({ exp: Date.now() + DAY })));
  const signed = await signature(payload, env.SESSION_SECRET);
  return `${COOKIE}=${payload}.${signed}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400`;
}

const clearCookie = `${COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
const clean = (value, max = 250) => typeof value === "string" ? value.trim().slice(0, max) : "";
const arrayOfText = value => Array.isArray(value) ? value.map(v => clean(v)).filter(Boolean).slice(0, 100) : [];

function validate(body) {
  const title = clean(body.title, 100);
  const category = clean(body.category, 40);
  const ingredients = arrayOfText(body.ingredients);
  const steps = arrayOfText(body.steps);
  const photo = typeof body.photo === "string" && body.photo.startsWith("data:image/") ? body.photo : "";
  if (!title || !CATEGORIES.includes(category) || !ingredients.length || !steps.length) {
    throw new Error("Add a title, valid category, ingredients and instructions.");
  }
  if (photo.length > 1_300_000) throw new Error("Please choose a smaller photo (under about 1 MB after compression).");
  return {
    title, category, description: clean(body.description, 300),
    ingredients, steps, keywords: arrayOfText(body.keywords), photo,
  };
}

async function ensureSchema(env) {
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS recipes (id TEXT PRIMARY KEY NOT NULL, recipe_json TEXT NOT NULL, created_at TEXT NOT NULL)").run();
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS recipes_created_at ON recipes(created_at)").run();
}

async function listRecipes(env) {
  const result = await env.DB.prepare("SELECT recipe_json FROM recipes ORDER BY created_at DESC").all();
  return (result.results || []).map(row => JSON.parse(row.recipe_json));
}

async function handleApi(request, env, pathname) {
  const method = request.method;

  if (pathname === "/api/recipes" && method === "GET") {
    return json({ recipes: await listRecipes(env) });
  }

  if (pathname === "/api/login" && method === "POST") {
    if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) {
      return json({ error: "The Kitchen keeper password and session secret have not been configured yet." }, 500);
    }
    const body = await request.json();
    if (!constantTimeEqual(body.password || "", env.ADMIN_PASSWORD)) {
      return json({ error: "Password does not match. Please try again." }, 401);
    }
    return json({ ok: true }, 200, { "set-cookie": await makeSession(env) });
  }

  if (pathname === "/api/logout" && method === "POST") {
    return json({ ok: true }, 200, { "set-cookie": clearCookie });
  }

  if (!(await authorized(request, env))) {
    return json({ error: "Admin access required. Please unlock the kitchen first." }, 401);
  }

  if (pathname === "/api/recipes" && method === "POST") {
    const item = {
      id: crypto.randomUUID(),
      ...validate(await request.json()),
      createdAt: new Date().toISOString(),
    };
    await env.DB.prepare(
      "INSERT INTO recipes (id, recipe_json, created_at) VALUES (?, ?, ?)"
    ).bind(item.id, JSON.stringify(item), item.createdAt).run();
    return json({ recipe: item }, 201);
  }

  const match = pathname.match(/^\/api\/recipes\/([^/]+)$/);
  if (match) {
    const id = decodeURIComponent(match[1]);
    const row = await env.DB.prepare("SELECT recipe_json FROM recipes WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "Recipe not found." }, 404);

    if (method === "PUT") {
      const previous = JSON.parse(row.recipe_json);
      const item = { ...previous, ...validate(await request.json()), updatedAt: new Date().toISOString() };
      await env.DB.prepare("UPDATE recipes SET recipe_json = ? WHERE id = ?")
        .bind(JSON.stringify(item), id).run();
      return json({ recipe: item });
    }

    if (method === "DELETE") {
      await env.DB.prepare("DELETE FROM recipes WHERE id = ?").bind(id).run();
      return json({ ok: true });
    }
  }

  return json({ error: "Not found." }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      try {
        await ensureSchema(env);
        return await handleApi(request, env, url.pathname);
      } catch (error) {
        return json({ error: error?.message || "Server error." }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};
