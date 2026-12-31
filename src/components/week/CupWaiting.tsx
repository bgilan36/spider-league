import { Page, PageTitle } from "@/components/ui/page";

/** A Cup's page while it loads: the winner's panel on a shared link, the matches everywhere else. */
export default function CupWaiting({ winner }: { winner?: boolean }) {
  return (
    <Page>
      <PageTitle title="Spider Cup"><span className="block h-6 w-32 animate-pulse rounded bg-card" /></PageTitle>
      <div role="status" aria-label="Loading the Cup">
        {winner ? <div className="aspect-square animate-pulse rounded-2xl bg-card md:aspect-[2/1]" />
          : <div className="space-y-3 sm:mt-14 sm:w-56 lg:w-64">{Array.from({ length: 5 }, (_, i) => <div key={i} className="h-[7.1rem] animate-pulse rounded-xl bg-card" />)}</div>}
      </div>
    </Page>
  );
}
