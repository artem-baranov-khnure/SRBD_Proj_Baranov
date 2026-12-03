import { Component, computed, input } from '@angular/core';
import { ParticipationStatus, SessionStatus } from '../api/models';

@Component({
  selector: 'app-session-status',
  template: `{{ label() }}`,
  host: {
    class: 'pill',
    '[class.pill-done]': "status() === 'Finished'",
    '[class.pill-live]': "status() === 'InProgress'",
    '[class.pill-planned]': "status() === 'Planned'",
  },
})
export class SessionStatusChip {
  status = input.required<SessionStatus>();
  label = computed(() => sessionStatusLabel[this.status()]);
}

const sessionStatusLabel: Record<SessionStatus, string> = {
  Planned: 'Заплановано',
  InProgress: 'Триває',
  Finished: 'Завершено',
};

@Component({
  selector: 'app-role-chip',
  template: `{{ label() }}`,
  host: { '[class]': "'pill pill-' + status().toLowerCase()" },
})
export class RoleChip {
  status = input.required<ParticipationStatus>();
  label = computed(() => roleLabel[this.status()]);
}

export const roleLabel: Record<ParticipationStatus, string> = {
  Invited: 'Запрошено',
  Declined: 'Відхилено',
  Participant: 'Учасник',
  Editor: 'Редактор',
};
