import { Queue } from 'bullmq';
import { enqueueOrder, OrderJobData } from './orderQueue';
import { IOrderRepository, OrderRecord } from '../storage/orderRepository';
import { WebsocketHub } from './websocketHub';

export interface CreateOrderInput {
  type: 'market';
  tokenIn: string;
  tokenOut: string;
  amount: number;
  slippageBps: number;
  userId?: string;
}

export class OrderService {
  constructor(
    private readonly queue: Queue<OrderJobData>,
    private readonly orderRepository: IOrderRepository,
    private readonly websocketHub: WebsocketHub,
  ) {}

  async createAndQueueOrder(input: CreateOrderInput): Promise<OrderRecord> {
    const order = await this.orderRepository.create({
      type: input.type,
      tokenIn: input.tokenIn,
      tokenOut: input.tokenOut,
      amount: input.amount,
      slippageBps: input.slippageBps,
      userId: input.userId,
      dex: undefined,
      txHash: undefined,
      executedPrice: undefined,
      error: undefined,
    });

    this.websocketHub.publish({
      orderId: order.id,
      status: 'pending',
      timestamp: new Date().toISOString(),
    });

    await enqueueOrder(this.queue, {
      orderId: order.id,
      tokenIn: input.tokenIn,
      tokenOut: input.tokenOut,
      amount: input.amount,
      slippageBps: input.slippageBps,
    });

    return order;
  }
}
