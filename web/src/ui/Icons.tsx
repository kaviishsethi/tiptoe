export const Tick = () => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M4 13l5 5L20 6"
      fill="none"
      stroke="currentColor"
      strokeWidth="4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const Lock = ({ open = false }: { open?: boolean }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d={open ? 'M7 11V7.5a5 5 0 0 1 9.6-2' : 'M7 11V7.5a5 5 0 0 1 10 0V11'}
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
    />
    <rect x="3.5" y="10.5" width="17" height="11.5" rx="3" fill="currentColor" />
  </svg>
);

/** The lock drawn large, 140 by 160, for dark backgrounds. */
export const BigLock = () => (
  <g className="big-lock">
    <path d="M32 72V46a38 38 0 0 1 76 0v26" fill="none" strokeWidth="18" strokeLinecap="round" />
    <rect y="66" width="140" height="88" rx="16" />
    <circle cx="70" cy="104" r="11" />
    <path d="M70 104v22" fill="none" strokeWidth="10" strokeLinecap="round" />
  </g>
);
