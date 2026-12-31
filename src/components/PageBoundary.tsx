import { Component, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { StatusPage } from "@/components/ui/page";

/** If a page breaks or can't be fetched, say so and offer a way on, instead of leaving an empty screen. */
export default class PageBoundary extends Component<{ /** Moving to another page clears the error. */ at: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error("Page failed", error); }
  componentDidUpdate(before: { at: string }) { if (this.state.failed && before.at !== this.props.at) this.setState({ failed: false }); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <StatusPage title="This page didn't load" action={<><Button onClick={() => window.location.reload()}>Try again</Button><Button asChild variant="outline"><a href="/">Go to Spider League</a></Button></>}>
        Check your connection, then try again.
      </StatusPage>
    );
  }
}
