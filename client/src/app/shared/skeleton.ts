import { Component, computed, input } from '@angular/core';

/** Grey placeholder shapes shown while the first response of a list or page is on its way. */
@Component({
  selector: 'app-skeleton',
  template: `
    @switch (variant()) {
      @case ('cards') {
        <div class="grid">
          @for (i of items(); track i) {
            <div class="tile card">
              <div class="row"><span class="sk" style="width: 45%"></span><span class="sk pill"></span></div>
              <span class="sk" style="width: 35%"></span>
              <span class="sk" style="width: 70%"></span>
            </div>
          }
        </div>
      }
      @case ('list') {
        <div class="list">
          @for (i of items(); track i) {
            <div class="list-row">
              <span class="sk dot"></span>
              <span class="sk" style="width: 30%"></span>
              <span class="spacer"></span>
              <span class="sk" style="width: 12%"></span>
            </div>
          }
        </div>
      }
      @case ('tiles') {
        <div class="tiles">
          @for (i of items(); track i) {
            <div><span class="sk big"></span><span class="sk" style="width: 80px"></span></div>
          }
        </div>
      }
      @case ('header') {
        <div class="header">
          <span class="sk" style="width: 80px"></span>
          <span class="sk title"></span>
        </div>
      }
    }
  `,
  styles: `
    :host { display: block; }
    .sk {
      display: block;
      height: 12px;
      border-radius: 6px;
      background: linear-gradient(90deg, #eceeeb 25%, #f6f7f5 50%, #eceeeb 75%);
      background-size: 200% 100%;
      animation: shimmer 1.2s ease-in-out infinite;
    }
    .sk.pill { width: 64px; margin-left: auto; }
    .sk.dot { width: 28px; height: 28px; border-radius: 50%; flex: none; }
    .sk.big { width: 56px; height: 26px; margin-bottom: 8px; }
    .sk.title { width: 40%; height: 28px; }
    .card { display: flex; flex-direction: column; gap: 12px; min-height: 96px; box-sizing: border-box; }
    .row { display: flex; align-items: center; }
    .tiles { display: flex; flex-wrap: wrap; gap: 16px 48px; padding: 4px 0; }
    .header { display: flex; flex-direction: column; gap: 16px; margin-bottom: 28px; }
    @keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
  `,
  host: { 'aria-busy': 'true', 'aria-label': 'Завантаження' },
})
export class Skeleton {
  variant = input<'cards' | 'list' | 'tiles' | 'header'>('cards');
  count = input(6);
  items = computed(() => Array.from({ length: this.count() }, (_, i) => i));
}
