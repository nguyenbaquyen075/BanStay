import { createServer, request } from 'node:http';
import { duplexPair, Readable } from 'node:stream';
import { once } from 'node:events';
import { createApp } from '../src/app.js';

// Khi sandbox cấm listen, vẫn chạy fetch, bộ phân tích HTTP của Node và toàn bộ middleware.
function memoryDispatcher(server) {
  return {
    dispatch(options, handler) {
      const [client, peer] = duplexPair();
      server.emit('connection', peer);
      let response;
      const req = request(
        {
          path: options.path,
          method: options.method,
          headers: { ...options.headers, connection: 'close' },
          createConnection: () => client,
        },
        (res) => {
          response = res;
          controller.rawHeaders = res.rawHeaders;
          handler.onResponseStarted();
          handler.onResponseStart(controller, res.statusCode, res.headers, res.statusMessage);
          res.on('data', (chunk) => handler.onResponseData(controller, chunk));
          res.on('end', () => handler.onResponseEnd(controller, res.trailers));
          res.on('error', (error) => handler.onResponseError(controller, error));
        },
      );
      const controller = {
        abort: (reason) => req.destroy(reason),
        pause: () => response.pause(),
        resume: () => response.resume(),
      };
      req.on('error', (error) => handler.onResponseError(controller, error));
      handler.onRequestStart(controller);
      if (options.body) Readable.from(options.body).pipe(req);
      else req.end();
      return true;
    },
  };
}

export async function start(db, uploadDir) {
  const server = createServer(createApp(db, { logging: false, uploadDir, backupDir: uploadDir + '/backups' }));
  let origin = 'http://localhost';
  let dispatcher;
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    origin = 'http://127.0.0.1:' + server.address().port;
  } catch (error) {
    if (!['EPERM', 'EACCES'].includes(error.code)) throw error;
    dispatcher = memoryDispatcher(server);
  }
  return {
    mode: dispatcher ? 'HTTP trong bộ nhớ' : 'HTTP 127.0.0.1',
    close: () => {
      if (server.listening) server.close();
    },
    fetch: (path, opts = {}) =>
      fetch(origin + path, { ...opts, dispatcher, signal: AbortSignal.timeout(10000) }),
  };
}
