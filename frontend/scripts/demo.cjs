const { chromium } = require("playwright-core"),
  sharp = require("sharp");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      viewport: { width: 1200, height: 750 },
      colorScheme: "light",
    });
    for (const slug of ["photo-resizer", "application-kit"]) {
      await p.goto(
        (process.env.TEST_URL || "http://127.0.0.1:3000") +
          "/student-tools/" +
          slug,
        { waitUntil: "networkidle" },
      );
      if (slug === "photo-resizer") {
        const buffer = await sharp({
          create: {
            width: 600,
            height: 450,
            channels: 3,
            background: "#085180",
          },
        })
          .png()
          .toBuffer();
        await p
          .locator("input[type=file]")
          .first()
          .setInputFiles({ name: "sample.png", mimeType: "image/png", buffer });
        await p
          .getByText(/sample.png/)
          .first()
          .waitFor({ timeout: 5000 });
      }
      const src = await p.screenshot();
      for (const width of [600, 1200])
        for (const format of ["webp", "avif"])
          await sharp(src)
            .resize(width)
            [format]()
            .toFile("public/" + slug + "-example-" + width + "." + format);
      if (slug === "application-kit")
        await sharp(src)
          .resize(1200, 630, { position: "top" })
          .png({ palette: true })
          .toFile("public/application-kit-preview.png");
    }
  } finally {
    await b.close();
  }
})();
