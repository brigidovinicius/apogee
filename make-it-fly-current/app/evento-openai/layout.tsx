import { ApogeeInterface } from "@/components/site/apogee-design-system";
import type { ReactNode } from "react";

export default function EventLayout({ children }: { children: ReactNode }) {
  return <ApogeeInterface editorial theme="escuro">{children}</ApogeeInterface>;
}
