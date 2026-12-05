import { Component, EventEmitter, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import qrcode from 'qrcode-generator';
import { RoomStoreService } from '../../services/room-store.service';
import { ToastService } from '../../services/toast.service';
import { CartoonAvatarComponent } from '../cartoon-avatar/cartoon-avatar.component';

@Component({
  selector: 'app-invite-qr-modal',
  standalone: true,
  imports: [CommonModule, CartoonAvatarComponent],
  template: `
    <div class="modal-backdrop" (click)="close.emit()">
      <div class="modal-card animate-view" (click)="$event.stopPropagation()">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">Scan to Join</h2>
            <p class="modal-sub">Point any camera at the QR code or enter <strong>#{{ roomCode }}</strong></p>
          </div>
          <button type="button" class="close-btn" (click)="close.emit()" aria-label="Close">✕</button>
        </div>

        <div class="qr-body">
          <!-- Room PIN + Live Headcount Banner (Kahoot Lobby Projection Style) -->
          <div class="lobby-pin-bar">
            <span class="pin-code">#{{ roomCode }}</span>
            <span class="pin-live">
              <span class="live-dot"></span>
              {{ activeCount }} live
            </span>
          </div>

          <!-- High-Contrast Vector QR Matrix (ISO 4-module quiet zone) -->
          <div class="qr-frame" role="img" [attr.aria-label]="'QR code to join room ' + roomCode">
            <svg
              class="qr-svg"
              [attr.viewBox]="'0 0 ' + qrViewSize() + ' ' + qrViewSize()"
              shape-rendering="crispEdges">
              <rect
                x="0"
                y="0"
                [attr.width]="qrViewSize()"
                [attr.height]="qrViewSize()"
                fill="#FFFFFF" />
              <path [attr.d]="qrPath()" fill="#09090B" />
            </svg>
          </div>

          <p class="share-url" [title]="inviteUrl()">{{ inviteUrl() }}</p>
          @if (isLocalhostUrl()) {
            <p class="localhost-note">
              Phones cannot reach <code>localhost</code> over Wi-Fi — QR scanning from another device works on your Render URL or LAN IP.
            </p>
          }

          <!-- Live Arrivals While Projected -->
          @if (roomStore.recentJoinAlerts().length) {
            <div class="qr-arrivals" aria-live="polite">
              @for (alert of roomStore.recentJoinAlerts(); track alert.id) {
                <div class="arrival-chip">
                  <span class="arrival-avatar">
                    <app-cartoon-avatar
                      [seed]="alert.participant.colorSeed"
                      [name]="alert.participant.name">
                    </app-cartoon-avatar>
                  </span>
                  <span><strong>{{ alert.participant.name }}</strong> {{ alert.phrase }}</span>
                </div>
              }
            </div>
          }

          <div class="modal-footer">
            <button type="button" class="btn-secondary" (click)="downloadSvg()">
              Download SVG
            </button>
            <button type="button" class="btn-primary" (click)="copyLink()">
              Copy Invite Link
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(9, 9, 11, 0.5);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      z-index: 2000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      overflow-y: auto;
    }

    .modal-card {
      background-color: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-xl);
      max-width: 420px;
      width: 100%;
      max-height: calc(100dvh - 32px);
      overflow-y: auto;
      box-shadow: var(--shadow-dropdown);
    }

    .modal-header {
      padding: 18px 22px;
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      border-bottom: 1px solid var(--border-subtle);
    }

    .modal-title {
      font-size: 16px;
      font-weight: 800;
      color: var(--text-main);
    }

    .modal-sub {
      font-size: 12.5px;
      color: var(--text-muted);
      margin-top: 2px;

      strong {
        color: var(--text-main);
      }
    }

    .close-btn {
      color: var(--text-muted);
      font-size: 14px;
      width: 28px;
      height: 28px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: var(--radius-sm);
      flex-shrink: 0;

      &:hover {
        background-color: var(--bg-subtle);
        color: var(--text-main);
      }
    }

    .qr-body {
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }

    .lobby-pin-bar {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 14px;
      border-radius: var(--radius-lg);
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
    }

    .pin-code {
      font-size: 18px;
      font-weight: 800;
      letter-spacing: -0.02em;
      color: var(--text-main);
    }

    .pin-live {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      font-weight: 600;
      color: var(--accent-blue-hover);
      background-color: var(--accent-blue-soft);
      border: 1px solid var(--accent-blue-border);
      padding: 3px 10px;
      border-radius: var(--radius-full);
    }

    .live-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background-color: var(--accent-blue);
    }

    .qr-frame {
      width: 228px;
      height: 228px;
      padding: 10px;
      background-color: #FFFFFF;
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-lg);
      box-shadow: var(--shadow-sm);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .qr-svg {
      width: 100%;
      height: 100%;
      display: block;
    }

    .share-url {
      max-width: 100%;
      font-size: 12px;
      color: var(--text-muted);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      padding: 4px 10px;
      border-radius: var(--radius-full);
      background-color: var(--bg-subtle);
    }

    .localhost-note {
      font-size: 11.5px;
      color: var(--text-muted);
      text-align: center;
      line-height: 1.45;
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 8px 10px;

      code {
        font-weight: 600;
        color: var(--text-main);
      }
    }

    .qr-arrivals {
      width: 100%;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 6px;
    }

    .arrival-chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px 4px 4px;
      border-radius: var(--radius-full);
      background-color: var(--accent-blue-soft);
      border: 1px solid var(--accent-blue-border);
      font-size: 11.5px;
      color: var(--text-main);
      animation: kahootSpotlightIn 0.28s var(--ease-spring) both;
    }

    .arrival-avatar {
      width: 19px;
      height: 19px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 8px;
      font-weight: 800;
    }

    .modal-footer {
      width: 100%;
      display: grid;
      grid-template-columns: 1fr 1.3fr;
      gap: 10px;
      padding-top: 4px;
    }

    .btn-secondary {
      padding: 9px 14px;
      border-radius: var(--radius-full);
      font-size: 13px;
      font-weight: 600;
      background-color: var(--bg-subtle);
      color: var(--text-main);
      border: 1px solid var(--border-subtle);

      &:hover {
        background-color: var(--bg-hover);
      }
    }

    .btn-primary {
      padding: 9px 16px;
      border-radius: var(--radius-full);
      font-size: 13px;
      font-weight: 600;
      background-color: var(--accent-blue);
      color: var(--text-white);
      transition: background-color 0.15s ease, transform 0.14s var(--ease-spring);

      &:hover {
        background-color: var(--accent-blue-hover);
      }

      &:active {
        transform: scale(0.96);
      }
    }

    @media (max-width: 640px) {
      .modal-backdrop {
        padding: 12px;
      }
      .modal-header, .qr-body {
        padding: 16px;
      }
      .qr-frame {
        width: 204px;
        height: 204px;
      }
    }
  `]
})
export class InviteQrModalComponent implements OnChanges {
  roomStore = inject(RoomStoreService);
  private toastService = inject(ToastService);

