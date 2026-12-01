import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { Game, Player, SessionSummary } from '../../api/models';
import { PlayersApi } from '../../api/players.api';
import { SessionsApi } from '../../api/sessions.api';
import { AuthService } from '../../core/auth.service';
import { InvitationsStore } from '../../core/invitations.store';
import { SessionCard } from '../../shared/session-card';
import { injectNewSession } from '../sessions/new-session';

@Component({
  selector: 'app-home',
  imports: [RouterLink, DatePipe, DecimalPipe, MatButtonModule, MatIconModule, SessionCard],
  template: `
    <div class="page">
      <div class="hero">
        <div>
          <h1>Hi, {{ auth.user()?.nickname }} 👋</h1>
          <p class="muted">Ready for the next game night?</p>
        </div>
        <span class="spacer"></span>
        <button mat-flat-button (click)="newSession()"><mat-icon>add</mat-icon> New session</button>
      </div>

      @if (me(); as p) {
        <div class="stat-tiles">
          <div class="stat"><div class="value">{{ p.totalGames }}</div><div class="label">Games played</div></div>
          <div class="stat"><div class="value">{{ p.totalWins }}</div><div class="label">Wins</div></div>
          <div class="stat"><div class="value">{{ p.winRate | number: '1.0-1' }}%</div><div class="label">Win rate</div></div>
          <div class="stat">
            <div class="value small-value">
              @if (favorite(); as g) { <a [routerLink]="['/games', g.gameId]">{{ g.name }}</a> } @else { — }
            </div>
            <div class="label">Most wins in</div>
          </div>
        </div>
      }

      @if (invitations.count() > 0) {
        <h2 class="section-title"><mat-icon>mail</mat-icon> Invitations <span class="count">{{ invitations.count() }}</span></h2>
        <div class="grid">
          @for (inv of invitations.invitations(); track inv.sessionId) {
            <div class="tile invite">
              <div class="row">
                <h3 class="tile-title">{{ inv.gameName }}</h3>
                <span class="spacer"></span>
                <span class="pill pill-invited"><mat-icon>mail</mat-icon>Invited</span>
              </div>
              <div class="muted">{{ inv.invitedByNickname ?? 'Someone' }} invited you ·
                {{ inv.playedAt | date: 'EEE, MMM d · HH:mm' }}</div>
              <div class="muted">{{ inv.participantCount }}/{{ inv.maxPlayers }} players joined</div>
              <div class="row actions">
                <a mat-button [routerLink]="['/sessions', inv.sessionId]">Details</a>
                <span class="spacer"></span>
                <button mat-stroked-button (click)="respond(inv.sessionId, false)">Decline</button>
                <button mat-flat-button (click)="respond(inv.sessionId, true)"><mat-icon>check</mat-icon> Join</button>
              </div>
            </div>
          }
        </div>
      }

      <h2 class="section-title"><mat-icon>play_circle</mat-icon> Your open sessions <span class="count">{{ open().length }}</span></h2>
      @if (open().length) {
        <div class="grid">
          @for (s of open(); track s.sessionId) { <app-session-card [session]="s" /> }
        </div>
      } @else {
        <div class="empty">
          <mat-icon>casino</mat-icon>
          <p>No open sessions. Start one and invite your friends!</p>
          <button mat-stroked-button (click)="newSession()">New session</button>
        </div>
      }

      <h2 class="section-title"><mat-icon>history</mat-icon> Recent results
        <span class="spacer"></span><a mat-button routerLink="/sessions">All sessions</a></h2>
      @if (recent().length) {
        <div class="grid">
          @for (s of recent(); track s.sessionId) { <app-session-card [session]="s" /> }
        </div>
      } @else {
        <p class="muted">No finished games yet.</p>
      }
    </div>
  `,
  styles: `
    .hero { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 20px; }
    .hero h1 { margin: 0; font-size: 32px; }
    .hero p { margin: 4px 0 0; }
    .small-value { font-size: 20px !important; line-height: 34px; }
    .invite { display: flex; flex-direction: column; gap: 6px; border-color: #ffe082; background: #fffdf5; }
    .actions { margin-top: 6px; }
  `,
})
export class HomePage implements OnInit {
  protected auth = inject(AuthService);
  protected invitations = inject(InvitationsStore);
  private sessionsApi = inject(SessionsApi);
  private playersApi = inject(PlayersApi);
  private router = inject(Router);
  protected newSession = injectNewSession();

  me = signal<Player | null>(null);
  favorite = signal<Game | null>(null);
  mine = signal<SessionSummary[]>([]);

  open = computed(() =>
    this.mine()
      .filter((s) => s.status === 'InProgress')
      .sort((a, b) => a.playedAt.localeCompare(b.playedAt)),
  );
  recent = computed(() => this.mine().filter((s) => s.status === 'Finished').slice(0, 6));

  ngOnInit() {
    const id = this.auth.user()!.playerId;
    this.playersApi.get(id).subscribe((p) => this.me.set(p));
    this.playersApi.mostWonGame(id).subscribe((g) => this.favorite.set(g));
    this.sessionsApi.getAll({ mine: true }).subscribe((s) => this.mine.set(s));
  }

  respond(sessionId: number, accept: boolean) {
    this.invitations.respond(sessionId, accept).subscribe(() => {
      if (accept) this.router.navigate(['/sessions', sessionId]);
    });
  }
}
