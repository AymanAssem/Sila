import { Suspense } from "react";
import Screen from "@/components/screens/Welcome";

export default function Page() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
