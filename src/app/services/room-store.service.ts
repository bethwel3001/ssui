import { Injectable, signal, computed, inject } from '@angular/core';
import { Room, RoomParticipant } from '../models/room.model';
import { WebSocketService } from './websocket.service';
import { ToastService } from './toast.service';
import { getOrCreateSessionParticipant } from '../utils/avatar.util';
import { playRoomEntrySound, playPopSound } from '../utils/sound.util';

export interface LiveReaction {
  id: string;
  reaction: 'clap' | 'insight' | 'spark';
  author: string;
}

export interface NotFoundState {
  kind: 'room' | 'page';
  target: string;
}

@Injectable({
  providedIn: 'root'
})
export class RoomStoreService {
  private wsService = inject(WebSocketService);
  private toastService = inject(ToastService);

  // Real backend rooms (Zero hardcoded fake data)
  readonly rooms = signal<Room[]>([]);
  readonly activeRoom = signal<Room | null>(null);
  readonly isCreatorMode = signal<boolean>(false);
  readonly isLoadingRooms = signal<boolean>(false);
  readonly roomError = signal<string | null>(null);
  readonly notFoundState = signal<NotFoundState | null>(null);
  readonly recentReactions = signal<LiveReaction[]>([]);
  readonly selectedCategory = signal<'All' | 'Tech' | 'Product' | 'Community'>('All');
  readonly openRoomsCount = computed(() => this.rooms().filter(r => r.isQaOpen).length);

  private readonly HOST_KEYS_STORAGE = 'ssui_host_keys';
  private readonly ACTIVE_ROOM_KEY = 'ssui_active_room';
  readonly hostKeys = signal<Record<string, string>>(this.loadHostKeys());
  readonly participant = getOrCreateSessionParticipant();
  private pendingCreateCode: string | null = null;
  private pendingJoinCode: string | null = null;

  // Active view: 'home' | 'room' | 'not-found'
  readonly currentView = computed<'home' | 'room' | 'not-found'>(() => {
    if (this.notFoundState()) return 'not-found';
    return this.activeRoom() ? 'room' : 'home';
  });

  constructor() {
    this.wsService.messages$.subscribe(msg => this.handleMessage(msg));

    // When connection opens, fetch rooms from backend
    if (this.wsService.isConnected()) {
      this.fetchRooms();
    } else if (this.wsService.status() === 'connecting') {
      this.isLoadingRooms.set(true);
    }

    this.restoreInitialRouteOrRoom();
  }

  private restoreInitialRouteOrRoom() {
    if (typeof window === 'undefined') return;
    const { pathname, search } = window.location;

    if (pathname.startsWith('/room/')) {
      const slug = decodeURIComponent(pathname.slice('/room/'.length)).trim();
      if (slug) {
        this.joinRoom(slug);
        return;
      }
      this.notFoundState.set({ kind: 'page', target: pathname });
      return;
    }

    if (pathname !== '/' && pathname !== '/index.html') {
      this.notFoundState.set({ kind: 'page', target: pathname });
      return;
    }

    const urlRoom = new URLSearchParams(search).get('room');
    let savedRoom: string | null = null;
    try {
      savedRoom = sessionStorage.getItem(this.ACTIVE_ROOM_KEY);
    } catch {
      savedRoom = null;
    }

    const targetRoom = urlRoom || savedRoom;
    if (targetRoom) {
      this.joinRoom(targetRoom);
    }
  }

