import { lazy, Suspense } from "react";
import { GreetingPage } from "./pages/GreetingPage.tsx";
import { Create } from "./pages/Create.tsx";
import { usePath } from "./lib/router.ts";

// The business studio (and the team's version) is its own chunk too.
const Business = lazy(() => import("./pages/Business.tsx"));

export function App() {
  const path = usePath();
  const fromRecipient = Boolean((history.state as { fromRecipient?: boolean } | null)?.fromRecipient);
  const business = path.match(/^\/(business|team)\/?$/);
  if (business) {
    return (
      <Suspense fallback={<div style={{ position: "fixed", inset: 0, background: "#080c1c" }} />}>
        <Business key={path} team={business[1] === "team"} />
      </Suspense>
    );
  }
  // A business's greeting has its name after the id (/g/<id>/apex-studio); only the id matters.
  const greeting = path.match(/^\/g\/([A-Za-z0-9]{6,24})(?:\/[^/]*)?\/?$/);
  if (greeting) return <GreetingPage key={greeting[1]} id={greeting[1]} />;
  return <Create key={path} fromRecipient={fromRecipient} />;
}
