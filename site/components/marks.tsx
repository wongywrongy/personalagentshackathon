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
export const HojichaMark = () => <Mark letter="H" color="#7a4a2a" />;
export const OolongMark = () => <Mark letter="O" color="#1d4e6b" />;
export const JasmineMark = () => <Mark letter="J" color="#5b3a8c" />;
