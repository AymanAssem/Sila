import { Suspense } from "react";
import Screen from "@/components/screens/LegalTerms";

export default function Page() {
  return (
    <Suspense>
      <Screen />
    </Suspense>
  );
}
