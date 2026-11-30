import { Suspense } from "react";
import Screen from "@/components/screens/Requests";

export default function Page() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
