import * as React from "react";
import type { Metadata } from "next";
import { ContactForm } from "@/modules/contact/components/contact-form";

export const metadata: Metadata = {
  title: "Contacto",
  description:
    "Ponte en contacto con el equipo de K'anPro para soporte a empresas, candidatos y alianzas en Mérida, Cancún y la Riviera Maya.",
  alternates: {
    canonical: "/contact",
  },
};

export default function ContactPage() {
  return (
    <main className="flex flex-col min-h-screen w-full items-center justify-center bg-background font-sans p-6 md:p-12 transition-colors duration-300">
      <ContactForm />
    </main>
  );
}
