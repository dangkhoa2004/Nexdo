import { memo } from "react";
import gift from "@/assets/christmas/gift.webp";
import santa from "@/assets/christmas/santa.webp";
import snowman from "@/assets/christmas/snowman.webp";
import tree from "@/assets/christmas/tree.webp";
import type { CSSProperties } from "react";

interface Piece {
  src: string;
  /** Height as a share of the window, capped in pixels. */
  height: string;
  /** Position. Edges are preferred so the page content stays readable. */
  place: CSSProperties;
  opacity?: number;
  filter?: string;
}

// Each piece is about half the size of the first version, and there are more of them.
const PIECES: Piece[] = [
  { src: tree, height: "min(20vh,190px)", place: { left: "13.5rem", bottom: 0 } },
  {
    src: santa,
    height: "min(25vh,230px)",
    place: { right: 0, bottom: 0 },
    opacity: 0.38,
    filter: "saturate(0.82) brightness(0.78)",
  },
  { src: snowman, height: "min(13vh,120px)", place: { right: "1%", top: "11vh" } },
  { src: gift, height: "min(9vh,80px)", place: { left: "58%", bottom: "1%" } },
  { src: gift, height: "min(7vh,64px)", place: { left: "34%", bottom: "2%" } },
  { src: tree, height: "min(12vh,118px)", place: { right: "23%", bottom: 0 } },
  { src: snowman, height: "min(8vh,74px)", place: { left: "78%", top: "7vh" } },
  { src: gift, height: "min(6vh,56px)", place: { right: "7%", bottom: "2%" } },
];

/**
 * Christmas artwork placed around the window, behind the page content. It is purely decorative:
 * hidden from assistive technology and never takes pointer input.
 */
export const ChristmasDecor = memo(function ChristmasDecor() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      {PIECES.map((piece, i) => (
        <img
          key={i}
          src={piece.src}
          alt=""
          draggable={false}
          className="absolute w-auto select-none"
          style={{
            height: piece.height,
            opacity: piece.opacity,
            filter: piece.filter,
            ...piece.place,
          }}
        />
      ))}
    </div>
  );
});
