import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Overdrive — best-of-N code solver",
  description: "Race fast open models to solve coding tasks.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
