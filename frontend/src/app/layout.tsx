import type { Metadata } from "next";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import "./pastel.css";
import { AuthProvider } from "@/components/AuthProvider";

export const metadata: Metadata = {
  title: "CosmicLens",
  description: "Explore astronomy, collect sky memories, and discover the universe with CosmicLens.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" data-theme="sky"><body><AuthProvider>{children}</AuthProvider></body></html>;
}
