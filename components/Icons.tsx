// One stroke family (2.25px, round joins) for every icon. All decorative: aria-hidden.
type P = { className?: string };
const base = (className = "size-7") => ({
  className,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.25,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
  focusable: false,
});

export const CameraIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M3 8.5h3.5L8.5 5h7l2 3.5H21V19H3z" />
    <circle cx="12" cy="13" r="3.5" />
  </svg>
);
export const UploadIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" />
    <path d="M4 14v5h16v-5" />
  </svg>
);
export const CaptionsIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="M7 11h6M15.5 11H17M7 15h3M12.5 15H17" />
  </svg>
);
export const MicIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
  </svg>
);
export const StopIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <rect x="6" y="6" width="12" height="12" rx="2.5" />
  </svg>
);
export const PlayIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M7 4.5v15l12-7.5z" />
  </svg>
);
export const PauseIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M8 5v14M16 5v14" />
  </svg>
);
export const RepeatIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3" />
    <path d="M18.5 3v4h-4M5.5 21v-4h4" />
  </svg>
);
export const SpeedIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M4 17a8 8 0 1 1 16 0" />
    <path d="m12 17 4-5" />
  </svg>
);
export const BackIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M14.5 5 7.5 12l7 7" />
  </svg>
);
export const SlidersIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="17" r="2" />
  </svg>
);
export const ChevronIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);
export const DownloadIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" />
    <path d="M4 19h16" />
  </svg>
);
export const EraseIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M5 7h14M9.5 7V4.5h5V7M7 7l1 13h8l1-13" />
  </svg>
);
export const SendIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="M4 12h14M13 6l6 6-6 6" />
  </svg>
);
export const KeyboardIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
    <path d="M6.5 10h1M10.5 10h1M14.5 10h1M8 14h8" />
  </svg>
);
export const CheckIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
export const QuizIcon = ({ className }: P) => (
  <svg {...base(className)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.6v.4" />
    <path d="M12 17h.01" />
  </svg>
);
