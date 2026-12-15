import type { ReactNode } from 'react';

export function AuthPageShell({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_oklch(0.97_0.01_250)_0%,_transparent_55%),linear-gradient(to_bottom,_oklch(0.99_0_0),_oklch(0.96_0.005_250))] dark:bg-[radial-gradient(ellipse_at_top,_oklch(0.28_0.02_250)_0%,_transparent_55%),linear-gradient(to_bottom,_oklch(0.16_0_0),_oklch(0.12_0.01_250))]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(to_right,oklch(0.7_0_0/0.08)_1px,transparent_1px),linear-gradient(to_bottom,oklch(0.7_0_0/0.08)_1px,transparent_1px)] [background-size:48px_48px] dark:opacity-20"
      />

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-xl bg-foreground text-sm font-semibold tracking-tight text-background">
            TR
          </div>
          <p className="font-[family-name:Georgia,ui-serif,serif] text-3xl font-semibold tracking-tight text-foreground">
            Total Report
          </p>
          <h1 className="mt-4 text-lg font-medium text-foreground">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>

        <div className="rounded-xl border border-border/70 bg-background/80 p-6 shadow-sm backdrop-blur-sm">
          {children}
        </div>

        {footer && (
          <div className="mt-4 text-center text-sm text-muted-foreground">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
