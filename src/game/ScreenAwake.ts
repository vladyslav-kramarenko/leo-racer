/** Keep the display awake only while a visible driving session needs it.
 * A browser may decline or revoke a lock (e.g. low battery or OS policy). */
export class ScreenAwake {
  private wanted = false;
  private pending = false;
  private lock: WakeLockSentinel | null = null;

  constructor(
    private readonly request: (() => Promise<WakeLockSentinel>) | undefined,
    private readonly report: (status: string) => void = () => {},
  ) {
    this.report(request ? 'idle' : 'unsupported');
  }

  setActive(active: boolean): void {
    this.wanted = active;
    if (!this.request) return;
    if (!active) {
      const lock = this.lock;
      this.lock = null;
      if (lock) void lock.release().catch(() => {});
      this.report('idle');
      return;
    }
    this.retry();
  }

  /** Retry on lifecycle changes or an actual user gesture, not every animation frame. */
  retry(): void {
    if (!this.request || !this.wanted || this.pending || (this.lock && !this.lock.released)) return;
    this.pending = true;
    void this.acquire();
  }

  private async acquire(): Promise<void> {
    try {
      const lock = await this.request!();
      if (!this.wanted) {
        await lock.release();
        return;
      }
      if (lock.released) {
        this.report('released');
        return;
      }
      this.lock = lock;
      lock.addEventListener('release', () => {
        if (this.lock !== lock) return;
        this.lock = null;
        this.report(this.wanted ? 'released' : 'idle');
      });
      this.report('active');
    } catch {
      this.report(this.wanted ? 'unavailable' : 'idle');
    } finally {
      this.pending = false;
    }
  }
}
