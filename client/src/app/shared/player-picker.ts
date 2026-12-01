import { Component, computed, input, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Player } from '../api/models';
import { Avatar } from './avatar';

@Component({
  selector: 'app-player-picker',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatChipsModule, MatAutocompleteModule, MatIconModule, Avatar],
  template: `
    <mat-form-field class="full-width">
      <mat-label>{{ label() }}</mat-label>
      <mat-chip-grid #grid>
        @for (p of selectedPlayers(); track p.playerId) {
          <mat-chip-row (removed)="remove(p.playerId)">
            <app-avatar matChipAvatar [name]="p.nickname" [size]="24" />
            {{ p.nickname }}
            <button matChipRemove [attr.aria-label]="'Remove ' + p.nickname"><mat-icon>cancel</mat-icon></button>
          </mat-chip-row>
        }
        <input placeholder="Type a name…" [ngModel]="query()" (ngModelChange)="query.set($event)"
               [matChipInputFor]="grid" [matAutocomplete]="auto" [disabled]="full()" />
      </mat-chip-grid>
      <mat-autocomplete #auto (optionSelected)="add($event)">
        @for (p of options(); track p.playerId) {
          <mat-option [value]="p.playerId">
            <span class="option-row"><app-avatar [name]="p.nickname" [size]="24" /> {{ p.nickname }}</span>
          </mat-option>
        }
      </mat-autocomplete>
      @if (max() !== null) {
        <mat-hint>{{ selected().length }} / {{ max() }} invites</mat-hint>
      }
    </mat-form-field>
  `,
  styles: `.option-row { display: inline-flex; align-items: center; gap: 8px; }`,
})
export class PlayerPicker {
  players = input<Player[]>([]);
  exclude = input<number[]>([]);
  label = input('Invite players');
  max = input<number | null>(null);
  selected = model<number[]>([]);

  query = signal('');

  selectedPlayers = computed(() => {
    const byId = new Map(this.players().map((p) => [p.playerId, p]));
    return this.selected().map((id) => byId.get(id)).filter((p): p is Player => !!p);
  });

  full = computed(() => this.max() !== null && this.selected().length >= this.max()!);

  options = computed(() => {
    const q = this.query().toString().toLowerCase().trim();
    const taken = new Set([...this.selected(), ...this.exclude()]);
    return this.players()
      .filter((p) => !taken.has(p.playerId) && p.nickname.toLowerCase().includes(q))
      .slice(0, 20);
  });

  add(event: MatAutocompleteSelectedEvent) {
    this.selected.update((ids) => [...ids, event.option.value as number]);
    this.query.set('');
    event.option.deselect();
  }

  remove(id: number) {
    this.selected.update((ids) => ids.filter((x) => x !== id));
  }
}
