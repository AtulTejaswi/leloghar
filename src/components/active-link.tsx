"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** A navigation link that knows when it is the current page (aria-current). */
export function ActiveLink({
  href,
  className,
  children,
  exact = true,
  onClick,
}: {
  href: string;
  className?: string;
  children: ReactNode;
  exact?: boolean;
  onClick?: () => void;
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link
      href={href}
      className={className}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
    >
      {children}
    </Link>
  );
}
