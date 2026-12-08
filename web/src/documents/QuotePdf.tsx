import { Document, Page, Text, View } from "@react-pdf/renderer";
import { format } from "date-fns";
import type { QuoteSection, TermsSection } from "@shared/domain";
import { Backdrop, H, W } from "./ornaments";
import { rupees, themeOf, type QuoteTheme } from "./themes";

export interface QuoteDoc {
  number: string;
  title: string;
  /** The line above the title, e.g. "VENUS - karaikal". */
  heading: string;
  clientName: string;
  issueDate: string | Date;
  validUntil?: string | Date | null;
  theme: string;
  sections: QuoteSection[];
  terms: TermsSection[];
  showTerms: boolean;
  discount: number;
  notes?: string | null;
}

const day = (d: string | Date) => format(new Date(d), "dd.MM.yyyy");

/** Where the text block sits on the page, per panel shape. */
function frame(t: QuoteTheme) {
  const arch = t.panel.shape === "arch";
  return { top: t.panel.inset + (arch ? 92 : t.ornament === "mandala" ? 84 : 62), side: t.panel.inset + (arch ? 44 : 46), bottom: t.panel.inset + (t.ornament === "waves" ? 112 : arch ? 52 : t.ornament === "mandala" ? 70 : 44) };
}

function Rule({ t, width = "100%", my = 10 }: { t: QuoteTheme; width?: string | number; my?: number }) {
  return <View style={{ width, height: 0.8, backgroundColor: t.rule, marginVertical: my, alignSelf: "center" }} />;
}

function Header({ doc, t, dateLine }: { doc: QuoteDoc; t: QuoteTheme; dateLine?: string }) {
  const left = t.ornament === "bar";
  return (
    <View style={{ alignItems: left ? "flex-start" : "center" }}>
      {!!doc.heading && <Text style={{ fontFamily: t.fonts.label, fontSize: 15, color: t.accent, textDecoration: left ? "none" : "underline", letterSpacing: 0.6 }}>{doc.heading}</Text>}
      <Text style={{ fontFamily: t.fonts.display, fontWeight: t.fonts.display === "Poppins" ? 600 : 400, fontSize: doc.title.length > 8 ? 36 : 50, color: t.accent, letterSpacing: t.titleTracking, marginTop: 10, marginBottom: 6, textTransform: "uppercase" }}>
        {doc.title}
      </Text>
      <Rule t={t} my={8} />
      <View style={{ alignSelf: "stretch", paddingHorizontal: 6 }}>
        <Text style={{ fontFamily: t.fonts.label, fontSize: 21, color: t.ink, letterSpacing: 1.6 }}>Client: {doc.clientName}</Text>
        <Text style={{ fontFamily: t.fonts.label, fontSize: 12.5, color: t.muted, letterSpacing: 1.5, marginTop: 9 }}>ISSUE DATE: {day(doc.issueDate)}</Text>
        {!!dateLine && <Text style={{ fontFamily: t.fonts.label, fontSize: 12.5, color: t.muted, letterSpacing: 1.3, marginTop: 7, textTransform: "uppercase" }}>{dateLine}</Text>}
      </View>
      <Rule t={t} my={8} />
    </View>
  );
}

function SectionPage({ doc, t, section, last }: { doc: QuoteDoc; t: QuoteTheme; section: QuoteSection; last: boolean }) {
  const f = frame(t);
  const n = section.items.length;
  // More services → smaller type, so a long list still fits on one page.
  const itemSize = n <= 5 ? 19 : n <= 7 ? 17 : n <= 10 ? 14.5 : n <= 14 ? 12 : 10;
  const gross = doc.sections.reduce((s, x) => s + x.amount, 0);
  const total = Math.max(0, gross - doc.discount);
  const showTotal = last && (doc.sections.length > 1 || doc.discount > 0);
  const title = section.title.trim();
  const dateLine = section.dateLabel ? `${title} date: ${section.dateLabel}` : "";
  return (
    <Page size="A4">
      <Backdrop theme={t} />
      <View style={{ position: "absolute", top: f.top, left: f.side, right: f.side, bottom: f.bottom }}>
        <Header doc={doc} t={t} dateLine={dateLine} />
        <Text style={{ fontFamily: t.fonts.body, fontWeight: 600, fontSize: 12.5, color: t.ink, letterSpacing: 1.6, textAlign: "center", marginTop: 6, marginBottom: n <= 7 ? 14 : 8 }}>SERVICES WE PROVIDE</Text>
        <View style={{ alignSelf: "center", width: "74%", flexGrow: 1, justifyContent: n <= 7 ? "space-evenly" : "flex-start" }}>
          {section.items.map((item, i) => (
            <Text key={i} style={{ fontFamily: t.fonts.body, fontWeight: 400, fontSize: itemSize, color: t.ink, marginBottom: n <= 7 ? 0 : itemSize * 0.5 }}>
              {item}
            </Text>
          ))}
        </View>
        <View style={{ alignItems: "center" }}>
          <Rule t={t} width="66%" my={7} />
          <Text style={{ fontFamily: "Poppins", fontWeight: 300, fontStyle: "italic", fontSize: 28, color: t.accent }}>{rupees(section.amount)}</Text>
          <Rule t={t} width="66%" my={7} />
          <Text style={{ fontFamily: t.fonts.body, fontWeight: 500, fontSize: 9.5, color: t.ink, letterSpacing: 1.3, textTransform: "uppercase" }}>For {title}</Text>
          {showTotal && (
            <View style={{ marginTop: 14, alignItems: "center" }}>
              {doc.discount > 0 && <Text style={{ fontFamily: t.fonts.body, fontSize: 11, color: t.muted, marginBottom: 2 }}>Less discount {rupees(doc.discount)}</Text>}
              <View style={{ flexDirection: "row", alignItems: "baseline" }}>
                <Text style={{ fontFamily: t.fonts.body, fontWeight: 400, fontSize: 18, color: t.ink, marginRight: 8 }}>Total Amount</Text>
                <Text style={{ fontFamily: "Poppins", fontWeight: 300, fontStyle: "italic", fontSize: 26, color: t.accent }}>{rupees(total)}</Text>
              </View>
            </View>
          )}
          {last && !!doc.notes && <Text style={{ fontFamily: t.fonts.body, fontSize: 8.5, color: t.muted, textAlign: "center", marginTop: 8 }}>{doc.notes}</Text>}
          {last && !!doc.validUntil && <Text style={{ fontFamily: t.fonts.body, fontSize: 8, color: t.muted, marginTop: 6, letterSpacing: 0.4 }}>Quote {doc.number} · valid until {day(doc.validUntil)}</Text>}
        </View>
      </View>
    </Page>
  );
}

