import { Component, OnDestroy, effect, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SwUpdate } from '@angular/service-worker';
import { NavbarComponent } from './components/navbar/navbar.component';
import { HomeViewComponent } from './components/home-view/home-view.component';
import { RoomViewComponent } from './components/room-view/room-view.component';
import { NotFoundViewComponent } from './components/not-found-view/not-found-view.component';
import { FooterComponent } from './components/footer/footer.component';
import { ToastComponent } from './components/toast/toast.component';
import { AskModalComponent } from './components/ask-modal/ask-modal.component';
import { CreateRoomModalComponent } from './components/create-room-modal/create-room-modal.component';
import { AwsSettingsModalComponent } from './components/aws-settings-modal/aws-settings-modal.component';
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
    AwsSettingsModalComponent
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App implements OnDestroy {
  roomStore = inject(RoomStoreService);
  private swUpdate = inject(SwUpdate, { optional: true });

  showAskModal = signal<boolean>(false);
  showCreateModal = signal<boolean>(false);
  showSettings = signal<boolean>(false);
  prefillRoomCode = signal<string>('');

  constructor() {
    // Lock background page scroll whenever any modal/form is open
    effect(() => {
      if (typeof document === 'undefined') return;
      const anyModalOpen = this.showAskModal() || this.showCreateModal() || this.showSettings();
      document.body.style.overflow = anyModalOpen ? 'hidden' : '';
    });

    if (this.swUpdate?.isEnabled) {
      this.swUpdate.versionUpdates.subscribe((event) => {
        if (event.type === 'VERSION_READY') {
          this.swUpdate?.activateUpdate().then(() => {
            if (typeof window !== 'undefined') {
              window.location.reload();
            }
          });
        }
      });
      this.swUpdate.checkForUpdate().catch(() => {});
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
