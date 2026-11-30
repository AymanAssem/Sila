import { Suspense } from "react";
import Screen from "@/components/screens/Home";

export default function Page() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
