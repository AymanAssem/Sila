import { Suspense } from "react";
import Screen from "@/components/screens/Circles";

export default function Page() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
