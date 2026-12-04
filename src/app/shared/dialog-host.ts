import { Component, inject } from '@angular/core';
import { DialogService } from './dialog.service';
import { DraggableDirective } from './draggable.directive';

@Component({
  selector: 'app-dialog-host',
  standalone: true,
  imports: [DraggableDirective],
  template: `
    @if (dialogo.estado(); as d) {
      <div class="dlg-backdrop">
        <div class="dlg" appDraggable=".dlg-title" role="alertdialog" aria-modal="true">
          <div class="dlg-title">
            <span>VSIAF</span>
            <button type="button" aria-label="Cerrar" (click)="dialogo.cerrar(false)">✕</button>
          </div>
          <div class="dlg-body">
            <span class="dlg-icon">i</span>
            <p>{{ d.mensaje }}</p>
          </div>
          <div class="dlg-actions">
            <button type="button" class="dlg-btn" (click)="dialogo.cerrar(true)">Aceptar</button>
            @if (d.tipo === 'confirmar') {
              <button type="button" class="dlg-btn" (click)="dialogo.cerrar(false)">
                Cancelar
              </button>
            }
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .dlg-backdrop {
        position: fixed;
        inset: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(0, 0, 0, 0.25);
        z-index: 2000;
      }
      .dlg {
        min-width: 340px;
        max-width: 90vw;
        background: #fff;
        border: 1px solid #8a8a8a;
        box-shadow: 0 8px 30px rgba(0, 0, 0, 0.45);
        font-size: 13px;
      }
      .dlg-title {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 6px 10px;
        background: #f3f3f3;
        cursor: move;
        user-select: none;
      }
      .dlg-title button {
        border: 0;
        background: transparent;
        cursor: pointer;
        font-size: 14px;
      }
      .dlg-body {
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 22px 20px;
      }
      .dlg-icon {
        flex: none;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        background: #0a78d7;
        color: #fff;
        font-weight: 700;
        font-size: 20px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .dlg-body p {
        margin: 0;
      }
      .dlg-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        padding: 14px 16px;
        background: #f3f3f3;
      }
      .dlg-btn {
        min-width: 90px;
        padding: 5px 12px;
        border: 1px solid #0a78d7;
        background: #e5f1fb;
        cursor: pointer;
      }
    `,
  ],
})
export class DialogHost {
  protected readonly dialogo = inject(DialogService);
}
