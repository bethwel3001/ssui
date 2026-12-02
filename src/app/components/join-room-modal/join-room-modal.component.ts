import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RoomStoreService } from '../../services/room-store.service';
import { getAvatarInitials, getAvatarStyle } from '../../utils/avatar.util';

@Component({
  selector: 'app-join-room-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="modal-backdrop" (click)="close.emit()">
      <div class="modal-card animate-view" (click)="$event.stopPropagation()">
        <div class="modal-header">
          <div>
            <h2 class="modal-title">Join #{{ roomCode }}</h2>
            @if (roomName) {
              <p class="modal-subtitle">{{ roomName }}</p>
            }
          </div>
          <button type="button" class="close-btn" (click)="close.emit()" aria-label="Close">✕</button>
        </div>

        <form (ngSubmit)="joinWithInput()" class="form-body">
          <!-- Live Identity Preview -->
          <div class="identity-preview">
            @let av = previewAvatar();
            <span
              class="preview-avatar"
              [style.background-color]="av.bg"
              [style.color]="av.text"
              [style.border-color]="av.border">
              {{ previewInitials() }}
            </span>
            <div class="preview-meta">
              <span class="preview-label">Joining as</span>
              <strong class="preview-name">{{ previewName() }}</strong>
            </div>
            <button
              type="button"
              class="btn-shuffle"
              (click)="shuffleName()"
              title="Generate a random guest name and avatar">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="16 3 21 3 21 8"></polyline>
                <line x1="4" y1="20" x2="21" y2="3"></line>
                <polyline points="21 16 21 21 16 21"></polyline>
                <line x1="15" y1="15" x2="21" y2="21"></line>
                <line x1="4" y1="4" x2="9" y2="9"></line>
              </svg>
              <span>Randomize</span>
            </button>
          </div>

          <div class="field-group">
            <label for="join-display-name" class="label">Your Name (Optional)</label>
            <input
              id="join-display-name"
              type="text"
              [(ngModel)]="customName"
              name="customName"
              maxlength="32"
              [placeholder]="'Leave blank for ' + roomStore.participant().name"
              class="input" />
          </div>

          <div class="modal-footer">
            <button
              type="button"
              class="btn-anon"
              (click)="joinAnonymous()">
              Stay Anonymous
            </button>
            <button
              type="submit"
              class="btn-join-confirm">
              {{ customName.trim() ? 'Join with Name' : 'Join Room' }}
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(9, 9, 11, 0.45);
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
      max-width: 440px;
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
      font-weight: 700;
      color: var(--text-main);
    }

    .modal-subtitle {
      font-size: 13px;
      color: var(--text-muted);
      margin-top: 2px;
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

    .form-body {
      padding: 20px 22px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .identity-preview {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      border-radius: var(--radius-lg);
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
    }

    .preview-avatar {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      border: 1.5px solid var(--border-subtle);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 13px;
      font-weight: 800;
      flex-shrink: 0;
      animation: avatarPopIn 0.28s var(--ease-spring) both;
    }

    .preview-meta {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }

    .preview-label {
      font-size: 11px;
      color: var(--text-muted);
    }

    .preview-name {
      font-size: 14px;
      font-weight: 700;
      color: var(--text-main);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .btn-shuffle {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 11px;
      border-radius: var(--radius-full);
      border: 1px solid var(--border-subtle);
      background-color: var(--bg-surface);
      font-size: 12px;
      font-weight: 600;
      color: var(--text-main);
      transition: border-color 0.15s ease, transform 0.14s var(--ease-spring);
      flex-shrink: 0;

      &:hover {
        border-color: var(--accent-blue);
        color: var(--accent-blue);
      }

      &:active {
        transform: scale(0.94);
      }
    }

    .field-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .label {
      font-size: 13px;
      font-weight: 600;
      color: var(--text-main);
    }

    .input {
      width: 100%;
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 10px 12px;
      font-size: 14px;
      color: var(--text-main);

      &:focus {
        border-color: var(--border-focus);
      }
    }

    .modal-footer {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 10px;
      padding-top: 6px;
      flex-wrap: wrap;
    }

    .btn-anon {
      padding: 9px 16px;
      border-radius: var(--radius-full);
      font-size: 13px;
      font-weight: 600;
      color: var(--text-main);
      background-color: var(--bg-subtle);
      border: 1px solid var(--border-subtle);

      &:hover {
        background-color: var(--bg-hover);
      }
    }

    .btn-join-confirm {
      padding: 9px 18px;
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
      .modal-header, .form-body {
        padding: 16px;
      }
      .modal-footer {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }
      .btn-anon, .btn-join-confirm {
        width: 100%;
        text-align: center;
      }
    }
  `]
})
export class JoinRoomModalComponent {
  roomStore = inject(RoomStoreService);

  @Input({ required: true }) roomCode!: string;
  @Input() roomName?: string;
  @Output() close = new EventEmitter<void>();

  customName = '';

  previewName(): string {
    return this.customName.trim() || this.roomStore.participant().name;
  }

  previewAvatar() {
    const clean = this.customName.trim();
    return getAvatarStyle(clean || this.roomStore.participant().colorSeed);
  }

  previewInitials(): string {
    return getAvatarInitials(this.previewName());
  }

  shuffleName() {
    this.customName = '';
    this.roomStore.shuffleAnonymousIdentity();
  }

  joinAnonymous() {
    this.customName = '';
    this.roomStore.confirmJoin('anonymous');
  }

  joinWithInput() {
    const clean = this.customName.trim();
    if (clean) {
      this.roomStore.confirmJoin('named', clean);
    } else {
      this.roomStore.confirmJoin('anonymous');
    }
  }
}
