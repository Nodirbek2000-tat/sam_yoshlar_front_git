import type { Metadata } from "next";
import { Suspense } from "react";
import { preload } from "react-dom";

import { FxScript } from "@/components/fx-script";
import { NavProgress } from "@/components/nav-progress";
import { ThemeProvider } from "@/components/theme/provider";

import "./fonts.css";
import "./globals.css";

/** Har sahifada kerak bo'ladigan shriftlar — oldindan yuklanadi (qolgani `fonts.css` da) */
const PRELOADED_FONTS = [
    "/fonts/inter-latin-83afe278.woff2",
    "/fonts/inter-latin-ext-1bffadaa.woff2",
    "/fonts/sora-latin-6bd983bd.woff2",
];

export const metadata: Metadata = {
    metadataBase: new URL("https://samarqandyoshlari.uz"),
    title: {
        default: "Samarqand yoshlari — Yoshlar uchun tashabbus maydoni",
        template: "%s — Samarqand yoshlari",
    },
    description:
        "Samarqand yoshlari uchun yagona platforma: yangiliklar, tadbirlar, grantlar, startaplar va tadbirkorlar. G'oyangizni bildiring, ovoz bering, imkoniyatdan foydalaning.",
    // Google Search Console va Yandex Webmaster saytni shu kod orqali tasdiqlaydi.
    // Qiymat `.env` dan (GOOGLE_SITE_VERIFICATION, YANDEX_VERIFICATION); bo'sh bo'lsa teg chiqmaydi.
    verification: {
        google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
        yandex: process.env.YANDEX_VERIFICATION || undefined,
    },
    openGraph: {
        type: "website",
        locale: "uz_UZ",
        siteName: "Samarqand yoshlari",
    },
};

/**
 * Ildiz qobiq — faqat `html`, `body` va mavzu.
 * Sayt sarlavhasi `(site)` guruhida, panel esa `/nazorat` da o'z qobig'ini quradi.
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
    for (const href of PRELOADED_FONTS) {
        preload(href, { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
    }

    return (
        <html
            data-scroll-behavior="smooth"
            lang="uz"
            suppressHydrationWarning
            className="h-full antialiased"
        >
            <head>
                {/* Chiqish animatsiyalari — React'dan oldin, sahifa o'qilayotganda ishlaydi */}
                <FxScript />
            </head>
            <body className="flex min-h-full flex-col">
                <ThemeProvider>
                    {/* `useSearchParams` ishlatadi — Suspense ichida bo'lishi shart */}
                    <Suspense fallback={null}>
                        <NavProgress />
                    </Suspense>
                    {children}
                </ThemeProvider>
            </body>
        </html>
    );
}
