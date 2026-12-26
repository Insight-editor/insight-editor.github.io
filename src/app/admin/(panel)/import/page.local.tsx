import { importProgress } from "@/app/admin/actions";
import { LinkImport } from "@/components/admin/link-import";
import { FolderImport } from "@/components/admin/folder-import";
import { PageTitle } from "@/components/admin/shell";

export default async function ImportFromComputer() {
  return (
    <>
      <PageTitle action={<LinkImport />}>Import from this PC</PageTitle>
      <FolderImport initial={await importProgress()} />
    </>
  );
}
