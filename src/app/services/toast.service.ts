import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

@Injectable({
  providedIn: 'root'
})
export class ToastService {
  readonly toasts = signal<Toast[]>([]);

  show(message: string, type: 'success' | 'error' | 'info' = 'info', durationMs = 3000) {
    if (this.toasts().some(t => t.message === message && t.type === type)) {
      return;
    }
    const id = Math.random().toString(36).substring(2, 9);
    const toast: Toast = { id, type, message };

    this.toasts.update(list => [...list, toast]);

    setTimeout(() => {
      this.dismiss(id);
    }, durationMs);
  }

  success(message: string, durationMs = 3000) {
    this.show(message, 'success', durationMs);
  }

  error(message: string, durationMs = 3000) {
    this.show(message, 'error', durationMs);
  }

  info(message: string, durationMs = 3000) {
    this.show(message, 'info', durationMs);
  }

  dismiss(id: string) {
    this.toasts.update(list => list.filter(t => t.id !== id));
  }
}
