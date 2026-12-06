import Link from "next/link";
import type { Route } from "next";

/**
 * The site footer. With a `heading`, it opens with a closing call to join (the heading plus the
 * Join Orchid and Log in buttons). Without one, only the bottom row renders: the UKSSC links and
 * the copyright line, because the homepage puts its own close above the footer.
 */
export function SiteFooter({ heading }: { heading?: string }) {
  return (
    <footer>
      {heading && (
        <div className="max-w-container-max mx-auto px-gutter pt-16">
          <p className="max-w-[20ch] font-display font-medium text-[clamp(1.875rem,1.457rem+1.714vw,3rem)] leading-[1.05] tracking-[-0.035em] text-primary-ink">{heading}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={"/register" as Route} className="o-button o-button--solid w-full sm:w-auto">Join Orchid</Link>
            <Link href={"/login" as Route} className="o-button o-button--line w-full sm:w-auto">Log in</Link>
          </div>
        </div>
      )}
      <div className="max-w-container-max mx-auto px-gutter">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-6 min-h-[5.75rem]">
          <ul className="flex flex-wrap gap-x-6 text-on-surface-variant">
            <li><a href="https://www.theukssc.co.uk" rel="external noopener" className="flex min-h-11 items-center"><span className="o-link">UKSSC website</span></a></li>
            <li><a href="https://t.me/uksscchannel" rel="external noopener" className="flex min-h-11 items-center"><span className="o-link">Telegram</span></a></li>
            <li><a href="mailto:enquiries@theukssc.co.uk" className="flex min-h-11 items-center"><span className="o-link">enquiries@theukssc.co.uk</span></a></li>
            <li><Link href={"/privacy" as Route} className="flex min-h-11 items-center"><span className="o-link">Privacy notice</span></Link></li>
            <li><Link href={"/terms" as Route} className="flex min-h-11 items-center"><span className="o-link">Terms and forum rules</span></Link></li>
          </ul>
          <p className="text-[0.875rem] text-on-surface-variant">{`© ${new Date().getFullYear()} UKSSC`}</p>
        </div>
      </div>
    </footer>
  );
}
