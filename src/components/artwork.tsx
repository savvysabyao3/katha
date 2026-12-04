import { Crown, Flower2, Leaf, Mountain, Sparkles, Zap } from "lucide-react";

const motifs = { crown: Crown, flower: Flower2, leaf: Leaf, mountain: Mountain, star: Sparkles, spark: Zap };

export function Artwork({ motif, color, className = "" }: { motif: string; color: string; className?: string }) {
  const Icon = motifs[motif as keyof typeof motifs] || Sparkles;
  return (
    <div className={`artwork artwork-${color} ${className}`} aria-hidden="true">
      <div className="artwork-grain" />
      <div className="artwork-orbit orbit-one" /><div className="artwork-orbit orbit-two" />
      <div className="artwork-line" /><div className="artwork-line line-two" />
      <div className="artwork-emblem"><Icon strokeWidth={0.85} /></div>
      <span className="artwork-star star-one">✦</span><span className="artwork-star star-two">✧</span>
      <span className="artwork-edition">THE KATHA COLLECTION</span>
    </div>
  );
}
