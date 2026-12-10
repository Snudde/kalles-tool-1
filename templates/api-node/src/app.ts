import {
  ForbiddenError,
  UnauthorizedError,
  type Toolbox,
  type ToolboxUser,
} from '@foretag/toolbox-sdk';
import Fastify, {
  type FastifyInstance,
  type FastifyRequest,
  type preHandlerHookHandler,
} from 'fastify';
import { ADMIN_ROLE, API_PREFIX, HEALTH_PATH, USER_ROLE } from './manifest.js';
import { addNote, listNotes, parseNewNote } from './notes.js';

/**
 * The API. The browser calls it on /apps/<id>/api/*, and the gateway forwards
 * the call here with a token. The API validates the token itself, on every
 * path but the healthcheck.
 */
export function buildApi(toolbox: Toolbox): FastifyInstance {
  const api = Fastify({ logger: false, bodyLimit: 64 * 1024 });
  const users = new WeakMap<FastifyRequest, ToolboxUser>();

  /** The user of a request. The token has already been validated. */
  function userOf(request: FastifyRequest): ToolboxUser {
    const user = users.get(request);
    if (user === undefined) {
      throw new UnauthorizedError('missing-token');
    }
    return user;
  }

  /** Answers 403 unless the user has the role. Put it on every route that needs one. */
  function requires(role: string): preHandlerHookHandler {
    return (request, _reply, done) => {
      try {
        toolbox.requireRole(userOf(request), role);
        done();
      } catch (error) {
        done(error instanceof Error ? error : new Error('role check failed'));
      }
    };
  }

  // Do not change this hook without asking the platform team. Every request,
  // also to a path that does not exist, needs a valid token from the gateway.
  // Reaching the port is not enough.
  api.addHook('onRequest', async (request) => {
    if (request.routeOptions.url === HEALTH_PATH && ['GET', 'HEAD'].includes(request.method)) {
      return;
    }
    users.set(request, await toolbox.verifyRequest(request.headers));
  });

  api.setErrorHandler((error, _request, reply) => {
    if (error instanceof UnauthorizedError) {
      return reply.code(401).send({ error: 'unauthorized' });
    }
    if (error instanceof ForbiddenError) {
      return reply.code(403).send({ error: 'forbidden' });
    }
    const status = (error as { statusCode?: unknown }).statusCode;
    if (typeof status === 'number' && status >= 400 && status < 500) {
      // A body that is not JSON, or too large.
      return reply.code(status).send({ error: 'invalid-request' });
    }
    return reply.code(500).send({ error: 'internal-error' });
  });

  // The healthcheck of the manifest. It answers without a token, so it says
  // nothing but its status: no version, no user, no addresses.
  api.get(HEALTH_PATH, (_request, reply) =>
    reply.header('cache-control', 'no-store').send({ status: 'ok' }),
  );

  api.register(
    (routes, _options, done) => {
      // Everyone with the app's user role may read.
      routes.get('/example', { preHandler: requires(USER_ROLE) }, () => ({ notes: listNotes() }));

      // Only admins may write. The frontend hides the form from everyone else,
      // but anyone can send this request by hand, so the role is checked here.
      routes.post('/example', { preHandler: requires(ADMIN_ROLE) }, (request, reply) => {
        const text = parseNewNote(request.body);
        if (text === undefined) {
          return reply.code(400).send({ error: 'invalid-note' });
        }
        return reply.code(201).send({ note: addNote(text, userOf(request)) });
      });

      done();
    },
    { prefix: API_PREFIX },
  );

  return api;
}
