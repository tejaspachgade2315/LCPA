import { Pool } from 'pg';
import { WebsocketHub } from './websocketHub';
import { MockDexRouter } from './mockDexRouter';
import { OrderService } from './orderService';
import { createOrderQueue } from './orderQueue';
import { IOrderRepository, OrderRepository } from '../storage/orderRepository';
import { PgOrderRepository } from '../storage/pgOrderRepository';

export interface AppServices {
  websocketHub: WebsocketHub;
  dexRouter: MockDexRouter;
  orderService: OrderService;
  close?: () => Promise<void>;
}

export async function createAppServices(): Promise<AppServices> {
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
  const websocketHub = new WebsocketHub();
  const dexRouter = new MockDexRouter();

  const databaseUrl = process.env.DATABASE_URL;
  let orderRepository: IOrderRepository;
  let pool: Pool | undefined;

  if (databaseUrl) {
    pool = new Pool({ connectionString: databaseUrl });
    const pgRepo = new PgOrderRepository(pool);
    await pgRepo.init();
    orderRepository = pgRepo;
  } else {
    // Fallback to in-memory repository if DATABASE_URL is not configured
    orderRepository = new OrderRepository();
  }

  const orderQueue = createOrderQueue(redisUrl, websocketHub, dexRouter, orderRepository);
  const orderService = new OrderService(orderQueue.queue, orderRepository, websocketHub);

  const close = async () => {
    await orderQueue.close();
    if (pool) await pool.end();
  };

  return { websocketHub, dexRouter, orderService, close };
}
