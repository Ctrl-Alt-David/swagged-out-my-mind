import { initials } from "@/lib/types";

export function Avatar({
  name,
  src,
  size,
  className = "",
}: {
  name: string;
  src?: string | null;
  size?: number;
  className?: string;
}) {
  const variant = name.length % 3;
  const altClass = variant === 1 ? "alt-1" : variant === 2 ? "alt-2" : "";
  return (
    <span
      className={`avatar ${altClass} ${className}`.trim()}
      style={size ? { width: size, height: size, fontSize: Math.max(9, size * 0.36) } : undefined}
      aria-hidden="true"
    >
      {src ? <img src={src} alt="" /> : initials(name)}
    </span>
  );
}
