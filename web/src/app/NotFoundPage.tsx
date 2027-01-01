import { Link } from "react-router";
import { Mark } from "@/shared/Logo";
import { useTitle } from "@/shared/useTitle";

export function NotFoundPage() {
  useTitle("This piece is missing");
  return (
    <div className="on-dark bg-blue text-paper"><div className="wrap flex min-h-[85svh] flex-col items-start justify-center gap-6 pt-28 pb-16">
      <Mark className="w-32 text-deep" /><h1 className="text-title">This piece is missing</h1>
      <p className="text-big text-haze">There is no page at this address. It may have moved.</p>
      <Link to="/" className="button">Go to the home page</Link>
    </div></div>
  );
}
