import { useEffect } from "react";
import { useBlocker } from "react-router";

const QUESTION = "Your changes are not saved. Leave anyway?";

/** Asks before unsaved work is lost, whether someone closes the tab or follows a link. */
export function useWarnBeforeLeaving(unsaved: boolean) {
  const blocker = useBlocker(unsaved);
  useEffect(() => { if (blocker.state === "blocked") { if (confirm(QUESTION)) blocker.proceed(); else blocker.reset(); } }, [blocker]);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [unsaved]);
}
