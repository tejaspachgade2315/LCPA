import { WebsocketHub } from '../src/services/websocketHub';

describe('WebsocketHub', () => {
  it('delivers updates to subscribers and supports unsubscribe', () => {
    const hub = new WebsocketHub();
    const updates: any[] = [];

    const unsubscribe = hub.subscribe('order-1', (u) => updates.push(u));

    hub.publish({
      orderId: 'order-1',
      status: 'pending',
      timestamp: new Date().toISOString(),
    });

    expect(updates).toHaveLength(1);

    unsubscribe();

    hub.publish({
      orderId: 'order-1',
      status: 'confirmed',
      timestamp: new Date().toISOString(),
    });

    expect(updates).toHaveLength(1);
  });

  it('does not deliver updates for other orderIds', () => {
    const hub = new WebsocketHub();
    const updates: any[] = [];

    hub.subscribe('order-1', (u) => updates.push(u));

    hub.publish({
      orderId: 'order-2',
      status: 'pending',
      timestamp: new Date().toISOString(),
    });

    expect(updates).toHaveLength(0);
  });
});
