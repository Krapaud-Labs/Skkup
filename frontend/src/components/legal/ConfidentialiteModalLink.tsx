"use client";
import Link from "next/link";
export function ConfidentialiteModalLink({ label }: { label: string }) {
  return <Link href="/confidentialite" scroll={false} aria-haspopup="dialog">{label}</Link>;
}
