import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Little Champion | Cùng tiến bộ mỗi ngày",
  description: "Không gian học tập và ghi nhận nỗ lực dành cho gia đình.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body>{children}</body></html>;
}
