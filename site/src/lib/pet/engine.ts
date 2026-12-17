import type { PackEdge, PackGuard, PackState } from "@/lib/packs";
import type { PlayablePack } from "@/lib/pet/playable";
import { clipMs, playClip } from "@/lib/pet/sprite";

/**
 * A character living in a web page.
 *
 * This is the app's behaviour engine in miniature. It reads the same state graph from the
 * same pack and knows nothing about any particular character: which states exist, what
 * they do when clicked and how often they wander all come from `pack.json`. Change the
 * pack and the one on the website changes too.
 *
 * It keeps the app's manners. Sprite animation and walking are handed to the browser in
 * one go, a state sets at most one timer, and the only per-frame work is while falling.
 *
 * Coordinates: `x` is where the feet are, in pixels from the left of the host. `y` is how
 * far above the floor they are.
 */

type Side = "left" | "right";

export interface PetElements {
  /** Moved to the feet's position. Zero-sized. */
  root: HTMLElement;
  /** Mirrored about the feet when the character turns round. */
  flip: HTMLElement;
  /** Shows the art. */
  sprite: HTMLElement;
}

export interface PetOptions {
  atlases: string[];
  /** Screen pixels per art pixel; a whole number. */
  scale: number;
  /** Width of the floor, in pixels. */
  width: number;
  start: { x: number; y: number };
  onState?: (state: string) => void;
}

interface Context {
  distance: number | null;
  side: Side | null;
  edge: "floor";
}

const compare: Record<string, (a: number, b: number) => boolean> = {
  lt: (a, b) => a < b,
  lte: (a, b) => a <= b,
  gt: (a, b) => a > b,
  gte: (a, b) => a >= b,
  eq: (a, b) => a === b,
};

/** Half of what a character needs on either side of its feet, in art pixels. */
const HALF_BODY = 40;
/** How far a press may travel and still be a click, as in the app. */
const DRAG_THRESHOLD = 4;

export class PagePet {
  state: string;
  private x: number;
  private y: number;
  private facing: Side;
  private entered = 0;
  private timer = 0;
  private idleTimer = 0;
  private frame = 0;
  private walk: { from: number; to: number; began: number; ms: number; edge: Side | null } | null =
    null;
  private walkAnimation: Animation | null = null;
  private spriteAnimation: Animation | null = null;
  private context: Context = { distance: null, side: null, edge: "floor" };
  private pointer: { x: number; y: number; at: number } | null = null;
  private press: { dx: number; dy: number; startX: number; startY: number; dragging: boolean } | null =
    null;
  private lastClick = 0;
  private lastActivity = 0;
  private running = false;
  private options: PetOptions;

  constructor(
    private readonly pack: PlayablePack,
    private readonly elements: PetElements,
    options: PetOptions,
  ) {
    this.options = options;
    this.state = pack.brain.initialState;
    this.facing = pack.artFacing;
    this.x = options.start.x;
    this.y = options.start.y;
    this.place();
  }

  // ------------------------------------------------------------------ lifecycle

  /** Begins, or carries on after `pause`. Arrives by falling if it is off the floor. */
  run(): void {
    if (this.running) return;
    this.running = true;
    this.lastActivity = performance.now();
    this.armIdle();
    const falling = this.y > 1 ? this.stateMoving("fall") : undefined;
    this.enter(falling ?? (this.entered ? this.state : this.pack.brain.initialState));
  }

  /** Stops everything where it stands. */
  pause(): void {
    if (!this.running) return;
    this.settleWalk();
    this.running = false;
    this.press = null;
    window.clearTimeout(this.timer);
    window.clearTimeout(this.idleTimer);
    cancelAnimationFrame(this.frame);
    this.spriteAnimation?.pause();
  }

  /** Puts its feet on the floor without any fuss, for when nothing is to move. */
  stand(): void {
    this.y = 0;
    this.place();
  }

  destroy(): void {
    this.pause();
    this.spriteAnimation?.cancel();
  }

  resize(width: number, scale: number): void {
    if (width === this.options.width && scale === this.options.scale) return;
    this.settleWalk();
    this.options = { ...this.options, width, scale };
    this.x = this.clamp(this.x);
    this.place();
    if (this.running && this.walks(this.state)) this.enter(this.state);
  }

