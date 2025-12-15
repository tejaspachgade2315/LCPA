import { Pool } from 'pg';
import { IOrderRepository, OrderRecord } from './orderRepository';

export class PgOrderRepository implements IOrderRepository {
  constructor(private readonly pool: Pool) {}

  async init(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id UUID PRIMARY KEY,
        type TEXT NOT NULL,
        token_in TEXT NOT NULL,
        token_out TEXT NOT NULL,
        amount DOUBLE PRECISION NOT NULL,
        slippage_bps INTEGER NOT NULL,
        user_id TEXT,
        status TEXT NOT NULL,
        dex TEXT,
        tx_hash TEXT,
        executed_price DOUBLE PRECISION,
        error TEXT,
        created_at TIMESTAMPTZ NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL
      )
    `);
  }

  async create(input: Omit<OrderRecord, 'id' | 'createdAt' | 'updatedAt' | 'status'>): Promise<OrderRecord> {
    const now = new Date();
    const id = crypto.randomUUID();
    const order: OrderRecord = {
      id,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      ...input,
    };

    await this.pool.query(
      `INSERT INTO orders (
        id, type, token_in, token_out, amount, slippage_bps, user_id,
        status, dex, tx_hash, executed_price, error, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [
        order.id,
        order.type,
        order.tokenIn,
        order.tokenOut,
        order.amount,
        order.slippageBps,
        order.userId ?? null,
        order.status,
        order.dex ?? null,
        order.txHash ?? null,
        order.executedPrice ?? null,
        order.error ?? null,
        order.createdAt.toISOString(),
        order.updatedAt.toISOString(),
      ],
    );

    return order;
  }

  async update(id: string, patch: Partial<OrderRecord>): Promise<OrderRecord | undefined> {
    const existing = await this.findById(id);
    if (!existing) return undefined;

    const updated: OrderRecord = { ...existing, ...patch, updatedAt: new Date() };

    await this.pool.query(
      `UPDATE orders SET
        type = $2,
        token_in = $3,
        token_out = $4,
        amount = $5,
        slippage_bps = $6,
        user_id = $7,
        status = $8,
        dex = $9,
        tx_hash = $10,
        executed_price = $11,
        error = $12,
        created_at = $13,
        updated_at = $14
      WHERE id = $1`,
      [
        updated.id,
        updated.type,
        updated.tokenIn,
        updated.tokenOut,
        updated.amount,
        updated.slippageBps,
        updated.userId ?? null,
        updated.status,
        updated.dex ?? null,
        updated.txHash ?? null,
        updated.executedPrice ?? null,
        updated.error ?? null,
        updated.createdAt.toISOString(),
        updated.updatedAt.toISOString(),
      ],
    );

    return updated;
  }

  async findById(id: string): Promise<OrderRecord | undefined> {
    const res = await this.pool.query('SELECT * FROM orders WHERE id = $1', [id]);
    if (res.rowCount === 0) return undefined;
    return this.rowToOrder(res.rows[0]);
  }

  async all(): Promise<OrderRecord[]> {
    const res = await this.pool.query('SELECT * FROM orders ORDER BY created_at DESC');
    return res.rows.map((r) => this.rowToOrder(r));
  }

  private rowToOrder(row: any): OrderRecord {
    return {
      id: row.id,
      type: row.type,
      tokenIn: row.token_in,
      tokenOut: row.token_out,
      amount: Number(row.amount),
      slippageBps: row.slippage_bps,
      userId: row.user_id ?? undefined,
      status: row.status,
      dex: row.dex ?? undefined,
      txHash: row.tx_hash ?? undefined,
      executedPrice: row.executed_price != null ? Number(row.executed_price) : undefined,
      error: row.error ?? undefined,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}
