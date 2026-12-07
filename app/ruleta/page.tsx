import { redirect } from "next/navigation";

/* La ruleta se retiró del sitio. Los enlaces antiguos llevan a las
   misiones diarias, que ahora ocupan su lugar. */
export default function RuletaPage() {
  redirect("/misiones");
}
