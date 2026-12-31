import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/auth/AuthProvider";
import { takePlace } from "@/lib/afterLogin";

/** Google and Discord bring people back to Home. This takes them on to the page that asked them to log in. */
export default function ReturnToPlace() {
  const { user, isDemo } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (!user || isDemo || pathname !== "/") return;
    const place = takePlace();
    if (place) navigate(place, { replace: true });
  }, [user, isDemo, pathname, navigate]);
  return null;
}
