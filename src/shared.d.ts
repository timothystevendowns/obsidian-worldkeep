declare module '*/globe.js';
declare module '*/timeline.js';
interface Window {
  WorldkeepGlobe(el: HTMLElement, data: any, env: Record<string, unknown>): void;
  WorldkeepTimeline(el: HTMLElement, data: any, env: Record<string, unknown>): void;
}
/** A script for a worker, built on its own, as text. */
declare module 'worker:*' { const source: string; export default source; }
/** The program AIs talk to, built on its own, as text. */
declare module 'server:*' { const source: string; export default source; }
declare module '*.md' { const words: string; export default words; }
declare module '*.png' { const url: string; export default url; }
declare module '*.webp' { const url: string; export default url; }
/** A file as it is written, as text. */
declare module 'text:*' { const words: string; export default words; }
declare module '*/plan.js';
