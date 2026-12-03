import { DatePipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionSummary } from '../api/models';
import { AvatarStack } from './avatar';
import { SessionStatusChip } from './chips';

@Component({
  selector: 'app-session-card',
  imports: [RouterLink, DatePipe, AvatarStack, SessionStatusChip],
  template: `
    @let s = session();
    <a class="tile clickable card" [routerLink]="['/sessions', s.sessionId]">
      <div class="row">
        <h3 class="tile-title">{{ s.gameName }}</h3>
        <span class="spacer"></span>
        <app-session-status [status]="s.sessionStatus" />
      </div>
      <div class="muted small">{{ s.playedAt | date: 'EEE, d MMM, HH:mm' }}</div>
      @if (s.sessionStatus === 'Finished' && s.winnerNames) {
        <div class="winner">Перемога: <strong class="trophy">{{ s.winnerNames }}</strong> ({{ s.topScore }})</div>
      }
      <div class="row foot">
        <app-avatar-stack [names]="names()" [size]="24" />
        <span class="muted small">{{ s.participantCount }} з {{ s.maxPlayers }}{{ s.invitedCount > 0 ? ', запрошено: ' + s.invitedCount : '' }}</span>
      </div>
    </a>
  `,
  styles: `
    .card { display: flex; flex-direction: column; gap: 8px; color: inherit; height: 100%; box-sizing: border-box; }
    .winner { font-size: 14px; }
    .foot { margin-top: auto; padding-top: 4px; }
  `,
})
export class SessionCard {
  session = input.required<SessionSummary>();
  names = computed(() => (this.session().playerNames ?? '').split(', ').filter(Boolean));
}
