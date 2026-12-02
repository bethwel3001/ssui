import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NotFoundState, RoomStoreService } from '../../services/room-store.service';

@Component({
  selector: 'app-not-found-view',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="not-found-shell animate-view" aria-labelledby="not-found-title">
      <div class="not-found-card">
        <span class="code-pill">404</span>

        <h1 id="not-found-title" class="nf-title">
          @if (state.kind === 'room') {
            Room #{{ state.target }} couldn't be found
          } @else {
            We couldn't find that page
          }
        </h1>

        <p class="nf-desc">
          @if (state.kind === 'room') {
            The session may have closed, or the room code might have a small typo. You can browse active rooms or start this room fresh.
          } @else {
            The path <code>{{ state.target }}</code> doesn't exist here. Head back home to join or launch a live discussion room.
          }
        </p>

        <div class="nf-actions">
          <button type="button" class="btn-primary" (click)="roomStore.dismissNotFound()">
            Browse Active Rooms
          </button>

          @if (state.kind === 'room') {
            <button type="button" class="btn-secondary" (click)="onCreateMissingRoom()">
              Create #{{ state.target }}
            </button>
          }
        </div>
      </div>
    </section>
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      flex: 1 0 auto;
    }

    .not-found-shell {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 64px 24px;
      min-height: calc(100vh - 220px);
    }

    .not-found-card {
      max-width: 520px;
      width: 100%;
      background-color: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-xl);
      padding: 40px 32px;
      text-align: center;
      box-shadow: var(--shadow-card);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }

    .code-pill {
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.08em;
      color: var(--accent-blue);
      background-color: var(--accent-blue-soft);
      border: 1px solid var(--accent-blue-border);
      padding: 4px 12px;
      border-radius: var(--radius-full);
    }

    .nf-title {
      font-size: clamp(22px, 3.5vw, 28px);
      font-weight: 800;
      letter-spacing: -0.025em;
      color: var(--text-main);
    }

    .nf-desc {
      font-size: 14px;
      color: var(--text-muted);
      line-height: 1.6;
      max-width: 420px;

      code {
        background-color: var(--bg-subtle);
        padding: 2px 6px;
        border-radius: var(--radius-sm);
        font-size: 13px;
        color: var(--text-main);
      }
    }

    .nf-actions {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      margin-top: 8px;
      flex-wrap: wrap;
      width: 100%;
    }

    .btn-primary {
      padding: 10px 20px;
      border-radius: var(--radius-full);
      background-color: var(--accent-black);
      color: var(--text-white);
      font-size: 13px;
      font-weight: 600;
      transition: background-color 0.15s ease, transform 0.16s var(--ease-spring);

      &:hover {
        background-color: var(--accent-black-hover);
      }

      &:active {
        transform: scale(0.96);
      }
    }

    .btn-secondary {
      padding: 10px 18px;
      border-radius: var(--radius-full);
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
      color: var(--text-main);
      font-size: 13px;
      font-weight: 600;
      transition: background-color 0.15s ease, transform 0.16s var(--ease-spring);

      &:hover {
        background-color: var(--bg-subtle);
      }

      &:active {
        transform: scale(0.96);
      }
    }
  `]
})
export class NotFoundViewComponent {
  roomStore = inject(RoomStoreService);

  @Input({ required: true }) state!: NotFoundState;
  @Output() createRoomWithCode = new EventEmitter<string>();

  onCreateMissingRoom() {
    const code = this.state.target;
    this.roomStore.dismissNotFound();
    this.createRoomWithCode.emit(code);
  }
}
