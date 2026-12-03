/** Učitavanje: Korner znak u krugu koji se vrti. */
export function Loader({ className = "py-12" }: { className?: string }) {
  return (
    <div
      className={`flex w-full items-center justify-center ${className}`}
      role="status"
      aria-busy="true"
      aria-label="Učitavanje"
    >
      <div className="relative size-16">
        <span className="absolute inset-0 rounded-full border-[3px] border-primary/15" />
        <span className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-t-primary border-r-primary/60" />
        <img
          src="/korner-logo.png"
          alt=""
          className="absolute inset-[7px] size-[calc(100%-14px)] animate-pulse rounded-full bg-white object-cover"
        />
      </div>
    </div>
  );
}
