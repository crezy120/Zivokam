import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import createOrderHandler from './api/razorpay/create-order';
import verifyPaymentHandler from './api/razorpay/verify-payment';
import shareHandler from './api/share';
import notifyOrderHandler from './api/notify-order';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '128kb' }));

  app.all('/api/razorpay/create-order', (req, res) => {
    void createOrderHandler(req, res);
  });

  app.all('/api/razorpay/verify-payment', (req, res) => {
    void verifyPaymentHandler(req, res);
  });

  app.all('/api/notify-order', (req, res) => {
    void notifyOrderHandler(req, res);
  });

  app.get('/api/share', (req, res) => {
    void shareHandler(req, res);
  });

  app.get('/p/:id', (req, res) => {
    const id = encodeURIComponent(String(req.params.id || ''));
    const rawQs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?') + 1) : '';
    req.url = `/api/share?id=${id}${rawQs ? `&${rawQs}` : ''}`;
    void shareHandler(req, res);
  });

  app.get('/sell', (req, res) => {
    const rawQs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?') + 1) : '';
    req.url = `/api/share?page=sell${rawQs ? `&${rawQs}` : ''}`;
    void shareHandler(req, res);
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    // Serve a WebSocket-free Vite client shim when HMR is disabled in dev middleware
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
const dataMap = new Map();
export function createHotContext(moduleUrl) {
  if (!dataMap.has(moduleUrl)) dataMap.set(moduleUrl, {});
  return {
    get data() { return dataMap.get(moduleUrl); },
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

void startServer();
