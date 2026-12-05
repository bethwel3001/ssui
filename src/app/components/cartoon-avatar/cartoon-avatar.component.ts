import { Component, Input } from '@angular/core';
import { getAvatarCharacterIndex, getAvatarStyle } from '../../utils/avatar.util';

@Component({
  selector: 'app-cartoon-avatar',
  standalone: true,
  template: `
    @let st = style();
    @let ch = variant();
    <svg
      class="cartoon-svg"
      viewBox="0 0 64 64"
      role="img"
      [attr.aria-label]="name || 'Participant avatar'">
      <!-- Tile Backdrop -->
      <rect x="0" y="0" width="64" height="64" rx="32" [attr.fill]="st.bg" />
      <circle cx="20" cy="14" r="18" fill="#FFFFFF" opacity="0.14" />

      @switch (ch) {
        @case (0) {
          <!-- Friendly Bear -->
          <circle cx="17" cy="20" r="8" fill="#FFFFFF" stroke="#09090B" stroke-width="2.5" />
          <circle cx="47" cy="20" r="8" fill="#FFFFFF" stroke="#09090B" stroke-width="2.5" />
          <circle cx="17" cy="20" r="3.5" fill="#93C5FD" />
          <circle cx="47" cy="20" r="3.5" fill="#93C5FD" />
          <circle cx="32" cy="36" r="18" fill="#FFFFFF" stroke="#09090B" stroke-width="2.5" />
          <ellipse cx="32" cy="41" rx="8" ry="6" fill="#EFF6FF" />
          <circle cx="25" cy="33" r="3.2" fill="#09090B" />
          <circle cx="39" cy="33" r="3.2" fill="#09090B" />
          <circle cx="26.2" cy="31.8" r="1.1" fill="#FFFFFF" />
          <circle cx="40.2" cy="31.8" r="1.1" fill="#FFFFFF" />
          <ellipse cx="32" cy="39" rx="3" ry="2" fill="#09090B" />
          <path d="M28 43 Q32 47 36 43" fill="none" stroke="#09090B" stroke-width="2.2" stroke-linecap="round" />
        }
        @case (1) {
          <!-- Happy Dino -->
          <path d="M24 14 L29 8 L33 14 L38 8 L42 15" fill="#6EE7B7" stroke="#09090B" stroke-width="2.3" stroke-linejoin="round" />
          <circle cx="32" cy="36" r="18" fill="#A7F3D0" stroke="#09090B" stroke-width="2.5" />
          <circle cx="24" cy="32" r="4.5" fill="#FFFFFF" stroke="#09090B" stroke-width="2" />
          <circle cx="40" cy="32" r="4.5" fill="#FFFFFF" stroke="#09090B" stroke-width="2" />
          <circle cx="24.5" cy="32" r="2.2" fill="#09090B" />
          <circle cx="40.5" cy="32" r="2.2" fill="#09090B" />
          <circle cx="25.3" cy="31" r="0.9" fill="#FFFFFF" />
          <circle cx="41.3" cy="31" r="0.9" fill="#FFFFFF" />
          <path d="M23 42 Q32 50 41 42" fill="#FFFFFF" stroke="#09090B" stroke-width="2.2" stroke-linecap="round" />
        }
        @case (2) {
          <!-- Playful Kitty -->
          <polygon points="15,30 17,12 29,22" fill="#E0E7FF" stroke="#09090B" stroke-width="2.5" stroke-linejoin="round" />
          <polygon points="49,30 47,12 35,22" fill="#E0E7FF" stroke="#09090B" stroke-width="2.5" stroke-linejoin="round" />
          <circle cx="32" cy="37" r="17" fill="#FFFFFF" stroke="#09090B" stroke-width="2.5" />
          <circle cx="25" cy="34" r="3" fill="#09090B" />
          <circle cx="39" cy="34" r="3" fill="#09090B" />
          <circle cx="26" cy="33" r="1" fill="#FFFFFF" />
          <circle cx="40" cy="33" r="1" fill="#FFFFFF" />
          <polygon points="32,38 29.5,41 34.5,41" fill="#6366F1" />
          <path d="M27 44 Q32 47 37 44" fill="none" stroke="#09090B" stroke-width="2" stroke-linecap="round" />
          <path d="M13 37 L20 38 M13 41 L20 40 M51 37 L44 38 M51 41 L44 40" stroke="#09090B" stroke-width="1.8" stroke-linecap="round" />
        }
        @case (3) {
          <!-- Wide-Eyed Owl -->
          <path d="M16 24 L14 14 L25 20 M48 24 L50 14 L39 20" fill="#BAE6FD" stroke="#09090B" stroke-width="2.4" stroke-linejoin="round" />
          <circle cx="32" cy="37" r="17.5" fill="#E0F2FE" stroke="#09090B" stroke-width="2.5" />
          <circle cx="24" cy="34" r="7" fill="#FFFFFF" stroke="#09090B" stroke-width="2.2" />
          <circle cx="40" cy="34" r="7" fill="#FFFFFF" stroke="#09090B" stroke-width="2.2" />
          <circle cx="24.5" cy="34" r="3" fill="#09090B" />
          <circle cx="40.5" cy="34" r="3" fill="#09090B" />
          <circle cx="25.5" cy="32.8" r="1.1" fill="#FFFFFF" />
          <circle cx="41.5" cy="32.8" r="1.1" fill="#FFFFFF" />
          <polygon points="32,45 28.5,39 35.5,39" fill="#0284C7" stroke="#09090B" stroke-width="1.8" stroke-linejoin="round" />
        }
        @case (4) {
          <!-- Bouncy Space Blob -->
          <line x1="32" y1="19" x2="32" y2="10" stroke="#09090B" stroke-width="2.5" stroke-linecap="round" />
          <circle cx="32" cy="9" r="3.8" fill="#DDD6FE" stroke="#09090B" stroke-width="2.2" />
          <rect x="14" y="20" width="36" height="33" rx="17" fill="#EDE9FE" stroke="#09090B" stroke-width="2.5" />
          <circle cx="24" cy="34" r="3.4" fill="#09090B" />
          <circle cx="40" cy="34" r="3.4" fill="#09090B" />
          <circle cx="25.1" cy="32.8" r="1.1" fill="#FFFFFF" />
          <circle cx="41.1" cy="32.8" r="1.1" fill="#FFFFFF" />
          <circle cx="20" cy="40" r="2.6" fill="#C4B5FD" />
          <circle cx="44" cy="40" r="2.6" fill="#C4B5FD" />
          <path d="M26 42 Q32 47 38 42" fill="none" stroke="#09090B" stroke-width="2.3" stroke-linecap="round" />
        }
        @case (5) {
          <!-- Tall-Eared Bunny -->
          <ellipse cx="23" cy="18" rx="5.2" ry="12" transform="rotate(-10 23 18)" fill="#FFFFFF" stroke="#09090B" stroke-width="2.4" />
          <ellipse cx="41" cy="18" rx="5.2" ry="12" transform="rotate(10 41 18)" fill="#FFFFFF" stroke="#09090B" stroke-width="2.4" />
          <ellipse cx="23" cy="19" rx="2.3" ry="7" transform="rotate(-10 23 19)" fill="#99F6E4" />
          <ellipse cx="41" cy="19" rx="2.3" ry="7" transform="rotate(10 41 19)" fill="#99F6E4" />
          <circle cx="32" cy="39" r="16.5" fill="#FFFFFF" stroke="#09090B" stroke-width="2.5" />
          <circle cx="25.5" cy="36" r="2.8" fill="#09090B" />
          <circle cx="38.5" cy="36" r="2.8" fill="#09090B" />
          <circle cx="26.4" cy="35" r="1" fill="#FFFFFF" />
          <circle cx="39.4" cy="35" r="1" fill="#FFFFFF" />
          <circle cx="32" cy="40" r="2.2" fill="#0D9488" />
          <path d="M27 44 Q32 48 37 44" fill="none" stroke="#09090B" stroke-width="2" stroke-linecap="round" />
        }
        @case (6) {
          <!-- Cool Panda -->
          <circle cx="17" cy="20" r="7.5" fill="#09090B" />
          <circle cx="47" cy="20" r="7.5" fill="#09090B" />
          <circle cx="32" cy="37" r="17.5" fill="#FFFFFF" stroke="#09090B" stroke-width="2.5" />
          <ellipse cx="24" cy="35" rx="5.5" ry="6.5" transform="rotate(-15 24 35)" fill="#09090B" />
          <ellipse cx="40" cy="35" rx="5.5" ry="6.5" transform="rotate(15 40 35)" fill="#09090B" />
          <circle cx="24.5" cy="34.5" r="2.1" fill="#FFFFFF" />
          <circle cx="39.5" cy="34.5" r="2.1" fill="#FFFFFF" />
          <ellipse cx="32" cy="41" rx="2.8" ry="2" fill="#09090B" />
          <path d="M28 45 Q32 48 36 45" fill="none" stroke="#09090B" stroke-width="2" stroke-linecap="round" />
        }
        @case (7) {
          <!-- Visor Bot -->
          <line x1="32" y1="18" x2="32" y2="11" stroke="#09090B" stroke-width="2.5" stroke-linecap="round" />
          <circle cx="32" cy="10" r="3" fill="#60A5FA" stroke="#09090B" stroke-width="2" />
          <rect x="14" y="19" width="36" height="32" rx="12" fill="#F8FAFC" stroke="#09090B" stroke-width="2.5" />
          <rect x="19" y="27" width="26" height="12" rx="6" fill="#09090B" />
          <circle cx="26.5" cy="33" r="2.8" fill="#60A5FA" />
          <circle cx="37.5" cy="33" r="2.8" fill="#60A5FA" />
          <path d="M26 44 H38" stroke="#09090B" stroke-width="2.3" stroke-linecap="round" />
        }
        @case (8) {
          <!-- Clever Fox -->
          <polygon points="14,32 16,12 30,23" fill="#CBD5E1" stroke="#09090B" stroke-width="2.5" stroke-linejoin="round" />
          <polygon points="50,32 48,12 34,23" fill="#CBD5E1" stroke="#09090B" stroke-width="2.5" stroke-linejoin="round" />
          <circle cx="32" cy="37" r="17" fill="#FFFFFF" stroke="#09090B" stroke-width="2.5" />
          <circle cx="25" cy="35" r="3" fill="#09090B" />
          <circle cx="39" cy="35" r="3" fill="#09090B" />
          <circle cx="26" cy="33.8" r="1" fill="#FFFFFF" />
          <circle cx="40" cy="33.8" r="1" fill="#FFFFFF" />
          <circle cx="32" cy="40" r="2.5" fill="#09090B" />
          <path d="M26.5 44 Q32 48.5 37.5 44" fill="none" stroke="#09090B" stroke-width="2.1" stroke-linecap="round" />
        }
        @default {
          <!-- Horned Critter -->
          <path d="M19 22 Q16 11 24 16" fill="#93C5FD" stroke="#09090B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M45 22 Q48 11 40 16" fill="#93C5FD" stroke="#09090B" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
          <circle cx="32" cy="37" r="17.5" fill="#EFF6FF" stroke="#09090B" stroke-width="2.5" />
          <circle cx="25" cy="34" r="3.4" fill="#09090B" />
          <circle cx="39" cy="34" r="3.4" fill="#09090B" />
          <circle cx="26.1" cy="32.8" r="1.1" fill="#FFFFFF" />
          <circle cx="40.1" cy="32.8" r="1.1" fill="#FFFFFF" />
          <path d="M24 42 Q32 49 40 42 Z" fill="#FFFFFF" stroke="#09090B" stroke-width="2.2" stroke-linejoin="round" />
        }
      }
    </svg>
  `,
  styles: [`
    :host {
      display: inline-block;
      width: 100%;
      height: 100%;
      border-radius: 50%;
      overflow: hidden;
    }

    .cartoon-svg {
      width: 100%;
      height: 100%;
      display: block;
    }
  `]
})
export class CartoonAvatarComponent {
  @Input() seed = '';
  @Input() name = '';

  style() {
    return getAvatarStyle(this.seed || this.name || 'guest');
  }

  variant(): number {
    return getAvatarCharacterIndex(this.seed || this.name || 'guest');
  }
}
