import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Agent Core + RAG Backend",
  description: "Agentic workflow planner, validator, simulator, and RAG policy backend",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
