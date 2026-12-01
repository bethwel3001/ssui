import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RoomStoreService } from '../../services/room-store.service';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule],
  template: `
    <footer
      class="mountain-footer"
      #footerHost
      (mousemove)="onPointerMove($event)"
      (mouseleave)="onPointerLeave()">
      <!-- Bencho-inspired 3D Topographic Contour Mountain Route Canvas -->
      <canvas #mountainCanvas class="mountain-canvas" aria-hidden="true"></canvas>
      <div class="mountain-fade" aria-hidden="true"></div>

      <div class="footer-inner">
        <!-- Clean Top Pill Row -->
        <div class="footer-top">
          <nav class="footer-nav" aria-label="Footer navigation">
            <a href="#explore-rooms" class="footer-link" (click)="roomStore.leaveRoom()">Rooms</a>
            <a href="#how-it-works" class="footer-link" (click)="roomStore.leaveRoom()">How it works</a>
            <a href="https://github.com/bethwel3001/ssui" class="footer-link" target="_blank" rel="noopener">
              <span>GitHub</span>
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="7" y1="17" x2="17" y2="7"></line>
                <polyline points="7 7 17 7 17 17"></polyline>
              </svg>
            </a>
          </nav>
        </div>

        <!-- Bold Centerpiece Over Mountain Ridges: SSUI! -->
        <div class="mountain-title-stage" aria-hidden="true">
          <span class="mountain-title">SSUI<span class="bang">!</span></span>
        </div>

        <!-- Minimal Bottom Line -->
        <div class="footer-bottom">
          <span class="meta-copy">© 2026 ssui!</span>
        </div>
      </div>
    </footer>
  `,
  styles: [`
    :host {
      display: block;
      margin-top: auto;
      flex-shrink: 0;
      width: 100%;
    }

    .mountain-footer {
      position: relative;
      overflow: hidden;
      background-color: #0B0C10;
      color: #F4F4F5;
      border-top: 1px solid #1E2028;
      padding: 48px 24px 28px 24px;
      min-height: 340px;
    }

    .mountain-canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      display: block;
      pointer-events: none;
      z-index: 0;
    }

    .mountain-fade {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        180deg,
        rgba(11, 12, 16, 0.85) 0%,
        rgba(11, 12, 16, 0.25) 45%,
        rgba(11, 12, 16, 0.72) 100%
      );
      pointer-events: none;
      z-index: 1;
    }

    .footer-inner {
      position: relative;
      z-index: 2;
      max-width: 1140px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 36px;
    }

    .footer-top {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 16px;
      flex-wrap: wrap;
    }

    .footer-nav {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .footer-link {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 13px;
      border-radius: var(--radius-full);
      border: 1px solid rgba(255, 255, 255, 0.14);
      background-color: rgba(11, 12, 16, 0.55);
      backdrop-filter: blur(8px);
      font-size: 12px;
      font-weight: 600;
      color: #D4D4D8;
      text-decoration: none;
      transition: transform 0.18s var(--ease-spring), border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease;

      &:hover {
        color: #FFFFFF;
        border-color: rgba(255, 255, 255, 0.35);
        background-color: rgba(255, 255, 255, 0.12);
        transform: translateY(-1px);
      }

      &:active {
        transform: scale(0.95);
      }
    }

    .mountain-title-stage {
      width: 100%;
      display: flex;
      justify-content: center;
      align-items: center;
      padding: 20px 0 8px 0;
      user-select: none;
      pointer-events: none;
    }

    .mountain-title {
      font-size: clamp(68px, 16vw, 196px);
      font-weight: 900;
      font-style: normal;
      letter-spacing: -0.055em;
      line-height: 0.88;
      text-align: center;
      background: linear-gradient(180deg, rgba(255, 255, 255, 0.96) 0%, rgba(255, 255, 255, 0.28) 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .bang {
      -webkit-text-fill-color: var(--accent-gold);
      color: var(--accent-gold);
    }

    .footer-bottom {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding-top: 16px;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
      font-size: 12px;
      color: #71717A;
    }

    .meta-copy {
      font-weight: 600;
      color: #D4D4D8;
    }

    @media (max-width: 640px) {
      .mountain-footer {
        padding: 36px 16px 24px 16px;
        min-height: 280px;
      }

      .footer-inner {
        gap: 24px;
      }

      .footer-top,
      .footer-bottom {
        flex-direction: column;
        align-items: flex-start;
      }
    }
  `]
})
export class FooterComponent implements AfterViewInit, OnDestroy {
  roomStore = inject(RoomStoreService);

  @ViewChild('mountainCanvas') canvasRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('footerHost') hostRef?: ElementRef<HTMLElement>;

  private animFrameId: number | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private width = 0;
  private height = 0;

  // Interactive parallax camera tilt (inspired by bencho.dev Contour Mountain Route Map)
  private targetTiltX = 0;
  private targetTiltY = 0;
  private tiltX = 0;
  private tiltY = 0;
  private phase = 0;
  private reducedMotion = false;

