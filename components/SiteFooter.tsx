import { Landmark } from "lucide-react";
import { t } from "@/content/i18n";
import { APP_NAME } from "@/lib/config";
import { getLanguage } from "@/lib/languages";
/**
 * The one line that must never be missable, on every page including results: this is not a
 * government service, and the office decides.
 *
 * It was previously a trust card on the home page only — which is precisely the page a
 * person leaves after ten seconds. Someone who lands straight on a results URL, or who
 * reaches the questions from a shared link, never saw it at all.
 */
export default function SiteFooter({ langCode }: { langCode: string }) {
  return (
    <footer
    dir={getLanguage(langCode).rtl ? "rtl" : "ltr"}
    className="mt-auto border-t border-border bg-bg-elevated print:hidden">
      <div className="frame flex items-start gap-3 px-5 py-6 sm:px-8">
        <Landmark aria-hidden="true" className="mt-0.5 size-[1.25rem] shrink-0 text-text-faint" />
        <p className="max-w-[var(--measure)] text-base leading-relaxed wrap-anywhere text-text-muted">
          {t(langCode, "footer.notGovernment")}
          <span className="ms-2 inline-block text-text-faint sm:inline">{APP_NAME}</span>
        </p>
      </div>
    </footer>

  );
}
