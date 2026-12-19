import InfoPage from "@/components/InfoPage";

export default function ContactPage() {
  return (
    <InfoPage title="Contact" intro="Questions, feedback or bug reports.">
      <p>
        ChangeKaro is still in its first release. Support is currently handled through the project
        maintainer and the repository issue tracker.
      </p>
      <p>
        When reporting a problem, include the tool you used, the browser and device, and a short
        description of what happened. Please do not send sensitive documents.
      </p>
    </InfoPage>
  );
}
