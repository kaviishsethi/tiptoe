export const Tick = () => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 13l5 5L20 6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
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
