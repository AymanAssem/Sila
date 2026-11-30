import { Suspense } from "react";
import Screen from "@/components/screens/Person";

export default function Page() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
