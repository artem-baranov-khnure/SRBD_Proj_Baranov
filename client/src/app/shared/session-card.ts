import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { SessionSummary } from '../api/models';
import { AvatarStack } from './avatar';
import { SessionStatusChip } from './chips';

@Component({
  selector: 'app-session-card',
  imports: [RouterLink, DatePipe, MatIconModule, AvatarStack, SessionStatusChip],
  template: `
    @let s = session();
    <a class="tile clickable card" [routerLink]="['/sessions', s.sessionId]">
      <div class="row">
        <h3 class="tile-title">{{ s.gameName }}</h3>
        <span class="spacer"></span>
        <app-session-status [status]="s.status" />
      </div>
      <div class="muted meta">
        <mat-icon>event</mat-icon>{{ s.playedAt | date: 'EEE, MMM d · HH:mm' }}
      </div>
      <div class="row players">
        <app-avatar-stack [names]="names()" />
        <span class="muted">{{ s.participantCount }}/{{ s.maxPlayers }} players</span>
        @if (s.invitedCount > 0) {
          <span class="pill pill-invited"><mat-icon>mail</mat-icon>{{ s.invitedCount }} invited</span>
        }
      </div>
      @if (s.status === 'Finished' && s.winners) {
        <div class="row winner"><mat-icon class="trophy">emoji_events</mat-icon><strong>{{ s.winners }}</strong>
          <span class="muted">· {{ s.topScore }} pts</span></div>
      } @else if (s.createdByNickname) {
        <div class="muted small">Hosted by {{ s.createdByNickname }}</div>
      }
    </a>
  `,
  styles: `
    .card { display: flex; flex-direction: column; gap: 10px; color: inherit; height: 100%; box-sizing: border-box; }
    .meta { display: flex; align-items: center; gap: 6px; font-size: 13px; }
    .meta mat-icon { font-size: 16px; width: 16px; height: 16px; }
    .players { flex-wrap: wrap; font-size: 13px; }
    .winner { font-size: 14px; }
    .small { font-size: 12px; }
  `,
})
export class SessionCard {
  session = input.required<SessionSummary>();
  names = computed(() => (this.session().playerNames ?? '').split(', ').filter(Boolean));
}
