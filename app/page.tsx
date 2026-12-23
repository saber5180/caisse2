import LandingPage from "@/components/LandingPage";
import { getUser } from "@/lib/auth";
import { DEPARTMENTS } from "@/lib/constants";

export default async function Home() {
  const u = await getUser();
  return (
    <LandingPage
      session={
        u
          ? {
              fullName: u.fullName,
              departmentLabel: DEPARTMENTS[u.department].short,
              homeHref: DEPARTMENTS[u.department].home,
            }
          : null
      }
    />
  );
}
