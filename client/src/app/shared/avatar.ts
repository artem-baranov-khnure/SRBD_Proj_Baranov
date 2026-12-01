import { Component, computed, input } from '@angular/core';

const HUES = [150, 200, 30, 340, 260, 90, 10, 180];

function hueFor(name: string): number {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return HUES[Math.abs(hash) % HUES.length];
}

export function colorFor(name: string): string {
  return `hsl(${hueFor(name)} 35% 90%)`;
}

export function inkFor(name: string): string {
  return `hsl(${hueFor(name)} 40% 28%)`;
}

@Component({
  selector: 'app-avatar',
  template: `{{ initials() }}`,
  host: {
    class: 'avatar',
    '[style.background]': 'color()',
    '[style.color]': 'ink()',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
    '[style.font-size.px]': 'size() * 0.42',
    '[attr.title]': 'name()',
  },
})
export class Avatar {
  name = input.required<string>();
  size = input(36);

  initials = computed(() => this.name().slice(0, 2).toUpperCase());
  color = computed(() => colorFor(this.name()));
  ink = computed(() => inkFor(this.name()));
}

@Component({
  selector: 'app-avatar-stack',
  imports: [Avatar],
  template: `
    @for (n of visible(); track n) {
      <app-avatar [name]="n" [size]="size()" />
    }
    @if (hidden() > 0) {
      <span class="avatar more" [style.width.px]="size()" [style.height.px]="size()">+{{ hidden() }}</span>
    }
  `,
  host: { class: 'avatar-stack' },
})
export class AvatarStack {
  names = input<string[]>([]);
  max = input(5);
  size = input(30);

  visible = computed(() => this.names().slice(0, this.max()));
  hidden = computed(() => Math.max(0, this.names().length - this.max()));
}
