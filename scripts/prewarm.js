/**
 * Pre-warm Metro's bundle cache BEFORE a device connects.
 *
 * Why this exists:
 *   On this project a COLD dev bundle takes ~2 minutes to build (first-time
 *   Babel transforms of every module on a 4-core machine). The dev client on
 *   the phone gives up well before that (~60–90s) and closes the connection,
 *   which surfaces in the Metro terminal as:
 *       Error [ERR_STREAM_PREMATURE_CLOSE]: Premature close
 *   ...and as "Couldn't connect" on the device.
 *
 *   Once the bundle is cached, Metro serves it in under a second, so the
 *   connection survives. This script forces that one cold build to happen NOW
 *   (on the Mac, where a timeout doesn't matter), so the device's first request
 *   hits a warm cache and loads instantly.
 *
 * Usage (run in a SECOND terminal, after `npm start`):
 *   npm run prewarm              # iOS (default)
 *   npm run prewarm -- android   # Android
 *   npm run prewarm -- all       # iOS + Android
 *
 * Then open the app on the device. Do NOT use `expo start --clear` in daily
 * dev — that wipes this cache and forces the 2-minute build again.
 */

const http = require('http');

const HOST = process.env.EXPO_PACKAGER_PROXY_URL ? null : 'localhost';
const PORT = Number(process.env.METRO_PORT || 8081);
const ENTRY = 'node_modules/expo-router/entry.bundle';

const arg = (process.argv[2] || 'ios').toLowerCase();
const PLATFORMS = arg === 'all' ? ['ios', 'android'] : [arg === 'android' ? 'android' : 'ios'];

function get(path) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const req = http.get({ host: 'localhost', port: PORT, path, timeout: 300000 }, (res) => {
      let len = 0;
      res.on('data', (c) => (len += c.length));
      res.on('end', () => resolve({ status: res.statusCode, bytes: len, ms: Date.now() - t0 }));
    });
    req.on('error', (e) => resolve({ error: e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ error: 'timeout' }); });
  });
}

async function waitForMetro(maxMs) {
  const start = Date.now();
  while (Date.now() - start < maxMs) {
    const r = await get('/status');
    if (r.status === 200) return true;
    process.stdout.write('.');
    await new Promise((r) => setTimeout(r, 1500));
  }
  return false;
}

(async () => {
  process.stdout.write('Waiting for Metro on :' + PORT);
  const up = await waitForMetro(120000);
  if (!up) {
    console.log('\n✗ Metro not reachable on :' + PORT + '. Start it first with `npm start` (no --clear).');
    process.exit(1);
  }
  console.log('\n✓ Metro is up. Building the dev bundle(s) now — the FIRST run is the slow ~2 min cold build. Subsequent runs are instant.');
  let ok = true;
  for (const platform of PLATFORMS) {
    const path = `/${ENTRY}?platform=${platform}&dev=true&minify=false&lazy=true&runModule=true`;
    const r = await get(path);
    if (r.error) {
      console.log(`  ${platform}: ✗ ${r.error}`);
      ok = false;
    } else {
      const mb = (r.bytes / 1048576).toFixed(1);
      const sec = (r.ms / 1000).toFixed(1);
      console.log(`  ${platform}: HTTP ${r.status} | ${mb} MB | ${sec}s`);
    }
  }
  if (ok) console.log('\n✓ Cache is warm. Open the app on the device now — it should load in a few seconds.');
  process.exit(ok ? 0 : 1);
})();