  private persistActiveRoom(code: string | null) {
    if (typeof window === 'undefined') return;
    try {
      if (code) {
        sessionStorage.setItem(this.ACTIVE_ROOM_KEY, code);
      } else {
        sessionStorage.removeItem(this.ACTIVE_ROOM_KEY);
      }
    } catch {
      // Ignore storage restrictions
    }

    const nextUrl = code ? `/?room=${encodeURIComponent(code)}` : '/';
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.replaceState({}, '', nextUrl);
    }
  }

  private loadHostKeys(): Record<string, string> {
    if (typeof window === 'undefined') return {};
    try {
      // Per-tab sessionStorage prevents other tabs/attendees on the same browser from inheriting host keys
      const raw = sessionStorage.getItem(this.HOST_KEYS_STORAGE);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  private saveHostKey(roomCode: string, hostKey: string) {
    const cleanCode = roomCode.trim().toLowerCase();
    const updated = { ...this.hostKeys(), [cleanCode]: hostKey };
    this.hostKeys.set(updated);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(this.HOST_KEYS_STORAGE, JSON.stringify(updated));
    }
  }

  private removeHostKey(roomCode: string) {
    const cleanCode = roomCode.trim().toLowerCase();
    if (!this.hostKeys()[cleanCode]) return;
    const updated = { ...this.hostKeys() };
    delete updated[cleanCode];
    this.hostKeys.set(updated);
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(this.HOST_KEYS_STORAGE, JSON.stringify(updated));
    }
  }

  getHostKey(roomCode: string): string | null {
    const cleanCode = roomCode.trim().toLowerCase();
    return this.hostKeys()[cleanCode] ?? null;
  }

  hasHostKey(roomCode: string): boolean {
    return Boolean(this.getHostKey(roomCode));
  }

  verifyHost(roomCode: string, hostKey: string) {
    const cleanKey = hostKey.trim().toUpperCase();
    if (!cleanKey) return;
    this.wsService.send('verify_host', { roomCode, hostKey: cleanKey });
  }

  fetchRooms() {
    this.isLoadingRooms.set(true);
    this.roomError.set(null);

    const sent = this.wsService.send('list_rooms', {});
    if (!sent) {
      this.isLoadingRooms.set(false);
      this.roomError.set('No active connection to backend.');
    }
  }

  joinRoom(code: string): boolean {
    const clean = code.trim().toLowerCase().replace(/^#/, '');
    if (!clean) return false;

    this.notFoundState.set(null);
    const isHost = this.hasHostKey(clean);
    const hostKey = this.getHostKey(clean);

    // Check if room exists in current state or request from backend
    const existing = this.rooms().find(r => r.code.toLowerCase() === clean);
    if (existing) {
      this.pendingJoinCode = null;
      this.persistActiveRoom(existing.code);
      this.activeRoom.set({
        ...existing,
        participants: existing.participants?.length ? existing.participants : [this.participant]
      });
      this.isCreatorMode.set(isHost);
      playRoomEntrySound();
      if (this.wsService.isConnected()) {
        this.wsService.send('sync_state', {
          roomCode: existing.code,
          participant: this.participant,
          hostKey
        });
      }
      return true;
    }

    // Request room state from backend before switching views (avoids flashing missing rooms)
    this.pendingJoinCode = clean;

    if (this.wsService.isConnected()) {
      this.wsService.send('sync_state', {
        roomCode: clean,
        participant: this.participant,
        hostKey
      });
    } else if (this.wsService.status() === 'disconnected') {
      this.toastService.error(`Unable to connect right now. Trying to reach #${clean}...`, 3000);
    }
    return true;
  }

  createRoom(
    name: string,
    customCode: string,
    host: string,
    description: string,
    category: Room['category'] = 'General',
    customHostKey = ''
  ) {
    const cleanCode = (customCode.trim() || name.trim())
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'room-' + Math.floor(Math.random() * 899 + 100);

    const hostAlias = host.trim() || 'Host';
    const creatorParticipant: RoomParticipant = {
      ...this.participant,
      name: hostAlias
    };

    const newRoom: Room = {
      code: cleanCode,
      name: name.trim(),
      description: description.trim() || 'Live Q&A space',
      host: hostAlias,
      isQaOpen: true,
      activeCount: 1,
      createdAt: Date.now(),
      category,
      participants: [creatorParticipant]
    };

    const payload: Record<string, any> = {
      ...newRoom,
      participant: creatorParticipant
    };
    const trimmedHostKey = customHostKey.trim().toUpperCase();
    if (trimmedHostKey) {
      payload['hostKey'] = trimmedHostKey;
    }

    const sent = this.wsService.send('create_room', payload);
    if (sent) {
      this.notFoundState.set(null);
      this.pendingCreateCode = newRoom.code;
      this.persistActiveRoom(newRoom.code);
      this.rooms.update(prev => [newRoom, ...prev.filter(r => r.code !== newRoom.code)]);
      this.activeRoom.set(newRoom);
      this.isCreatorMode.set(true);
      playRoomEntrySound();
    }
  }

  endRoom(roomCode: string) {
    const cleanCode = roomCode.trim().toLowerCase();
    const hostKey = this.getHostKey(cleanCode);
    this.wsService.send('end_room', { roomCode: cleanCode, hostKey });
  }

  sendReaction(reaction: LiveReaction['reaction']) {
    const room = this.activeRoom();
    if (!room) return;

    const item: LiveReaction = {
      id: `rx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      reaction,
      author: this.participant.name
    };
    this.pushReaction(item);
    playPopSound();
    this.wsService.send('room_reaction', {
      id: item.id,
      roomCode: room.code,
      reaction
    });
  }

  private pushReaction(item: LiveReaction) {
    this.recentReactions.update(list => [...list.slice(-7), item]);
    setTimeout(() => {
      this.recentReactions.update(list => list.filter(r => r.id !== item.id));
    }, 2400);
  }

  toggleQa(roomCode: string) {
    const room = this.activeRoom();
    if (!room) return;

    const hostKey = this.getHostKey(roomCode);
    const nextState = !room.isQaOpen;
    const sent = this.wsService.send('toggle_qa', { roomCode, isOpen: nextState, hostKey });

    if (sent) {
      this.rooms.update(list =>
        list.map(r => r.code === roomCode ? { ...r, isQaOpen: nextState } : r)
      );
      this.activeRoom.update(r => r ? { ...r, isQaOpen: nextState } : null);
      this.toastService.info(`Q&A is now ${nextState ? 'open for questions' : 'paused by host'}.`);
    }
  }

  leaveRoom() {
    const current = this.activeRoom();
    if (current) {
      if (this.wsService.isConnected()) {
        this.wsService.send('leave_room', { roomCode: current.code });
      }
      // Clear per-tab host key on explicit exit so rejoining defaults to Attendee unless Host Passcode is re-entered
      this.removeHostKey(current.code);
    }
    this.pendingJoinCode = null;
    this.notFoundState.set(null);
    this.activeRoom.set(null);
    this.isCreatorMode.set(false);
    this.persistActiveRoom(null);
    if (this.wsService.isConnected()) {
      this.fetchRooms();
    }
  }

  dismissNotFound() {
    this.pendingJoinCode = null;
    this.notFoundState.set(null);
    this.activeRoom.set(null);
    this.isCreatorMode.set(false);
    this.persistActiveRoom(null);
    if (this.wsService.isConnected()) {
      this.fetchRooms();
    }
  }

  private handleMessage(msg: any) {
    switch (msg.action) {
      case 'list_rooms': {
        this.isLoadingRooms.set(false);
        if (Array.isArray(msg.payload?.rooms)) {
          this.rooms.set(msg.payload.rooms);
          this.roomError.set(null);
        }
        // Re-sync active or pending room state automatically on connection or reconnect
        const targetCode = this.activeRoom()?.code || this.pendingJoinCode;
        if (targetCode && targetCode !== this.pendingCreateCode) {
          this.wsService.send('sync_state', {
            roomCode: targetCode,
            participant: this.participant,
            hostKey: this.getHostKey(targetCode)
          });
        }
        break;
      }
      case 'room_created': {
        const room = msg.payload?.room as Room | undefined;
        const hostKey = msg.payload?.hostKey as string | undefined;
        if (room && room.code) {
          this.pendingCreateCode = null;
          this.notFoundState.set(null);
          if (hostKey) {
            this.saveHostKey(room.code, hostKey);
          }
          this.persistActiveRoom(room.code);
          this.rooms.update(list => [room, ...list.filter(r => r.code !== room.code)]);
          if (this.activeRoom()?.code === room.code) {
            this.activeRoom.set(room);
            this.isCreatorMode.set(true);
          }
          this.toastService.success(
            hostKey
              ? `Room #${room.code} is live! Host Key: ${hostKey}`
              : `Room #${room.code} is live!`
          );
        }
        break;
      }
      case 'create_room': {
        const room = msg.payload as Room;
        if (room && room.code) {
          this.rooms.update(list => [room, ...list.filter(r => r.code !== room.code)]);
        }
        break;
      }
      case 'sync_state': {
        const room = msg.payload?.room as Room | undefined;
        const isHost = Boolean(msg.payload?.isHost);
        if (room && room.code) {
          this.notFoundState.set(null);
          this.rooms.update(list => {
            const exists = list.some(r => r.code === room.code);
            return exists ? list.map(r => r.code === room.code ? room : r) : [room, ...list];
          });
          const wasInRoom = this.activeRoom()?.code === room.code;
          if (wasInRoom || this.pendingJoinCode === room.code) {
            this.pendingJoinCode = null;
            this.persistActiveRoom(room.code);
            this.activeRoom.set(room);
            if (!wasInRoom) {
              playRoomEntrySound();
            }
            if (isHost) {
              this.isCreatorMode.set(true);
            } else if (this.hasHostKey(room.code)) {
              this.removeHostKey(room.code);
              this.isCreatorMode.set(false);
            }
          }
        }
        break;
      }
      case 'room_presence': {
        const { roomCode, activeCount, participants } = msg.payload || {};
        if (roomCode && typeof activeCount === 'number') {
          this.rooms.update(list =>
            list.map(r => r.code === roomCode ? { ...r, activeCount, participants } : r)
          );
          if (this.activeRoom()?.code === roomCode) {
            this.activeRoom.update(r => r ? { ...r, activeCount, participants } : null);
          }
        }
        break;
      }
      case 'room_reaction': {
        const { id, roomCode, reaction, author } = msg.payload || {};
        if (roomCode && reaction && this.activeRoom()?.code === roomCode) {
          this.pushReaction({
            id: id || `rx-${Date.now()}`,
            reaction,
            author: author || 'Guest'
          });
        }
        break;
      }
      case 'host_verified': {
        const { roomCode, hostKey, verified } = msg.payload || {};
        if (verified && roomCode && hostKey) {
          this.saveHostKey(roomCode, hostKey);
          if (this.activeRoom()?.code === roomCode) {
            this.isCreatorMode.set(true);
          }
          this.toastService.success('Host controls unlocked.');
        }
        break;
      }
      case 'toggle_qa': {
        const { roomCode, isOpen } = msg.payload || {};
        if (roomCode) {
          this.rooms.update(list =>
            list.map(r => r.code === roomCode ? { ...r, isQaOpen: isOpen } : r)
          );
          if (this.activeRoom()?.code === roomCode) {
            this.activeRoom.update(r => r ? { ...r, isQaOpen: isOpen } : null);
            this.toastService.info(`Host ${isOpen ? 'opened' : 'paused'} Q&A submissions.`);
          }
        }
        break;
      }
      case 'room_ended': {
        const { roomCode } = msg.payload || {};
        if (roomCode) {
          this.removeHostKey(roomCode);
          this.rooms.update(list => list.filter(r => r.code !== roomCode));
          if (this.activeRoom()?.code === roomCode) {
            this.activeRoom.set(null);
            this.isCreatorMode.set(false);
            this.persistActiveRoom(null);
            this.toastService.info(`Room #${roomCode} has ended. The room code is now free for reuse.`);
          }
        }
        break;
      }
      case 'error': {
        this.isLoadingRooms.set(false);
        if (this.pendingCreateCode && this.activeRoom()?.code === this.pendingCreateCode) {
          const failedCode = this.pendingCreateCode;
          this.pendingCreateCode = null;
          this.rooms.update(list => list.filter(r => r.code !== failedCode));
          this.activeRoom.set(null);
          this.isCreatorMode.set(false);
          this.persistActiveRoom(null);
        }
        if (msg.payload?.code === 'ROOM_NOT_FOUND') {
          const missingCode = msg.payload?.roomCode || this.activeRoom()?.code || this.pendingJoinCode || '';
          this.pendingJoinCode = null;
          this.activeRoom.set(null);
          this.isCreatorMode.set(false);
          this.notFoundState.set(null);
          this.persistActiveRoom(null);
          this.toastService.error(
            missingCode
              ? `Room #${missingCode} couldn't be found.`
              : 'Room could not be found.',
            3000
          );
          return;
        }
        const errMessage = msg.payload?.message || 'Something went wrong while communicating with the server.';
        this.roomError.set(errMessage);
        this.toastService.error(errMessage);
        break;
      }
      case 'success': {
        const successMsg = msg.payload?.message || 'Operation succeeded.';
        this.toastService.success(successMsg);
        break;
      }
    }
  }
}
