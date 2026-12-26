import { CircleMark } from "@/components/ui/icons";
import MapSketch from "./MapSketch";

/**
 * The page around signing in and joining: a piece of the map, with the form
 * on a card beside it. On phones the card is below, and the map gets whatever
 * room is left.
 */
export default function AuthFrame({ title, invitedBy, children }: {
  title: string;
  invitedBy?: string;
  children?: React.ReactNode;
}) {
  return (
    <main className="flex min-h-dvh flex-col bg-map px-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)] lg:flex-row">
      <section className="flex min-h-0 flex-1 flex-col px-6 pt-5 lg:px-14 lg:py-12">
        <p className="flex items-center gap-2 text-xl font-semibold"><CircleMark size={28} />Circle</p>
        <p className="mt-1 text-[15px] text-muted lg:hidden">A shared map of who knows whom.</p>
        <div className="relative my-4 flex-1 lg:my-12">
          <MapSketch invitedBy={invitedBy} />
        </div>
        <div className="hidden lg:block">
          <p className="max-w-lg text-5xl leading-[1.05] font-semibold tracking-tight text-balance">A shared map of who knows whom.</p>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-muted">
            Drawn by the people on it, at Carnegie Mellon. Only invited members can see it.
          </p>
        </div>
      </section>

      <section className="floating mx-3 mt-6 mb-[max(0.75rem,env(safe-area-inset-bottom))] shrink-0 rounded-3xl p-6 md:mx-auto md:mb-10 md:w-104 md:p-8 lg:my-auto lg:mr-14 lg:ml-0">
        <h1 className="text-2xl leading-tight font-semibold tracking-tight">{title}</h1>
        {children}
      </section>
    </main>
  );
}
