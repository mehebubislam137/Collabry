import 'dotenv/config';
import http from 'http';
import path from 'path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { loadServerConfig } from './server/config.ts';
import { logger } from './server/logger.ts';
import { apiErrorHandler, requestIdMiddleware, securityHeadersMiddleware } from './server/middleware/security.ts';
import { createApiRouter } from './server/modules/apiRouter.ts';
import { attachRealtimeGateway } from './server/realtime/socketServer.ts';

async function bootstrap() {
  const config = loadServerConfig();
  const IS_PRODUCTION = config.NODE_ENV === 'production';

  const app = express();
  app.disable('x-powered-by');
  const httpServer = http.createServer(app);

  // Global request ID + security headers + bounded 256 KB JSON payload limit
  app.use(requestIdMiddleware());
  app.use(securityHeadersMiddleware(IS_PRODUCTION));
  app.use(express.json({ limit: '256kb' }));

  // Mount REST Modular Monolith API v1
  app.use('/api/v1', createApiRouter({ config }));

  // Handle body-parser / malformed JSON errors cleanly on API paths
  app.use('/api', apiErrorHandler(logger));

  // Attach real-time Socket.IO gateway on same Port 3000 HTTP server
  attachRealtimeGateway(httpServer);

  if (!IS_PRODUCTION) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(config.PORT, '0.0.0.0', () => {
    logger.info('COLLABRY server listening', {
      port: config.PORT,
      environment: config.NODE_ENV,
      apiBase: '/api/v1',
    });
  });
}

bootstrap().catch((err) => {
  logger.error('Failed to start COLLABRY server', { error: err });
  process.exit(1);
});