  setAtlases(atlases: string[]): void {
    this.options = { ...this.options, atlases };
    const at = this.spriteAnimation?.currentTime ?? 0;
    this.showClip();
    if (this.spriteAnimation) this.spriteAnimation.currentTime = at;
    if (!this.running) this.spriteAnimation?.pause();
  }

  /** Where its feet are on the screen, so it can carry on somewhere else. */
  feetOnScreen(): { x: number; y: number } {
    const box = this.elements.root.getBoundingClientRect();
    return { x: box.left, y: box.top };
  }

  // ------------------------------------------------------------------ the state graph

  private stateMoving(type: string): string | undefined {
    const states = Object.entries(this.pack.brain.states);
    return states.find(([, state]) => state.motion?.type === type)?.[0];
  }

  private walks(name: string): boolean {
    return this.pack.brain.states[name]?.motion?.type === "walk";
  }

  private enter(name: string): void {
    const state = this.pack.brain.states[name];
    if (!state || !this.running) return;

    this.settleWalk();
    window.clearTimeout(this.timer);
    cancelAnimationFrame(this.frame);
    this.state = name;
    this.entered = performance.now();

    if (state.facing === "toPointer" && this.context.side) this.facing = this.context.side;
    if (state.facing === "left" || state.facing === "right") this.facing = state.facing;

    const ms = this.duration(state);
    const motion = state.motion;
    this.showClip();

    if (motion?.type === "walk" && ms) {
      this.beginWalk(motion.speed ?? 20, motion.direction ?? "random", ms);
    } else if (motion?.type === "fall") {
      this.beginFall(motion.gravity ?? 900, motion.terminal ?? 700);
    } else if (ms) {
      this.timer = window.setTimeout(() => this.timeUp(), ms);
    }

    this.face();
    this.options.onState?.(name);
  }

  private duration(state: PackState): number | null {
    if (state.quiescent) return null;
    const clip = this.pack.clips[state.clip];
    if (state.duration === "clip") return clipMs(clip);
    if (state.duration) {
      const { minMs, maxMs, scaleBy } = state.duration;
      const pace = scaleBy ? (this.pack.brain.knobs[scaleBy] ?? 1) : 1;
      return (minMs + Math.random() * (maxMs - minMs)) / (pace || 1);
    }
    return clip.loops ? null : clipMs(clip);
  }

  private timeUp(): void {
    if (!this.send("state.timeout")) this.moveOn();
  }

  /** Takes one of the state's ordinary successors, by weight. */
  private moveOn(): void {
    const state = this.pack.brain.states[this.state];
    const open = state.next.filter((edge) => this.allows(edge.when));
    const weight = (edge: PackEdge) =>
      (edge.weight ?? 1) * (edge.weightBy ? (this.pack.brain.knobs[edge.weightBy] ?? 1) : 1);
    const total = open.reduce((sum, edge) => sum + weight(edge), 0);

    let roll = Math.random() * total;
    const next = open.find((edge) => (roll -= weight(edge)) <= 0) ?? open[open.length - 1];
    if (next) this.enter(next.state);
  }

  /** Delivers an event. Returns whether the character reacted to it. */
  private send(event: string, value?: number): boolean {
    if (!this.running) return false;
    for (const edge of this.pack.brain.states[this.state]?.interrupts ?? []) {
      const name = typeof edge.on === "string" ? edge.on : Object.keys(edge.on ?? {})[0];
      if (name !== event) continue;

      if (typeof edge.on === "object" && value !== undefined) {
        let wanted = edge.on[name];
        if (wanted && typeof wanted === "object" && "knob" in wanted) {
          wanted = this.pack.brain.knobs[String(wanted.knob)];
        }
        if (wanted === "left" || wanted === "right") {
          if ((wanted === "left" ? 0 : 1) !== value) continue;
        } else if (typeof wanted === "number") {
          if (event === "pointer.near" ? value > wanted : value < wanted) continue;
        } else continue;
      }
      if (!this.allows(edge.when)) continue;

      this.enter(edge.state);
      return true;
    }
    return false;
  }

