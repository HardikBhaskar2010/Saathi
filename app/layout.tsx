import type { Metadata, Viewport } from "next";
import { Mukta } from "next/font/google";
import { AppProvider } from "@/components/AppProvider";
import "./globals.css";

const mukta = Mukta({
  variable: "--font-mukta",
  subsets: ["latin", "devanagari"],
  weight: ["400", "600", "800"],
});

export const metadata: Metadata = {
  title: "Saathi: your study companion",
  description: "Photograph a textbook page and hear it explained in English, Hindi or Marathi. Live captions for lectures.",
};

export const viewport: Viewport = {
  themeColor: "#14281F",
};

// Apply saved theme / size / language before first paint to avoid a flash.
const boot = `try{var s=JSON.parse(localStorage.getItem("saathi-settings")||"null");if(s){var h=document.documentElement;if(s.lang)h.lang=s.lang;if(s.contrast)h.dataset.contrast=s.contrast;if(s.scale)h.style.setProperty("--scale",s.scale)}}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={mukta.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
      </head>
      <body>
        <a href="#main" className="skip-link">
          Skip to main content
        </a>
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
