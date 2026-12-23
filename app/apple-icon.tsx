import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(180deg, #16347A 0%, #060B18 100%)",
          borderRadius: 36,
          position: "relative",
          border: "4px solid rgba(212, 175, 55, 0.45)",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 12,
            left: 34,
            right: 34,
            height: 6,
            borderRadius: 99,
            background: "linear-gradient(90deg, #0F265C 0%, #3B82F6 50%, #D4AF37 100%)",
          }}
        />
        <svg width="112" height="112" viewBox="0 0 64 64" fill="none">
          <path d="M10 26L32 12L54 26H10Z" stroke="#FFFFFF" strokeWidth="3.2" strokeLinejoin="round" />
          <line x1="16" y1="31" x2="16" y2="47" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
          <line x1="26.5" y1="31" x2="26.5" y2="47" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
          <line x1="37.5" y1="31" x2="37.5" y2="47" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
          <line x1="48" y1="31" x2="48" y2="47" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
          <line x1="10" y1="53" x2="54" y2="53" stroke="#D4AF37" strokeWidth="3.6" strokeLinecap="round" />
          <circle cx="32" cy="21" r="2.4" fill="#10B981" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
