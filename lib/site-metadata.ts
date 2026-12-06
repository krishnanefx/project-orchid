import type { Metadata } from "next";

export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://project-orchid.vercel.app";

/** The share image: a real UKSSC photo, cut to 1200×630 (public/og-image.jpg). */
export const shareImage = { url: "/og-image.jpg", width: 1200, height: 630, alt: "Students talking at the UKSSC Welcome Social in London" };

/**
 * Open Graph and Twitter tags for one marketing page. `path` is the page's own path, e.g. "/".
 * `noindex` keeps a page out of search results (screens that only make sense mid-task).
 */
export function pageMetadata({ title, description, path, noindex = false }: { title: string; description: string; path: string; noindex?: boolean }): Metadata {
  return {
    title,
    description,
    ...(noindex ? { robots: { index: false, follow: false } } : {}),
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: "Orchid", locale: "en_GB", type: "website", images: [shareImage] },
    twitter: { card: "summary_large_image", title, description, images: [shareImage.url] },
  };
}
