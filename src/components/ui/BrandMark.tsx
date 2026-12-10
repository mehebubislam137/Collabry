export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Geometric hexagonal Purple C matching COLLABRY Purple Design System Board */}
      <path
        d="M16 2.5L27.5 9.1V13.6L22.2 16.6V12.2L16 8.6L9.8 12.2V19.8L16 23.4L22.2 19.8V17.3L27.5 18.4V22.9L16 29.5L4.5 22.9V9.1L16 2.5Z"
        fill="#8B5CF6"
      />
      <path
        d="M16 2.5L27.5 9.1L22.2 12.2L16 8.6L9.8 12.2L4.5 9.1L16 2.5Z"
        fill="#C4B5FD"
        fillOpacity="0.55"
      />
      <path
        d="M4.5 22.9L9.8 19.8L16 23.4L22.2 19.8L27.5 22.9L16 29.5L4.5 22.9Z"
        fill="#6D28D9"
        fillOpacity="0.85"
      />
    </svg>
  );
}
