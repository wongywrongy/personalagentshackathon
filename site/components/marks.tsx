/** Vendor logos. Simple marks, each in its own shape so the apps read as different products. */
export function TraceMark() {
  return (
    <span aria-hidden="true" className="grid size-7 place-items-center rounded-md bg-[#0a0a0a]">
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="#4ade80" strokeWidth="1.8" strokeLinecap="round">
        <path d="M2 11h3l2-6 2 8 2-4h3" />
      </svg>
    </span>
  );
}
export function PrimitiveMark() {
  return (
    <span aria-hidden="true" className="grid size-7 place-items-center bg-[#d9480f] text-[13px] font-bold text-white" style={{ borderRadius: 2 }}>
      PW
    </span>
  );
}
export function SmolMark() {
  return (
    <span aria-hidden="true" className="grid size-7 place-items-center rounded-full bg-[#6d3fc0]">
      <span className="size-2.5 rounded-full bg-white" />
    </span>
  );
}
