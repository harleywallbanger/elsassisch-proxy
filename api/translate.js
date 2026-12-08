// Proxy de traduction Elsassich → API Anthropic.
// Durci : accepte seulement les appels venant de la page Elsassich,
// impose le modèle et plafonne la taille des requêtes (protège la clé API et le budget).
const ALLOWED_ORIGINS = ['https://harleywallbanger.github.io'];
const MODEL = 'claude-sonnet-4-6';
const MAX_TOKENS = 1000;
const MAX_PROMPT_CHARS = 8000;

module.exports = async function handler(req, res) {
  const origin = req.headers.origin || '';
  const allowed = ALLOWED_ORIGINS.includes(origin);
  if (allowed) res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: { message: 'method' } });
  if (!allowed) return res.status(403).json({ error: { message: 'origin' } });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  const msgs = Array.isArray(body && body.messages) ? body.messages : [];
  const text = msgs.length === 1 && msgs[0] && msgs[0].role === 'user' && typeof msgs[0].content === 'string' ? msgs[0].content : '';
  if (!text || text.length > MAX_PROMPT_CHARS) return res.status(400).json({ error: { message: 'bad request' } });

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: Math.min(Number(body.max_tokens) || MAX_TOKENS, MAX_TOKENS),
      messages: [{ role: 'user', content: text }],
    }),
  });
  const data = await response.json();
  res.status(response.status).json(data);
};
