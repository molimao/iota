import { fleetCopy } from "./fleet-copy";
import { lazy, Suspense, useState } from "react";
import { useLocale } from "./site/locale";
import { projectRequestCopy } from "./project-request-copy";

const loadDialog = () => import("./project-request-dialog");
const ProjectRequestDialog = lazy(() =>
  loadDialog().then((m) => ({ default: m.ProjectRequestDialog })),
);

export function ProjectRequest({
  preview = false,
  defaultOpen = false,
}: {
  preview?: boolean;
  defaultOpen?: boolean;
}) {
  const { locale } = useLocale();
  const c = projectRequestCopy(locale);
  // Keep the form mounted after its first open so closing it preserves draft input.
  const [open, setOpen] = useState<boolean | undefined>(defaultOpen || undefined);
  return (
    <>
      <button
        className="project-request-trigger"
        type="button"
        onMouseEnter={loadDialog}
        onFocus={loadDialog}
        onClick={() => setOpen(true)}
      >
        {c.open}
      </button>
      {open !== undefined && (
        <Suspense fallback={<span role="status">{fleetCopy(locale).loading}</span>}>
          <ProjectRequestDialog preview={preview} open={open} setOpen={setOpen} />
        </Suspense>
      )}
    </>
  );
}

export function ProjectRequestFooter() {
  return (
    <footer className="project-request-footer">
      <ProjectRequest />
    </footer>
  );
}
