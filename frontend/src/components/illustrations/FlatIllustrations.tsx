export function HeroDeliveryIllustration({
  className = "w-full max-w-[260px] h-auto",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 280 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="16" y="24" width="248" height="152" rx="24" fill="#FFFBF5" />
      <circle cx="88" cy="112" r="44" fill="#FFE8D6" />
      <rect x="128" y="64" width="84" height="58" rx="12" fill="#EA580C" />
      <rect x="142" y="78" width="56" height="8" rx="4" fill="#FFFBF5" />
      <rect x="142" y="94" width="36" height="8" rx="4" fill="#FFE8D6" />
      <path
        d="M52 138H224"
        stroke="#1C1917"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle
        cx="94"
        cy="138"
        r="16"
        fill="#FFFFFF"
        stroke="#1C1917"
        strokeWidth="3"
      />
      <circle cx="94" cy="138" r="5" fill="#EA580C" />
      <circle
        cx="194"
        cy="138"
        r="16"
        fill="#FFFFFF"
        stroke="#1C1917"
        strokeWidth="3"
      />
      <circle cx="194" cy="138" r="5" fill="#EA580C" />
      <path
        d="M110 138H178L192 110H126L110 138Z"
        fill="#FFFFFF"
        stroke="#1C1917"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <rect x="52" y="46" width="56" height="24" rx="12" fill="#16A34A" />
      <circle cx="64" cy="58" r="4" fill="#FFFFFF" />
      <rect x="74" y="55" width="24" height="6" rx="3" fill="#FFFFFF" />
    </svg>
  );
}

export function EmptyCartIllustration({
  className = "w-44 h-44",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="100" cy="100" r="76" fill="#FFE8D6" />
      <rect
        x="58"
        y="66"
        width="84"
        height="76"
        rx="16"
        fill="#FFFFFF"
        stroke="#1C1917"
        strokeWidth="3"
      />
      <path
        d="M78 66V56C78 44.9543 86.9543 36 98 36H102C113.046 36 122 44.9543 122 56V66"
        stroke="#EA580C"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect x="76" y="92" width="48" height="8" rx="4" fill="#F1EDE8" />
      <rect x="84" y="108" width="32" height="8" rx="4" fill="#F1EDE8" />
    </svg>
  );
}

export function EmptyOrdersIllustration({
  className = "w-44 h-44",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="100" cy="100" r="76" fill="#FFE8D6" />
      <rect
        x="60"
        y="46"
        width="80"
        height="108"
        rx="16"
        fill="#FFFFFF"
        stroke="#1C1917"
        strokeWidth="3"
      />
      <rect x="76" y="68" width="48" height="10" rx="5" fill="#EA580C" />
      <rect x="76" y="92" width="48" height="8" rx="4" fill="#F1EDE8" />
      <rect x="76" y="110" width="36" height="8" rx="4" fill="#F1EDE8" />
      <rect x="76" y="128" width="42" height="8" rx="4" fill="#F1EDE8" />
    </svg>
  );
}

export function AuthPanelIllustration({
  className = "w-full max-w-[320px] h-auto",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 320 260"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="20" y="20" width="280" height="220" rx="24" fill="#FFFBF5" />
      <circle cx="160" cy="128" r="70" fill="#FFE8D6" />
      <rect
        x="86"
        y="74"
        width="148"
        height="112"
        rx="18"
        fill="#FFFFFF"
        stroke="#1C1917"
        strokeWidth="3"
      />
      <rect x="108" y="96" width="60" height="12" rx="6" fill="#EA580C" />
      <rect x="108" y="122" width="104" height="10" rx="5" fill="#F1EDE8" />
      <rect x="108" y="142" width="84" height="10" rx="5" fill="#F1EDE8" />
      <circle cx="218" cy="84" r="22" fill="#16A34A" />
      <path
        d="M210 84L216 90L227 78"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
