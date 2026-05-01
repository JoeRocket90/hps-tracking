/**
 * HPS AIT Werkzeug-Tracking — Netzwerk-Server
 * Lokal: node server.js | Railway: npm start
 */
const express   = require('express');
const WebSocket = require('ws');
const fs        = require('fs');
const path      = require('path');
const os        = require('os');

const app  = express();
const PORT = process.env.PORT || 3000;
const STATE_FILE = path.join(__dirname, 'tool_state.json');

function getLocalIP() {
  const ifaces = os.networkInterfaces();
  for (const name of Object.keys(ifaces))
    for (const iface of ifaces[name])
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
  return 'localhost';
}

function loadState() {
  try { if (fs.existsSync(STATE_FILE)) return JSON.parse(fs.readFileSync(STATE_FILE,'utf8')); }
  catch(e) {}
  return { toolStatus:{}, calUpdates:{}, calHistory:{}, customTools:[], activityLog:[] };
}
function saveState() {
  try { fs.writeFileSync(STATE_FILE, JSON.stringify(state,null,2)); } catch(e) {}
}

let state = loadState();

app.use(express.json({ limit:'10mb' }));
app.use(express.static(__dirname));
app.get('/api/state',  (_,res) => res.json(state));
app.get('/api/health', (_,res) => res.json({
  status:'ok',
  online:[...clients.values()].map(c=>c.user).filter(Boolean),
  tools: Object.keys(state.toolStatus).length,
  uptime: Math.round(process.uptime())+'s'
}));

const httpServer = app.listen(PORT, '0.0.0.0', () => {
  const railwayDomain = process.env.RAILWAY_PUBLIC_DOMAIN;
  console.log('\n╔══════════════════════════════════════════════════╗');
  console.log('║   HPS AIT Werkzeug-Tracking — Server aktiv      ║');
  console.log('╠══════════════════════════════════════════════════╣');
  if (railwayDomain) {
    console.log(`║  Railway:  https://${railwayDomain}`);
    console.log(`║  App:      https://${railwayDomain}/HPS_Werkzeug_v4.html`);
  } else {
    const ip = getLocalIP();
    console.log(`║  Lokal:    http://localhost:${PORT}`);
    console.log(`║  Netzwerk: http://${ip}:${PORT}`);
    console.log(`║  App:      http://${ip}:${PORT}/HPS_Werkzeug_v4.html`);
  }
  console.log('╚══════════════════════════════════════════════════╝\n');
});

const wss     = new WebSocket.Server({ server: httpServer });
const clients = new Map();

function applyUpdate(msg) {
  if (msg.type==='toolStatus') {
    if (msg.inUse) state.toolStatus[msg.id] = { inUse:true, user:msg.user||'?', proc:msg.proc||'—', at:msg.at||new Date().toLocaleString('de-DE') };
    else delete state.toolStatus[msg.id];
  }
  if (msg.type==='calUpdate') {
    state.calUpdates[msg.id] = { cal_valid:msg.cal_valid, cal_cert:msg.cal_cert };
    if (!state.calHistory[msg.id]) state.calHistory[msg.id]=[];
    if (msg.histEntry?.date) state.calHistory[msg.id].push(msg.histEntry);
  }
  if (msg.type==='newTool' && msg.tool?.id && !state.customTools.find(t=>t.id===msg.tool.id))
    state.customTools.push(msg.tool);
  if (msg.type==='clearAll') state.toolStatus = {};
  if (msg.type==='log' && msg.entry) {
    state.activityLog.unshift({ ts:new Date().toLocaleString('de-DE'), ...msg.entry });
    if (state.activityLog.length>200) state.activityLog.length=200;
  }
  saveState();
  broadcastState();
}

function broadcastState() {
  const online  = [...clients.values()].map(c=>c.user).filter(u=>u&&u!=='?');
  const payload = JSON.stringify({ type:'state', state, online });
  for (const [ws] of clients)
    if (ws.readyState===WebSocket.OPEN) ws.send(payload);
}

wss.on('connection', (ws, req) => {
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '?';
  clients.set(ws, { user:'?', lastSeen:Date.now(), ip });
  console.log(`[+] ${ip}  (${clients.size} online)`);
  const online = [...clients.values()].map(c=>c.user).filter(u=>u&&u!=='?');
  ws.send(JSON.stringify({ type:'state', state, online }));

  ws.on('message', raw => {
    try {
      const msg = JSON.parse(raw);
      if (msg.type==='ping') { clients.get(ws).user=msg.user||'?'; clients.get(ws).lastSeen=Date.now(); broadcastState(); return; }
      applyUpdate(msg);
      console.log(`[${new Date().toLocaleTimeString('de-DE')}] ${clients.get(ws)?.user||ip} → ${msg.type} ${msg.id||''}`);
    } catch(e) {}
  });

  ws.on('close', () => { clients.delete(ws); console.log(`[-] ${ip}  (${clients.size} online)`); broadcastState(); });
  ws.on('error', () => clients.delete(ws));
});

setInterval(() => {
  const cutoff = Date.now()-90000;
  for (const [ws,info] of clients) if (info.lastSeen<cutoff) { ws.terminate(); clients.delete(ws); }
}, 30000);
