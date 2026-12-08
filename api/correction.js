// Reçoit une proposition de correction depuis l'appli Elsassich (bouton ✏️) et l'envoie par e-mail via Resend.
// Variables d'environnement Vercel : RESEND_API_KEY, CORRECTION_TO (et optionnel CORRECTION_FROM).
const ALLOWED_ORIGINS = ['https://harleywallbanger.github.io'];
const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max);
const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

module.exports = async function handler(req, res) {
  const origin = req.headers.origin || '';
  const allowed = ALLOWED_ORIGINS.includes(origin);
  if (allowed) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method' });
  if (!allowed) return res.status(403).json({ ok: false, error: 'origin' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const word = clean(body && body.word, 300);
  const suggestion = clean(body && body.suggestion, 1000);
  const platform = clean(body && body.platform, 40);
  if (!word || !suggestion) return res.status(400).json({ ok: false, error: 'missing' });

  const key = process.env.RESEND_API_KEY;
  const to = process.env.CORRECTION_TO;
  if (!key || !to) return res.status(500).json({ ok: false, error: 'config' });

  const date = new Date().toISOString();
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: process.env.CORRECTION_FROM || 'Elsassich <onboarding@resend.dev>',
      to: [to],
      subject: 'Correction Elsassich : ' + word.slice(0, 60),
      text: 'Mot/phrase : ' + word + '\n\nCorrection proposée : ' + suggestion + '\n\nAppareil : ' + (platform || '?') + '\nDate : ' + date,
      html: '<p><b>Mot/phrase :</b> ' + esc(word) + '</p><p><b>Correction proposée :</b> ' + esc(suggestion) + '</p><p style="color:#888">Appareil : ' + esc(platform || '?') + ' · ' + date + '</p>',
    }),
  });
  if (!r.ok) return res.status(502).json({ ok: false, error: 'send' });
  return res.status(200).json({ ok: true });
};
