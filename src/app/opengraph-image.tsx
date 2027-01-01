import { ImageResponse } from "next/og";

export const alt = "K'anPro — Vinculación Laboral Express en el Sureste de México";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #0b1320 0%, #11223a 60%, #0f3a4a 100%)",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "16px",
            }}
          >
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "14px",
                background: "#10b981",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "28px",
                fontWeight: 800,
                color: "#06281e",
              }}
            >
              K
            </div>
            <span style={{ fontSize: "34px", fontWeight: 800, letterSpacing: "-0.02em" }}>
              K&apos;anPro
            </span>
          </div>

          <div
            style={{
              display: "flex",
              padding: "10px 20px",
              borderRadius: "999px",
              border: "1px solid rgba(16, 185, 129, 0.45)",
              background: "rgba(16, 185, 129, 0.14)",
              color: "#6ee7b7",
              fontSize: "20px",
              fontWeight: 600,
            }}
          >
            0% comisiones por contratación
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "960px" }}>
          <div
            style={{
              fontSize: "62px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
            }}
          >
            Contrata y gestiona tu equipo desde una sola plataforma
          </div>
          <div
            style={{
              fontSize: "28px",
              lineHeight: 1.35,
              color: "#cbd5e1",
            }}
          >
            Vacantes verificadas ante el SAT, checador QR y nómina LFT en Mérida, Cancún y la Riviera Maya.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(148, 163, 184, 0.25)",
            paddingTop: "24px",
            fontSize: "22px",
            color: "#94a3b8",
          }}
        >
          <span>Mérida · Cancún · Playa del Carmen · Tulum</span>
          <span style={{ color: "#e2e8f0", fontWeight: 700 }}>Conexión directa por WhatsApp</span>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