  private allows(guard: PackGuard | undefined): boolean {
    if (!guard) return true;
    const [name, raw] = Object.entries(guard)[0] ?? [];
    const value = raw as never;
    switch (name) {
      case "all":
        return (value as PackGuard[]).every((g) => this.allows(g));
      case "any":
        return (value as PackGuard[]).some((g) => this.allows(g));
      case "not":
        return !this.allows(value as PackGuard);
      case "random":
        return Math.random() < (value as number);
      case "stateAge": {
        const { op, sec } = value as { op: string; sec: number };
        return compare[op](((performance.now() - this.entered) / 1000), sec);
      }
      case "pointerDistance": {
        const { op, px } = value as { op: string; px: number };
        return this.context.distance !== null && compare[op](this.context.distance, px);
      }
      case "pointerSide":
        return this.context.side === value;
      case "facing":
        return this.facing === value;
      case "onEdge":
        return this.context.edge === value;
      case "flag": {
        const flag = value as { name: string; value: boolean };
        return (this.pack.brain.flags[flag.name] ?? false) === flag.value;
      }
      case "timeOfDay": {
        const { from, to } = value as { from: string; to: string };
        const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
        const date = new Date();
        const now = date.getHours() * 60 + date.getMinutes();
        const [a, b] = [minutes(from), minutes(to)];
        return a <= b ? now >= a && now < b : now >= a || now < b;
      }
      case "lowPower":
        return value === false; // a browser does not say
      default:
        return false;
    }
  }

  // ------------------------------------------------------------------ moving

  private clamp(x: number): number {
    const half = HALF_BODY * this.options.scale;
    return Math.min(Math.max(x, half), Math.max(half, this.options.width - half));
  }

  private beginWalk(speed: number, direction: string, ms: number): void {
    const { width, scale } = this.options;
    const half = HALF_BODY * scale;
    let side: Side = Math.random() < 0.5 ? "left" : "right";
    if (direction === "left" || direction === "right") side = direction;
    else if (direction === "toPointer") side = this.context.side ?? this.facing;
    else if (direction === "away") side = this.context.side === "left" ? "right" : "left";
    else if (this.x <= half + 1) side = "right";
    else if (this.x >= width - half - 1) side = "left";
    this.facing = side;

    const pace = (speed * scale) / 1000;
    const wanted = this.x + (side === "left" ? -1 : 1) * pace * ms;
    const to = this.clamp(wanted);
    const walkMs = Math.abs(to - this.x) / pace;
    if (walkMs < 20) {
      this.timer = window.setTimeout(() => this.arrive(side), 0);
      return;
    }

    this.walk = { from: this.x, to, began: performance.now(), ms: walkMs, edge: to === wanted ? null : side };
    this.walkAnimation = this.elements.root.animate(
      [{ transform: this.at(this.x) }, { transform: this.at(to) }],
      { duration: walkMs, fill: "forwards" },
    );
    this.timer = window.setTimeout(() => this.arrive(this.walk?.edge ?? null), walkMs);
  }

  private arrive(edge: Side | null): void {
    this.settleWalk();
    if (edge && this.send("edge.reached", edge === "left" ? 0 : 1)) return;
    this.moveOn();
  }

  /** Adopts wherever the walk has got to, so nothing ever jumps. */
  private settleWalk(): void {
    if (!this.walk) return;
    const { from, to, began, ms } = this.walk;
    this.x = from + (to - from) * Math.min(1, (performance.now() - began) / ms);
    this.walk = null;
    this.place();
    this.walkAnimation?.cancel();
    this.walkAnimation = null;
  }

