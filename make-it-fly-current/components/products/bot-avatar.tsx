const colors = [
  ["#55beaa", "#52baa6", "#4fb6a2"],
  ["#8d60fc", "#885bfa", "#8356f8"],
  ["#f3469d", "#f04199", "#ed3c95"],
];

export function BotAvatar({ index, size = 56, color }: { index: number; size?: number; color?: string }) {
  const variant = index % 3;
  const [light, base, dark] = colors[variant];
  const gradient = `bot-avatar-${index}-${size}`;

  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id={gradient} x1="25%" y1="0%" x2="75%" y2="100%">
          <stop stopColor={light} />
          <stop offset=".5" stopColor={base} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      <g fill={color ?? `url(#${gradient}) ${base}`}>
        {variant === 0 && <circle cx="50" cy="50" r="47.5" />}
        {variant === 1 && <rect x="11" y="11" width="78" height="78" rx="8" transform="rotate(-19 50 50)" />}
        {variant === 2 && (
          <path
            transform="translate(-2.5 0) scale(1.05 1)"
            d="M31 18 C36 -3 64 -3 69 18 C89 11 103 33 88 50 C103 67 89 89 69 82
               C64 103 36 103 31 82 C11 89 -3 67 12 50 C-3 33 11 11 31 18Z"
          />
        )}
      </g>
      <g fill="white" transform="rotate(-19 57 47)">
        <rect x="44" y="36" width="9" height="22" rx="4.5" />
        <rect x="61" y="36" width="9" height="22" rx="4.5" />
      </g>
    </svg>
  );
}
