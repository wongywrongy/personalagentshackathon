export function Mark({ letter, color }: { letter: string; color: string }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-7 place-items-center rounded-md text-[13px] font-semibold text-white"
      style={{ background: color }}
    >
      {letter}
    </span>
  );
}
export const StudioMark = () => <Mark letter="S" color="#2f5d3a" />;
export const LeaflineMark = () => <Mark letter="L" color="#1d4e6b" />;
export const ShiftboardMark = () => <Mark letter="S" color="#5b3a8c" />;
