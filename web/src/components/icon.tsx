// The prototype's icon set, drawn on a 24px grid with round 1.8px strokes.
const PATHS = {
  home: "M3.5 10.2 12 3.5l8.5 6.7V19.5a1 1 0 0 1-1 1H15v-6H9v6H4.5a1 1 0 0 1-1-1z",
  search: "M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM20 20l-4.2-4.2",
  plus: "M12 5v14M5 12h14",
  chat: "M20.5 11.5a8 8 0 0 1-11.7 7.1L4 20l1.3-4.4a8 8 0 1 1 15.2-4.1z",
  user: "M15.8 8.5a3.8 3.8 0 1 1-7.6 0 3.8 3.8 0 0 1 7.6 0ZM4.5 20.5a7.5 7.5 0 0 1 15 0",
  back: "M15 5l-7 7 7 7",
  shield: "M12 3 4.5 6v5.8c0 4.4 3.2 8.2 7.5 9.2 4.3-1 7.5-4.8 7.5-9.2V6zM8.7 12l2.3 2.3 4.3-4.6",
  check: "m5 12.5 4.5 4.5L19 7.5",
  pin: "M12 21s6.5-5.8 6.5-11.2a6.5 6.5 0 0 0-13 0C5.5 15.2 12 21 12 21zM14.4 9.8a2.4 2.4 0 1 1-4.8 0 2.4 2.4 0 0 1 4.8 0Z",
  bed: "M3 18.5v-13M3 14.5h18v4M21 14.5v-2.5a3 3 0 0 0-3-3h-7v5.5M9 11.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z",
  ticket: "M3.5 6.5h17v3.7a1.8 1.8 0 0 0 0 3.6v3.7h-17v-3.7a1.8 1.8 0 0 0 0-3.6zM14.5 7v1.5M14.5 11.2v1.6M14.5 15.5V17",
  car: "M4 16v-3.8l1.9-4.7A2 2 0 0 1 7.8 6.2h8.4a2 2 0 0 1 1.9 1.3l1.9 4.7V16a1 1 0 0 1-1 1h-.6M5.6 17H5a1 1 0 0 1-1-1M4 12.2h16M9.4 17h5.2M9.4 17a1.9 1.9 0 1 1-3.8 0 1.9 1.9 0 0 1 3.8 0ZM18.4 17a1.9 1.9 0 1 1-3.8 0 1.9 1.9 0 0 1 3.8 0Z",
  tag: "M3.5 12.3V4.5a1 1 0 0 1 1-1h7.8l8.7 8.7a1 1 0 0 1 0 1.4l-7.4 7.4a1 1 0 0 1-1.4 0zM9.5 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z",
  arrow: "M4.5 12h15M13.5 6l6 6-6 6",
  x: "M6 6l12 12M18 6 6 18",
  lock: "M7.2 10.5h9.6a2.2 2.2 0 0 1 2.2 2.2v5.6a2.2 2.2 0 0 1-2.2 2.2H7.2A2.2 2.2 0 0 1 5 18.3v-5.6a2.2 2.2 0 0 1 2.2-2.2ZM8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5",
  info: "M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0ZM12 11v5.2M12 7.8h.01",
  minus: "M5 12h14",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  flag: "M5 21V4.5M5 4.5h11l-2 4 2 4H5",
  camera: "M4.5 7.5h3l1.5-2.5h6l1.5 2.5h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1ZM15.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z",
  cal: "M6 5h12a2.5 2.5 0 0 1 2.5 2.5v10.5a2.5 2.5 0 0 1-2.5 2.5H6a2.5 2.5 0 0 1-2.5-2.5V7.5A2.5 2.5 0 0 1 6 5ZM3.5 10h17M8 3v4M16 3v4",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "h-[22px] w-[22px]", strokeWidth = 1.8 }: { name: IconName; className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={`flex-none ${className}`} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
