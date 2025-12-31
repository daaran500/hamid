
import { GDBEvent } from './types';

type Listener = (event: GDBEvent) => void;

class GlobalDataBus {
  private listeners: Set<Listener> = new Set();

  public subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  public broadcast(event: GDBEvent) {
    console.debug(`[GDB BROADCAST] ${event.type}`, event.payload);
    this.listeners.forEach(fn => fn(event));
  }
}

export const GDB = new GlobalDataBus();