function TermsPage({ doc, t }: { doc: QuoteDoc; t: QuoteTheme }) {
  const f = frame(t);
  const chars = doc.terms.reduce((s, x) => s + x.title.length + x.points.join("").length, 0);
  const base = chars > 2600 ? 7.6 : chars > 1900 ? 8.4 : chars > 1300 ? 9.2 : 10;
  // Themes with less room inside the panel get slightly smaller type so the closing note never runs into the artwork.
  const room = (W - 2 * f.side) * (H - f.top - f.bottom - (t.panel.shape === "arch" ? 14 : 0));
  const size = base * Math.min(1, Math.sqrt(room / 272000));
  return (
    <Page size="A4">
      <Backdrop theme={t} />
      <View style={{ position: "absolute", top: f.top + (t.panel.shape === "arch" ? 14 : 0), left: f.side, right: f.side, bottom: f.bottom }}>
        <Text style={{ fontFamily: t.fonts.body, fontWeight: 600, fontSize: 24, color: t.accent, textAlign: "center", letterSpacing: 1.2, marginBottom: 20 }}>Terms &amp; Conditions</Text>
        <View style={{ flexGrow: 1 }}>
          {doc.terms.map((sec, i) => (
            <View key={i} style={{ marginBottom: size * 0.75 }} wrap={false}>
              <Text style={{ fontFamily: t.fonts.body, fontWeight: 600, fontSize: size + 0.6, color: t.ink, marginBottom: 3 }}>
                {i + 1}. {sec.title}
              </Text>
              {sec.points.map((p, j) => (
                <View key={j} style={{ flexDirection: "row", marginBottom: 2.5, paddingLeft: 6 }}>
                  <Text style={{ fontFamily: t.fonts.body, fontSize: size, color: t.ink, width: 11 }}>•</Text>
                  <Text style={{ fontFamily: t.fonts.body, fontSize: size, color: t.ink, flex: 1, lineHeight: 1.5 }}>{p}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
        <View style={{ alignItems: "center" }}>
          <Text style={{ fontFamily: "Poppins", fontWeight: 300, fontStyle: "italic", fontSize: 10, color: t.note, textAlign: "center", lineHeight: 1.6, maxWidth: 380 }}>
            We&apos;ve shared our standard terms &amp; conditions — this is mainly to keep everything transparent and smooth on both sides. Please feel free to ask if you&apos;d like any clarification.
          </Text>
          <Text style={{ fontFamily: t.fonts.script, fontSize: 34, color: t.accent, marginTop: 8 }}>Thank You</Text>
        </View>
      </View>
    </Page>
  );
}

/** The quotation as a PDF: one page per section, then the terms. */
export function QuotePdf({ doc }: { doc: QuoteDoc }) {
  const t = themeOf(doc.theme);
  const sections = doc.sections.length ? doc.sections : [{ title: "Your event", dateLabel: "", items: [], amount: 0 }];
  return (
    <Document title={`${doc.title} ${doc.number} — ${doc.clientName}`} author={doc.heading} subject="Quotation">
      {sections.map((s, i) => (
        <SectionPage key={i} doc={doc} t={t} section={s} last={i === sections.length - 1} />
      ))}
      {doc.showTerms && doc.terms.length > 0 && <TermsPage doc={doc} t={t} />}
    </Document>
  );
}
