import { SettingsForm } from "@/components/admin/settings-form";
import { PageTitle } from "@/components/admin/shell";
import { getSiteDetails } from "@/lib/data";

export default async function SettingsPage() {
  return (
    <>
      <PageTitle>Site details</PageTitle>
      <SettingsForm initial={await getSiteDetails()} />
    </>
  );
}