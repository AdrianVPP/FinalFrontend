import { Directive, ElementRef, HostListener, inject, input } from '@angular/core';

/**
 * Hace que un elemento se pueda mover arrastrando su barra de título.
 * Uso: <div appDraggable=".title-bar"> ... </div>
 * Si no se indica selector, usa ".title-bar".
 */
@Directive({
  selector: '[appDraggable]',
  standalone: true,
})
export class DraggableDirective {
  readonly appDraggable = input<string>('');

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private x = 0;
  private y = 0;

  @HostListener('pointerdown', ['$event'])
  onPointerDown(e: PointerEvent): void {
    const selector = this.appDraggable() || '.title-bar';
    const target = e.target as HTMLElement;

    // Solo arrastra desde la barra de título y no desde sus botones
    if (!target.closest(selector) || target.closest('button')) return;
    if (!this.el.nativeElement.contains(target)) return;

    e.preventDefault();
    const inicioX = e.clientX - this.x;
    const inicioY = e.clientY - this.y;

    const mover = (ev: PointerEvent) => {
      this.x = ev.clientX - inicioX;
      this.y = ev.clientY - inicioY;
      this.el.nativeElement.style.transform = `translate(${this.x}px, ${this.y}px)`;
    };
    const soltar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
    };

    window.addEventListener('pointermove', mover);
    window.addEventListener('pointerup', soltar);
  }
}
