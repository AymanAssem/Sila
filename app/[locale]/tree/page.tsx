import { Suspense } from "react";
import Screen from "@/components/screens/Tree";

export default function Page() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
