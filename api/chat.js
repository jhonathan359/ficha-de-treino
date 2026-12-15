// Vercel Serverless Function: coach do app.
// Variáveis de ambiente na Vercel:
//   ANTHROPIC_API_KEY  (obrigatória)
//   SUPABASE_URL, SUPABASE_ANON_KEY  (obrigatórias: só quem está logado usa o coach)
//   CASAL_EMAILS  (obrigatória: os e-mails que podem usar o coach, separados por vírgula)
//   ANTHROPIC_MODEL  (opcional, padrão claude-sonnet-5-5)

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });

  const { ANTHROPIC_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY, CASAL_EMAILS } = process.env;
  const casal = String(CASAL_EMAILS || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean);
  if (!ANTHROPIC_API_KEY || !SUPABASE_URL || !SUPABASE_ANON_KEY || !casal.length) {
    return res.status(500).json({ error: 'Coach sem configuração no servidor.' });
  }

  // Confere o login no Supabase antes de gastar API.
  const auth = req.headers.authorization || '';
  const who = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: auth }
  });
  if (!who.ok) return res.status(401).json({ error: 'Faz login de novo.' });
  // token válido não basta (qualquer um poderia criar conta): só os e-mails do casal gastam a chave
  const u = await who.json().catch(() => ({}));
  if (!casal.includes(String(u.email || '').toLowerCase())) return res.status(403).json({ error: 'Essa conta não usa o coach.' });

  let body;
  try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}) } catch (e) { return res.status(400).json({ error: 'Pedido inválido.' }) }
  const system = String(body.system || '').slice(0, 20000);
  const messages = (Array.isArray(body.messages) ? body.messages : [])
    .filter(m => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-12)
    .map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));
  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return res.status(400).json({ error: 'Mensagem vazia.' });
  }

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5',
        max_tokens: 1024,
        system,
        messages
      })
    });
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || 'Erro na API.' });
    const text = (j.content || []).filter(c => c.type === 'text').map(c => c.text).join('');
    return res.status(200).json({ text });
  } catch (e) {
    return res.status(502).json({ error: 'Coach fora do ar.' });
  }
}
