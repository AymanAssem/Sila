import { Suspense } from "react";
import Screen from "@/components/screens/LegalPrivacy";

export default function Page() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
