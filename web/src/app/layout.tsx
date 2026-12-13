import type { Metadata } from "next";
import { WalletProvider } from "@/components/WalletProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "ShipBond",
  description:
    "A delivery bond for a public roadmap promise: the team escrows GEN, validators read the team's own page after the deadline and must agree whether the feature shipped. GenLayer Studio Dev (chain 61997).",
  icons: { icon: `${process.env.NEXT_BASE_PATH || ""}/logo.png` },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <WalletProvider>{children}</WalletProvider>
      </body>
    </html>
  );
}
