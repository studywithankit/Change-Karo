// Run with playwright-core, Chrome and both production servers running.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const { PDFDocument } = require("pdf-lib");
const { join } = require("node:path");
const out = process.env.EDITOR_TEST_OUTPUT;
const url = process.env.EDITOR_URL || "http://localhost:3000";

async function verify(browser) {
  const context = await browser.newContext({ colorScheme: "dark", viewport: { width: 1366, height: 880 } });
  const errors = [];
  context.on("page", page => {
    page.on("pageerror", e => { errors.push(e.message); console.error(e.message); });
    page.on("console", m => { if (m.type() === "error" || /hydrat/i.test(m.text())) {
      console.error(m.text(), m.location().url); errors.push(m.text());
    }});
    page.setDefaultTimeout(6000);
  });
  const p = await context.newPage();
  const shot = async name => { if (out) await p.screenshot({path: join(out, name + ".png")}); };
  const theme = (page, dark) => page.waitForFunction(d => document.documentElement.classList.contains("dark") === d, dark);
  const nav = p.locator("[data-theme-toggle]:visible").first();
  const title = name => p.locator(`[title="${name}"]:visible`).first();
  const stored = key => p.evaluate(k => JSON.parse(localStorage.getItem("changekaro-" + k)), key);
  const saved = async () => {
    await p.waitForTimeout(650);
    return stored("editor-" + await p.evaluate(() => sessionStorage.getItem("changekaro-editor-session")));
  };
  const input = p.locator("aside textarea:visible");
  const pick = async (name, favorite = false) => {
    await p.locator(".font-trigger:visible").first().click();
    await p.getByRole("searchbox").fill(name);
    if (favorite) await p.locator('dialog button[aria-label^="Toggle favorite"]').first().click();
    await p.getByRole("searchbox").press("ArrowDown");
    await p.keyboard.press("Enter");
    await p.waitForSelector("dialog", {state:"detached"});
    await p.waitForTimeout(350);
  };
  const fit = async width => {
    await p.setViewportSize({width,height:width < 640 ? 760 : 880});
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert(overflow <= 0, p.url() + " " + width + " overflow " + overflow);
  };
  const doc = await PDFDocument.create();
  doc.addPage([595,842]).drawText("Original", { x: 40, y: 790 });
  doc.addPage([595,842]);
  const file = { name:"check.pdf", mimeType:"application/pdf", buffer:Buffer.from(await doc.save()) };
  try {
    await p.goto(url + "/edit-pdf");
    await p.evaluate(() => {
      localStorage.setItem("changekaro-recent-fonts","[null,42,{}]");
      localStorage.setItem("changekaro-favorite-fonts","bad json");
    });
    await theme(p,true);
    await p.emulateMedia({colorScheme:"light"});
    await theme(p,false);
    await nav.click();
    await theme(p,true);
    const other = await context.newPage();
    await other.goto(url + "/pdf-editor");
    await theme(other,true);
    await title("More options").click();
    await p.locator(".full-editor [data-theme-toggle]").click();
    await theme(other,false);
    await theme(p,false);
    await other.reload();
    await theme(other,false);
    await p.emulateMedia({colorScheme:"dark"});
    await theme(p,false);
    await title("More options").click();
    await other.close();
    console.log("Theme synchronization passed");
    await p.locator("input[type=file]").first().setInputFiles(file);
    await p.locator(".konvajs-content").waitFor();
    await p.locator("aside img").first().waitFor();
    await title("Text").click();
    await pick("Inter",true);
    await title("Bold").click();
    await title("Italic").click();
    await p.locator(".konvajs-content").click({position:{x:70,y:90}});
    await input.fill("First line");
    await title("Underline").click();
    await title("Strikethrough").click();
    const size = p.locator(".format-controls").first().getByTitle("Font size",{exact:true});
    await size.fill("24"); await size.press("Enter");
    const before = await saved();
    assert.equal(before.operations[0].fontSize,24);
    assert(before.operations[0].bold && before.operations[0].italic && before.operations[0].strike);
    const canvas = () => p.locator(".konvajs-content canvas").evaluateAll(nodes => nodes.map(c => c.toDataURL()));
    const pixels = await canvas();
    await nav.click();
    await theme(p,true);
    assert.deepEqual(await saved(),before);
    assert.deepEqual(await canvas(),pixels);
    await title("Undo").click();
    assert.equal((await saved()).operations[0].fontSize,16);
    await title("Redo").click();
    await p.locator(".konvajs-content").dblclick({position:{x:100,y:100}});
    await p.locator("main textarea[autofocus], .pdf-paper textarea").first().fill("Edited text");
    await p.keyboard.press("Escape");
    assert.equal(await input.inputValue(),"Edited text");
    await p.keyboard.press("Control+b");
    await p.keyboard.press("Control+b");
    await p.keyboard.press("Control+d");
    assert.equal((await saved()).operations[1].text,"Edited text");
    await p.keyboard.press("Backspace");
    await title("Text box").click();
    await pick("Noto Sans Devanagari");
    await p.locator(".konvajs-content").click({position:{x:75,y:185}});
    await input.fill("नमस्ते भारत\nमेरा नाम अंकित है।");
    await title("Center").click();
    await title("Zoom in").click();
    await shot("desktop-editor");
    await title("Zoom out").click();
    assert.equal((await saved()).operations.length,2);
    await p.locator("aside img").nth(1).click();
    await p.locator("aside img").first().click();
    await p.locator(".konvajs-content").click({position:{x:100,y:200}});
    assert((await input.inputValue()).includes("नमस्ते"));
    const stage = await p.locator(".konvajs-content").boundingBox();
    const drag = async (x, y, dx, dy) => {
      await p.mouse.move(stage.x+x,stage.y+y);
      await p.mouse.down();
      await p.mouse.move(stage.x+x+dx,stage.y+y+dy,{steps:10});
      await p.mouse.up();
    };
    await drag(100,200,15,15);
    const moved = (await saved()).operations[1];
    assert(Math.abs(moved.x-90)<2 && Math.abs(moved.y-200)<2);
    await drag(moved.x+moved.width, moved.y+30, 40, 0);
    const resized = (await saved()).operations[1];
    assert(Math.abs(resized.width-240)<2,JSON.stringify(resized));
    await pick("Mukta");
    await pick("Noto Sans Devanagari");
    const changed = (await saved()).operations[1];
    assert.equal(changed.x,resized.x);
    assert.equal(changed.width,resized.width);
    assert.equal(changed.align,"center");
    await title("Download PDF").click();
    const link = p.locator("main a[download]");
    await link.waitFor({timeout:15000});
    const download = await context.request.get(await link.getAttribute("href"));
    assert.equal(download.status(),200);
    const body = await download.body();
    assert.equal((await PDFDocument.load(body)).getPageCount(),2);
    if (out) require("fs").writeFileSync(join(out,"browser-export.pdf"),body);
    console.log("Document editing, autosave, undo, redo and export passed");
    for (const width of [320,375,390,768,1024,1366,1440,1920]) await fit(width);
    await fit(320);
    await title("Fit width").click();
    await shot("mobile-editor");
    await p.locator(".font-trigger:visible").first().click();
    await shot("mobile-picker");
    await p.keyboard.press("Escape");
    await pick("Mukta");
    await title("Properties").click();
    await input.waitFor();
    assert.equal((await saved()).operations[1].fontId,"mukta");
    assert((await stored("favorite-fonts")).includes("inter"));
    assert.equal((await stored("recent-fonts"))[0],"mukta");
    await p.locator('aside button[aria-label="Close"]:visible').click();
    for (const route of ["pdf-editor","split-pdf","crop-pdf","rotate-pdf","organize-pdf","sign-pdf","watermark-pdf"]) {
      await p.goto(url + "/" + route);
      await theme(p,true);
      await p.waitForTimeout(350);
      await fit(320);
      await shot(route);
      await nav.click();
      await theme(p,false);
      await fit(1366);
      await nav.click();
      await theme(p,true);
      if (route === "watermark-pdf") {
        await pick("Lato");
        await shot("watermark-studio");
      }
      console.log(route, "passed");
    }
    await p.locator("input[type=file]").first().setInputFiles(file);
    await p.getByRole("button",{name:"Apply Watermark"}).click();
    await p.locator("a[download]").first().waitFor({timeout:15000});
    await p.goto(url+"/sign-pdf");
    await p.locator("input[type=file]").first().setInputFiles(file);
    await p.getByLabel("Signature text").fill("Ankit");
    await pick("Great Vibes");
    await p.getByRole("button",{name:"Sign PDF",exact:true}).click();
    await p.getByText("Your file is ready").waitFor({timeout:15000});
    await p.goto(url+"/crop-pdf");
    await fit(375);
    await p.locator("input[type=file]").first().setInputFiles(file);
    await p.locator(".ck.studio .paper canvas").waitFor();
    await p.locator(".ck.studio [data-theme-toggle]").click();
    await theme(p,false);
    await p.locator(".ck.studio [data-theme-toggle]").click();
    await theme(p,true);
    await p.getByRole("button",{name:"Settings"}).click();
    await shot("crop-drawer");
    await p.goto(url+"/split-pdf");
    await p.locator("input[type=file]").first().setInputFiles(file);
    await p.locator("img[alt='Page 1']").waitFor();
    await fit(320);
    await shot("split-live");
    const privatePage = await context.newPage();
    await privatePage.addInitScript(() => {
      for (const key of ["sessionStorage","localStorage"]) {
        Object.defineProperty(window, key, { get() {throw new DOMException("Storage disabled");} });
      }
    });
    await privatePage.goto(url+"/pdf-editor");
    await theme(privatePage,true);
    await privatePage.locator("[data-theme-toggle]:visible").first().click();
    await theme(privatePage,false);
    await privatePage.close();
    console.log("Watermark submission, live crop, split and blocked storage passed");
    const count = await p.evaluate(async () => {
      const registry = await (await fetch("/editor-fonts/registry.json")).json();
      let total = 0;
      for (const font of registry) for (const [key, file] of Object.entries(font.faces)) {
        const path = "/editor-fonts/" + font.id + "/" + (font.browserFormat === "ttf" ? file : file.replace(".ttf", ".woff2"));
        const face = new FontFace("CK_" + font.id + "_" + key, "url(" + path + ")", {
          weight: key.slice(0,3), style: key.includes("i") ? "italic" : "normal"
        });
        await face.load();
        total++;
      }
      return total;
    });
    console.log(count, "browser faces loaded");
    assert(count >= 40);
    assert.deepEqual(errors,[]);
  } catch (err) {
    await shot("failure");
    console.log((await p.locator("body").innerText()).slice(0,1600));
    throw err;
  }
}
(async () => {
  const browser = await chromium.launch({channel:"chrome",headless:true});
  try { await verify(browser); } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
