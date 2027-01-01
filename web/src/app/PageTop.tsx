import type { ReactNode } from "react";

export const PageTop = ({ title, children }: { title: string; children?: ReactNode }) => (
  <header className="on-dark bg-blue text-paper"><div className="wrap pt-28 pb-12 lg:pt-40 lg:pb-16"><h1 className="text-huge">{title}</h1>{children}</div></header>
);
