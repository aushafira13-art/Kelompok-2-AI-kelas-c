import { Hono } from 'hono';
import type { D1Database, KVNamespace } from '@cloudflare/workers-types';
import { health } from './routes/health.ts';
import { opportunities, filters, opportunity } from './routes/opportunities.ts';
import { auth } from './routes/auth.ts';
import { list } from './routes/articles.ts';
import { match } from './routes/match.ts';
import { getDbCounts } from './routes/db.ts';
import { qris } from './routes/qris.ts';

export interface Env {
  DB: D1Database;
  CACHE: KVNamespace;
  AUTH_PBKDF2_ITERATIONS?: number;
  ASSETS?: { fetch: (req: Request) => Promise<Response> };
  QRIS_STATIC?: string;
}

const SPA_HTML = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Peluangku - Cari Peluang Karir FEB Undip</title>
  <style>
    :root { --bg: #f8fafc; --fg: #0f172a; --accent: #2563eb; --card: #ffffff; --border: #e2e8f0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: var(--bg); color: var(--fg); line-height: 1.6; }
    header { background: var(--card); border-bottom: 1px solid var(--border); padding: 1rem 2rem; text-align: center; }
    header h1 { font-size: 1.5rem; color: var(--accent); }
    main { max-width: 1200px; margin: 0 auto; padding: 2rem; }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 1.5rem; margin-bottom: 1rem; }
    footer { text-align: center; padding: 2rem; color: #64748b; font-size: 0.9rem; }
  </style>
</head>
<body>
  <header>
    <h1>Peluangku</h1>
    <p>Cari peluang karir & pengembangan diri FEB Undip</p>
  </header>
  <main>
    <div class="card">
      <h2>Selamat Datang</h2>
      <p>Halaman ini adalah landing page contoh. Data diisi secara demo (DATA DUMMY).</p>
      <p>Harap gunakan fitur pencarian / aplikasi untuk melihat konten penuh.</p>
    </div>
    <div class="card">
      <h2>Fitur (sebelum Fase 2)</h2>
      <ul>
        <li>Landing page statis</li>
        <li>Halaman Cari Peluang (pencarian + filter)</li>
        <li>Data peluang dari D1 (seed DATA DUMMY)</li>
      </ul>
    </div>
  </main>
  <footer>
    <p>&copy; 2026 Peluangku Demo. Data contoh untuk demo.</p>
  </footer>
</body>
</html>`;

function registerRoutes(app: Hono<{ Bindings: Env }>) {
  app.get('/api/health', health);
  app.get('/api/opportunities', opportunities);
  app.get('/api/opportunities/filters', filters);
  app.get('/api/opportunities/:id', opportunity);
  app.post('/api/match', match);
  app.post('/api/auth/register', auth.register);
  app.post('/api/auth/login', auth.login);
  app.get('/api/articles', list);
  app.get('/api/health/db', getDbCounts);
  app.route('/api/qris', qris);

  // ---- SPA fall-through ----
  app.get('*', async (c) => {
    const { DB, ASSETS } = c.env;
    const p = c.req.path;

    // If [assets] binding exists (Cloudflare Workers with wrangler.toml),
    // serve the static asset directly (handles /, /index.html, /assets/*.js, etc.)
    if (ASSETS) {
      try {
        const res = await ASSETS.fetch(c.req.raw);
        return res;
      } catch {
        // Asset not found -> fall through to SPA HTML
      }
    }

    // Local dev (no ASSETS binding): serve SPA HTML for the entry point.
    // Never redirects to the same path.
    if (p === '/index.html' || p === '/') {
      return new Response(SPA_HTML, {
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      });
    }

    // Deep client-side routes: redirect to "/" (returns 200 with HTML,
    // never redirects to the same path)
    return c.redirect('/');
  });
}

export function createApp(env: Env) {
  const app = new Hono<{ Bindings: Env }>();
  registerRoutes(app);
  return app;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return createApp(env).fetch(request, env);
  },
};
