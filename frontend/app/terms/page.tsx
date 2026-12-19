import InfoPage from "@/components/InfoPage";

export default function TermsPage() {
  return (
    <InfoPage
      title="Terms of Service"
      intro="The short version of the rules for using ChangeKaro."
    >
      <p>
        ChangeKaro is provided free of charge for lawful document processing. You are responsible
        for the files you upload and for having the right to process them.
      </p>
      <p>
        The service is provided as-is. While we aim for accurate results, conversions and edits may
        vary depending on the source document. Always check important output files.
      </p>
      <p>
        Do not attempt to abuse the service, upload malicious files, or access other users&apos;
        workspaces. File retention and download expiry are described in the Privacy Policy.
      </p>
    </InfoPage>
  );
}
