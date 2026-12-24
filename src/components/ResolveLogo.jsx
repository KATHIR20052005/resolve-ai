export function ResolveLogo({ size = 32, className = '' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="10" fill="#10203E" stroke="#1E355E" strokeWidth="1" />
      <path
        d="M19.5 11.5C17.2 11.5 15.8 13.1 15.8 14.9C13.9 15.2 12.6 16.8 12.6 18.8C12.6 19.9 13 20.9 13.7 21.6C13.2 22.4 13 23.4 13.2 24.4C13.6 26.2 15.1 27.5 17 27.7C17.6 28.4 18.5 28.8 19.5 28.8V11.5Z"
        stroke="#FFFFFF"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M15.8 17.3H17.8M14.4 22.5H17.6M19.5 15.2H24.2M19.5 20H26.4M19.5 24.8H23.8"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="25.5" cy="15.2" r="1.8" fill="#5EEAD4" />
      <circle cx="27.8" cy="20" r="1.8" fill="#FFFFFF" />
      <circle cx="25.1" cy="24.8" r="1.8" fill="#5EEAD4" />
    </svg>
  );
}
