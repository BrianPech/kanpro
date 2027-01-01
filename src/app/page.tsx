import { Navigation14 } from "@/components/blocks/navigation-14";
import { Hero1 } from "@/components/blocks/hero-1";
import { FeaturesDarkBand } from "@/components/marketing/features-dark-band";
import { FeaturesSplit } from "@/components/marketing/features-split";
import { Comparison8 } from "@/components/blocks/comparison-8";
import { Faq7 } from "@/components/blocks/faq-7";
import { DEFAULT_FAQ_CATEGORIES } from "@/components/blocks/faq-data";
import { CtaBanner } from "@/components/marketing/cta-banner";
import { Footer } from "@/components/marketing/footer";
import { CookieBanner } from "@/components/marketing/cookie-banner";
import { getSiteUrl, serializeJsonLd } from "@/lib/seo";

export default function Home() {
  const siteUrl = getSiteUrl();
  const homeJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: "K'anPro",
        url: siteUrl,
        logo: `${siteUrl}/kanpro-isotype.svg`,
        description:
          "Plataforma de contratación directa, checador QR y gestión laboral LFT en el Sureste de México.",
        areaServed: [
          "Mérida, Yucatán",
          "Cancún, Quintana Roo",
          "Playa del Carmen, Quintana Roo",
          "Tulum, Quintana Roo",
          "Riviera Maya, México",
        ],
      },
      {
        "@type": "WebSite",
        name: "K'anPro",
        url: siteUrl,
        inLanguage: "es-MX",
      },
      {
        "@type": "FAQPage",
        mainEntity: DEFAULT_FAQ_CATEGORIES.flatMap((category) =>
          category.faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: faq.answer,
            },
          })),
        ),
      },
    ],
  };

  return (
    <div className="relative min-h-screen w-full bg-background text-foreground">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeJsonLd) }}
      />
      <div className="relative z-10 flex min-h-screen w-full flex-col">
        <Navigation14 />
        <main className="flex-1">
          <Hero1 />
          <FeaturesDarkBand />
          <FeaturesSplit />
          <Comparison8 />
          <Faq7 />
          <CtaBanner />
        </main>
        <Footer />
        <CookieBanner />
      </div>
    </div>
  );
}

