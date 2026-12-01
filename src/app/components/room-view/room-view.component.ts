import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RoomStoreService, LiveReaction } from '../../services/room-store.service';
import { QnaStoreService } from '../../services/qna-store.service';
import { WebSocketService } from '../../services/websocket.service';
import { ToastService } from '../../services/toast.service';
import { getAvatarStyle, getAvatarInitials } from '../../utils/avatar.util';
import { isSoundMuted, setSoundMuted } from '../../utils/sound.util';
import { FilterBarComponent } from '../filter-bar/filter-bar.component';
import { QuestionCardComponent } from '../question-card/question-card.component';
import { PollWidgetComponent } from '../poll-widget/poll-widget.component';

@Component({
  selector: 'app-room-view',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    FilterBarComponent,
    QuestionCardComponent,
    PollWidgetComponent
  ],
  template: `
    @if (roomStore.activeRoom(); as room) {
      <div class="room-page animate-room-enter">
        <!-- Room Top Bar Navigation -->
        <div class="room-topbar">
          <div class="topbar-left">
            <button type="button" class="back-link" (click)="roomStore.leaveRoom()">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="19" y1="12" x2="5" y2="12"></line>
                <polyline points="12 19 5 12 12 5"></polyline>
              </svg>
              <span>All Rooms</span>
            </button>
            <span class="sep">•</span>
            <button
              type="button"
              class="room-code-btn"
              (click)="copyInviteLink(room.code)"
              title="Copy direct room invite link">
              <span>#{{ room.code }}</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
              </svg>
            </button>
          </div>

          <!-- Role Toggle + Sound Toggle -->
          <div class="topbar-right">
            <button
              type="button"
              class="sound-toggle-btn"
              (click)="toggleSound()"
              [title]="soundMuted() ? 'Unmute room sound effects' : 'Mute room sound effects'"
              [attr.aria-label]="soundMuted() ? 'Unmute sound effects' : 'Mute sound effects'">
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

            <div class="role-switcher">
              <span class="role-label">Mode:</span>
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
                Creator
              </button>
            </div>
          </div>
        </div>

        <!-- Host Key Verification Prompt (only shown to non-hosts requesting Creator Mode) -->
        @if (showHostPrompt() && !roomStore.isCreatorMode()) {
          <form (ngSubmit)="unlockHostMode(room.code)" class="host-unlock-bar">
            <span class="unlock-label">Enter the room Host Passcode / Key to moderate:</span>
            <div class="unlock-inputs">
              <input
                type="text"
                [(ngModel)]="hostKeyInput"
                name="hostKeyInput"
                placeholder="Host passcode or key..."
                class="unlock-input"
                required />
              <button type="submit" class="btn-unlock" [disabled]="!hostKeyInput.trim()">
                Unlock
              </button>
              <button type="button" class="btn-unlock-cancel" (click)="showHostPrompt.set(false)">
                Cancel
              </button>
            </div>
          </form>
        }

        <!-- Room Header Card -->
        <div class="room-hero-card">
          <div class="room-hero-main">
            <div class="status-indicator-wrap">
              <span class="status-pill" [class.open]="room.isQaOpen" [class.paused]="!room.isQaOpen">
                <span class="dot"></span>
                {{ room.isQaOpen ? 'Q&A Open' : 'Q&A Paused' }}
              </span>
              <span class="host-meta">Hosted by {{ room.host }} • {{ room.activeCount || 1 }} live</span>
            </div>

            <h1 class="room-title">{{ room.name }}</h1>
            <p class="room-description">{{ room.description }}</p>

            <!-- Live Participant Avatar Stack & Quick Reactions -->
            <div class="room-live-bar">
              @if (room.participants?.length) {
                <div class="avatar-stack" title="Active participants in room">
                  @for (person of room.participants!.slice(0, 6); track person.id) {
                    @let pStyle = participantAvatar(person.colorSeed);
                    <span
                      class="presence-avatar"
                      [style.background-color]="pStyle.bg"
                      [style.color]="pStyle.text"
                      [style.border-color]="pStyle.border"
                      [title]="person.name">
                      {{ participantInitials(person.name) }}
                    </span>
                  }
                  @if ((room.activeCount || 0) > 6) {
                    <span class="presence-more">+{{ (room.activeCount || 0) - 6 }}</span>
                  }
                </div>
              }

              <div class="reaction-bar">
                <button type="button" class="rx-pill" (click)="react('clap')" title="Applaud">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path>
                  </svg>
                  <span>Agree</span>
                </button>
                <button type="button" class="rx-pill" (click)="react('insight')" title="Insightful">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M9 18h6"></path>
                    <path d="M10 22h4"></path>
                    <path d="M12 2a7 7 0 0 0-4 12.7c.7.5 1 1.3 1 2.3h6c0-1 .3-1.8 1-2.3A7 7 0 0 0 12 2z"></path>
                  </svg>
                  <span>Insight</span>
                </button>
                <button type="button" class="rx-pill" (click)="react('spark')" title="Highlight energy">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                  </svg>
                  <span>Spark</span>
                </button>
              </div>

              @if (roomStore.recentReactions().length) {
                <div class="reaction-feed" aria-live="polite">
                  @for (rx of roomStore.recentReactions(); track rx.id) {
                    <span class="rx-toast-chip">
                      {{ rx.author }} • {{ reactionLabel(rx.reaction) }}
                    </span>
                  }
                </div>
              }
            </div>
          </div>

          <!-- Ask CTA if Q&A is open -->
          <div class="room-hero-actions">
            @if (room.isQaOpen) {
              <button type="button" class="btn-ask-primary" (click)="openAskModal.emit()">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                <span>Ask Question</span>
              </button>
            }
          </div>
        </div>

        <!-- Host / Creator Controls Bar (Visible in Creator Mode) -->
        @if (roomStore.isCreatorMode()) {
          <div class="creator-control-strip">
            <div class="creator-left">
              <span class="creator-badge">Creator Mode</span>
              <span class="creator-summary">
                {{ qnaStore.unansweredCount() }} unanswered / {{ qnaStore.totalQuestions() }} total
              </span>
              @if (roomStore.getHostKey(room.code); as hostKey) {
                <button type="button" class="host-key-chip" (click)="copyHostKey(hostKey)" title="Copy Host Key for another device">
                  Host Key: {{ hostKey }}
                </button>
              }
            </div>

            <div class="creator-actions">
              <button
                type="button"
                class="btn-creator-poll"
                (click)="showPollComposer.set(!showPollComposer())">
                {{ showPollComposer() ? 'Close Poll Form' : '+ New Poll' }}
              </button>
              <button 
                type="button" 
                class="btn-toggle-qa"
                [class.btn-pause]="room.isQaOpen"
                [class.btn-open]="!room.isQaOpen"
                (click)="roomStore.toggleQa(room.code)">
                {{ room.isQaOpen ? 'Pause Q&A Submissions' : 'Open Q&A Submissions' }}
              </button>

              @if (!confirmEndRoom()) {
                <button
                  type="button"
                  class="btn-end-room"
                  (click)="confirmEndRoom.set(true)"
                  title="Close this room permanently and free up the room code">
                  End Room
                </button>
              } @else {
                <button
                  type="button"
                  class="btn-end-confirm"
                  (click)="confirmAndEndRoom(room.code)">
                  Confirm End?
                </button>
                <button
                  type="button"
                  class="btn-end-cancel"
                  (click)="confirmEndRoom.set(false)">
                  Cancel
                </button>
              }
            </div>
          </div>

          <!-- Inline Live Poll Composer -->
          @if (showPollComposer()) {
            <form (ngSubmit)="submitPoll()" class="poll-composer-card">
              <div class="poll-composer-header">
                <h3 class="poll-composer-title">Launch a Live Poll</h3>
                <span class="poll-composer-hint">Replaces any currently active poll in this room</span>
              </div>
              <input
                type="text"
                [(ngModel)]="pollQuestion"
                name="pollQuestion"
                placeholder="Ask the room a question..."
                class="poll-input"
                required />
              <div class="poll-options-inputs">
                @for (opt of pollOptions; track $index) {
                  <input
                    type="text"
                    [(ngModel)]="pollOptions[$index]"
                    [name]="'pollOpt' + $index"
                    [placeholder]="'Option ' + ($index + 1) + ($index >= 2 ? ' (optional)' : '')"
                    class="poll-input" />
                }
              </div>
              <div class="poll-composer-actions">
                <button type="button" class="btn-poll-cancel" (click)="showPollComposer.set(false)">
                  Cancel
                </button>
                <button type="submit" class="btn-poll-launch" [disabled]="!canLaunchPoll()">
                  Launch Poll
                </button>
              </div>
            </form>
          }
        }

        <!-- Connection / Offline Reassurance Banner -->
        @if (!wsService.isConnected()) {
          <div class="paused-banner offline-reassure" role="status">
            <div class="paused-text">
              <strong>Reconnecting to live sync...</strong> You can still browse or submit questions—anything you post will be saved locally and synced automatically.
            </div>
          </div>
        }

        <!-- Paused Warning Banner for Attendees -->
        @if (!room.isQaOpen) {
          <div class="paused-banner">
            <div class="paused-text">
              <strong>Q&A Submissions are paused.</strong> The host is currently reviewing questions. You can still upvote existing questions below.
            </div>
          </div>
        }

        <!-- Community Poll for this room if present -->
        @if (qnaStore.activeRoomPoll()) {
          <app-poll-widget></app-poll-widget>
        }

        <!-- Filter & Search Controls -->
        <app-filter-bar></app-filter-bar>

        <!-- Loading Skeletons when fetching from backend -->
        @if (qnaStore.isLoadingQuestions()) {
          <div class="loading-questions-wrap">
            <div class="question-skeleton"></div>
            <div class="question-skeleton"></div>
          </div>
        } @else {
          <!-- Question List -->
          <section class="questions-stream">
            @for (q of qnaStore.filteredQuestions(); track q.id) {
              <app-question-card [question]="q"></app-question-card>
            } @empty {
              <div class="empty-room-state">
                <p class="empty-title">No questions yet</p>
                <p class="empty-sub">
                  @if (room.isQaOpen) {
                    Be the first attendee to post a question in this room!
                  } @else {
                    No questions currently submitted in this room.
                  }
                </p>
                @if (room.isQaOpen) {
                  <button type="button" class="btn-ask-empty" (click)="openAskModal.emit()">
                    Ask First Question
                  </button>
                }
              </div>
            }
          </section>
        }
      </div>
    }
  `,
  styles: [`
    .room-page {
      max-width: 1080px;
      margin: 0 auto;
      padding: 32px 24px 64px 24px;
    }

    .room-topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 20px;
      flex-wrap: wrap;
      gap: 12px;
    }

    .topbar-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .back-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      font-weight: 500;
      color: var(--text-muted);
      cursor: pointer;

      &:hover {
        color: var(--text-main);
      }
    }

    .sep {
      color: var(--text-faint);
    }

    .room-code-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
      font-weight: 700;
      color: var(--text-main);
      padding: 4px 10px;
      border-radius: var(--radius-full);
      background-color: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      transition: transform 0.16s var(--ease-spring), border-color 0.15s ease;

      &:hover {
        border-color: #A1A1AA;
      }

      &:active {
        transform: scale(0.95);
      }
    }

    .topbar-right {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .sound-toggle-btn {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background-color: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      color: var(--text-muted);
      transition: background-color 0.14s ease, color 0.14s ease, transform 0.14s var(--ease-spring);

      &:hover {
        background-color: var(--bg-subtle);
        color: var(--text-main);
      }

      &:active {
        transform: scale(0.92);
      }
    }

    .role-switcher {
      display: flex;
      align-items: center;
      gap: 6px;
      background-color: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-full);
      padding: 3px 4px;
    }

    .role-label {
      font-size: 12px;
      color: var(--text-muted);
      margin-left: 8px;
    }

    .role-pill {
      font-size: 12px;
      font-weight: 500;
      color: var(--text-muted);
      padding: 4px 12px;
      border-radius: var(--radius-full);
      transition: all 0.15s ease;

      &.active {
        background-color: var(--accent-black);
        color: var(--text-white);
        font-weight: 600;
      }
    }

    /* Room Hero Card */
    .room-hero-card {
      background-color: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-xl);
      padding: 28px;
      margin-bottom: 24px;
      box-shadow: var(--shadow-sm);
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 20px;
      flex-wrap: wrap;
    }

    .room-hero-main {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .status-indicator-wrap {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 4px;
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
        background-color: #ECFDF5;
        color: #047857;
        .dot { background-color: #10B981; }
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

    .room-title {
      font-size: clamp(22px, 3.5vw, 28px);
      font-weight: 800;
      letter-spacing: -0.02em;
      color: var(--text-main);
    }

    .room-description {
      font-size: 14px;
      color: var(--text-muted);
      line-height: 1.5;
    }

    .room-live-bar {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-top: 8px;
      flex-wrap: wrap;
    }

    .avatar-stack {
      display: flex;
      align-items: center;
    }

    .presence-avatar, .presence-more {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      border: 2px solid var(--bg-surface);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      font-weight: 800;
      margin-left: -7px;
      animation: avatarPopIn 0.34s var(--ease-spring) both;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);

      &:first-child {
        margin-left: 0;
      }
    }

    .presence-more {
      background-color: var(--bg-subtle);
      color: var(--text-main);
    }

    .reaction-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .rx-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 5px 10px;
      border-radius: var(--radius-full);
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);
      background-color: var(--bg-app);
      border: 1px solid var(--border-subtle);
      transition: transform 0.18s var(--ease-spring), background-color 0.15s ease, color 0.15s ease;

      &:hover {
        color: var(--text-main);
        background-color: var(--bg-subtle);
        transform: translateY(-1px);
      }

      &:active {
        transform: scale(0.92);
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
      color: var(--text-main);
      background-color: #FEF3C7;
      border: 1px solid #FDE68A;
      padding: 3px 9px;
      border-radius: var(--radius-full);
      animation: avatarPopIn 0.28s var(--ease-spring) both;
    }

    .btn-ask-primary {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 11px 22px;
      border-radius: var(--radius-full);
      background-color: var(--accent-black);
      color: var(--text-white);
      font-size: 13px;
      font-weight: 600;
      white-space: nowrap;
      transition: background-color 0.15s ease;

      &:hover {
        background-color: var(--accent-black-hover);
      }
    }

    /* Creator Control Strip */
    .creator-control-strip {
      background-color: #18181B;
      color: white;
      border-radius: var(--radius-lg);
      padding: 14px 20px;
      margin-bottom: 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }

    .creator-left {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }

    .creator-badge {
      font-size: 11px;
      font-weight: 700;
      color: var(--accent-gold);
      background-color: rgba(245, 158, 11, 0.15);
      padding: 3px 8px;
      border-radius: var(--radius-full);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .creator-summary {
      font-size: 13px;
      color: #A1A1AA;
    }

    .creator-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }

    .host-key-chip {
      font-size: 11px;
      font-weight: 600;
      color: #E4E4E7;
      background-color: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.16);
      padding: 3px 10px;
      border-radius: var(--radius-full);
      cursor: pointer;

      &:hover {
        background-color: rgba(255, 255, 255, 0.15);
      }
    }

    .btn-creator-poll {
      padding: 7px 14px;
      border-radius: var(--radius-full);
      font-size: 12px;
      font-weight: 600;
      background-color: rgba(255, 255, 255, 0.12);
      color: #FFFFFF;
      border: 1px solid rgba(255, 255, 255, 0.2);
      transition: background-color 0.15s ease;

      &:hover {
        background-color: rgba(255, 255, 255, 0.22);
      }
    }

    .btn-end-room, .btn-end-confirm, .btn-end-cancel {
      padding: 7px 14px;
      border-radius: var(--radius-full);
      font-size: 12px;
      font-weight: 600;
      transition: background-color 0.15s ease;
    }

    .btn-end-room {
      background-color: transparent;
      color: #FCA5A5;
      border: 1px solid rgba(239, 68, 68, 0.35);

      &:hover {
        background-color: rgba(239, 68, 68, 0.18);
      }
    }

    .btn-end-confirm {
      background-color: #DC2626;
      color: #FFFFFF;
      border: 1px solid #EF4444;

      &:hover {
        background-color: #B91C1C;
      }
    }

    .btn-end-cancel {
      background-color: rgba(255, 255, 255, 0.1);
      color: #D4D4D8;
    }

    .host-unlock-bar {
      background-color: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-lg);
      padding: 12px 16px;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
    }

    .unlock-label {
      font-size: 13px;
      font-weight: 500;
      color: var(--text-main);
    }

    .unlock-inputs {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .unlock-input, .poll-input {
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

    .btn-unlock, .btn-poll-launch {
      padding: 7px 14px;
      border-radius: var(--radius-full);
      font-size: 12px;
      font-weight: 600;
      background-color: var(--accent-black);
      color: var(--text-white);

      &[disabled] {
        opacity: 0.45;
        cursor: not-allowed;
      }
    }

    .btn-unlock-cancel, .btn-poll-cancel {
      padding: 7px 12px;
      font-size: 12px;
      font-weight: 500;
      color: var(--text-muted);
    }

    .poll-composer-card {
      background-color: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-xl);
      padding: 20px;
      margin-bottom: 24px;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .poll-composer-header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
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

    .btn-toggle-qa {
      padding: 7px 16px;
      border-radius: var(--radius-full);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;

      &.btn-pause {
        background-color: rgba(239, 68, 68, 0.2);
        color: #FCA5A5;
        border: 1px solid rgba(239, 68, 68, 0.4);

        &:hover {
          background-color: rgba(239, 68, 68, 0.35);
        }
      }

      &.btn-open {
        background-color: rgba(16, 185, 129, 0.2);
        color: #6EE7B7;
        border: 1px solid rgba(16, 185, 129, 0.4);

        &:hover {
          background-color: rgba(16, 185, 129, 0.35);
        }
      }
    }

    /* Paused Banner */
    .paused-banner {
      background-color: var(--bg-subtle);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-md);
      padding: 14px 18px;
      margin-bottom: 24px;
      font-size: 13px;
      color: var(--text-muted);
    }

    .loading-questions-wrap {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .question-skeleton {
      height: 90px;
      background: linear-gradient(90deg, #F4F4F5 25%, #E4E4E7 50%, #F4F4F5 75%);
      background-size: 200% 100%;
      animation: skeletonPulse 1.5s infinite;
      border-radius: var(--radius-lg);
    }

    .empty-room-state {
      background-color: var(--bg-surface);
      border: 1px dashed var(--border-subtle);
      border-radius: var(--radius-xl);
      padding: 48px 24px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }

    .empty-title {
      font-size: 16px;
      font-weight: 700;
      color: var(--text-main);
    }

    .empty-sub {
      font-size: 13px;
      color: var(--text-muted);
    }

    .btn-ask-empty {
      margin-top: 8px;
      padding: 9px 20px;
      border-radius: var(--radius-full);
      background-color: var(--accent-black);
      color: var(--text-white);
      font-size: 13px;
      font-weight: 600;
    }

    @media (max-width: 640px) {
      .room-page {
        padding: 20px 16px 48px 16px;
      }
      .room-hero-card {
        padding: 20px;
      }
      .btn-ask-primary {
        width: 100%;
        justify-content: center;
      }
      .creator-control-strip {
        flex-direction: column;
        align-items: flex-start;
      }
      .btn-toggle-qa, .btn-creator-poll, .btn-end-room {
        width: 100%;
        text-align: center;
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

  toggleSound() {
    const next = !this.soundMuted();
    this.soundMuted.set(next);
    setSoundMuted(next);
  }
  hostKeyInput = '';
  pollQuestion = '';
  pollOptions: string[] = ['', '', '', ''];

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

  participantAvatar(seed: string) {
    return getAvatarStyle(seed);
  }

  participantInitials(name: string): string {
    return getAvatarInitials(name);
  }

  copyInviteLink(roomCode: string) {
    if (typeof window === 'undefined' || !navigator.clipboard) return;
    const url = `${window.location.origin}/?room=${encodeURIComponent(roomCode)}`;
    navigator.clipboard.writeText(url).then(() => {
      this.toastService.success(`Copied invite link for #${roomCode}`);
    }).catch(() => {});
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