  ngAfterViewInit() {
    if (typeof window === 'undefined') return;
    const canvas = this.canvasRef?.nativeElement;
    const host = this.hostRef?.nativeElement;
    if (!canvas || !host) return;

    this.reducedMotion = Boolean(
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    );

    this.resizeCanvas(canvas, host);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resizeCanvas(canvas, host));
      this.resizeObserver.observe(host);
    }

    if (this.reducedMotion) {
      this.renderContours(canvas);
      return;
    }

    const animate = () => {
      this.phase += 0.008;
      this.tiltX += (this.targetTiltX - this.tiltX) * 0.08;
      this.tiltY += (this.targetTiltY - this.tiltY) * 0.08;
      this.renderContours(canvas);
      this.animFrameId = window.requestAnimationFrame(animate);
    };
    this.animFrameId = window.requestAnimationFrame(animate);
  }

  onPointerMove(event: MouseEvent) {
    const host = this.hostRef?.nativeElement;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    const nx = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    this.targetTiltX = nx * 18;
    this.targetTiltY = ny * 10;
  }

  onPointerLeave() {
    this.targetTiltX = 0;
    this.targetTiltY = 0;
  }

  private resizeCanvas(canvas: HTMLCanvasElement, host: HTMLElement) {
    const rect = host.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    canvas.width = Math.floor(this.width * dpr);
    canvas.height = Math.floor(this.height * dpr);

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this.renderContours(canvas);
  }

  /**
   * Computes mountain ridge elevation with twin peaks, gullies, and gentle contour folds.
   */
  private sampleHeight(nx: number, nz: number, timeOffset: number): number {
    // nx in [-1, 1], nz in [0 (back), 1 (front)]
    const mainPeak = Math.exp(-Math.pow((nx - 0.08) * 3.1, 2) - Math.pow((nz - 0.45) * 2.5, 2));
    const leftShoulder = 0.72 * Math.exp(-Math.pow((nx + 0.42) * 3.6, 2) - Math.pow((nz - 0.58) * 2.4, 2));
    const rightRidge = 0.58 * Math.exp(-Math.pow((nx - 0.56) * 3.4, 2) - Math.pow((nz - 0.64) * 2.6, 2));

    // Gullies and topographic contour meanders
    const gully =
      0.11 * Math.sin(nx * 10 + nz * 4 + timeOffset * 0.5) +
      0.06 * Math.cos(nx * 19 - nz * 6);

    const baseElevation = (mainPeak + leftShoulder + rightRidge) * (1 + gully);
    return Math.max(0, baseElevation);
  }

  private renderContours(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = this.width;
    const h = this.height;
    ctx.fillStyle = '#0B0C10';
    ctx.fillRect(0, 0, w, h);

    const slices = 26;
    const cols = 72;
    const horizonY = h * 0.34 + this.tiltY * 0.4;
    const bottomY = h * 0.98;
    const maxPeakHeight = h * 0.42;

    const routePoints: Array<{ x: number; y: number }> = [];

    for (let s = 0; s < slices; s++) {
      const nz = s / (slices - 1); // 0 = far horizon, 1 = nearest foreground ridge
      const perspective = 0.55 + nz * 0.45;
      const baseY = horizonY + nz * (bottomY - horizonY);
      const shiftX = (1 - nz) * this.tiltX;

      ctx.beginPath();
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const nx = (u - 0.5) * 2;
        const elev = this.sampleHeight(nx, nz, this.phase);
        const screenX = w * 0.5 + (nx * w * 0.56 * perspective) + shiftX;
        const screenY = baseY - elev * maxPeakHeight * (0.65 + nz * 0.35);

        if (c === 0) {
          ctx.moveTo(screenX, screenY);
        } else {
          ctx.lineTo(screenX, screenY);
        }

        // Capture a meandering summit climb route ascending the main ridge
        const routeNx = 0.08 + Math.sin(nz * 7.5) * 0.07;
        if (Math.abs(nx - routeNx) < 2 / cols && nz >= 0.35 && nz <= 0.92) {
          routePoints.push({ x: screenX, y: screenY });
        }
      }

      // Occlude contour lines behind this ridge
      ctx.lineTo(w + 40, h + 20);
      ctx.lineTo(-40, h + 20);
      ctx.closePath();
      ctx.fillStyle = '#0B0C10';
      ctx.fill();

      // Stroke topographic contour line
      const alpha = 0.1 + nz * 0.28;
      ctx.strokeStyle = `rgba(228, 228, 231, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 0.8 + nz * 0.65;
      ctx.stroke();
    }

    // Highlighted amber summit route path (Bencho Contour Mountain Route Map signature)
    if (routePoints.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(routePoints[0].x, routePoints[0].y);
      for (let i = 1; i < routePoints.length; i++) {
        ctx.lineTo(routePoints[i].x, routePoints[i].y);
      }
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.82)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Summit waypoint dot
      const summit = routePoints[0];
      const pulse = this.reducedMotion ? 3.5 : 3 + Math.sin(this.phase * 4) * 1.1;
      ctx.setLineDash([]);
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(summit.x, summit.y, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  ngOnDestroy() {
    if (this.animFrameId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }
}
