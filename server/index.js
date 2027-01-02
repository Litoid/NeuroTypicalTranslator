// made by alienGraphs | Zero-dependency Node 22 HTTP server serving API and PWA assets

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODELS, resolveApiKey, resolveThinkingLevel } from './config/models.js';
import { DEMO_SCENARIOS } from './data/demoScenarios.js';
import { EXPRESS_DEMOS } from './data/expressDemos.js';
import { handleDecodeRequest } from './routes/decode.js';
import { handleExpressRequest } from './routes/express.js';
import { handleLiveSessionRequest } from './routes/live.js';
import { handleGenerateScenariosRequest } from './routes/scenarios.js';
import { handleTranscribeRequest } from './routes/transcribe.js';
import { handleTtsRequest } from './routes/tts.js';
import { sendJson, serveStaticAsset } from './lib/httpUtils.js';
import { getBrainStats } from './services/psychologyBrain.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.resolve(ROOT_DIR, 'public');
const FIREBASE_CONFIG_PATH = path.resolve(ROOT_DIR, 'firebase-applet-config.json');

function loadPublicFirebaseConfig() {
  try {
    if (!fs.existsSync(FIREBASE_CONFIG_PATH)) return null;
    const raw = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_PATH, 'utf8'));
    if (!raw?.apiKey || !raw?.projectId || !raw?.appId) return null;
    return {
      apiKey: raw.apiKey,
      authDomain: raw.authDomain,
      projectId: raw.projectId,
      appId: raw.appId,
      messagingSenderId: raw.messagingSenderId,
      storageBucket: raw.storageBucket,
      firestoreDatabaseId: raw.firestoreDatabaseId || '(default)',
    };
  } catch {
    return null;
  }
}

// ===== REQUEST ROUTER =====
export function createRequestHandler(options = {}) {
  return async function handleRequest(req, res) {
    const method = (req.method || 'GET').toUpperCase();
    const url = new URL(req.url || '/', 'http://localhost');
    const pathname = url.pathname;

    if (method === 'GET' && pathname === '/api/health') {
      const { source } = resolveApiKey(req);
      const fbConfig = loadPublicFirebaseConfig();
      return sendJson(res, 200, {
        ok: true,
        service: 'neurotypical-translator',
        phase: 6,
        models: {
          decode: MODELS.DECODE,
          express: MODELS.EXPRESS,
          live: MODELS.LIVE,
          tts: MODELS.TTS,
        },
        defaultThinkingLevel: resolveThinkingLevel(),
        apiKeyConfigured: source !== 'none',
        apiKeySource: source,
        firebaseConfigured: Boolean(fbConfig),
        brain: getBrainStats(),
      });
    }

    if (method === 'GET' && pathname === '/api/firebase-config') {
      const config = loadPublicFirebaseConfig();
      return sendJson(res, 200, {
        configured: Boolean(config),
        config: config || null,
      });
    }

    if (method === 'GET' && pathname === '/api/demos') {
      const publicDemos = DEMO_SCENARIOS.slice(0, 3).map(({ sampleCard: _sample, ...rest }) => ({
        ...rest,
        sceneNarrative: `${rest.speakerRole} said: "${rest.quote}" (${rest.deliveryNote})`,
      }));
      return sendJson(res, 200, { demos: publicDemos });
    }

    if (method === 'GET' && pathname === '/api/express/demos') {
      const publicExpressDemos = EXPRESS_DEMOS.map(({ sampleCard: _sample, ...rest }) => rest);
      return sendJson(res, 200, { demos: publicExpressDemos });
    }

    if (method === 'POST' && pathname === '/api/decode') {
      return handleDecodeRequest(req, res, options);
    }

    if (method === 'POST' && pathname === '/api/express') {
      return handleExpressRequest(req, res, options);
    }

    if (method === 'POST' && pathname === '/api/live/session') {
      return handleLiveSessionRequest(req, res, options);
    }

    if (method === 'POST' && pathname === '/api/tts') {
      return handleTtsRequest(req, res, options);
    }

    if (method === 'POST' && pathname === '/api/scenarios/generate') {
      return handleGenerateScenariosRequest(req, res, options);
    }

    if (method === 'POST' && pathname === '/api/transcribe') {
      return handleTranscribeRequest(req, res, options);
    }

    if (pathname.startsWith('/api/')) {
      return sendJson(res, 404, { error: 'API route not found.' });
    }

    if (method === 'GET' || method === 'HEAD') {
      return serveStaticAsset(PUBLIC_DIR, pathname, res);
    }

    return sendJson(res, 405, { error: 'Method not allowed.' });
  };
}

export function createServer(options = {}) {
  return http.createServer(createRequestHandler(options));
}

// ===== STANDALONE LAUNCH =====
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  const port = Number(process.env.PORT || 8080);
  const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
  const server = createServer();
  server.listen(port, host, () => {
    console.log(`NeuroTypicalTranslator listening on http://localhost:${port}`);
  });
}
