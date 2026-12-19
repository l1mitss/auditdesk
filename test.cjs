const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch(
    process.env.CHROME_BIN
      ? {
          executablePath: process.env.CHROME_BIN,
          args: ["--no-sandbox", "--disable-gpu"],
        }
      : {},
  );
  try {
    for (const width of [1360, 390, 320, 768, 960]) {
      const c = await browser.newContext({
          viewport: { width, height: 900 },
          isMobile: width < 700,
          hasTouch: width < 700,
          acceptDownloads: true,
        }),
        p = await c.newPage();
      p.setDefaultTimeout(4500);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      const check = async () => {
        assert.deepEqual(errors, []);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          "overflow at " + width,
        );
      };
      const hit = async (s) => {
          const l = p.locator(s).first();
          if (width < 700) await l.tap();
          else await l.click();
          await check();
        },
        act = (s) => hit('[data-act="' + s + '"]'),
        nav = (n) => hit('nav [data-arg="' + n + '"]'),
        save = () => hit("form button.black"),
        val = (s) => p.innerText(s);
      await p.goto("http://127.0.0.1:8791/");
      await check();
      await p.waitForFunction(
        () => navigator.serviceWorker.controller !== null,
      );
      await p.evaluate(() => document.fonts.ready);

      await c.setOffline(true);
      await act("theme");
      for (const page of ["Overview", "Report", "Notes", "Checklist"]) {
        await nav(page);
        await p.reload();
        await p.waitForSelector("nav .active");
        assert.equal(
          await p.locator("nav .active").getAttribute("data-arg"),
          page,
        );
        assert(await p.locator("html.night").count());
        await check();
      }
      await act("theme");
      await p.reload();
      await check();
      await nav("Overview");
      await act("group");
      await act("task");
      await hit('button[data-act=quick][data-arg="2"]');
      await nav("Overview");
      await act("new");
      await p.fill("[name=name]", "Demo <test>");
      await save();
      assert.equal(await val(".num"), "0%");
      await act("edit");
      await p.fill("[name=owner]", "Reviewer");
      await save();
      await nav("Checklist");
      assert.equal(await p.locator(".line").count(), 33);
      assert.deepEqual(
        (await p.locator("#category option").allTextContents())
          .slice(1)
          .map((x) => Number(x.split("/").pop())),
        [8, 6, 3, 3, 1, 1, 2, 3, 2, 2, 2],
      );
      await p.fill("#search", "RDAP");
      await act("task");
      assert.match(await val(".guide"), /RDAP/);
      await act("close");
      await p.fill("#search", "");
      await hit("[data-act=layout][data-arg=List]");
      await act("custom");
      await p.fill("[name=title]", "Policy sign-off");
      await save();
      await p.fill("#search", "sign-off");
      await act("task");
      await p.selectOption("[name=status]", "3");
      await p.selectOption("[name=level]", "4");
      await p.fill("[name=result]", "Needs review");
      await p.fill("[name=notes]", "HIDDEN_TEXT");
      await save();
      await p.selectOption("#status", "3");
      assert.equal(await p.locator(".line").count(), 1);
      await nav("Notes");
      await p.fill("#memo", "SECRET_NOTE");
      assert.equal(await val("#words"), "1 word");
      assert((await val(".linked")).includes("HIDDEN_TEXT"));
      await hit(".linked [data-act=task]");
      assert.equal(await p.inputValue("[name=notes]"), "HIDDEN_TEXT");
      await act("close");
      await act("notes");
      await p.reload();
      await nav("Notes");
      assert.equal(await p.inputValue("#memo"), "SECRET_NOTE");
      await nav("Report");
      assert((await val("article")).includes("Needs review"));
      assert(!/SECRET_NOTE|HIDDEN_TEXT/.test(await val("article")));
      await hit("[data-act=subset][data-arg=findings]");
      assert.equal(await p.locator(".reportRow:visible").count(), 1);
      await hit(".issue button");
      assert.equal(await p.inputValue("[name=result]"), "Needs review");
      await act("close");
      await p.emulateMedia({ media: "print" });
      assert.equal(await p.locator(".reportRow:visible").count(), 34);
      await p.emulateMedia({ media: "screen" });
      const download = async (k) => {
        const [d] = await Promise.all([p.waitForEvent("download"), act(k)]);
        return await d.path();
      };
      const text = require("node:fs").readFileSync(
        await download("text"),
        "utf8",
      );
      assert(
        text.includes("WHOIS Lookup") &&
          text.includes("Needs review") &&
          !/SECRET_NOTE|HIDDEN_TEXT/.test(text),
      );
      await p.evaluate(() => (window.print = () => (window.printed = true)));
      await act("print");
      assert(await p.evaluate(() => window.printed));
      await act("storage");
      const backup = await download("backup");
      await act("close");
      await act("edit");
      await act("delete");
      await save();
      await act("storage");
      await p.setInputFiles("#restore", {
        name: "invalid.json",
        mimeType: "application/json",
        buffer: Buffer.from("{}"),
      });
      await p.waitForSelector("#error:not(:empty)");
      await p.setInputFiles("#restore", backup);
      await p.getByText("Import copies").click();
      await act("projects");
      await act("open");
      await check();
      if (width === 390) {
        await p.evaluate(() => {
          const key = "auditdesk.workspace.v1",
            data = JSON.parse(localStorage.getItem(key));
          const item = data.projects[data.active].items[0];
          data.projects[data.active].items = [
            {
              ...item,
              title: "Asset ownership documented",
              group: "Inventory",
              status: 2,
              notes: "Keep this note",
            },
          ];
          localStorage.setItem(key, JSON.stringify(data));
        });
        await p.reload();
        await nav("Checklist");
        await p.waitForSelector(".legacy");
        await hit("[data-act=layout][data-arg=List]");
        await act("task");
        assert.equal(await p.inputValue("[name=notes]"), "Keep this note");
        assert.equal(await p.inputValue("[name=status]"), "2");
        await act("close");
        await hit(".legacy button");
        await p.fill("[name=name]", "Current");
        await save();
        await nav("Checklist");
        assert.equal(await p.locator(".line").count(), 33);
        for (let i = 0; i < 33; i++) {
          await hit('.line[data-arg="' + i + '"]');
          assert((await val(".guide")).length > 120);
          assert(
            await p.evaluate(
              () =>
                document.querySelector("dialog").scrollWidth <=
                document.querySelector("dialog").clientWidth,
            ),
          );
          await act("close");
        }
      }
      console.log(width, "passed");
      await c.close();
    }
  } finally {
    await browser.close();
  }
})();
