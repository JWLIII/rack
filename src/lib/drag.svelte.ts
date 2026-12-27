// Drag a row by its handle to reorder a list. Works by touch and scrolls the page near its edges.
export class DragList {
  list: HTMLElement | undefined = $state();
  drag = $state<{ from: number; to: number; dy: number; h: number } | null>(null);
  private mids: number[] = [];
  private scroller: HTMLElement | null = null;
  private startY = 0; private startScroll = 0; private y = 0; private moved = false; private frame = 0;
  constructor(private onmove: (from: number, to: number) => void) {}

  down = (e: PointerEvent, i: number) => {
    if (e.button || !this.list) return;
    e.stopPropagation(); // keep the swipe gesture out of it
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    this.scroller = this.list.closest('.page, .content');
    this.mids = [...this.list.children].map((c) => { const r = c.getBoundingClientRect(); return r.top + r.height / 2; });
    this.startY = this.y = e.clientY; this.startScroll = this.scroller?.scrollTop ?? 0; this.moved = false;
    this.drag = { from: i, to: i, dy: 0, h: (this.list.children[i] as HTMLElement).offsetHeight };
    this.frame = requestAnimationFrame(this.tick);
  };
  private tick = () => {
    if (!this.drag) return;
    const s = this.scroller, y = this.y;
    if (s && this.moved) {
      const r = s.getBoundingClientRect(), edge = 90;
      if (y < r.top + edge) s.scrollTop -= Math.min(12, (r.top + edge - y) / 6);
      else if (y > r.bottom - edge) s.scrollTop += Math.min(12, (y - r.bottom + edge) / 6);
      this.place();
    }
    this.frame = requestAnimationFrame(this.tick);
  };
  private place() {
    const d = this.drag;
    if (!d) return;
    const dy = this.y - this.startY + ((this.scroller?.scrollTop ?? 0) - this.startScroll);
    const mid = this.mids[d.from] + dy;
    this.drag = { ...d, dy, to: this.mids.filter((m, i) => i !== d.from && m < mid).length };
  }
  move = (e: PointerEvent) => {
    if (!this.drag) return;
    this.y = e.clientY;
    if (Math.abs(this.y - this.startY) > 5) this.moved = true;
    if (this.moved) this.place();
  };
  up = () => this.end(false);
  cancel = () => this.end(true);
  private end(cancelled: boolean) {
    cancelAnimationFrame(this.frame);
    const d = this.drag;
    this.drag = null;
    if (d && this.moved && !cancelled && d.to !== d.from) this.onmove(d.from, d.to);
    setTimeout(() => (this.moved = false), 60); // only the click right after a drag is ignored
  }
  offset(i: number) {
    const d = this.drag;
    if (!d) return 0;
    if (i === d.from) return d.dy;
    if (i > d.from && i <= d.to) return -d.h;
    if (i < d.from && i >= d.to) return d.h;
    return 0;
  }
  /** True if the click that follows was the end of a drag, not a tap. */
  wasDrag() { return this.moved; }
}
