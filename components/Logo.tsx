import Link from "next/link";
import { IconSpark } from "./Icons";

export function Logo({ footer = false }: { footer?: boolean }) {
  return (
    <Link href="/" className="logo" aria-label="Swagged Out My Mind — home">
      <span className="logo-mark">
        <IconSpark className="w-full" />
      </span>
      <span className="logo-text" style={footer ? { fontSize: 16 } : undefined}>
        Swagged
        <span>Out My Mind</span>
      </span>
    </Link>
  );
}