  private beginFall(gravity: number, terminal: number): void {
    let speed = 0;
    let last = performance.now();
    this.x = this.clamp(this.x);
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      speed = Math.min(terminal, speed + gravity * dt);
      this.y = Math.max(0, this.y - speed * dt);
      this.place();
      if (this.y > 0) this.frame = requestAnimationFrame(step);
      else if (!this.send("physics.landed")) this.moveOn();
    };
    this.frame = requestAnimationFrame(step);
  }

  private at(x: number): string {
    return `translate(${Math.round(x)}px, ${-Math.round(this.y)}px)`;
  }

  private place(): void {
    this.elements.root.style.transform = this.at(this.x);
  }

  private face(): void {
    this.elements.flip.style.transform = this.facing === this.pack.artFacing ? "" : "scaleX(-1)";
  }

  private showClip(): void {
    this.spriteAnimation = playClip(
      this.elements.sprite,
      this.pack,
      this.pack.brain.states[this.state].clip,
      this.options.atlases,
    );
  }

  // ------------------------------------------------------------------ the visitor

  /** Anything at all from the visitor, for characters that doze when left alone. */
  private armIdle(): void {
    const limits = Object.values(this.pack.brain.states).flatMap((state) =>
      state.interrupts.flatMap((edge) => {
        if (typeof edge.on !== "object" || !("user.idle" in edge.on)) return [];
        const value = edge.on["user.idle"];
        if (typeof value === "number") return [value];
        return [this.pack.brain.knobs[String((value as { knob: string }).knob)]];
      }),
    );
    if (limits.length === 0) return;
    const limit = Math.max(...limits);
    const check = () => {
      const idle = (performance.now() - this.lastActivity) / 1000;
      if (idle >= limit) this.send("user.idle", idle);
      // One wake for exactly the time that is left, never a regular poll.
      this.idleTimer = window.setTimeout(check, Math.max(5, limit - idle) * 1000);
    };
    this.idleTimer = window.setTimeout(check, limit * 1000);
  }

  pointerMoved(clientX: number, clientY: number): void {
    const now = performance.now();
    this.lastActivity = now;
    if (!this.running) return;

    if (this.press) {
      this.drag(clientX, clientY);
      return;
    }

    const box = this.elements.sprite.getBoundingClientRect();
    const dx = Math.max(box.left - clientX, 0, clientX - box.right);
    const dy = Math.max(box.top - clientY, 0, clientY - box.bottom);
    this.context.distance = Math.hypot(dx, dy);
    this.context.side = clientX < (box.left + box.right) / 2 ? "left" : "right";

    const before = this.pointer;
    this.pointer = { x: clientX, y: clientY, at: now };
    const dt = before ? now - before.at : 0;
    if (before && dt >= 4 && dt <= 250) {
      const speed = (Math.hypot(clientX - before.x, clientY - before.y) / dt) * 1000;
      if (this.send("pointer.fast", speed)) return;
    }

    if (
      this.pack.brain.states[this.state].facing === "toPointer" &&
      this.facing !== this.context.side
    ) {
      this.facing = this.context.side;
      this.face();
    }
    this.send("pointer.near", this.context.distance);
  }

  pointerEntered(): void {
    if (!this.press) this.send("pointer.enter");
  }

  pointerLeft(): void {
    if (!this.press) this.send("pointer.exit");
  }

  pressed(clientX: number, clientY: number): void {
    if (!this.running) return;
    const feet = this.feetOnScreen();
    this.press = {
      dx: feet.x - clientX,
      dy: feet.y - clientY,
      startX: clientX,
      startY: clientY,
      dragging: false,
    };
  }

  private drag(clientX: number, clientY: number): void {
    const press = this.press;
    if (!press) return;
    if (!press.dragging) {
      if (Math.hypot(clientX - press.startX, clientY - press.startY) < DRAG_THRESHOLD) return;
      press.dragging = true;
    }
    if (!this.held()) {
      this.send("pointer.grab");
      if (!this.held()) return;
    }
    // Move by the difference between where the feet are and where the hand wants them,
    // which stays right even if the page scrolls mid-drag.
    const feet = this.feetOnScreen();
    this.x += clientX + press.dx - feet.x;
    this.y -= clientY + press.dy - feet.y;
    this.place();
  }

  private held(): boolean {
    return this.pack.brain.states[this.state].motion?.type === "drag";
  }

  released(): void {
    const press = this.press;
    this.press = null;
    if (!press || !this.running) return;
    if (press.dragging) {
      this.y = Math.max(0, this.y);
      if (this.held() && !this.send("pointer.release")) this.moveOn();
      return;
    }
    this.clicked();
  }

  /** A click, a tap, or Enter on the keyboard. */
  clicked(): void {
    const now = performance.now();
    this.lastActivity = now;
    const double = now - this.lastClick < 400;
    this.lastClick = now;
    this.send(double ? "pointer.doubleClick" : "pointer.click");
  }
}
