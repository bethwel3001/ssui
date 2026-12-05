import { Component, EventEmitter, Output, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RoomStoreService } from '../../services/room-store.service';
import { WebSocketService } from '../../services/websocket.service';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="navbar-wrapper">
      <nav class="navbar-pill">
        <!-- Logo: Clean, Upright (No Italics), Bold -->
        <div class="logo-wrap" (click)="goHome()" title="ssui! Home">
          <span class="logo-text">ssui</span><span class="logo-dot">!</span>
        </div>

        <!-- Center Nav Links -->
        @if (!roomStore.activeRoom()) {
          <div class="nav-center">
            <button
              type="button"
              class="nav-pill-link"
              (click)="scrollToSection('how-it-works')">
              How it works
            </button>
            <button
              type="button"
              class="nav-pill-link"
              [class.active]="roomStore.selectedCategory() === 'All' && !roomStore.notFoundState()"
              (click)="browseCategory('All')">
              Rooms
            </button>
          </div>
        } @else {
          <!-- In-Room Active Breadcrumb -->
          <div class="in-room-breadcrumb">
            <span class="slash">/</span>
            <span class="room-tag">#{{ roomStore.activeRoom()?.code }}</span>
          </div>
        }

        <!-- Right Action Area -->
        <div class="nav-right">
          @if (roomStore.activeRoom(); as room) {
            <button
              type="button"
              class="btn-qr-nav"
              (click)="roomStore.showQrModal.set(true)"
              title="Show Scan-to-Join QR Code">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="3" y="3" width="7" height="7"></rect>
                <rect x="14" y="3" width="7" height="7"></rect>
                <rect x="3" y="14" width="7" height="7"></rect>
                <path d="M14 14h3v3h-3z"></path>
                <path d="M20 14v3"></path>
                <path d="M14 20h7"></path>
              </svg>
              <span>QR</span>
            </button>
            <button type="button" class="btn-copy-nav" (click)="copyInvite(room.code)" title="Copy direct room invite link">
              <span>Invite</span>
            </button>
            <button type="button" class="btn-exit" (click)="roomStore.leaveRoom()">
              <span>Exit Room</span>
            </button>
          } @else {
            <!-- Open Source GitHub CTA -->
            <a
              href="https://github.com/bethwel3001/ssui"
              target="_blank"
              rel="noopener"
              class="btn-pill-action"
              title="View ssui! source code on GitHub">
              <span>GitHub</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="7" y1="17" x2="17" y2="7"></line>
                <polyline points="7 7 17 7 17 17"></polyline>
              </svg>
            </a>
          }

          <!-- Endpoint Settings Modal Trigger -->
          <button 
            type="button" 
            class="icon-settings-btn" 
            (click)="openSettings.emit()" 
            title="WebSocket Endpoint Settings">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="12" cy="12" r="3"></circle>
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
            </svg>
          </button>
        </div>
      </nav>
    </div>
  `,
  styles: [`
    :host {
      display: block;
      position: sticky;
      top: 14px;
      z-index: 1000;
      width: 100%;
    }

    .navbar-wrapper {
      display: flex;
      justify-content: center;
      padding: 0 16px;
      width: 100%;
    }

    .navbar-pill {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      width: 100%;
      max-width: 860px;
      background: rgba(255, 255, 255, 0.94);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      border: 1px solid rgba(0, 0, 0, 0.08);
      border-radius: var(--radius-full);
      padding: 8px 14px 8px 22px;
      box-shadow: 0 4px 24px -2px rgba(0, 0, 0, 0.08), 0 2px 6px -1px rgba(0, 0, 0, 0.04);
      transition: all 0.2s ease;
    }

    .logo-wrap {
      cursor: pointer;
      user-select: none;
      display: flex;
      align-items: baseline;
    }

    .logo-text {
      font-size: 25px;
      font-weight: 800;
      font-style: normal;
      letter-spacing: -0.04em;
      color: var(--text-main);
    }

    .logo-dot {
      font-size: 25px;
      font-weight: 800;
      font-style: normal;
      color: var(--accent-blue);
    }

    .nav-center {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .nav-pill-link {
      font-size: 13px;
      font-weight: 500;
      color: var(--text-muted);
      padding: 6px 14px;
      border-radius: var(--radius-full);
      transition: all 0.15s ease;

      &:hover {
        color: var(--text-main);
        background-color: var(--bg-subtle);
      }

      &.active {
        color: var(--text-main);
        font-weight: 600;
      }
    }

    .in-room-breadcrumb {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .slash {
      color: var(--text-faint);
      font-size: 13px;
    }

    .room-tag {
      font-size: 13px;
      font-weight: 700;
      color: var(--text-main);
      background-color: var(--bg-subtle);
      padding: 3px 10px;
      border-radius: var(--radius-full);
    }

    .nav-right {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .btn-pill-action {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 15px;
      border-radius: var(--radius-full);
      background-color: var(--accent-black);
      color: var(--text-white);
      text-decoration: none;
      font-size: 12.5px;
      font-weight: 600;
      transition: background-color 0.15s ease, transform 0.16s var(--ease-spring);

      &:hover {
        background-color: var(--accent-black-hover);
      }

      &:active {
        transform: scale(0.96);
      }
    }

    .btn-qr-nav {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 11px;
      border-radius: var(--radius-full);
      background-color: var(--accent-blue-soft);
      border: 1px solid var(--accent-blue-border);
      color: var(--accent-blue-hover);
      font-size: 12px;
      font-weight: 600;
      transition: background-color 0.15s ease, transform 0.14s var(--ease-spring);

      &:hover {
        background-color: #DBEAFE;
      }

      &:active {
        transform: scale(0.95);
      }
    }

    .btn-copy-nav {
      padding: 6px 13px;
      border-radius: var(--radius-full);
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
      color: var(--text-main);
      font-size: 12px;
      font-weight: 600;
      transition: background-color 0.15s ease;

      &:hover {
        background-color: var(--bg-subtle);
      }
    }

    .btn-exit {
      padding: 6px 14px;
      border-radius: var(--radius-full);
      background-color: var(--bg-subtle);
      color: var(--text-main);
      font-size: 12px;
      font-weight: 600;
      transition: background-color 0.15s ease;

      &:hover {
        background-color: var(--bg-hover);
      }
    }

    .icon-settings-btn {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--text-muted);
      background-color: transparent;
      transition: all 0.15s ease;

      &:hover {
        background-color: var(--bg-subtle);
        color: var(--text-main);
      }
    }

    @media (max-width: 900px) {
      .navbar-pill {
        padding: 7px 12px 7px 18px;
        gap: 10px;
      }
      .nav-pill-link {
        padding: 6px 10px;
      }
    }

    @media (max-width: 640px) {
      :host {
        top: 10px;
      }
      .navbar-wrapper {
        padding: 0 10px;
      }
      .navbar-pill {
        padding: 6px 10px 6px 14px;
        gap: 8px;
      }
      .nav-center {
        display: none;
      }
      .room-tag {
        max-width: 96px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .nav-right {
        gap: 6px;
      }
      .btn-qr-nav,
      .btn-copy-nav,
      .btn-exit,
      .btn-pill-action {
        padding: 5px 10px;
        font-size: 11.5px;
      }
      .logo-text, .logo-dot {
        font-size: 21px;
      }
    }
  `]
})
export class NavbarComponent {
  roomStore = inject(RoomStoreService);
  wsService = inject(WebSocketService);
  private toastService = inject(ToastService);

  @Output() openSettings = new EventEmitter<void>();

  goHome() {
    this.roomStore.leaveRoom();
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  browseCategory(cat: 'All' | 'Tech' | 'Product' | 'Community') {
    this.roomStore.selectedCategory.set(cat);
    if (this.roomStore.notFoundState()) {
      this.roomStore.dismissNotFound();
    }
    this.scrollToSection('explore-rooms');
  }

  scrollToSection(id: string) {
    if (this.roomStore.notFoundState()) {
      this.roomStore.dismissNotFound();
    }
    if (typeof document !== 'undefined') {
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 20);
    }
  }

  copyInvite(roomCode: string) {
    if (typeof window === 'undefined' || !navigator.clipboard) return;
    const url = `${window.location.origin}/?room=${encodeURIComponent(roomCode)}`;
    navigator.clipboard.writeText(url).then(() => {
      this.toastService.success(`Copied invite link for #${roomCode}`);
    }).catch(() => {});
  }
}
