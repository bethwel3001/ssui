import { Injectable, inject, signal, computed } from '@angular/core';
import { Subject, Observable } from 'rxjs';
import { ConnectionStatus, WebSocketMessage } from '../models/qna.model';
import { ToastService } from './toast.service';

@Injectable({
  providedIn: 'root'
})
export class WebSocketService {
  private toastService = inject(ToastService);
  private socket: WebSocket | null = null;
  private reconnectTimer: any = null;
  private notifyOnConnect = false;
  private readonly STORAGE_KEY = 'ssui_ws_endpoint';

  // Signals
  readonly status = signal<ConnectionStatus>('disconnected');
  readonly wsUrl = signal<string>(this.loadEndpoint());
  readonly isConnected = computed(() => this.status() === 'connected');

  // Incoming messages stream
  private messageSubject = new Subject<WebSocketMessage>();
  readonly messages$: Observable<WebSocketMessage> = this.messageSubject.asObservable();

  constructor() {
    const endpoint = this.loadEndpoint();
    if (this.isValidEndpoint(endpoint)) {
      this.connect(endpoint);
    }
  }

  private isValidEndpoint(url: string): boolean {
    return url.startsWith('wss://') || url.startsWith('ws://');
  }

  private getDefaultWsEndpoint(): string {
    if (typeof window === 'undefined') return '';
    if (window.location.port === '4200') {
      return 'ws://localhost:8080';
    }
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    return `${protocol}://${window.location.host}`;
  }

  private loadEndpoint(): string {
    if (typeof window === 'undefined') return '';
    const saved = localStorage.getItem(this.STORAGE_KEY);
    return saved && this.isValidEndpoint(saved) ? saved : this.getDefaultWsEndpoint();
  }

  saveEndpoint(url: string) {
    const trimmed = url.trim();
    if (typeof window !== 'undefined') {
      localStorage.setItem(this.STORAGE_KEY, trimmed);
    }
    this.wsUrl.set(trimmed);

    if (this.isValidEndpoint(trimmed)) {
      this.notifyOnConnect = true;
      this.toastService.info('Connecting to real-time server...');
      this.connect(trimmed);
    } else {
      this.notifyOnConnect = false;
      this.disconnect();
      this.status.set('disconnected');
    }
  }

  connect(url: string) {
    this.disconnect();
    this.status.set('connecting');

    try {
      const socket = new WebSocket(url);
      this.socket = socket;

      socket.onopen = () => {
        if (this.socket !== socket) return;
        this.status.set('connected');
        if (this.notifyOnConnect) {
          this.notifyOnConnect = false;
          this.toastService.success('Connected to live discussion network.');
        }
        // Request active rooms list on connection
        this.send('list_rooms', {});
      };

      socket.onmessage = (event) => {
        if (this.socket !== socket) return;
        try {
          const parsed: WebSocketMessage = JSON.parse(event.data);
          this.messageSubject.next(parsed);
        } catch {
          console.warn('[WS] Received non-JSON payload:', event.data);
        }
      };

      socket.onclose = () => {
        if (this.socket !== socket) return;
        if (this.status() === 'connected') {
          this.toastService.error('Connection closed.');
        }
        this.status.set('disconnected');
        this.scheduleReconnect(url);
      };

      socket.onerror = () => {
        if (this.socket !== socket) return;
        this.status.set('disconnected');
        this.toastService.error('Failed to reach real-time server.');
        socket.close();
      };
    } catch (err: any) {
      this.status.set('disconnected');
      this.toastService.error(`Connection failed: ${err?.message || 'Invalid endpoint'}`);
      this.scheduleReconnect(url);
    }
  }

  disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket) {
      const prev = this.socket;
      this.socket = null;
      prev.close();
    }
  }

  send(action: WebSocketMessage['action'], payload: any): boolean {
    const msg: WebSocketMessage = {
      action,
      payload,
      timestamp: Date.now()
    };

    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(msg));
      return true;
    } else {
      if (!this.wsUrl()) {
        this.toastService.error('Real-time server not configured. Please check connection settings.');
      } else {
        this.toastService.error('Server unreachable. Reconnecting in background...');
      }
      return false;
    }
  }

  private scheduleReconnect(url: string) {
    if (this.reconnectTimer || !this.isValidEndpoint(url)) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.status() !== 'connected') {
        this.connect(url);
      }
    }, 6000);
  }
}
