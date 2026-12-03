import { Component, ElementRef, computed, inject, input, model, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Player } from '../api/models';
import { PlayersApi } from '../api/players.api';
import { Avatar } from './avatar';
import { debounced, loader } from './loader';

@Component({
  selector: 'app-player-picker',
  imports: [FormsModule, MatFormFieldModule, MatInputModule, MatChipsModule, MatAutocompleteModule, MatIconModule, Avatar],
  template: `
    <mat-form-field class="full-width">
      <mat-label>{{ label() }}</mat-label>
      <mat-chip-grid #grid>
        @for (p of selectedPlayers(); track p.playerId) {
          <mat-chip-row (removed)="remove(p.playerId)">
            <app-avatar matChipAvatar [name]="p.username" [size]="24" />
            {{ p.username }}
            <button matChipRemove [attr.aria-label]="'Прибрати ' + p.username"><mat-icon>cancel</mat-icon></button>
          </mat-chip-row>
        }
        <input #search placeholder="Введіть ім’я…" [ngModel]="query()" (ngModelChange)="query.set($event)"
               [matChipInputFor]="grid" [matAutocomplete]="auto" [disabled]="full()" />
      </mat-chip-grid>
      <mat-autocomplete #auto (optionSelected)="add($event)">
        @for (p of options.value()?.items; track p.playerId) {
          <mat-option [value]="p">
            <span class="option-row"><app-avatar [name]="p.username" [size]="24" /> {{ p.username }}</span>
          </mat-option>
        }
      </mat-autocomplete>
      @if (max() !== null) {
        <mat-hint>Запрошено: {{ selected().length }} з {{ max() }}</mat-hint>
      }
    </mat-form-field>
  `,
  styles: `.option-row { display: inline-flex; align-items: center; gap: 8px; }`,
})
export class PlayerPicker {
  private api = inject(PlayersApi);

  exclude = input<number[]>([]);
  label = input('Запросити гравців');
  max = input<number | null>(null);
  selected = model<number[]>([]);

  query = signal('');
  private searchInput = viewChild.required<ElementRef<HTMLInputElement>>('search');
  private term = debounced(computed(() => String(this.query() ?? '').trim()), 200);
  private picked = signal(new Map<number, Player>());

  options = loader(
    () => ({ search: this.term(), exclude: [...this.selected(), ...this.exclude()], pageSize: 10 }),
    (q) => this.api.getPage(q),
  );

  selectedPlayers = computed(() =>
    this.selected()
      .map((id) => this.picked().get(id))
      .filter((p): p is Player => !!p),
  );

  full = computed(() => this.max() !== null && this.selected().length >= this.max()!);

  add(event: MatAutocompleteSelectedEvent) {
    const player = event.option.value as Player;
    this.picked.update((m) => new Map(m).set(player.playerId, player));
    this.selected.update((ids) => [...ids, player.playerId]);
    this.query.set('');
    this.searchInput().nativeElement.value = '';
    event.option.deselect();
  }

  remove(id: number) {
    this.selected.update((ids) => ids.filter((x) => x !== id));
  }
}
