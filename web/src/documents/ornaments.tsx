import { Circle, Ellipse, G, Line, Path, Rect, Svg, View } from "@react-pdf/renderer";
import { H, ThemeArt, W, type Prims } from "./art";
import type { QuoteTheme } from "./themes";

export { H, W };

const PDF_PRIMS: Prims = { G, Path, Circle, Rect, Line, Ellipse };

/** Full-page artwork, repeated on every page of the document. */
export function Backdrop({ theme }: { theme: QuoteTheme }) {
  return (
    <View fixed style={{ position: "absolute", top: 0, left: 0, width: W, height: H }}>
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        <ThemeArt P={PDF_PRIMS} t={theme} />
      </Svg>
    </View>
  );
}
