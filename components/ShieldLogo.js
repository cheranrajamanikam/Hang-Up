/**
 * Minimal HangUp brand shield SVG mark.
 */
export default function ShieldLogo({ size = 22, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 2.5L4.5 5.8V11.6C4.5 16.45 7.7 20.82 12 22C16.3 20.82 19.5 16.45 19.5 11.6V5.8L12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M9 12.2L11.2 14.3L15.4 9.9"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
