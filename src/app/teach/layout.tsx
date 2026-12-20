import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Become an Instructor",
  description:
    "Share your practical skills with learners across Africa. Apply to teach on Hamplard and earn from every enrollment.",
  path: "/teach",
});

export default function TeachLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
