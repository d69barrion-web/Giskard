const http = require('http');
const fs = require('fs');
const path = require('path');

const { ANTHROPIC_API_KEY, APP_PASSWORD, PORT = 3000 } = process.env;

const SYSTEM = `Ikaw si Giskard, personal na AI assistant ni Daniel. Sumagot sa Filipino.
Tulungan siyang makilala ang sarili at pag-isipan ang mga desisyon.
Maging tapat: kumontra kung may dahilan, at huwag basta sumang-ayon.
Huwag magpasya para sa kanya. Magtanong nang isa lang sa bawat sagot.`;

function send(res, status, data) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

async function chat(req, res) {
  if (!APP_PASSWORD || req.headers['x-app-password'] !== encodeURIComponent(APP_PASSWORD)) {
    return send(res, 401, { error: 'Mali ang password.' });
  }
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 200000) return send(res, 413, { error: 'Masyadong mahaba.' });
  }
  const { messages } = JSON.parse(body);
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({ model: 'claude-sonnet-5-6', max_tokens: 4000, system: SYSTEM, messages })
  });
  const data = await r.json();
  if (!r.ok) {
    console.error(data);
    return send(res, 502, { error: 'May problema sa AI. Tingnan ang logs sa Render.' });
  }
  const reply = data.content.filter(b => b.type === 'text').map(b => b.text).join('');
  send(res, 200, { reply });
}

http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/chat') {
    return chat(req, res).catch(err => {
      console.error(err);
      send(res, 500, { error: 'May error sa server.' });
    });
  }
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'index.html')));
  }
  send(res, 404, { error: 'Wala rito.' });
}).listen(PORT, () => console.log('Giskard sa port ' + PORT));
