import { Suspense } from "react";
import Screen from "@/components/screens/Scan";

export default function Page() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
