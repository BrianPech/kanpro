import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "K'anPro — Vinculación Laboral Express",
    short_name: "K'anPro",
    description:
      "Plataforma de contratación directa, checador QR y gestión laboral LFT en el Sureste de México.",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f172a",
    lang: "es-MX",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
