import { Component, OnDestroy, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavbarComponent } from './components/navbar/navbar.component';
import { HomeViewComponent } from './components/home-view/home-view.component';
import { RoomViewComponent } from './components/room-view/room-view.component';
import { NotFoundViewComponent } from './components/not-found-view/not-found-view.component';
import { FooterComponent } from './components/footer/footer.component';
import { ToastComponent } from './components/toast/toast.component';
import { AskModalComponent } from './components/ask-modal/ask-modal.component';
import { CreateRoomModalComponent } from './components/create-room-modal/create-room-modal.component';
import { AwsSettingsModalComponent } from './components/aws-settings-modal/aws-settings-modal.component';
import { JoinRoomModalComponent } from './components/join-room-modal/join-room-modal.component';
import { InviteQrModalComponent } from './components/invite-qr-modal/invite-qr-modal.component';
import { RoomStoreService } from './services/room-store.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    NavbarComponent,
    HomeViewComponent,
    RoomViewComponent,
    NotFoundViewComponent,
    FooterComponent,
    ToastComponent,
    AskModalComponent,
    CreateRoomModalComponent,
    AwsSettingsModalComponent,
    JoinRoomModalComponent,
    InviteQrModalComponent
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App implements OnDestroy {
  roomStore = inject(RoomStoreService);

  showAskModal = signal<boolean>(false);
  showCreateModal = signal<boolean>(false);
  showSettings = signal<boolean>(false);
  prefillRoomCode = signal<string>('');

  constructor() {
    // Lock background page scroll whenever any modal/form is open
    effect(() => {
      if (typeof document === 'undefined') return;
      const anyModalOpen =
        this.showAskModal() ||
        this.showCreateModal() ||
        this.showSettings() ||
        this.roomStore.showQrModal() ||
        Boolean(this.roomStore.pendingJoinPrompt());
      document.body.style.overflow = anyModalOpen ? 'hidden' : '';
    });

    // Clear any stale legacy Angular service workers so navigation queries like /?room= never 504
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((reg) => reg.unregister().catch(() => {}));
      }).catch(() => {});
    }
  }

  ngOnDestroy() {
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
    }
  }

  openCreateWithCode(code: string) {
    this.prefillRoomCode.set(code);
    this.showCreateModal.set(true);
  }

  closeCreateModal() {
    this.showCreateModal.set(false);
    this.prefillRoomCode.set('');
  }
}
