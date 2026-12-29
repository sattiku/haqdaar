import type { Metadata } from "next";
import type { ReactNode } from "react";
import SiteLayout, { siteMetadata } from "@/app/SiteLayout";
import { HERO } from "@/content/landing";
import { APP_NAME } from "@/lib/config";

export { viewport } from "@/app/SiteLayout";

/** The picker shows all thirteen languages at once, so it is announced as English. */
const LANG_CODE = "en-IN";

const site = siteMetadata(LANG_CODE);

export const metadata: Metadata = {
  ...site,
  title: `${HERO.title.en.replace(".", "")} | ${APP_NAME}`,
  // A shared link shows Hindi, then English, like the page itself.
  openGraph: {
    ...site.openGraph,
    title: `${HERO.title.hi.replace("।", "")} | ${APP_NAME}`,
    description: `${HERO.eyebrow.hi} ${HERO.title.en} ${HERO.eyebrow.en}`,
    locale: "hi_IN",
  },
};

export default function HomeLayout({ children }: { children: ReactNode }) {
  return <SiteLayout langCode={LANG_CODE}>{children}</SiteLayout>;
}
