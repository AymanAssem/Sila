import { Suspense } from "react";
import Screen from "@/components/screens/Onboarding";

export default function Page() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
