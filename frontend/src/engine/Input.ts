/** The buttons of the mouse by their number. */
const BUTTONS: Record<number, string> = { 0: "MouseLeft", 2: "MouseRight" };
/** So many ms after Esc the browser lets the mouse be locked again. */
const PATIENCE = 1400;

/**
 * Reads the keyboard and mouse. The game asks it every frame:
 * "is W held?", "was Space just pressed?", "how far did the mouse move?".
 * The buttons of the mouse are keys, too: 'MouseLeft' and 'MouseRight'.
 */
export class Input {
  private readonly held = new Set<string>();
  private readonly pressed = new Set<string>();
  private mouseX = 0;
  private mouseY = 0;
  private wheel = 0;
  private readonly target: HTMLElement;
  private retry = 0;
  /** False while something on the screen needs the cursor, e.g. the menu of a shop. */
  mayLock: () => boolean = () => true;

  constructor(target: HTMLElement) {
    this.target = target;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("mousemove", this.onMouseMove);
    window.addEventListener("mousedown", this.onButtonDown);
    window.addEventListener("mouseup", this.onButtonUp);
    target.addEventListener("contextmenu", this.noMenu);
    target.addEventListener("wheel", this.onWheel, { passive: true });
    target.addEventListener("click", this.lockMouse);
  }

  /** True while the key is held. Codes look like 'KeyW', 'ShiftLeft', 'Space'. */
  isDown(code: string): boolean {
    return this.held.has(code);
  }

  /** True once, on the frame the key went down. */
  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  /** Mouse movement since the last frame (only while no menu needs the mouse). */
  mouseDelta(): { x: number; y: number } {
    return { x: this.mouseX, y: this.mouseY };
  }

  wheelDelta(): number {
    return this.wheel;
  }

  /** Called by the game at the end of each frame. */
  endFrame(): void {
    this.pressed.clear();
    this.mouseX = 0;
    this.mouseY = 0;
    this.wheel = 0;
  }

  /** Hides the cursor so the mouse turns the camera. The browser needs a click for this. */
  lockMouse = (): void => {
    clearTimeout(this.retry);
    if (!this.mayLock()) return;
    // the button that was clicked last must not hear the Enter key of the game
    (document.activeElement as HTMLElement | null)?.blur();
    if (document.pointerLockElement === this.target) return;
    // for a second after Esc the browser refuses: ask once more, then with the next key or click
    this.askForMouse().catch(() => {
      this.retry = setTimeout(() => {
        if (this.mayLock()) this.askForMouse().catch(() => {});
      }, PATIENCE);
    });
  };

  private async askForMouse(): Promise<void> {
    await this.target.requestPointerLock?.();
  }

  get mouseLocked(): boolean {
    return document.pointerLockElement === this.target;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement) return; // he types, e.g. the name of a save
    if (!e.repeat) this.pressed.add(e.code);
    this.held.add(e.code);
    if (e.code === "Space") e.preventDefault(); // stop page scrolling
    if (e.code.endsWith("Enter") && this.mouseLocked) e.preventDefault(); // no button is meant
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.held.delete(e.code);
  };

  private onBlur = (): void => {
    this.held.clear(); // switching windows should not leave a key stuck
  };

  private onMouseMove = (e: MouseEvent): void => {
    // the browser has not given the mouse away yet: the camera turns all the same
    if (!this.mouseLocked && !this.mayLock()) return;
    this.mouseX += e.movementX;
    this.mouseY += e.movementY;
  };

  /** Only a press that is meant for the game, not one on a menu. */
  private onButtonDown = (e: MouseEvent): void => {
    const code = BUTTONS[e.button];
    const here = this.mouseLocked || (this.mayLock() && this.target.contains(e.target as Node));
    if (!code || !here) return;
    this.pressed.add(code);
    this.held.add(code);
  };

  private onButtonUp = (e: MouseEvent): void => {
    this.held.delete(BUTTONS[e.button]);
  };

  /** The right button blocks a blow; the browser must not open its own menu. */
  private noMenu = (e: Event): void => e.preventDefault();

  private onWheel = (e: WheelEvent): void => {
    this.wheel += e.deltaY;
  };

  dispose(): void {
    clearTimeout(this.retry);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("mousemove", this.onMouseMove);
    window.removeEventListener("mousedown", this.onButtonDown);
    window.removeEventListener("mouseup", this.onButtonUp);
    this.target.removeEventListener("contextmenu", this.noMenu);
    this.target.removeEventListener("wheel", this.onWheel);
    this.target.removeEventListener("click", this.lockMouse);
    if (this.mouseLocked) document.exitPointerLock();
  }
}
