import type { Metadata } from "next";
import { buildMetadata } from "@/lib/seo";

export const metadata: Metadata = buildMetadata({
  title: "Team Training",
  description:
    "Train your team in practical skills with shared seats, a team progress dashboard and centralized billing.",
  path: "/teams",
});

export default function TeamsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
