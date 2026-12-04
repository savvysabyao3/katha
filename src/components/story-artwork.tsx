import Image from "next/image";
import type { CSSProperties } from "react";
import type { Fandom, StoryCover } from "@/lib/types";
import { assetPath } from "@/lib/paths";
import { Artwork } from "./artwork";

export function StoryArtwork({ cover, fandom, featured = false }: { cover: StoryCover | null; fandom: Fandom; featured?: boolean }) {
  if (!cover) return <Artwork motif={fandom.motif} color={fandom.color} />;
  const src = assetPath(cover.src);
  return (
    <div className="story-cover-artwork" style={{ "--cover-image": `url("${src}")` } as CSSProperties} aria-hidden="true">
      <Image src={src} alt="" width={cover.width} height={cover.height} className="story-cover-image" loading={featured ? "eager" : "lazy"} />
    </div>
  );
}
