import { io, type Socket } from "socket.io-client";
import { getRuntimeConfig } from "@/lib/env";
import type {
  RealtimeAdapter,
  RealtimeEventMap,
  RealtimeEventName,
  RealtimeListener,
} from "@/services/socket/realtime-adapter";

interface ChannelAckResponse {
  success?: boolean;
  message?: string;
}

class SocketIoRealtimeAdapter implements RealtimeAdapter {
  private socket: Socket | null = null;
  private activeChannels = new Set<string>();
  private connectionListeners = new Set<(connected: boolean) => void>();

  connect(accessToken: string): void {
    if (this.socket) {
      this.socket.auth = { token: accessToken };
      if (!this.socket.connected) {
        this.socket.connect();
      }
      return;
    }

    const { socketUrl } = getRuntimeConfig();
    const socket = io(socketUrl, {
      auth: { token: accessToken },
      withCredentials: true,
      transports: ["websocket", "polling"],
    });

    socket.on("connect", () => {
      for (const cb of this.connectionListeners) {
        cb(true);
      }
      for (const channelId of this.activeChannels) {
        socket.emit("channel:join", { channelId });
      }
    });

    socket.on("disconnect", () => {
      for (const cb of this.connectionListeners) {
        cb(false);
      }
    });

    this.socket = socket;
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.activeChannels.clear();
  }

  isConnected(): boolean {
    return Boolean(this.socket?.connected);
  }

  onConnectionChange(listener: (connected: boolean) => void): () => void {
    this.connectionListeners.add(listener);
    listener(this.isConnected());
    return () => {
      this.connectionListeners.delete(listener);
    };
  }

  joinChannel(channelId: string): Promise<{ success: boolean; message?: string }> {
    this.activeChannels.add(channelId);
    const socket = this.socket;
    if (!socket) {
      return Promise.resolve({ success: false, message: "Socket not connected" });
    }

    return new Promise((resolve) => {
      socket.emit(
        "channel:join",
        { channelId },
        (res?: ChannelAckResponse) => {
          resolve({
            success: Boolean(res?.success),
            message: res?.message,
          });
        },
      );
    });
  }

  leaveChannel(channelId: string): Promise<{ success: boolean; message?: string }> {
    this.activeChannels.delete(channelId);
    const socket = this.socket;
    if (!socket) {
      return Promise.resolve({ success: true });
    }

    return new Promise((resolve) => {
      socket.emit(
        "channel:leave",
        { channelId },
        (res?: ChannelAckResponse) => {
          resolve({
            success: Boolean(res?.success ?? true),
            message: res?.message,
          });
        },
      );
    });
  }

  emitTypingStart(channelId: string): void {
    this.socket?.emit("typing:started", { channelId });
  }

  emitTypingStop(channelId: string): void {
    this.socket?.emit("typing:stopped", { channelId });
  }

  subscribe<K extends RealtimeEventName>(
    event: K,
    listener: RealtimeListener<K>,
  ): () => void {
    const socket = this.socket;
    if (!socket) return () => {};

    const handler = (payload: RealtimeEventMap[K]) => {
      listener(payload);
    };

    socket.on(event as string, handler);
    return () => {
      socket.off(event as string, handler);
    };
  }
}

export const socketRealtimeAdapter = new SocketIoRealtimeAdapter();
