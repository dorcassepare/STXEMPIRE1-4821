import { useEffect, useState } from "react";

export function useLiveClock(enabled: boolean) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!enabled) return;
    const update = () => setNow(Date.now());
    update();
    const id = window.setInterval(update, 5000);
    document.addEventListener("visibilitychange", update);
    return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", update); };
  }, [enabled]);
  return now;
}
