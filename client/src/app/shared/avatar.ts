import { Component, computed, input } from '@angular/core';

const COLORS = ['#7c4dff', '#ef6c00', '#00897b', '#d81b60', '#3949ab', '#6d4c41', '#43a047', '#5e35b1', '#00838f', '#c0ca33'];

export function colorFor(name: string): string {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
  return COLORS[Math.abs(hash) % COLORS.length];
}

@Component({
  selector: 'app-avatar',
  template: `{{ initials() }}`,
  host: {
    class: 'avatar',
    '[style.background]': 'color()',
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
