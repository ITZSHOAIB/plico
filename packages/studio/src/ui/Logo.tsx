/** The Plico mark: a page with a folded corner. The original is `product/brand/logo.svg`. */
export function Logo({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 104 104" aria-hidden="true" className={`shrink-0 ${className}`}>
      <rect width="104" height="104" rx="24" fill="#0f6e5c" />
      <path d="M67 11 93 37H73a6 6 0 0 1-6-6Z" fill="#62bfa8" />
      <path
        d="M31 76V30h19c11 0 18 6 18 15.5S61 61 50 61h-9v15Zm10-24h8c6 0 9-2.5 9-6.5S55 39 49 39h-8Z"
        fill="#fff"
      />
    </svg>
  );
}
