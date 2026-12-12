import { requireUser } from "@/lib/auth";

export const metadata = { title: "Haldus", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Kaitse ka siin; iga serveritoiming kontrollib õigusi uuesti.
  await requireUser("toimetaja", "/haldus");
  return <>{children}</>;
}
