export function Example({ id }: { id: string }) {
  const kit = id === "application-kit";
  if (!kit && id !== "photo-resizer") return null;
  const base = "/" + id + "-example-";
  const sizes = "(max-width: 1150px) 94vw, 1096px";
  return (
    <>
      {kit && (
        <>
          <h2>
            Can I prepare a photo, signature and PDF without registration?
          </h2>
          <p>
            Yes. Add a slot for each document in Application Kit. Set separate
            limits and inspect each result. These examples are decimal file
            sizes. A readable result may be impossible at the requested size.
          </p>
          <table>
            <caption>Example browser workflow</caption>
            <thead>
              <tr>
                <th>File</th>
                <th>Rule</th>
                <th>Check before uploading</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>JPEG photo</td>
                <td>20–50 KB</td>
                <td>Face and pixel size</td>
              </tr>
              <tr>
                <td>JPEG signature</td>
                <td>Under 20 KB</td>
                <td>All strokes visible</td>
              </tr>
              <tr>
                <td>PDF certificate</td>
                <td>Under 200 KB</td>
                <td>Page count and seals</td>
              </tr>
            </tbody>
          </table>
          <a href="/application-example.json" download>
            Download these three example settings (JSON)
          </a>
          <p>
            Choose Import settings above before adding files. Change the limits
            to match your own notice. Use Exclude boundaries for strict limits.
          </p>
          <p>
            This example uses Strong PDF compression. Check small print and seals before submission. Only passing outputs enter the ZIP. Extract it and confirm each
            required file is present.
          </p>
        </>
      )}
      <figure>
        <picture>
          <source
            type="image/avif"
            sizes={sizes}
            srcSet={base + "600.avif 600w, " + base + "1200.avif 1200w"}
          />
          <img
            loading="lazy"
            decoding="async"
            width="1200"
            height="750"
            sizes={sizes}
            srcSet={base + "600.webp 600w, " + base + "1200.webp 1200w"}
            src={base + "1200.webp"}
            alt={
              kit
                ? "Application Kit workspace with document slots"
                : "Photo resizer with a synthetic sample PNG selected"
            }
          />
        </picture>
        <figcaption>
          {kit
            ? "Check the slot label before choosing a file."
            : "Try a 600 × 450 PNG and compare the measured input with your form."}{" "}
          ChangeKaro demonstration · 21 December 2026
        </figcaption>
      </figure>
    </>
  );
}
