import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RoomStoreService, LiveReaction } from '../../services/room-store.service';
import { QnaStoreService } from '../../services/qna-store.service';
import { WebSocketService } from '../../services/websocket.service';
import { ToastService } from '../../services/toast.service';
import { isSoundMuted, setSoundMuted } from '../../utils/sound.util';
import { FilterBarComponent } from '../filter-bar/filter-bar.component';
import { QuestionCardComponent } from '../question-card/question-card.component';
import { PollWidgetComponent } from '../poll-widget/poll-widget.component';
import { CartoonAvatarComponent } from '../cartoon-avatar/cartoon-avatar.component';

@Component({
  selector: 'app-room-view',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    FilterBarComponent,
    QuestionCardComponent,
    PollWidgetComponent,
    CartoonAvatarComponent
  ],
  template: `
    @if (roomStore.activeRoom(); as room) {
      <div
        class="room-page"
        [class.animate-room-enter]="roomStore.roomTransitionState() === 'idle'"
        [class.animate-room-exit]="roomStore.roomTransitionState() === 'exiting'"
        [class.animate-room-close]="roomStore.roomTransitionState() === 'closing'">

        <!-- Clean Single Room Header Card (No duplicate topbar or duplicate CTAs) -->
        <section class="room-card-header">
          <div class="header-top-row">
            <div class="status-meta">
              <span class="status-pill" [class.open]="room.isQaOpen" [class.paused]="!room.isQaOpen">
                <span class="dot"></span>
                {{ room.isQaOpen ? 'Open' : 'Paused' }}
              </span>
              <span class="host-meta">Hosted by {{ room.host }} • {{ room.activeCount || 1 }} live</span>
            </div>

            <div class="header-controls">
              <button
                type="button"
                class="sound-btn"
                (click)="toggleSound()"
                [title]="soundMuted() ? 'Unmute room sounds' : 'Mute room sounds'"
                [attr.aria-label]="soundMuted() ? 'Unmute room sounds' : 'Mute room sounds'">
                @if (soundMuted()) {
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                    <line x1="23" y1="9" x2="17" y2="15"></line>
                    <line x1="17" y1="9" x2="23" y2="15"></line>
                  </svg>
                } @else {
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                  </svg>
                }
              </button>

              <div class="role-switch" role="group" aria-label="Room mode">
                <button
                  type="button"
                  class="role-pill"
                  [class.active]="!roomStore.isCreatorMode()"
                  (click)="selectAttendeeMode()">
                  Attendee
                </button>
                <button
                  type="button"
                  class="role-pill"
                  [class.active]="roomStore.isCreatorMode()"
                  (click)="selectCreatorMode(room.code)">
                  Host
                </button>
              </div>
            </div>
          </div>

          <h1 class="room-title">{{ room.name }}</h1>
          @if (room.description) {
            <p class="room-description">{{ room.description }}</p>
          }

          <!-- Kahoot-Style Dynamic Lobby Stage (Big avatars when few, scales down with crowd + live join callouts) -->
          @if (room.participants?.length || roomStore.recentJoinAlerts().length) {
            <div class="crowd-stage" [attr.data-tier]="crowdTier(room.activeCount || room.participants?.length || 1)">
              @if (room.participants?.length) {
                <div class="avatar-stage" title="Participants currently in room">
                  @for (person of visibleParticipants(room); track person.id; let i = $index) {
                    @let isFresh = roomStore.freshlyJoinedIds().has(person.id);
                    <div class="player-tile" [class.just-joined]="isFresh">
                      <span
                        class="presence-avatar"
                        [style.animation-delay.ms]="i * 40"
                        [title]="person.name">
                        <app-cartoon-avatar
                          [seed]="person.colorSeed"
                          [name]="person.name">
                        </app-cartoon-avatar>
                      </span>
                      @if (showAvatarNames(room)) {
                        <span class="player-name">{{ person.name }}</span>
                      }
                    </div>
                  }
                  @if ((room.activeCount || 0) > maxVisibleAvatars(room)) {
                    <span class="presence-more">+{{ (room.activeCount || 0) - maxVisibleAvatars(room) }}</span>
                  }
                </div>
              }

              @if (roomStore.recentJoinAlerts().length) {
                <div class="join-callouts" aria-live="polite">
                  @for (alert of roomStore.recentJoinAlerts(); track alert.id) {
                    <div class="join-callout-pill">
                      <span class="callout-dot">
                        <app-cartoon-avatar
                          [seed]="alert.participant.colorSeed"
                          [name]="alert.participant.name">
                        </app-cartoon-avatar>
                      </span>
                      <span class="callout-text">
                        <strong>{{ alert.participant.name }}</strong> {{ alert.phrase }}
                      </span>
                    </div>
                  }
                </div>
              }
            </div>
          }

          <div class="room-bottom-row">
            <div class="presence-and-reactions">
              <div class="reaction-bar">
                <button type="button" class="rx-pill" (click)="react('clap')" title="Agree">Agree</button>
                <button type="button" class="rx-pill" (click)="react('insight')" title="Insightful">Insight</button>
                <button type="button" class="rx-pill" (click)="react('spark')" title="Spark">Spark</button>
              </div>

              @if (roomStore.recentReactions().length) {
                <div class="reaction-feed" aria-live="polite">
                  @for (rx of roomStore.recentReactions(); track rx.id) {
                    <span class="rx-toast-chip">
                      {{ rx.author }} · {{ reactionLabel(rx.reaction) }}
                    </span>
                  }
                </div>
              }
            </div>

            @if (room.isQaOpen) {
              <button type="button" class="btn-ask-primary" (click)="openAskModal.emit()">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                <span>Ask Question</span>
              </button>
            }
          </div>
        </section>

        <!-- Host Passcode Prompt (only shown when non-host switches to Host mode) -->
        @if (showHostPrompt() && !roomStore.isCreatorMode()) {
          <form (ngSubmit)="unlockHostMode(room.code)" class="host-unlock-bar">
            <span class="unlock-label">Enter Host Passcode to unlock controls:</span>
            <div class="unlock-inputs">
              <input
                type="text"
                [(ngModel)]="hostKeyInput"
                name="hostKeyInput"
                placeholder="Host passcode..."
                class="field-input"
                required />
              <button type="submit" class="btn-primary-sm" [disabled]="!hostKeyInput.trim()">
                Unlock
              </button>
              <button type="button" class="btn-ghost-sm" (click)="showHostPrompt.set(false)">
                Cancel
              </button>
            </div>
          </form>
        }

        <!-- Clean Light Host Controls Strip (No heavy black block or yellow) -->
        @if (roomStore.isCreatorMode()) {
          <div class="host-strip">
            <div class="host-strip-meta">
              <span class="host-tag">Host</span>
              <span class="host-stats">{{ qnaStore.unansweredCount() }} open / {{ qnaStore.totalQuestions() }}</span>
              @if (roomStore.getHostKey(room.code); as hostKey) {
                <button type="button" class="key-pill" (click)="copyHostKey(hostKey)" title="Copy Host Key">
                  Key: {{ hostKey }}
                </button>
              }
            </div>

            <div class="host-strip-actions">
              <button type="button" class="btn-outline-sm" (click)="showPollComposer.set(!showPollComposer())">
                {{ showPollComposer() ? 'Close Poll' : '+ Poll' }}
              </button>
              <button type="button" class="btn-outline-sm" (click)="roomStore.toggleQa(room.code)">
                {{ room.isQaOpen ? 'Pause Q&A' : 'Open Q&A' }}
              </button>

              @if (!confirmEndRoom()) {
                <button type="button" class="btn-end-sm" (click)="confirmEndRoom.set(true)">
                  End Room
                </button>
              } @else {
                <button type="button" class="btn-end-confirm" (click)="confirmAndEndRoom(room.code)">
                  Confirm End
                </button>
                <button type="button" class="btn-ghost-sm" (click)="confirmEndRoom.set(false)">
                  Cancel
                </button>
              }
            </div>
          </div>

          @if (showPollComposer()) {
            <form (ngSubmit)="submitPoll()" class="poll-composer-card">
              <div class="poll-composer-header">
                <h3 class="poll-composer-title">Launch Poll</h3>
                <span class="poll-composer-hint">Replaces current poll</span>
              </div>
              <input
                type="text"
                [(ngModel)]="pollQuestion"
                name="pollQuestion"
                placeholder="Ask the room a question..."
                class="field-input"
                required />
              <div class="poll-options-inputs">
                @for (opt of pollOptions; track $index) {
                  <input
                    type="text"
                    [(ngModel)]="pollOptions[$index]"
                    [name]="'pollOpt' + $index"
                    [placeholder]="'Option ' + ($index + 1) + ($index >= 2 ? ' (optional)' : '')"
                    class="field-input" />
                }
              </div>
              <div class="poll-composer-actions">
                <button type="button" class="btn-ghost-sm" (click)="showPollComposer.set(false)">Cancel</button>
                <button type="submit" class="btn-primary-sm" [disabled]="!canLaunchPoll()">Launch</button>
              </div>
            </form>
          }
        }

        <!-- Status Notice (Offline or Paused) -->
        @if (!wsService.isConnected()) {
          <div class="notice-banner" role="status">
            <strong>Reconnecting...</strong> Questions you post stay queued locally and sync automatically.
          </div>
        } @else if (!room.isQaOpen) {
          <div class="notice-banner">
            <strong>Q&A is paused.</strong> You can still upvote existing questions.
          </div>
        }

        <!-- Active Poll -->
        @if (qnaStore.activeRoomPoll()) {
          <app-poll-widget></app-poll-widget>
        }

        <!-- Search & Filters -->
        <app-filter-bar></app-filter-bar>

        <!-- Questions Stream -->
        @if (qnaStore.isLoadingQuestions()) {
          <div class="loading-wrap">
            <div class="question-skeleton"></div>
            <div class="question-skeleton"></div>
          </div>
        } @else {
          <section class="questions-stream">
            @for (q of qnaStore.filteredQuestions(); track q.id) {
              <app-question-card [question]="q"></app-question-card>
            } @empty {
              <div class="empty-room-state">
                <p class="empty-title">No questions yet</p>
                <p class="empty-sub">
                  {{ room.isQaOpen ? 'Select Ask Question above to start the discussion.' : 'No questions have been submitted.' }}
                </p>
              </div>
            }
          </section>
        }
      </div>
    }
  `,
  styles: [`
    :host {
      display: block;
      width: 100%;
      flex: 1 0 auto;
    }

    .room-page {
      max-width: 960px;
      margin: 0 auto;
      padding: 24px 20px 56px 20px;
    }

    .room-card-header {
      background-color: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-xl);
      padding: 22px 24px;
      margin-bottom: 18px;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .header-top-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .status-meta {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      font-weight: 600;
      padding: 3px 10px;
      border-radius: var(--radius-full);

      .dot {
        width: 6px;
        height: 6px;
        border-radius: 50%;
      }

      &.open {
        background-color: var(--accent-blue-soft);
        color: var(--accent-blue-hover);
        .dot { background-color: var(--accent-blue); }
      }

      &.paused {
        background-color: var(--bg-subtle);
        color: var(--text-muted);
        .dot { background-color: var(--text-faint); }
      }
    }

    .host-meta {
      font-size: 13px;
      color: var(--text-muted);
    }

    .header-controls {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .sound-btn {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
      color: var(--text-muted);
      transition: background-color 0.14s ease, color 0.14s ease, transform 0.16s var(--ease-spring);

      &:hover {
        background-color: var(--bg-subtle);
        color: var(--text-main);
      }

      &:active {
        transform: scale(0.9);
      }
    }

    .role-switch {
      display: inline-flex;
      align-items: center;
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-full);
      padding: 2px;
    }

    .role-pill {
      font-size: 12px;
      font-weight: 500;
      color: var(--text-muted);
      padding: 4px 11px;
      border-radius: var(--radius-full);
      transition: background-color 0.15s ease, color 0.15s ease;

      &.active {
        background-color: var(--accent-black);
        color: var(--text-white);
        font-weight: 600;
      }
    }

    .room-title {
      font-size: clamp(22px, 3.2vw, 28px);
      font-weight: 800;
      letter-spacing: -0.025em;
      color: var(--text-main);
      line-height: 1.2;
    }

    .room-description {
      font-size: 14px;
      color: var(--text-muted);
      line-height: 1.5;
    }

    .room-bottom-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 14px;
      margin-top: 6px;
      padding-top: 14px;
      border-top: 1px solid var(--border-subtle);
      flex-wrap: wrap;
    }

    .presence-and-reactions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    /* Dynamic Kahoot-style Crowd Stage */
    .crowd-stage {
      --av-size: 58px;
      --av-font: 18px;
      --av-gap: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      margin-top: 6px;
      padding: 12px 14px;
      border-radius: var(--radius-lg);
      background: var(--bg-app);
      border: 1px solid var(--border-subtle);

      &[data-tier='small'] { --av-size: 44px; --av-font: 14px; --av-gap: 12px; }
      &[data-tier='medium'] { --av-size: 34px; --av-font: 11px; --av-gap: 8px; }
      &[data-tier='crowd'] {
        --av-size: 28px;
        --av-font: 10px;
        --av-gap: 0px;
        .player-tile + .player-tile, .presence-more { margin-left: -7px; }
      }
    }

    .avatar-stage {
      display: flex;
      align-items: flex-start;
      flex-wrap: wrap;
      gap: var(--av-gap);
    }

    .player-tile {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5px;
      min-width: 0;
    }

    .presence-avatar, .presence-more {
      width: var(--av-size);
      height: var(--av-size);
      font-size: var(--av-font);
      border-radius: 50%;
      border: 2px solid var(--bg-surface);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      animation: avatarPopIn 0.34s var(--ease-spring) both;
      box-shadow: 0 3px 10px rgba(9, 9, 11, 0.12);
      transition: width 0.25s var(--ease-spring), height 0.25s var(--ease-spring), font-size 0.2s ease;
    }

    .player-tile.just-joined .presence-avatar {
      animation: kahootPlayerDrop 0.48s var(--ease-spring) both, kahootJoinRing 1.1s ease-out 0.12s 1;
    }

    .player-name {
      font-size: 11px;
      font-weight: 600;
      color: var(--text-main);
      max-width: 78px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      text-align: center;
    }

    .presence-more {
      background: var(--bg-subtle);
      color: var(--text-main);
    }

    .join-callouts {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 7px;
    }

    .join-callout-pill {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 4px 11px 4px 5px;
      border-radius: var(--radius-full);
      background-color: var(--bg-surface);
      border: 1px solid var(--accent-blue-border);
      box-shadow: var(--shadow-sm);
      animation: kahootSpotlightIn 0.3s var(--ease-spring) both;
    }

    .callout-dot {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 8.5px;
      font-weight: 800;
      flex-shrink: 0;
    }

    .callout-text {
      font-size: 12px;
      color: var(--text-muted);

      strong {
        color: var(--text-main);
        font-weight: 700;
      }
    }

    .reaction-bar {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .rx-pill {
      padding: 5px 10px;
      border-radius: var(--radius-full);
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
      transition: transform 0.16s var(--ease-spring), background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease;

      &:hover {
        color: var(--accent-blue-hover);
        background-color: var(--accent-blue-soft);
        border-color: var(--accent-blue-border);
        transform: translateY(-2px);
      }

      &:active {
        transform: scale(0.9);
      }
    }

    .reaction-feed {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .rx-toast-chip {
      font-size: 11px;
      font-weight: 600;
      color: var(--accent-blue-hover);
      background-color: var(--accent-blue-soft);
      border: 1px solid var(--accent-blue-border);
      padding: 3px 9px;
      border-radius: var(--radius-full);
      animation: avatarPopIn 0.28s var(--ease-spring) both;
    }

    .btn-ask-primary {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 10px 18px;
      border-radius: var(--radius-full);
      background-color: var(--accent-blue);
      color: var(--text-white);
      font-size: 13px;
      font-weight: 600;
      white-space: nowrap;
      transition: background-color 0.15s ease, transform 0.16s var(--ease-spring);

      &:hover {
        background-color: var(--accent-blue-hover);
        transform: translateY(-1px);
      }

      &:active {
        transform: scale(0.95);
      }
    }

    .host-unlock-bar,
    .host-strip {
      background-color: var(--bg-surface);
      border: 1px solid var(--accent-blue-border);
      border-radius: var(--radius-lg);
      padding: 12px 16px;
      margin-bottom: 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .host-strip {
      background-color: #F8FAFC;
    }

    .host-strip-meta,
    .host-strip-actions,
    .unlock-inputs {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .unlock-label {
      font-size: 13px;
      font-weight: 500;
      color: var(--text-main);
    }

    .host-tag {
      font-size: 11px;
      font-weight: 700;
      color: var(--accent-blue-hover);
      background-color: var(--accent-blue-soft);
      border: 1px solid var(--accent-blue-border);
      padding: 2px 8px;
      border-radius: var(--radius-full);
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .host-stats {
      font-size: 13px;
      color: var(--text-muted);
    }

    .key-pill {
      font-size: 11px;
      font-weight: 600;
      color: var(--text-main);
      background-color: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      padding: 3px 10px;
      border-radius: var(--radius-full);

      &:hover {
        border-color: var(--accent-blue);
        color: var(--accent-blue-hover);
      }
    }

    .field-input {
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 7px 12px;
      font-size: 13px;
      color: var(--text-main);

      &:focus {
        border-color: var(--border-focus);
      }
    }

    .btn-primary-sm, .btn-outline-sm, .btn-end-sm, .btn-end-confirm {
      padding: 6px 13px;
      border-radius: var(--radius-full);
      font-size: 12px;
      font-weight: 600;
    }

    .btn-primary-sm {
      background: var(--accent-blue);
      color: var(--text-white);
      &:hover:not([disabled]) { background: var(--accent-blue-hover); }
      &[disabled] { opacity: 0.45; cursor: not-allowed; }
    }

    .btn-outline-sm {
      background: var(--bg-surface);
      color: var(--text-main);
      border: 1px solid var(--border-subtle);
      &:hover { background: var(--bg-subtle); }
    }

    .btn-end-sm {
      color: var(--text-main);
      border: 1px solid #D4D4D8;
      background: var(--bg-subtle);
      &:hover { background: #E4E4E7; }
    }

    .btn-end-confirm {
      background: var(--accent-black);
      color: var(--text-white);

      &:hover {
        background-color: var(--accent-black-hover);
      }
    }

    .btn-ghost-sm {
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 500;
      color: var(--text-muted);
    }

    .poll-composer-card {
      background-color: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-xl);
      padding: 18px;
      margin-bottom: 18px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .poll-composer-header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
    }

    .poll-composer-title {
      font-size: 15px;
      font-weight: 700;
      color: var(--text-main);
    }

    .poll-composer-hint {
      font-size: 12px;
      color: var(--text-muted);
    }

    .poll-options-inputs {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
    }

    .poll-composer-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }

    .notice-banner {
      background-color: var(--bg-subtle);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 12px 16px;
      margin-bottom: 18px;
      font-size: 13px;
      color: var(--text-muted);
    }

    .loading-wrap {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .question-skeleton {
      height: 88px;
      background: linear-gradient(90deg, #F4F4F5 25%, #E4E4E7 50%, #F4F4F5 75%);
      background-size: 200% 100%;
      animation: skeletonPulse 1.4s infinite;
      border-radius: var(--radius-lg);
    }

    @keyframes skeletonPulse {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    .empty-room-state {
      background-color: var(--bg-surface);
      border: 1px dashed var(--border-subtle);
      border-radius: var(--radius-xl);
      padding: 40px 24px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
    }

    .empty-title {
      font-size: 15px;
      font-weight: 700;
      color: var(--text-main);
    }

    .empty-sub {
      font-size: 13px;
      color: var(--text-muted);
    }

    @media (max-width: 900px) {
      .room-page {
        padding: 20px 16px 48px 16px;
      }
    }

    @media (max-width: 640px) {
      .room-page {
        padding: 14px 12px 44px 12px;
      }
      .room-card-header {
        padding: 16px;
      }
      .crowd-stage[data-tier='solo'] {
        --av-size: 48px;
        --av-gap: 12px;
      }
      .room-bottom-row {
        flex-direction: column;
        align-items: stretch;
      }
      .btn-ask-primary {
        width: 100%;
        justify-content: center;
      }
      .host-strip {
        flex-direction: column;
        align-items: stretch;
      }
      .host-strip-actions {
        width: 100%;
      }
      .unlock-inputs {
        width: 100%;
      }
      .unlock-inputs .field-input {
        flex: 1;
        min-width: 0;
      }
      .poll-options-inputs {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class RoomViewComponent {
  roomStore = inject(RoomStoreService);
  qnaStore = inject(QnaStoreService);
  wsService = inject(WebSocketService);
  private toastService = inject(ToastService);

  @Output() openAskModal = new EventEmitter<void>();

  showHostPrompt = signal(false);
  showPollComposer = signal(false);
  confirmEndRoom = signal(false);
  soundMuted = signal(isSoundMuted());

  hostKeyInput = '';
  pollQuestion = '';
  pollOptions: string[] = ['', '', '', ''];

  toggleSound() {
    const next = !this.soundMuted();
    this.soundMuted.set(next);
    setSoundMuted(next);
  }

  selectAttendeeMode() {
    this.roomStore.isCreatorMode.set(false);
    this.showHostPrompt.set(false);
    this.showPollComposer.set(false);
    this.confirmEndRoom.set(false);
  }

  confirmAndEndRoom(roomCode: string) {
    this.confirmEndRoom.set(false);
    this.showPollComposer.set(false);
    this.roomStore.endRoom(roomCode);
  }

  selectCreatorMode(roomCode: string) {
    if (this.roomStore.hasHostKey(roomCode)) {
      this.roomStore.isCreatorMode.set(true);
      this.showHostPrompt.set(false);
    } else {
      this.showHostPrompt.set(!this.showHostPrompt());
    }
  }

  unlockHostMode(roomCode: string) {
    if (!this.hostKeyInput.trim()) return;
    this.roomStore.verifyHost(roomCode, this.hostKeyInput);
    this.hostKeyInput = '';
    this.showHostPrompt.set(false);
  }

  copyHostKey(hostKey: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(hostKey).then(() => {
        this.toastService.info(`Copied Host Key ${hostKey} to clipboard.`);
      }).catch(() => {});
    }
  }

  canLaunchPoll(): boolean {
    const validOpts = this.pollOptions.map(o => o.trim()).filter(Boolean);
    return Boolean(this.pollQuestion.trim() && validOpts.length >= 2);
  }

  submitPoll() {
    if (!this.canLaunchPoll()) return;
    this.qnaStore.createPoll(this.pollQuestion, this.pollOptions);
    this.pollQuestion = '';
    this.pollOptions = ['', '', '', ''];
    this.showPollComposer.set(false);
  }

  crowdTier(count: number): 'solo' | 'small' | 'medium' | 'crowd' {
    if (count <= 3) return 'solo';
    if (count <= 8) return 'small';
    if (count <= 16) return 'medium';
    return 'crowd';
  }

  maxVisibleAvatars(room: { activeCount?: number; participants?: unknown[] }): number {
    const count = room.activeCount || room.participants?.length || 1;
    return count <= 16 ? 12 : 10;
  }

  visibleParticipants<T>(room: { activeCount?: number; participants?: T[] }): T[] {
    return (room.participants || []).slice(0, this.maxVisibleAvatars(room));
  }

  showAvatarNames(room: { activeCount?: number; participants?: unknown[] }): boolean {
    const tier = this.crowdTier(room.activeCount || room.participants?.length || 1);
    return tier === 'solo' || tier === 'small';
  }

  react(reaction: LiveReaction['reaction']) {
    this.roomStore.sendReaction(reaction);
  }

  reactionLabel(reaction: LiveReaction['reaction']): string {
    switch (reaction) {
      case 'clap': return 'Agreed';
      case 'insight': return 'Insightful';
      case 'spark': return 'Spark';
    }
  }
}
