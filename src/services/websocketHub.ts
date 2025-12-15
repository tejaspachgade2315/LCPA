export type OrderStatus =
  | 'pending'
  | 'routing'
  | 'building'
  | 'submitted'
  | 'confirmed'
  | 'failed';

export interface OrderStatusUpdate {
  orderId: string;
  status: OrderStatus;
  dex?: 'raydium' | 'meteora';
  txHash?: string;
  executedPrice?: number;
  attempt?: number;
  error?: string;
  timestamp: string;
}

export type Subscriber = (update: OrderStatusUpdate) => void;

export class WebsocketHub {
  private subscribers: Map<string, Set<Subscriber>> = new Map();

  subscribe(orderId: string, subscriber: Subscriber): () => void {
    let set = this.subscribers.get(orderId);
    if (!set) {
      set = new Set();
      this.subscribers.set(orderId, set);
    }
    set.add(subscriber);

    return () => {
      set?.delete(subscriber);
      if (set && set.size === 0) {
        this.subscribers.delete(orderId);
      }
    };
  }

  publish(update: OrderStatusUpdate): void {
    const set = this.subscribers.get(update.orderId);
    if (!set) return;
    for (const subscriber of set) {
      subscriber(update);
    }
  }
}
