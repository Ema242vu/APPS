import type { Metadata } from "next";
import MissionsClient from "./MissionsClient";

export const metadata: Metadata = {
  title: "Misiones diarias | PERSONS-COMUNITY",
  description:
    "Completa 5 misiones al día durante 7 días y elige 80 Robux o 100 diamantes.",
};

export default function MisionesPage() {
  return <MissionsClient />;
}
