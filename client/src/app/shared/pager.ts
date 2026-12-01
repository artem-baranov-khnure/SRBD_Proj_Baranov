import { Component, input, model } from '@angular/core';
import { MatPaginatorModule } from '@angular/material/paginator';

@Component({
  selector: 'app-pager',
  imports: [MatPaginatorModule],
  template: `
    @if (total() > pageSize()) {
      <mat-paginator [length]="total()" [pageIndex]="page() - 1" [pageSize]="pageSize()" hidePageSize
                     (page)="page.set($event.pageIndex + 1)" aria-label="Pages" />
    }
  `,
  styles: `
    :host { display: block; margin-top: 12px; }
    mat-paginator { background: transparent; }
  `,
})
export class Pager {
  total = input(0);
  pageSize = input(12);
  page = model(1);
}
