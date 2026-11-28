import { Navigation14 } from "@/components/blocks/navigation-14";
import { Hero1 } from "@/components/blocks/hero-1";
import { FeaturesDarkBand } from "@/components/marketing/features-dark-band";
import { FeaturesSplit } from "@/components/marketing/features-split";
import { Comparison8 } from "@/components/blocks/comparison-8";
import { Faq7 } from "@/components/blocks/faq-7";
import { CtaBanner } from "@/components/marketing/cta-banner";
import { Footer } from "@/components/marketing/footer";
import { CookieBanner } from "@/components/marketing/cookie-banner";

export default function Home() {
  return (
    <div className="relative min-h-screen w-full bg-background text-foreground">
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

