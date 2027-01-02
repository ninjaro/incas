import { useEffect, useState } from "react";
import { useBlocker } from "react-router-dom";
import { ConfirmDialog } from "../../components/ui";
import { useCurrentLocale } from "../../i18n/LocaleContext";

export function useDiscardGuard(dirty: boolean, onClose: () => void) {
  const de = useCurrentLocale() === "de";
  const [closing, setClosing] = useState(false);
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    dirty && (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search),
  );

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  return {
    close: () => dirty ? setClosing(true) : onClose(),
    dialog: (
      <ConfirmDialog
        open={closing || blocker.state === "blocked"}
        title={de ? "Ungespeicherte Änderungen verwerfen?" : "Discard unsaved changes?"}
        body={de ? "Deine Änderungen wurden noch nicht gespeichert." : "Your edits have not been saved."}
        confirmLabel={de ? "Verwerfen" : "Discard"}
        danger
        onConfirm={() => {
          setClosing(false);
          if (blocker.state === "blocked") blocker.proceed();
          else onClose();
        }}
        onCancel={() => {
          setClosing(false);
          if (blocker.state === "blocked") blocker.reset();
        }}
      />
    ),
  };
}
