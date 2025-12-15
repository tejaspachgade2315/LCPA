import { FastifyInstance, FastifyPluginOptions } from 'fastify';
import { z } from 'zod';
import { AppServices } from '../services/appServices';

function buildAbsoluteWsUrl(request: any, pathWithQuery: string): string {
  const forwardedProto = (request.headers?.['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const forwardedHost = (request.headers?.['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim();
  const host = forwardedHost || request.headers?.host || 'localhost';
  const proto = forwardedProto || request.protocol || 'http';
  const wsProto = proto === 'https' ? 'wss' : 'ws';
  return `${wsProto}://${host}${pathWithQuery}`;
}

const executeOrderSchema = z.object({
  type: z.literal('market'),
  tokenIn: z.string(),
  tokenOut: z.string(),
  amount: z.number().positive(),
  slippageBps: z.number().int().min(1).max(1000).default(100),
  userId: z.string().optional(),
});

export interface OrdersRouteOptions extends FastifyPluginOptions {
  services: AppServices;
}

export async function ordersRoute(
  fastify: FastifyInstance,
  opts: OrdersRouteOptions,
) {
  const { orderService, websocketHub } = opts.services;

  fastify.post('/execute', async (request, reply) => {
    const parseResult = executeOrderSchema.safeParse(request.body);
    if (!parseResult.success) {
      reply.code(400);
      return { error: 'Invalid order payload', details: parseResult.error.flatten() };
    }

    const orderInput = parseResult.data;
    const order = await orderService.createAndQueueOrder(orderInput);

    const websocketPath = `/api/orders/execute/ws?orderId=${order.id}`;
    const websocketUrl = buildAbsoluteWsUrl(request, websocketPath);

    reply.code(201);
    return {
      orderId: order.id,
      websocketUrl,
    };
  });

  const wsHandler = (connection: any, req: any) => {
    const { orderId } = (req.query || {}) as { orderId?: string };
    if (!orderId) {
      connection.socket.send(
        JSON.stringify({ type: 'error', message: 'orderId query parameter is required' }),
      );
      connection.socket.close();
      return;
    }

    const ws = connection.socket;
    ws.send(JSON.stringify({ type: 'info', message: `Subscribed to order updates for orderId: ${orderId}` }));
    const unsubscribe = websocketHub.subscribe(orderId, (update) => {
      ws.send(JSON.stringify(update));
    });

    ws.on('close', () => {
      unsubscribe();
    });
  };

  // WebSocket on same logical endpoint path as POST (per requirements)
  fastify.get('/execute', { websocket: true }, wsHandler);

  // Also expose explicit /execute/ws path for convenience (Postman, etc.)
  fastify.get('/execute/ws', { websocket: true }, wsHandler);
}
