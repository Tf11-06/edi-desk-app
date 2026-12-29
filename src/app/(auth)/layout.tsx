import Link from "next/link";
import { Logo } from "@/components/logo";
import { SAMPLES } from "../(marketing)/samples";
import { Statement } from "../(marketing)/statement";
import "../(marketing)/landing.css";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" className="self-start">
          <Logo />
        </Link>
        <div className="flex flex-1 items-center">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </div>
      <aside className="relative hidden overflow-hidden bg-spruce lg:flex lg:flex-col lg:items-center lg:justify-center lg:p-16" aria-hidden="true">
        <div className="lp w-full max-w-md" style={{ background: "transparent" }}>
          <Statement sample={SAMPLES.match} />
        </div>
        <p className="mt-8 max-w-md text-sm leading-relaxed text-[#a7bcb4]">
          A total gets the double rule only when the lines on the document add up to the amount printed on it. Sample figures.
        </p>
      </aside>
    </div>
  );
}
