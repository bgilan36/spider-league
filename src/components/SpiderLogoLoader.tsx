import LeagueBrand from "@/components/brand/LeagueBrand";

/** Full-screen wait. The only crest on screen while it's up. */
const SpiderLogoLoader = ({ label = "Loading" }: { label?: string }) => (
  <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-background">
    <div className="flex flex-col items-center">
      <LeagueBrand layout="symbol" width={96} decorative />
      <span aria-hidden className="mt-7 block h-1 w-24 overflow-hidden rounded-full bg-secondary"><span className="brand-loading block h-full w-1/3 rounded-full bg-primary" /></span>
      <p className="mt-4 text-sm text-muted-foreground">{label}</p>
    </div>
  </div>
);

export default SpiderLogoLoader;
