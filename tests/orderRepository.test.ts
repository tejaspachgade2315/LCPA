import { OrderRepository } from '../src/storage/orderRepository';

describe('OrderRepository', () => {
  it('creates and fetches orders', async () => {
    const repo = new OrderRepository();

    const created = await repo.create({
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

    const fetched = await repo.findById(created.id);
    expect(fetched).toBeDefined();
    expect(fetched?.id).toBe(created.id);
  });

  it('updates orders', async () => {
    const repo = new OrderRepository();

    const created = await repo.create({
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

    const updated = await repo.update(created.id, { status: 'confirmed' });
    expect(updated?.status).toBe('confirmed');
  });

  it('returns all orders', async () => {
    const repo = new OrderRepository();

    await repo.create({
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

    await repo.create({
      type: 'market',
      tokenIn: 'SOL',
      tokenOut: 'USDT',
      amount: 2,
      slippageBps: 150,
      userId: 'user-2',
      dex: undefined,
      txHash: undefined,
      executedPrice: undefined,
      error: undefined,
    });

    const all = await repo.all();
    expect(all.length).toBeGreaterThanOrEqual(2);
  });
});
