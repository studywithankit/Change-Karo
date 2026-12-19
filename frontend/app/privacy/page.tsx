import InfoPage from "@/components/InfoPage";

export default function PrivacyPage() {
  return (
    <InfoPage
      title="Privacy Policy"
      intro="What happens to the files you upload."
    >
      <p>
        Files you upload are used only to perform the operation you selected. They are stored in an
        isolated workspace with a random name and are never exposed as public files.
      </p>
      <p>
        Working files are deleted shortly after processing. Finished downloads expire after a short
        retention period configured by the server operator. Documents are not stored permanently.
      </p>
      <p>
        Uploaded documents are not used for AI training. AI tools, when introduced, will be
        described separately with their own processing and privacy notes.
      </p>
      <p>
        We do not ask you to create an account, and we do not sell your documents or personal data.
      </p>
    </InfoPage>
  );
}
