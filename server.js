const express = require('express');
const { Pool } = require('pg');

const app = express();
const PORT = Number(process.env.PORT || 3000);

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 4000 })
  : new Pool({
      host: process.env.DB_HOST || process.env.PGHOST || 'hostshell-postgres',
      port: Number(process.env.DB_PORT || process.env.PGPORT || 5432),
      user: process.env.DB_USER || process.env.PGUSER,
      password: process.env.DB_PASSWORD || process.env.PGPASSWORD,
      database: process.env.DB_NAME || process.env.PGDATABASE,
      connectionTimeoutMillis: 4000
    });

app.get('/api/db-check', async (_req, res) => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS health_checks (
        id SERIAL PRIMARY KEY,
        note TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    await pool.query(
      'INSERT INTO health_checks (note) VALUES ($1)',
      [`Ping nga HostShell (${new Date().toISOString()})`]
    );

    const meta = await pool.query(
      'SELECT current_database() AS db, current_user AS usr, version() AS ver'
    );
    const rows = await pool.query(
      'SELECT id, note, created_at FROM health_checks ORDER BY id DESC LIMIT 5'
    );

    res.json({
      ok: true,
      engine: 'PostgreSQL',
      database: meta.rows[0].db,
      user: meta.rows[0].usr,
      version: meta.rows[0].ver.split(',')[0],
      recentRows: rows.rows
    });
  } catch (err) {
    res.status(500).json({
      ok: false,
      engine: 'PostgreSQL',
      error: err.message
    });
  }
});

app.get('/', (_req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="sq">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>HostShell — Test PostgreSQL</title>
  <style>
    body { font-family: system-ui, sans-serif; background: #0d1117; color: #e6edf3; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1rem; }
    .card { max-width: 620px; width: 100%; background: #161b22; border: 1px solid #30363d; border-radius: 12px; padding: 1.5rem; }
    .badge { display: inline-block; padding: 0.3rem 0.7rem; border-radius: 999px; font-weight: 700; font-size: 0.85rem; }
    .ok { background: rgba(46, 160, 67, 0.2); color: #3fb950; border: 1px solid #2ea043; }
    .err { background: rgba(248, 81, 73, 0.2); color: #f85149; border: 1px solid #f85149; }
    pre { background: #0d1117; padding: 0.9rem; border-radius: 8px; overflow-x: auto; font-size: 0.85rem; border: 1px solid #21262d; }
    button { margin-top: 0.8rem; background: #238636; color: #fff; border: none; padding: 0.55rem 1rem; border-radius: 8px; cursor: pointer; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    <h2>HostShell — Verifikim PostgreSQL</h2>
    <div id="status"><span class="badge">Duke testuar lidhjen...</span></div>
    <pre id="output">Po lidhet me hostshell-postgres...</pre>
    <button onclick="runCheck()">Testo Përsëri (Shto Rresht)</button>
  </div>
  <script>
    async function runCheck() {
      const statusEl = document.getElementById('status');
      const outEl = document.getElementById('output');
      try {
        const res = await fetch('/api/db-check');
        const data = await res.json();
        statusEl.innerHTML = data.ok
          ? '<span class="badge ok">SUKSES — Lidhja me PostgreSQL punon!</span>'
          : '<span class="badge err">GABIM — Lidhja dështoi!</span>';
        outEl.textContent = JSON.stringify(data, null, 2);
      } catch (e) {
        statusEl.innerHTML = '<span class="badge err">GABIM RRJETI</span>';
        outEl.textContent = e.message;
      }
    }
    runCheck();
  </script>
</body>
</html>`);
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(\`PostgreSQL test app listening on port \${PORT}\`);
});
