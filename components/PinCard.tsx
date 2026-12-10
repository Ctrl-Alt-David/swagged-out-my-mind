import Link from "next/link";
import type { Pin } from "@/lib/types";
import { SaveButton } from "./SaveButton";

export function PinCard({ pin, saved }: { pin: Pin & { key?: string }; saved: boolean }) {
  return (
    <article className="pin">
      <div className="pin-img-wrap">
        <img src={pin.image} alt={pin.title} loading="lazy" />
        <div className="pin-top">
          <span className="pin-cat">{pin.category}</span>
          <SaveButton postId={pin.postId} initialSaved={saved} />
        </div>
      </div>
      <div className="pin-foot">
        <Link href={`/post/${pin.slug}`} className="pin-title">
          {pin.title}
        </Link>
        <span className="pin-author">
          By {pin.author} · {pin.saveCount} saves
        </span>
      </div>
    </article>
  );
}
