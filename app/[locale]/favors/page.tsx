import { Suspense } from "react";
import Screen from "@/components/screens/Favors";

export default function Page() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
