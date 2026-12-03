import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { Observable } from 'rxjs';

@Component({
  selector: 'app-confirm-dialog',
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Підтвердження</h2>
    <mat-dialog-content>{{ message }}</mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button [mat-dialog-close]="false">Скасувати</button>
      <button mat-flat-button [mat-dialog-close]="true">Так</button>
    </mat-dialog-actions>
  `,
})
export class ConfirmDialog {
  message = inject<string>(MAT_DIALOG_DATA);
}

export function confirm(dialog: MatDialog, message: string): Observable<boolean | undefined> {
  return dialog.open(ConfirmDialog, { data: message }).afterClosed();
}
