import { sleep } from '../util/sleep';

export interface QuoteResult {
  dex: 'raydium' | 'meteora';
  price: number;
  fee: number;
}

export interface ExecuteSwapResult {
  txHash: string;
  executedPrice: number;
}

export interface MarketOrderInput {
  tokenIn: string;
  tokenOut: string;
  amount: number;
  slippageBps: number;
}

const BASE_PRICE = 1.0;

function randomPrice(multiplierMin: number, multiplierMax: number): number {
  const multiplier = multiplierMin + Math.random() * (multiplierMax - multiplierMin);
  return BASE_PRICE * multiplier;
}

function generateMockTxHash(): string {
  const chars = 'abcdef0123456789';
  let out = '0x';
  for (let i = 0; i < 64; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export class MockDexRouter {
  async getRaydiumQuote(tokenIn: string, tokenOut: string, amount: number): Promise<QuoteResult> {
    void tokenIn;
    void tokenOut;
    void amount;
    await sleep(200 + Math.random() * 200);
    return {
      dex: 'raydium',
      price: randomPrice(0.98, 1.02),
      fee: 0.003,
    };
  }

  async getMeteoraQuote(tokenIn: string, tokenOut: string, amount: number): Promise<QuoteResult> {
    void tokenIn;
    void tokenOut;
    void amount;
    await sleep(200 + Math.random() * 200);
    return {
      dex: 'meteora',
      price: randomPrice(0.97, 1.02),
      fee: 0.002,
    };
  }

  async routeBestQuote(input: MarketOrderInput): Promise<QuoteResult> {
    const [raydium, meteora] = await Promise.all([
      this.getRaydiumQuote(input.tokenIn, input.tokenOut, input.amount),
      this.getMeteoraQuote(input.tokenIn, input.tokenOut, input.amount),
    ]);

    const best = raydium.price >= meteora.price ? raydium : meteora;
    return best;
  }

  async executeSwap(dex: 'raydium' | 'meteora', order: MarketOrderInput): Promise<ExecuteSwapResult> {
    void order;
    await sleep(2000 + Math.random() * 1000);
    const executedPrice = randomPrice(0.97, 1.03);
    return {
      txHash: generateMockTxHash(),
      executedPrice,
    };
  }
}
