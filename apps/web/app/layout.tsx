import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LeaveOS | Workforce workspace",
  description: "Plan team coverage and manage leave in the LeaveOS demo workspace.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
