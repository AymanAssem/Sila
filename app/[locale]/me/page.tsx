import { Suspense } from "react";
import Screen from "@/components/screens/Me";

export default function Page() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
