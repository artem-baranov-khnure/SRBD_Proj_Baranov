import { Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { ParticipationStatus, SessionStatus } from '../api/models';

@Component({
  selector: 'app-session-status',
  imports: [MatIconModule],
  template: `<mat-icon>{{ status() === 'Finished' ? 'flag' : 'play_circle' }}</mat-icon>{{ label() }}`,
  host: { class: 'pill', '[class.pill-done]': "status() === 'Finished'", '[class.pill-live]': "status() === 'InProgress'" },
})
export class SessionStatusChip {
  status = input.required<SessionStatus>();
  label = computed(() => (this.status() === 'Finished' ? 'Finished' : 'In progress'));
}

const ROLE_ICONS: Record<ParticipationStatus, string> = {
  Editor: 'edit',
  Participant: 'person',
  Invited: 'mail',
  Declined: 'block',
};

@Component({
  selector: 'app-role-chip',
  imports: [MatIconModule],
  template: `<mat-icon>{{ icon() }}</mat-icon>{{ status() }}`,
  host: { '[class]': "'pill pill-' + status().toLowerCase()" },
})
export class RoleChip {
  status = input.required<ParticipationStatus>();
  icon = computed(() => ROLE_ICONS[this.status()]);
}
