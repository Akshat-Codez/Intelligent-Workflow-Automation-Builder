import type { Metadata } from "next";
import Script from "next/script";
import "./display-fonts.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "LeaveOS | Workforce workspace",
  description: "Plan team coverage and manage leave in the LeaveOS demo workspace.",
};

const themeInitScript = `try{var t=localStorage.getItem("leaveos-theme");var m=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=(t==="dark"||t==="light")?t:m;}catch(e){document.documentElement.dataset.theme="light";}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Script id="leaveos-theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
        {children}
      </body>
    </html>
  );
}
