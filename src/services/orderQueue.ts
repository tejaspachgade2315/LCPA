import { Queue, Worker, JobsOptions, QueueEvents } from 'bullmq';
import { WebsocketHub } from './websocketHub';
import { MockDexRouter, MarketOrderInput } from './mockDexRouter';
import { IOrderRepository } from '../storage/orderRepository';

export interface OrderJobData extends MarketOrderInput {
  orderId: string;
}

export interface OrderQueueHandle {
  queue: Queue<OrderJobData>;
  close: () => Promise<void>;
}

export async function executeOrderJob(
  data: OrderJobData,
  deps: {
    websocketHub: WebsocketHub;
    dexRouter: MockDexRouter;
    orderRepository: IOrderRepository;
  },
) {
  const { websocketHub, dexRouter, orderRepository } = deps;
  const { orderId, tokenIn, tokenOut, amount, slippageBps } = data;

  websocketHub.publish({
    orderId,
    status: 'routing',
    timestamp: new Date().toISOString(),
  });
  await orderRepository.update(orderId, { status: 'routing' });

  const bestQuote = await dexRouter.routeBestQuote({ tokenIn, tokenOut, amount, slippageBps });

  // Log routing decision for transparency
  // eslint-disable-next-line no-console
  console.log('Routing order', orderId, 'to', bestQuote.dex, 'price', bestQuote.price);

  websocketHub.publish({
    orderId,
    status: 'building',
    dex: bestQuote.dex,
    timestamp: new Date().toISOString(),
  });
  await orderRepository.update(orderId, { status: 'building', dex: bestQuote.dex });

  websocketHub.publish({
    orderId,
    status: 'submitted',
    dex: bestQuote.dex,
    timestamp: new Date().toISOString(),
  });
  await orderRepository.update(orderId, { status: 'submitted', dex: bestQuote.dex });

  const result = await dexRouter.executeSwap(bestQuote.dex, {
    tokenIn,
    tokenOut,
    amount,
    slippageBps,
  });

  websocketHub.publish({
    orderId,
    status: 'confirmed',
    dex: bestQuote.dex,
    txHash: result.txHash,
    executedPrice: result.executedPrice,
    timestamp: new Date().toISOString(),
  });
  await orderRepository.update(orderId, {
    status: 'confirmed',
    dex: bestQuote.dex,
    txHash: result.txHash,
    executedPrice: result.executedPrice,
  });
}

export function createOrderQueue(
  redisUrl: string,
  websocketHub: WebsocketHub,
  dexRouter: MockDexRouter,
  orderRepository: IOrderRepository,
) : OrderQueueHandle {
  const queueName = 'orders';

  const connection = { url: redisUrl } as any;

  const queue = new Queue<OrderJobData>(queueName, { connection });

  const worker = new Worker<OrderJobData>(
    queueName,
    async (job) => executeOrderJob(job.data, { websocketHub, dexRouter, orderRepository }),
    {
      connection,
      concurrency: 10,
    },
  );

  const queueEvents = new QueueEvents(queueName, { connection });

  worker.on('failed', async (job, err) => {
    if (!job) return;
    const orderId = job.data.orderId;
    websocketHub.publish({
      orderId,
      status: 'failed',
      error: err.message,
      attempt: job.attemptsMade,
      timestamp: new Date().toISOString(),
    });
    await orderRepository.update(orderId, {
      status: 'failed',
      error: err.message,
    });
  });

  const close = async () => {
    await worker.close();
    await queueEvents.close();
    await queue.close();
  };

  return { queue, close };
}

export async function enqueueOrder(
  queue: Queue<OrderJobData>,
  data: OrderJobData,
  options: JobsOptions = {},
) {
  await queue.add('execute', data, {
    attempts: 3,
    backoff: { type: 'exponential', delay: 500 },
    removeOnComplete: true,
    removeOnFail: false,
    ...options,
  });
}
