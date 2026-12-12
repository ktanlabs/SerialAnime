import type { MetadataRoute } from "next";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/core/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    lang: "tr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#22201d",
    theme_color: "#22201d",
    categories: ["entertainment", "social"],
    // Favicon: ortalanmış kare kırpım.
    icons: [
      { src: "/brand/favicon.png", sizes: "any", type: "image/png" },
      { src: "/brand/favicon.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
