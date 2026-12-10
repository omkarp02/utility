import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#1b1915", display: "flex", alignItems: "center", justifyContent: "center", color: "#f4f0e8", fontSize: 300, fontFamily: "Georgia, serif", fontStyle: "italic" }}>
        t
      </div>
    ),
    size,
  );
}
