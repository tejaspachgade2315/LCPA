import { WebsocketHub, OrderStatusUpdate } from '../src/services/websocketHub';
import { executeOrderJob } from '../src/services/orderQueue';
import { OrderRepository } from '../src/storage/orderRepository';

describe('executeOrderJob (unit)', () => {
  it('emits lifecycle updates and persists final state', async () => {
    const hub = new WebsocketHub();
    const repo = new OrderRepository();

    const order = await repo.create({
      type: 'market',
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amount: 1,
      slippageBps: 100,
      userId: 'user-1',
      dex: undefined,
      txHash: undefined,
      executedPrice: undefined,
      error: undefined,
    });

    const updates: OrderStatusUpdate[] = [];
    const unsubscribe = hub.subscribe(order.id, (u) => updates.push(u));

    const dexRouter = {
      routeBestQuote: async () => ({ dex: 'raydium' as const, price: 1.01, fee: 0.003 }),
      executeSwap: async () => ({ txHash: '0x' + 'a'.repeat(64), executedPrice: 1.005 }),
    } as any;

    await executeOrderJob(
      {
        orderId: order.id,
        tokenIn: order.tokenIn,
        tokenOut: order.tokenOut,
        amount: order.amount,
        slippageBps: order.slippageBps,
      },
      {
        websocketHub: hub,
        dexRouter,
        orderRepository: repo,
      },
    );

    unsubscribe();

    const statuses = updates.map((u) => u.status);
    expect(statuses).toEqual(expect.arrayContaining(['routing', 'building', 'submitted', 'confirmed']));

    const updated = await repo.findById(order.id);
    expect(updated?.status).toBe('confirmed');
    expect(updated?.dex).toBe('raydium');
    expect(updated?.txHash).toMatch(/^0x[a]{64}$/);
    expect(updated?.executedPrice).toBeGreaterThan(0);
  });
});
