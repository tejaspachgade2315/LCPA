import { Queue } from 'bullmq';
import { OrderService } from '../src/services/orderService';
import { OrderRepository } from '../src/storage/orderRepository';
import { WebsocketHub } from '../src/services/websocketHub';
import { OrderJobData } from '../src/services/orderQueue';

jest.mock('bullmq');

describe('OrderService', () => {
  it('creates order and enqueues job', async () => {
    const repo = new OrderRepository();
    const hub = new WebsocketHub();

    const addMock = jest.fn().mockResolvedValue(undefined);
    const queue = { add: addMock } as unknown as Queue<OrderJobData>;

    const service = new OrderService(queue, repo, hub);

    const order = await service.createAndQueueOrder({
      type: 'market',
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amount: 1,
      slippageBps: 100,
      userId: 'user-1',
    });

    expect(order.id).toBeDefined();
    expect(addMock).toHaveBeenCalledTimes(1);
    const args = addMock.mock.calls[0];
    expect(args[0]).toBe('execute');
    expect(args[1].orderId).toBe(order.id);
  });
});
