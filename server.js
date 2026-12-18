const http = require('http');
const WebSocket = require('ws');
const { TikTokLiveConnection, WebcastEvent } = require('tiktok-live-connector');

const PORT = process.env.PORT || 8080;
const TIKTOK_USERNAME = (process.env.TIKTOK_USERNAME || 'aleksanderalp')
  .replace(/^@+/, '')
  .trim();

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('OK');
});

const wss = new WebSocket.Server({ server });
const giftedUsers = new Set();

function broadcast(payload) {
  const msg = JSON.stringify(payload);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) client.send(msg);
  });
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'gifters', users: Array.from(giftedUsers) }));
});

const tiktok = new TikTokLiveConnection(TIKTOK_USERNAME);

function connectTikTok() {
  tiktok
    .connect()
    .then(() => console.log(`Baglandi: @${TIKTOK_USERNAME}`))
    .catch((err) => {
      console.error('TikTok baglanti hatasi:', err.message);
      setTimeout(connectTikTok, 15000);
    });
}

tiktok.on(WebcastEvent.GIFT, (data) => {
  if (data.giftType === 1 && !data.repeatEnd) return;
  const user = (data.uniqueId || data.user?.uniqueId || '').toLowerCase();
  if (user) giftedUsers.add(user);

  broadcast({
    type: 'gift',
    user: user || 'izleyici',
    giftName: data.giftName || 'Hediye',
    coins: data.diamondCount || 1
  });
});

tiktok.on(WebcastEvent.CHAT, (data) => {
  const user = (data.uniqueId || data.user?.uniqueId || '').toLowerCase();
  if (!giftedUsers.has(user)) return;

  broadcast({
    type: 'comment',
    user,
    text: data.comment || ''
  });
});

tiktok.on('disconnected', () => setTimeout(connectTikTok, 10000));

server.listen(PORT, () => {
  console.log(`Bridge calisiyor: ${PORT} (@${TIKTOK_USERNAME})`);
  connectTikTok();
});