import { buildServer } from '../src/server';
import { WebsocketHub } from '../src/services/websocketHub';

jest.setTimeout(15000);

describe('orders API', () => {
  it('creates an order via POST /api/orders/execute', async () => {
    const services = {
      websocketHub: new WebsocketHub(),
      dexRouter: {} as any,
      orderService: {
        createAndQueueOrder: async () => ({ id: '00000000-0000-0000-0000-000000000000' }),
      },
    } as any;

    const server = await buildServer({ services });

    const response = await server.inject({
      method: 'POST',
      url: '/api/orders/execute',
      headers: {
        host: 'localhost:8900',
      },
      payload: {
        type: 'market',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amount: 1,
        slippageBps: 100,
      },
    });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.orderId).toBe('00000000-0000-0000-0000-000000000000');
    expect(typeof body.websocketUrl).toBe('string');
    expect(body.websocketUrl).toMatch(/^ws:\/\//);

    await server.close();
  });

  it('rejects invalid payload with 400', async () => {
    const services = {
      websocketHub: new WebsocketHub(),
      dexRouter: {} as any,
      orderService: {
        createAndQueueOrder: async () => ({ id: '00000000-0000-0000-0000-000000000000' }),
      },
    } as any;

    const server = await buildServer({ services });

    const response = await server.inject({
      method: 'POST',
      url: '/api/orders/execute',
      payload: {
        type: 'market',
        tokenIn: 'SOL',
        tokenOut: 'USDC',
        amount: -1,
      },
    });

    expect(response.statusCode).toBe(400);

    await server.close();
  });
});
