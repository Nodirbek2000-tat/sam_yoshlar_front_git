"use client";

import { ThemeProvider as NextThemeProvider } from "next-themes";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Kunduzgi / kechki / tizim rejimi. Tanlov `localStorage` da qoladi.
 *
 * Bosh sahifa doim tungi: ortida 3D koinot turadi. Boshqa sahifalarda
 * foydalanuvchining o'z tanlovi ishlayveradi.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
    const isHome = usePathname() === "/";

    return (
        <NextThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
            forcedTheme={isHome ? "dark" : undefined}
        >
            {children}
        </NextThemeProvider>
    );
}
