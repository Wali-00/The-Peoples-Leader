/**
 * Life points of a fighter.
 * Rules of the game: life never grows back during a fight.
 * Only refill() (after a mission) makes it full again.
 */
export class Health {
  readonly max: number;
  private value: number;
  private readonly listeners = new Set<(value: number, max: number) => void>();

  constructor(max: number) {
    this.max = max;
    this.value = max;
  }

  get current(): number {
    return this.value;
  }

  get isDead(): boolean {
    return this.value <= 0;
  }

  /** 0..1, for drawing the life bar. */
  get ratio(): number {
    return this.value / this.max;
  }

  damage(amount: number): void {
    if (this.isDead) return;
    this.value = Math.max(0, this.value - amount);
    this.emit();
  }

  refill(): void {
    this.value = this.max;
    this.emit();
  }

  /** Observer pattern: the life bar listens and redraws when life changes. */
  subscribe(fn: (value: number, max: number) => void): () => void {
    this.listeners.add(fn);
    fn(this.value, this.max);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) fn(this.value, this.max);
  }
}
