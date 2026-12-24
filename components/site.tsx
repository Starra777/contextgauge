import Link from "next/link";

export const Wordmark = () => (
  <Link href="/" className="flex min-h-11 items-center text-[1.3rem] font-semibold tracking-[-0.045em]">ContextGauge</Link>
);

/** The floating bar both pages share. */
export const Bar = ({ children }: { children?: React.ReactNode }) => (
  <header className="sticky top-3 z-20 mx-auto w-[calc(100%-1.5rem)] max-w-[1320px]">
    <div className="flex min-h-15 items-center justify-between gap-4 rounded-[18px] bg-white/85 py-1.5 pl-5 pr-2 shadow-[0_1px_0_rgb(255_255_255/.8)_inset,0_10px_30px_-18px_rgb(20_40_60/.45)] backdrop-blur-xl">
      <Wordmark />
      {children}
    </div>
  </header>
);

export const Footer = () => (
  <footer className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-x-8 gap-y-2 px-5 py-10 text-base">
    <p className="font-semibold">Created by Daniella Ochade</p>
    <p className="text-body">ContextGauge is an independent tool and isn&apos;t affiliated with Google.</p>
  </footer>
);
