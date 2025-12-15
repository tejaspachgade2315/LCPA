import { randomUUID } from 'crypto';
import { OrderStatus } from '../services/websocketHub';

export interface OrderRecord {
  id: string;
  type: 'market';
  tokenIn: string;
  tokenOut: string;
  amount: number;
  slippageBps: number;
  userId?: string;
  status: OrderStatus;
  dex?: 'raydium' | 'meteora';
  txHash?: string;
  executedPrice?: number;
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IOrderRepository {
  create(input: Omit<OrderRecord, 'id' | 'createdAt' | 'updatedAt' | 'status'>): Promise<OrderRecord>;
  update(id: string, patch: Partial<OrderRecord>): Promise<OrderRecord | undefined>;
  findById(id: string): Promise<OrderRecord | undefined>;
  all(): Promise<OrderRecord[]>;
}

// In-memory implementation (used for tests or when DATABASE_URL is not set)
export class OrderRepository implements IOrderRepository {
  private orders: Map<string, OrderRecord> = new Map();

  async create(input: Omit<OrderRecord, 'id' | 'createdAt' | 'updatedAt' | 'status'>): Promise<OrderRecord> {
    const now = new Date();
    const order: OrderRecord = {
      id: randomUUID(),
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      ...input,
    };
    this.orders.set(order.id, order);
    return order;
  }

  async update(id: string, patch: Partial<OrderRecord>): Promise<OrderRecord | undefined> {
    const existing = this.orders.get(id);
    if (!existing) return undefined;
    const updated: OrderRecord = { ...existing, ...patch, updatedAt: new Date() };
    this.orders.set(id, updated);
    return updated;
  }

  async findById(id: string): Promise<OrderRecord | undefined> {
    return this.orders.get(id);
  }

  async all(): Promise<OrderRecord[]> {
    return Array.from(this.orders.values());
  }
}
