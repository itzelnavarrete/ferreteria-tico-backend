// server.js — Backend Ferretería Tico
// Oculta las credenciales de Supabase como variables de entorno
const express = require('express');
const cors    = require('cors');
const fetch   = require('node-fetch');

const app  = express();
const PORT = process.env.PORT || 3000;

// Variables de entorno (nunca en el código)
const SUPA_URL = process.env.SUPA_URL;
const SUPA_KEY = process.env.SUPA_KEY;

app.use(cors({
  origin: [
    'https://itzelnavarrete.github.io',
    'http://localhost:3000'
  ]
}));
app.use(express.json());

// ── Middleware: verificar token de sesión ─────────────────────
function verificarToken(req, res, next) {
  const auth = req.headers['authorization'];
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No autorizado' });
  }
  req.token = auth.split(' ')[1];
  next();
}

// ── Proxy hacia Supabase REST API ─────────────────────────────
// Todas las peticiones pasan por aquí sin exponer las credenciales
app.all('/api/:tabla*', verificarToken, async (req, res) => {
  try {
    const tabla   = req.params.tabla;
    const resto   = req.params[0] || '';
    const query   = req.url.split('?')[1] || '';
    const url     = `${SUPA_URL}/rest/v1/${tabla}${resto}${query ? '?' + query : ''}`;

    const response = await fetch(url, {
      method:  req.method,
      headers: {
        'apikey':        SUPA_KEY,
        'Authorization': `Bearer ${req.token}`,
        'Content-Type':  'application/json',
        'Prefer':        req.headers['prefer'] || 'return=representation',
      },
      body: ['POST','PATCH','PUT'].includes(req.method)
        ? JSON.stringify(req.body)
        : undefined,
    });

    const data = await response.text();
    res.status(response.status)
       .set('Content-Type', 'application/json')
       .send(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Login (proxy hacia Supabase Auth) ─────────────────────────
app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const response = await fetch(
      `${SUPA_URL}/auth/v1/token?grant_type=password`,
      {
        method:  'POST',
        headers: {
          'apikey':       SUPA_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      }
    );
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Logout ────────────────────────────────────────────────────
app.post('/auth/logout', verificarToken, async (req, res) => {
  try {
    await fetch(`${SUPA_URL}/auth/v1/logout`, {
      method:  'POST',
      headers: {
        'apikey':        SUPA_KEY,
        'Authorization': `Bearer ${req.token}`,
      },
    });
    res.json({ message: 'Sesión cerrada' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Reset password ────────────────────────────────────────────
app.post('/auth/reset', async (req, res) => {
  try {
    const { email } = req.body;
    await fetch(`${SUPA_URL}/auth/v1/recover`, {
      method:  'POST',
      headers: { 'apikey': SUPA_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    res.json({ message: 'Correo enviado' });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Health check ──────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', mensaje: 'Backend Ferretería Tico funcionando' });
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en puerto ${PORT}`);
});
