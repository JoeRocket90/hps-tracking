# HPS AIT Werkzeug-Tracking System

Digitales Werkzeug-Tracking für Reinraum AIT nach ECSS-Q-ST-10C.

## Lokal starten

```bash
npm install
node server.js
```
Dann Browser öffnen: `http://localhost:3000/HPS_Werkzeug_v4.html`

## Railway Deployment

1. Dieses Repository auf Railway deployen
2. Railway erkennt `package.json` automatisch
3. URL wird automatisch vergeben (z.B. `https://hps-tracking.up.railway.app`)
4. App aufrufen: `https://[deine-url]/HPS_Werkzeug_v4.html`

## Funktionen

- 62 Werkzeuge aus HPSD Oberhaching
- ISO 14644-1:2015 Klasse 8 Reinraum-Monitoring
- Node-RED Integration für Sensordaten
- QR-Code Generator und Kamera-Scanner
- Echtzeit-Sync für mehrere Nutzer via WebSocket
- Kalibrierungs-Tracking nach ECSS-Q-ST-10C
- ECSS-Report Generator
- NCR (Non-Conformance Record) System
