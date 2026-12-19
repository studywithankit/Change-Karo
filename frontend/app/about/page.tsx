import InfoPage from "@/components/InfoPage";

export default function AboutPage() {
  return (
    <InfoPage
      title="About ChangeKaro"
      intro="Free, straightforward PDF tools for everyone."
    >
      <p>
        ChangeKaro is a PDF processing website built on a simple idea: everyday document tasks
        should not require a subscription, an account or technical knowledge.
      </p>
      <p>
        Every tool that is live on this site is free to use. Tools that are still being developed
        are clearly marked and are not presented as working features.
      </p>
      <p>
        Processing happens on our servers, files are kept in isolated workspaces, and temporary
        documents are deleted automatically.
      </p>
    </InfoPage>
  );
}
