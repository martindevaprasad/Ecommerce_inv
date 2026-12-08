import { Font } from "@react-pdf/renderer";

/**
 * Fonts embedded in generated PDFs. The files live in web/public/fonts (all
 * SIL Open Font Licence) and are fetched only when a PDF is first rendered.
 */
let registered = false;
export function registerFonts() {
  if (registered) return;
  registered = true;
  const f = (name: string) => `${window.location.origin}/fonts/${name}.ttf`;
  Font.register({
    family: "Poppins",
    fonts: [
      { src: f("Poppins-Light"), fontWeight: 300 },
      { src: f("Poppins-LightItalic"), fontWeight: 300, fontStyle: "italic" },
      { src: f("Poppins-Regular"), fontWeight: 400 },
      { src: f("Poppins-Medium"), fontWeight: 500 },
      { src: f("Poppins-SemiBold"), fontWeight: 600 },
    ],
  });
  Font.register({ family: "Marcellus", src: f("Marcellus-Regular") });
  Font.register({ family: "Italiana", src: f("Italiana-Regular") });
  Font.register({ family: "DM Serif Display", src: f("DMSerifDisplay-Regular") });
  Font.register({ family: "Tenor Sans", src: f("TenorSans-Regular") });
  Font.register({ family: "Julius Sans One", src: f("JuliusSansOne-Regular") });
  Font.register({ family: "Great Vibes", src: f("GreatVibes-Regular") });
  // Names and venues should never be split with a hyphen.
  Font.registerHyphenationCallback((word) => [word]);
}
