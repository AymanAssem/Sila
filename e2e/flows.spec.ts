import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function signInAsDemo(page: Page, lang: "ar" | "en" = "en") {
  await page.goto(`/${lang}/signin/`);
  await page.getByRole("button", { name: lang === "en" ? "Explore as Ayman (demo)" : "جرّب كأيمن (تجريبي)" }).click();
  await expect(page).toHaveURL(new RegExp(`/${lang}/?$`));
}

async function actAs(page: Page, name: string) {
  await page.goto("/en/me/");
  await page.getByRole("button", { name }).click();
  await expect(page).toHaveURL(/\/en\/?$/);
}

for (const lang of ["ar", "en"] as const) {
  test(`new user completes onboarding (${lang})`, async ({ page }) => {
    await page.goto(`/${lang}/signin/`);
    await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
    await page.getByRole("button", { name: lang === "en" ? "Continue with phone" : "المتابعة برقم الهاتف" }).click();
    await page.locator("#phone").fill("010 5555 1234");
    await page.getByRole("button", { name: lang === "en" ? "Send code" : "إرسال الرمز" }).click();
    await page.locator("#otp").fill("123456");
    await page.getByRole("button", { name: lang === "en" ? "Verify" : "تحقّق" }).click();
    await expect(page).toHaveURL(/onboarding/);
    await page.locator("#name").fill("Test Person");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: lang === "en" ? "Continue" : "متابعة" }).click();
    await page.getByRole("radio", { name: lang === "en" ? /Friends of friends/ : /أصدقاء الأصدقاء/ }).click();
    await page.getByRole("button", { name: lang === "en" ? "Continue" : "متابعة" }).click();
    await page.locator("#father").fill("Father Person");
    await page.getByRole("button", { name: lang === "en" ? "Go to my Sila" : "اذهب إلى صِلَة" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Test");
    await page.goto(`/${lang}/tree/`);
    await expect(page.getByText("Father Person").first()).toBeVisible();
  });
}

test("18+ gate blocks onboarding", async ({ page }) => {
  await page.goto("/en/signin/");
  await page.getByRole("button", { name: "Continue with phone" }).click();
  await page.locator("#phone").fill("+201077777777");
  await page.getByRole("button", { name: "Send code" }).click();
  await page.locator("#otp").fill("123456");
  await page.getByRole("button", { name: "Verify" }).click();
  await page.locator("#name").fill("Too Young");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Sila accounts are for adults (18+).")).toBeVisible();
});

test("confirm a proposed link and see the kinship label", async ({ page }) => {
  await signInAsDemo(page);
  await page.goto("/en/requests/");
  const card = page.locator("li", { hasText: "Karim Kamel wants to connect." });
  await expect(card.getByText("Cousin (mother's brother's son)")).toBeVisible();
  await card.getByRole("button", { name: "Confirm" }).click();
  await expect(page.getByText("Confirmed. The link now appears on both maps.")).toBeVisible();
  await page.goto("/en/relate/?with=p_karim");
  await expect(page.getByText("Cousin (mother's brother's son)").first()).toBeVisible();
  await expect(page.getByText("ابن خال").first()).toBeVisible();
});

test("scan a relative's QR token → How are we related?", async ({ page }) => {
  await signInAsDemo(page);
  await page.goto("/en/scan/");
  await page.getByRole("button", { name: "Mariam Hassan" }).click();
  await expect(page).toHaveURL(/relate\/\?token=/);
  await expect(page.getByText("Cousin (mother's sister's daughter)").first()).toBeVisible();
  await expect(page.getByText("CALCULATED", { exact: false }).first()).toBeVisible();
});

test("favor lifecycle: requester never sees 'not me'; contact only after reveal", async ({ page }) => {
  await signInAsDemo(page);
  await page.goto("/en/favor/?id=f_pediatrician");
  await expect(page.getByText("Sara Assem")).toBeVisible();
  await expect(page.getByText("Youssef Assem")).toBeVisible();
  await expect(page.getByText("Ahmed Assem")).toHaveCount(0); // answered "not me"
  await page.locator("li", { hasText: "Sara Assem" }).getByRole("button", { name: "Choose" }).click();
  await expect(page.getByText("Waiting for Sara Assem")).toBeVisible();

  await actAs(page, "Sara Assem");
  await page.goto("/en/favor/?id=f_pediatrician");
  await page.getByRole("button", { name: "Share my WhatsApp" }).click();
  await expect(page.getByText("Contact shared for 24 hours.")).toBeVisible();

  await actAs(page, "Ayman Assem");
  await page.goto("/en/favor/?id=f_pediatrician");
  await expect(page.getByRole("button", { name: "WhatsApp" })).toBeVisible();
  await expect(page.getByText("Helped")).toBeVisible();
});

test("ask a favor: sensitive-data warning and audience preview", async ({ page }) => {
  await signInAsDemo(page);
  await page.goto("/en/ask/");
  await page.locator("#body").fill("Call me on 01012345678 please");
  await expect(page.getByText(/a phone number/)).toBeVisible();
  await page.getByRole("button", { name: "Family" }).click();
  await expect(page.getByText(/people will see this request/)).toBeVisible();
});

test("add a relative and invite them", async ({ page }) => {
  await signInAsDemo(page);
  await page.goto("/en/tree/");
  await page.getByRole("button", { name: "Add relative" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Sister" }).click();
  await page.locator("#rname").fill("Hana Assem");
  await page.getByRole("dialog").getByRole("button", { name: "Add" }).click();
  await expect(page.getByText(/Hana Assem was added/)).toBeVisible();
  await page.getByRole("link", { name: "Invite relative" }).click();
  await page.getByRole("button", { name: "Invite to confirm" }).click();
  await expect(page.locator("code")).toContainText("/en/invite/?code=");
});

test("export and delete account", async ({ page }) => {
  await signInAsDemo(page);
  await page.goto("/en/me/");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Download my data/ }).click();
  expect((await download).suggestedFilename()).toMatch(/sila-export/);
  await page.getByRole("button", { name: /Delete account/ }).click();
  await page.locator("#del-otp").fill("123456");
  await page.locator("#del-confirm").fill("DELETE");
  await page.getByRole("dialog").getByRole("button", { name: "Delete account" }).click();
  await expect(page).toHaveURL(/welcome/);
});

test("create, rename and delete a circle", async ({ page }) => {
  await signInAsDemo(page);
  await page.goto("/en/circles/");
  await page.getByRole("button", { name: "New circle" }).click();
  await page.getByRole("dialog").getByPlaceholder("Circle name").fill("Book club");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // The innermost block that holds both the circle's name and its buttons.
  const circleRow = (name: string) =>
    page
      .locator("div")
      .filter({ has: page.getByRole("heading", { name }) })
      .filter({ has: page.getByRole("button", { name: "Rename" }) })
      .last();
  await circleRow("Book club").getByRole("button", { name: "Rename" }).click();
  await page.getByRole("dialog").getByRole("textbox").fill("Reading group");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Reading group" })).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await circleRow("Reading group").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("heading", { name: "Reading group" })).toHaveCount(0);
});

for (const path of ["/en/", "/ar/", "/en/tree/", "/en/ask/", "/ar/requests/", "/en/me/"]) {
  test(`no serious accessibility violations on ${path}`, async ({ page }) => {
    await signInAsDemo(page, path.startsWith("/ar") ? "ar" : "en");
    await page.goto(path);
    await page.waitForTimeout(400);
    const res = await new AxeBuilder({ page }).disableRules(["color-contrast"]).analyze();
    const bad = res.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
  });
}
