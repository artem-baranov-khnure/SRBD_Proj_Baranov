import { Component, computed, input } from '@angular/core';
import { ParticipationStatus, SessionStatus } from '../api/models';

@Component({
  selector: 'app-session-status',
  template: `{{ label() }}`,
  host: { class: 'pill', '[class.pill-done]': "status() === 'Finished'", '[class.pill-live]': "status() === 'InProgress'" },
})
export class SessionStatusChip {
  status = input.required<SessionStatus>();
  label = computed(() => (this.status() === 'Finished' ? 'Finished' : 'In progress'));
}

@Component({
  selector: 'app-role-chip',
  template: `{{ status() }}`,
  host: { '[class]': "'pill pill-' + status().toLowerCase()" },
})
export class RoleChip {
  status = input.required<ParticipationStatus>();
}
