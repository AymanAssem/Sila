import { Suspense } from "react";
import Screen from "@/components/screens/Relate";

export default function Page() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