  @Input({ required: true }) roomCode!: string;
  @Input() activeCount = 1;
  @Output() close = new EventEmitter<void>();

  inviteUrl = signal('');
  qrPath = signal('');
  qrViewSize = signal(328);
  isLocalhostUrl = signal(false);

  ngOnChanges() {
    this.buildQr();
  }

  private buildQr() {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://ssui.app';
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    this.isLocalhostUrl.set(host === 'localhost' || host === '127.0.0.1');

    const url = `${origin}/?room=${encodeURIComponent(this.roomCode)}`;
    this.inviteUrl.set(url);

    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();

    const count = qr.getModuleCount();
    const cell = 8;
    const quiet = 4;
    let d = '';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          const x = (c + quiet) * cell;
          const y = (r + quiet) * cell;
          d += `M${x} ${y}h${cell}v${cell}h-${cell}z`;
        }
      }
    }

    this.qrViewSize.set((count + quiet * 2) * cell);
    this.qrPath.set(d);
  }

  copyLink() {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(this.inviteUrl()).then(() => {
      this.toastService.success(`Copied invite link for #${this.roomCode}`);
    }).catch(() => {});
  }

  downloadSvg() {
    if (typeof document === 'undefined') return;
    const size = this.qrViewSize();
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="512" height="512" shape-rendering="crispEdges">` +
      `<rect x="0" y="0" width="${size}" height="${size}" fill="#FFFFFF"/>` +
      `<path d="${this.qrPath()}" fill="#09090B"/>` +
      `</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ssui-${this.roomCode}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
