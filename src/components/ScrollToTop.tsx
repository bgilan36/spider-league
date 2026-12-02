import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { scrollToPageTop } from "@/lib/scrollToPageTop";

export default function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    scrollToPageTop("smooth");
  }, [pathname]);

  return null;
}
