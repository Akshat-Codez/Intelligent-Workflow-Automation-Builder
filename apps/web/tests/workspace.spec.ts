import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("leaveos-profile-v1")) localStorage.setItem("leaveos-profile-v1", JSON.stringify({ use: "business", name: "Northstar Studio" }));
  });
});

test("reviews a request and updates staffing and saved state", async ({ page }) => {
  await page.goto("/workspace");
  await expect(page.getByRole("heading", { name: "Workforce overview" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Operations below target" })).toBeVisible();
  await page.getByRole("button", { name: "Review request from Priya Sharma" }).click();
  await expect(page.getByRole("dialog")).toContainText("3");
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Request approved.");
  await page.getByRole("link", { name: "Team calendar" }).click();
  await expect(page.getByRole("status").filter({ hasText: "2 staffing gaps" })).toBeVisible();
  const design = page.getByRole("row", { name: /Product Design/ });
  await expect(design.getByText("Min. 9")).toBeVisible();
  await expect(design.getByText("1 short")).toBeVisible();
  await expect(design.getByLabel("8 of 12 available, below target")).toBeVisible();
  await page.reload();
  await expect(design.getByLabel("8 of 12 available, below target")).toBeVisible();
  await page.getByRole("link", { name: /Leave requests/ }).click();
  const pending = page.getByRole("radio", { name: "Pending", exact: true });
  await pending.click();
  await pending.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Approved", exact: true })).toBeChecked();
  await expect(page.getByRole("row", { name: /Priya Sharma/ })).toBeVisible();
  await expect(page.getByRole("row", { name: /Marcus Chen/ })).toHaveCount(0);
});

test("creates, searches, and rejects a request", async ({ page }) => {
  await page.goto("/workspace");
  await expect(page.getByRole("heading", { name: "Workforce availability" })).toBeVisible();
  await page.getByRole("button", { name: "New request" }).click();
  await page.getByLabel("Employee name").fill("Jamie Park");
  await page.getByLabel("Start date").fill("2026-06-27");
  await page.getByRole("button", { name: "Submit request" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("1–260 working days");
  await page.getByLabel("End date").fill("2026-06-29");
  await page.getByRole("button", { name: "Submit request" }).click();
  await expect(page.getByRole("status")).toHaveText("Leave request submitted.");
  await page.getByRole("button", { name: "View all requests" }).click();
  const search = page.getByRole("searchbox", { name: "Search requests" });
  await search.fill("No matching employee");
  await expect(page.getByRole("heading", { name: "No requests found" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(search).toHaveValue("");
  await search.fill("Jamie Park");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Review request from Jamie Park" }).click();
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await expect(page.getByRole("row", { name: /Jamie Park/ })).toContainText("Rejected");
});

test("compares a pending request without changing its status", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Run a scenario" }).click();
  await expect(page.getByRole("heading", { name: "Workforce twin" })).toBeVisible();
  await expect(page.getByText("0 days below target")).toBeVisible();
  await page.getByRole("checkbox", { name: /Priya Sharma/ }).check();
  await expect(page.getByText("1 day below target")).toBeVisible();
  await page.getByRole("button", { name: "Reset scenario" }).click();
  await expect(page.getByText("0 days below target")).toBeVisible();
  await page.getByRole("link", { name: /Leave requests/ }).click();
  await expect(page.getByRole("row", { name: /Priya Sharma/ })).toContainText("Pending review");
});

test("fits a mobile viewport, filters the chart, and keeps theme settings", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workspace");
  await page.getByRole("combobox", { name: "Filter workforce chart by team" }).selectOption("Engineering");
  await page.getByRole("radio", { name: "Last week" }).click();
  await expect(page.getByRole("img", { name: /Engineering availability, last week: 15 Jun/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("radio", { name: "Dark", exact: true }).click();
  await page.reload();
  await expect(page.locator(".app-shell")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "New request" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("opens notifications and sample policies, then restores demo requests", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: /Notifications/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /Priya Sharma/ }).click();
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Request rejected.");
  await page.getByRole("link", { name: "Policy library" }).click();
  await page.getByText("Staffing coverage", { exact: true }).click();
  await expect(page.getByText(/The demo staffing targets are/)).toBeVisible();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("button", { name: "Reset demo" }).click();
  await page.getByRole("button", { name: "Reset requests" }).click();
  await expect(page.getByRole("status")).toHaveText("Demo requests restored.");
  await page.getByRole("link", { name: /Leave requests/ }).click();
  await expect(page.getByRole("row", { name: /Priya Sharma/ })).toContainText("Pending review");
});

test("applies Obsidian & Champagne dark mode across workspace, landing, and login", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/landing");
  await expect(page.locator(".public-shell")).toHaveAttribute("data-theme", "dark");
  const landingColors = await page.locator(".public-shell").evaluate(el => {
    const s = getComputedStyle(el);
    return { bg: s.backgroundColor, fg: s.color };
  });
  expect(landingColors.bg).toBe("rgb(18, 20, 18)");
  expect(landingColors.fg).toBe("rgb(244, 240, 230)");

  await page.goto("/login");
  await expect(page.locator(".public-shell")).toHaveAttribute("data-theme", "dark");
  await page.getByLabel("Work email").fill("alex@northstar.studio");
  const loginPrimaryBg = await page.getByRole("button", { name: "Sign in" }).evaluate(el => getComputedStyle(el).backgroundColor);
  expect(loginPrimaryBg).toBe("rgb(198, 170, 118)");
  await page.getByRole("button", { name: /Pull cord to switch to day mode/ }).click();
  await expect(page.locator(".public-shell")).toHaveAttribute("data-theme", "light");
  await expect(page.getByLabel("Work email")).toHaveValue("alex@northstar.studio");

  await page.goto("/workspace");
  await expect(page.locator(".app-shell")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: /Pull cord to switch to night mode/ }).click();
  await expect(page.locator(".app-shell")).toHaveAttribute("data-theme", "dark");
  const sidebarBg = await page.locator(".sidebar").evaluate(el => getComputedStyle(el).backgroundColor);
  expect(sidebarBg).toBe("rgb(37, 41, 35)");
  await page.reload();
  await expect(page.locator(".app-shell")).toHaveAttribute("data-theme", "dark");
});

test("interactive landing showcase works in both themes and stays responsive", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/");

  // Hero date snapshot toggle
  await page.getByRole("button", { name: "23 Jun", exact: true }).click();
  await expect(page.locator("#preview")).toContainText("23 June 2026 coverage gap");

  // Interactive coverage demo updates target gap count and preserves state across theme switch
  const demo = page.locator("#interactive-demo");
  await expect(demo.getByText("1 day below target")).toBeVisible();
  await demo.getByRole("tab", { name: "Engineering" }).click();
  await expect(demo.getByText("0 days below target")).toBeVisible();

  await page.getByRole("button", { name: /Pull cord to switch to night mode/ }).click();
  await expect(page.locator(".public-shell")).toHaveAttribute("data-theme", "dark");
  await expect(demo.getByRole("tab", { name: "Engineering" })).toHaveAttribute("aria-selected", "true");

  // FAQ accordion interaction
  const faqBtn = page.getByRole("button", { name: /Does toggling pending requests in the simulator approve them/ });
  await faqBtn.click();
  await expect(faqBtn).toHaveAttribute("aria-expanded", "true");

  // Responsive overflow check across breakpoints
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});

test("carries a pending request into coverage review and back to the decision", async ({ page }) => {
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Review request from Priya Sharma" }).click();
  await expect(page.getByRole("dialog")).toContainText("Below the staffing target on 23 Jun.");
  await page.getByRole("button", { name: "Check coverage" }).click();
  await expect(page.getByRole("main")).toBeFocused();
  await expect(page.getByRole("checkbox", { name: /Priya Sharma/ })).toBeChecked();
  const row = page.getByRole("row", { name: /23 Jun/ });
  await expect(row.getByRole("img")).toHaveAccessibleName("Current 9, projected 8, target 9");
  await expect(row).toContainText("1 short");
  await page.getByLabel("Coverage week").selectOption("0");
  await expect(page.getByText("These dates fall outside the selected coverage week.")).toBeVisible();
  await page.getByLabel("Coverage week").selectOption("1");
  await expect(page.getByRole("checkbox", { name: /Priya Sharma/ })).toBeChecked();
  await page.getByRole("button", { name: "Review request", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Pending review");
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(row.getByRole("img")).toHaveAccessibleName("Current 8, projected 8, target 9");
  await expect(page.getByRole("region", { name: "Request under review" })).toContainText("Approved");
});
