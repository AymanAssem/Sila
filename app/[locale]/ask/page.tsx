import { Suspense } from "react";
import Screen from "@/components/screens/Ask";

export default function Page() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
