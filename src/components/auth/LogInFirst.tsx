import type { ReactNode } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useLocation } from "react-router-dom";
import CreateAccountLink from "@/components/auth/CreateAccountLink";
import { Button } from "@/components/ui/button";
import { StatusPage } from "@/components/ui/page";

/** Shown in place of a page that needs an account. They come straight back to it. */
export default function LogInFirst({ title, children }: { title: string; children: ReactNode }) {
  const { pathname, search } = useLocation();
  return (
    <>
      <Helmet><title>{`${title} | Spider League`}</title><meta name="robots" content="noindex" /></Helmet>
      <StatusPage title={title} action={<><Button asChild><Link to="/auth" state={{ next: pathname + search }}>Log in</Link></Button><CreateAccountLink variant="outline" /></>}>{children}</StatusPage>
    </>
  );
}
