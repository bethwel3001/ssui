import { Component, EventEmitter, Input, OnChanges, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RoomStoreService } from '../../services/room-store.service';
import { Room } from '../../models/room.model';

@Component({
  selector: 'app-create-room-modal',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="modal-backdrop" (click)="close.emit()">
      <div class="modal-card animate-fade" (click)="$event.stopPropagation()">
        <div class="modal-header">
          <h2 class="modal-title">Create a Q&A Room</h2>
          <button type="button" class="close-btn" (click)="close.emit()" aria-label="Close modal">✕</button>
        </div>

        <form (ngSubmit)="create()" class="form-body">
          <div class="form-grid">
            <div class="field-group">
              <label for="room-name" class="label">Room Name</label>
              <input 
                id="room-name"
                type="text" 
                [(ngModel)]="name" 
                name="name" 
                placeholder="E.g. Weekly Tech Sync"
                class="input"
                required />
            </div>

            <div class="field-group">
              <label for="room-code" class="label">Room Code (Optional)</label>
              <input 
                id="room-code"
                type="text" 
                [(ngModel)]="code" 
                name="code" 
                placeholder="E.g. weekly-sync"
                class="input" />
            </div>

            <div class="field-group">
              <label for="room-host" class="label">Host Name</label>
              <input 
                id="room-host"
                type="text" 
                [(ngModel)]="host" 
                name="host" 
                placeholder="E.g. Bethwel"
                class="input" />
            </div>

            <div class="field-group">
              <label for="room-host-key" class="label">Host Passcode (Optional)</label>
              <input
                id="room-host-key"
                type="text"
                [(ngModel)]="hostKey"
                name="hostKey"
                placeholder="PIN to rejoin from any device"
                class="input" />
            </div>

            <div class="field-group">
              <label class="label">Category</label>
              <div class="cat-pills">
                @for (cat of categories; track cat) {
                  <button
                    type="button"
                    class="cat-pill"
                    [class.active]="selectedCategory === cat"
                    (click)="selectedCategory = cat">
                    {{ cat }}
                  </button>
                }
              </div>
            </div>

            <div class="field-group">
              <label for="room-desc" class="label">Description (Optional)</label>
              <input 
                id="room-desc"
                type="text"
                [(ngModel)]="description" 
                name="description" 
                placeholder="Short topic or agenda..."
                class="input" />
            </div>
          </div>

          <div class="modal-footer">
            <button type="button" class="btn-cancel" (click)="close.emit()">Cancel</button>
            <button 
              type="submit" 
              class="btn-submit"
              [disabled]="!name.trim()">
              Create & Enter Room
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
      background: rgba(9, 9, 11, 0.48);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      z-index: 2000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      overflow-y: auto;
    }

    .modal-card {
      background-color: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-lg);
      max-width: 680px;
      width: 100%;
      box-shadow: var(--shadow-dropdown);
      overflow: hidden;
    }

    .modal-header {
      padding: 16px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid var(--border-subtle);
    }

    .modal-title {
      font-size: 16px;
      font-weight: 700;
      color: var(--text-main);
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

      &:hover {
        background-color: var(--bg-subtle);
        color: var(--text-main);
      }
    }

    .form-body {
      padding: 20px 24px;
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .form-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px 18px;
      align-items: start;
    }

    .field-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .label {
      font-size: 12.5px;
      font-weight: 600;
      color: var(--text-main);
    }

    .input {
      width: 100%;
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 9px 12px;
      font-size: 13.5px;
      color: var(--text-main);

      &:focus {
        border-color: var(--border-focus);
      }
    }

    .cat-pills {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      padding-top: 2px;
    }

    .cat-pill {
      padding: 6px 12px;
      border-radius: var(--radius-full);
      font-size: 12px;
      font-weight: 500;
      border: 1px solid var(--border-subtle);
      color: var(--text-muted);
      background-color: var(--bg-app);
      transition: all 0.15s ease;

      &:hover {
        color: var(--text-main);
      }

      &.active {
        background-color: var(--accent-black);
        border-color: var(--accent-black);
        color: var(--text-white);
      }
    }

    .modal-footer {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 10px;
      padding-top: 12px;
      border-top: 1px solid var(--border-subtle);
    }

    .btn-cancel {
      padding: 8px 16px;
      font-size: 13px;
      font-weight: 500;
      color: var(--text-muted);

      &:hover {
        color: var(--text-main);
      }
    }

    .btn-submit {
      padding: 9px 20px;
      border-radius: var(--radius-full);
      font-size: 13px;
      font-weight: 600;
      background-color: var(--accent-black);
      color: var(--text-white);

      &:hover {
        background-color: var(--accent-black-hover);
      }

      &[disabled] {
        opacity: 0.5;
        cursor: not-allowed;
      }
    }

    @media (max-width: 640px) {
      .modal-backdrop {
        padding: 12px;
      }
      .modal-card {
        max-width: 100%;
        max-height: calc(100dvh - 24px);
        overflow-y: auto;
      }
      .form-grid {
        grid-template-columns: 1fr;
        gap: 12px;
      }
      .modal-header, .form-body {
        padding: 16px;
      }
      .modal-footer {
        display: grid;
        grid-template-columns: 1fr 1.4fr;
      }
      .btn-cancel, .btn-submit {
        width: 100%;
        text-align: center;
      }
    }
  `]
})
export class CreateRoomModalComponent implements OnChanges {
  roomStore = inject(RoomStoreService);

  @Input() initialCode = '';
  @Output() close = new EventEmitter<void>();

  name = '';
  code = '';
  host = '';
  hostKey = '';
  description = '';
  selectedCategory: Room['category'] = 'Tech';
  categories: Room['category'][] = ['Tech', 'Product', 'Community', 'General'];

  ngOnChanges() {
    if (this.initialCode && !this.code) {
      this.code = this.initialCode;
    }
  }

  create() {
    if (!this.name.trim()) return;
    this.roomStore.createRoom(
      this.name,
      this.code,
      this.host,
      this.description,
      this.selectedCategory,
      this.hostKey
    );
    this.close.emit();
  }
}
