import React from 'react';

export const MILEPOST_SIZE = 28;

export default function Milepost({ color, hollow = false }) {
  const iconColor = color || 'var(--color-primary)';

  return (
    <svg
      viewBox="0 0 1024 1024"
      version="1.1"
      xmlns="http://www.w3.org/2000/svg"
      width={MILEPOST_SIZE}
      height={MILEPOST_SIZE}
    >
      <path
        fill={hollow ? 'none' : iconColor}
        stroke={hollow ? iconColor : undefined}
        strokeWidth={hollow ? 2 : undefined}
        vectorEffect={hollow ? 'non-scaling-stroke' : undefined}
        d="M571.733333 153.6l298.666667 298.666667c34.133333 34.133333 34.133333 85.333333 0 119.466666l-298.666667 298.666667c-34.133333 34.133333-85.333333 34.133333-119.466666 0l-298.666667-298.666667c-34.133333-34.133333-34.133333-85.333333 0-119.466666l298.666667-298.666667c34.133333-34.133333 85.333333-34.133333 119.466666 0z"
      ></path>
    </svg>
  );
}
