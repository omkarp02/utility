import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#2c46d6", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ width: 300, height: 300, borderRadius: 999, background: "#ffffff", display: "flex", alignItems: "center", justifyContent: "center", color: "#2c46d6", fontSize: 230, fontWeight: 800, lineHeight: 1, paddingBottom: 24 }}>
          t
        </div>
      </div>
    ),
    size,
  );
}
