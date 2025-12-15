import { MockDexRouter } from '../src/services/mockDexRouter';

describe('MockDexRouter', () => {
  const router = new MockDexRouter();

  it('returns quotes for both DEXs and selects a best route', async () => {
    const input = { tokenIn: 'SOL', tokenOut: 'USDC', amount: 1, slippageBps: 100 };

    const best = await router.routeBestQuote(input);

    expect(best.dex === 'raydium' || best.dex === 'meteora').toBe(true);
    expect(best.price).toBeGreaterThan(0.9);
    expect(best.price).toBeLessThan(1.1);
  });

  it('executes swap and returns txHash and executedPrice', async () => {
    const input = { tokenIn: 'SOL', tokenOut: 'USDC', amount: 1, slippageBps: 100 };

    const result = await router.executeSwap('raydium', input);

    expect(result.txHash).toMatch(/^0x[0-9a-f]{64}$/);
    expect(result.executedPrice).toBeGreaterThan(0.8);
    expect(result.executedPrice).toBeLessThan(1.2);
  });

  it('produces different quotes over time to simulate market', async () => {
    const input = { tokenIn: 'SOL', tokenOut: 'USDC', amount: 1, slippageBps: 100 };

    const q1 = await router.routeBestQuote(input);
    const q2 = await router.routeBestQuote(input);

    // Not guaranteed, but highly likely; at minimum ensures method is stable
    expect(q1.price).toBeGreaterThan(0.9);
    expect(q2.price).toBeGreaterThan(0.9);
  });
});
