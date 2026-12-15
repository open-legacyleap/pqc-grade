// SPDX-License-Identifier: Apache-2.0
// Shared social preview card (change marketing-wow-site, design D5).
// Build-time only: consumed by the opengraph-image and twitter-image
// metadata routes. Inline styles only (Satori/ImageResponse subset).

export const OG_ALT =
  "PQC Grade — static, offline post-quantum readiness scanner";
export const OG_SIZE = { width: 1200, height: 630 };

export function renderOgCard() {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#111116",
        color: "#f7f7f8",
        padding: "64px 72px",
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          backgroundImage:
            "linear-gradient(to right, rgba(143,90,232,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(143,90,232,0.18) 1px, transparent 1px)",
          backgroundSize: "56px 56px",
        }}
      />
      <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
        <div
          style={{
            width: "12px",
            height: "12px",
            borderRadius: "3px",
            backgroundColor: "#b69cff",
          }}
        />
        <div style={{ fontSize: "30px", fontWeight: 600, letterSpacing: "-0.02em" }}>
          PQC Grade
        </div>
        <div
          style={{
            marginLeft: "16px",
            fontSize: "16px",
            letterSpacing: "0.14em",
            textTransform: "uppercase",
            color: "#b69cff",
          }}
        >
          Post-quantum readiness scanner
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
        <div
          style={{
            fontSize: "68px",
            lineHeight: 1.05,
            fontWeight: 600,
            letterSpacing: "-0.03em",
            maxWidth: "900px",
          }}
        >
          How post-quantum ready is your codebase?
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "16px",
            fontSize: "24px",
            color: "#e2e2e6",
          }}
        >
          <div
            style={{
              display: "flex",
              border: "1px solid #3f3f4a",
              borderRadius: "8px",
              backgroundColor: "#1c1c22",
              padding: "14px 20px",
              fontFamily: "monospace",
              fontSize: "24px",
              color: "#f7f7f8",
            }}
          >
            <span style={{ color: "#b69cff", marginRight: "10px" }}>$</span>
            npx pqcgrade scan . --out-dir pqcgrade-out
          </div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "28px",
          fontSize: "20px",
          color: "#c7c7ce",
        }}
      >
        <div>Static, local-first, zero runtime dependencies</div>
        <div style={{ color: "#b69cff" }}>·</div>
        <div>Coverage is part of the claim</div>
      </div>
    </div>
  );
}
