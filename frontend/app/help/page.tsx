import InfoPage from "@/components/InfoPage";

export default function HelpPage() {
  return (
    <InfoPage title="Help and Support" intro="A few things that often help.">
      <p>
        <strong>Upload fails:</strong> check that the file type matches the tool and that the file
        is under the size limit shown on the tool page.
      </p>
      <p>
        <strong>Nothing happens after uploading:</strong> keep the tab open while the job finishes.
        Downloads are only available once processing completes successfully.
      </p>
      <p>
        <strong>Download link stopped working:</strong> finished files expire after the retention
        window. Run the tool again to get a fresh file.
      </p>
      <p>
        <strong>A tool is marked &ldquo;Soon&rdquo;:</strong> it has not been implemented yet and is
        not clickable. Only working tools can be opened.
      </p>
    </InfoPage>
  );
}
