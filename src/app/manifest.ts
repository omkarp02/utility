import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tab — split bills with friends",
    short_name: "Tab",
    start_url: "/groups",
    display: "standalone",
    background_color: "#f4f0e8",
    theme_color: "#f4f0e8",
    icons: [{ src: "/icon", sizes: "512x512", type: "image/png" }],
  };
}
