import { redirect } from "next/navigation";

import { defaultSignedInRoute } from "@/lib/routes";

export default function Home() {
  redirect(defaultSignedInRoute);
}
