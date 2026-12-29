import type { Metadata } from "next";
import type { ReactNode } from "react";
import { siteMetadata } from "@/app/SiteLayout";
import { t } from "@/content/i18n";

/** The page is a client component, which cannot set its own title. */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  return { ...siteMetadata(lang, t(lang, "results.title")), robots: { index: false } };
}

export default function ResultsLayout({ children }: { children: ReactNode }) {
  return children;
}
