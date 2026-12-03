import { Component, Injectable, input, model } from '@angular/core';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';

@Injectable()
class UkPaginatorIntl extends MatPaginatorIntl {
  override itemsPerPageLabel = 'На сторінці:';
  override firstPageLabel = 'Перша сторінка';
  override lastPageLabel = 'Остання сторінка';
  override nextPageLabel = 'Наступна сторінка';
  override previousPageLabel = 'Попередня сторінка';
  override getRangeLabel = (page: number, pageSize: number, length: number) => {
    if (length === 0) return '0 з 0';
    const start = page * pageSize;
    return `${start + 1} – ${Math.min(start + pageSize, length)} з ${length}`;
  };
}

@Component({
  selector: 'app-pager',
  imports: [MatPaginatorModule],
  providers: [{ provide: MatPaginatorIntl, useClass: UkPaginatorIntl }],
  template: `
    @if (total() > pageSize()) {
      <mat-paginator [length]="total()" [pageIndex]="page() - 1" [pageSize]="pageSize()" hidePageSize
                     (page)="page.set($event.pageIndex + 1)" aria-label="Сторінки" />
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
