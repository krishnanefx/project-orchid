import Image from "next/image";
import type { InputHTMLAttributes, ReactNode, Ref, SelectHTMLAttributes } from "react";
import { NavigationHeader } from "@/components/marketing/navigation-header";
import { SiteFooter } from "@/components/marketing/site-footer";

// The frame for Log in, Join and the two password pages: the site's nav and footer, then
//  - from 1024px: the form on the left, a real UKSSC photo on the right, the pair centred
//    in the screen;
//  - 640 to 1023px: the photo as a wide strip at the top, the form under it;
//  - phones: the form alone, from the top.
// The words enter once, like the homepage's first screen. No server-only code here, so the
// reset-password page, which runs in the browser, can use it too.

type Photo = { src: string; alt: string; width: number; height: number; focus?: string };

export const authPhotos = {
  welcome: { src: "/media/ukssc/welcome-social-2026.jpg", alt: "Students talking at the UKSSC Welcome Social in London", width: 1800, height: 1350, focus: "object-[45%_55%]" },
  waving: { src: "/media/ukssc/sg60-launch-dinner.jpg", alt: "Guests smiling and waving across a dinner table at the SG60 book launch", width: 1800, height: 1200, focus: "object-[60%_55%]" },
} satisfies Record<string, Photo>;

export function AuthShell({ title, intro, photo, children }: { title: string; intro?: ReactNode; photo: Photo; children: ReactNode }) {
  return (
    <div data-moments className="bg-background text-on-surface font-body-md min-h-dvh flex flex-col">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-20 focus:left-4 focus:z-[100] focus:px-4 focus:py-2 focus:bg-primary focus:text-on-primary">
        Skip to content
      </a>
      {/* One filled button per view: the form's, so the nav's Join is outlined here */}
      <NavigationHeader quietJoin />
      <main id="main-content" className="flex-1 lg:flex lg:items-center">
        <div className="w-full max-w-container-max mx-auto px-gutter pt-8 pb-12 sm:pt-10 lg:py-14 grid gap-8 lg:gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
          <div className="o-enter w-full max-w-[28rem]">
            <h1 className="font-display font-medium text-[clamp(2.25rem,1.8rem+1.6vw,3rem)] leading-[1.05] tracking-[-0.035em] text-primary-ink">{title}</h1>
            {intro && <p className="mt-3 text-[clamp(1.125rem,1.078rem+0.19vw,1.25rem)] leading-relaxed text-on-surface-variant">{intro}</p>}
            <div className="mt-8">{children}</div>
          </div>
          <Image
            src={photo.src}
            alt={photo.alt}
            width={photo.width}
            height={photo.height}
            priority
            fetchPriority="high"
            sizes="(max-width: 639px) 1px, (max-width: 1023px) calc(100vw - 48px), (max-width: 1280px) 56vw, 700px"
            data-source="client"
            data-subject="people"
            className={`hidden sm:block order-first lg:order-none w-full aspect-[2/1] lg:aspect-[4/3] object-cover rounded-[18px] ${photo.focus ?? ""}`}
          />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

const control =
  "block w-full min-h-12 rounded-[10px] border-[1.5px] border-outline bg-white px-3.5 text-base text-on-surface transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/25";

/**
 * A labelled text input. The hint sits under it; an error replaces the hint, in red, marks the
 * field invalid and is read out with it.
 */
export function AuthField({ id, label, hint, error, after, ref, ...input }: { id: string; label: string; hint?: string; error?: string; after?: ReactNode; ref?: Ref<HTMLInputElement> } & InputHTMLAttributes<HTMLInputElement>) {
  const note = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div>
      <label htmlFor={id} className="block text-[0.875rem] font-medium">{label}</label>
      <input ref={ref} id={id} aria-describedby={note} aria-invalid={error ? true : undefined} className={`mt-2 ${control} ${error ? "border-error" : ""}`} {...input} />
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-[0.875rem] font-medium text-error">{error}</p>
      ) : (
        hint && <p id={`${id}-hint`} className="mt-1.5 text-[0.875rem] text-on-surface-variant">{hint}</p>
      )}
      {after}
    </div>
  );
}

/** A labelled select, styled like the inputs. */
export function AuthSelect({ id, label, hint, children, ...select }: { id: string; label: string; hint?: string; children: ReactNode } & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div>
      <label htmlFor={id} className="block text-[0.875rem] font-medium">{label}</label>
      <select id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={`mt-2 ${control} pr-10`} {...select}>
        {children}
      </select>
      {hint && <p id={`${id}-hint`} className="mt-1.5 text-[0.875rem] text-on-surface-variant">{hint}</p>}
    </div>
  );
}

/**
 * The form's one status line, under its button: plain text, no box. Errors about the whole form
 * (a wrong password, a taken email) go here in red and are read out at once.
 */
export function AuthStatus({ tone = "error", children }: { tone?: "error" | "info"; children: ReactNode }) {
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`mt-3 text-base ${tone === "error" ? "font-medium text-error" : "text-on-surface-variant"}`}>
      {children}
    </p>
  );
}
