import React from 'react';

export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        width="36"
        height="36"
        rx="9"
        className="fill-[#166534] dark:fill-[#15803D]"
      />
      {/* Protective bowl / vessel arc symbolizing food rescue */}
      <path
        d="M8.5 20.5C8.5 25.1944 12.7533 28.5 18 28.5C23.2467 28.5 27.5 25.1944 27.5 20.5H8.5Z"
        className="fill-[#DCFCE7] opacity-90"
      />
      {/* Sprouting twin leaf symbolizing growth (نماء) */}
      <path
        d="M18 20.5V11.5M18 15.5C18 11.8 14.5 9.2 10.5 9.8C10.8 13.8 13.8 16.5 18 15.5ZM18 13.5C18 9.8 21.5 7.2 25.5 7.8C25.2 11.8 22.2 14.5 18 13.5Z"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
