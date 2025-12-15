import Fastify from 'fastify';
import websocket from '@fastify/websocket';
import { ordersRoute } from './web/orderRoutes';
import { createAppServices } from './services/appServices';

export interface BuildServerOptions {
  services?: Awaited<ReturnType<typeof createAppServices>>;
}

export async function buildServer(options: BuildServerOptions = {}) {
  const fastify = Fastify({ logger: true });

  await fastify.register(websocket);

  const services = options.services ?? (await createAppServices());

  fastify.addHook('onClose', async () => {
    await services.close?.();
  });

  fastify.register(ordersRoute, { prefix: '/api/orders', services });

  return fastify;
}

export async function startServer() {
  const fastify = await buildServer();
  const port = Number(process.env.PORT || 8900);
  const host = process.env.HOST || '0.0.0.0';
  console.log(`Starting server on ${host}:${port}`);
  await fastify.listen({ port, host });

  return fastify;
}
