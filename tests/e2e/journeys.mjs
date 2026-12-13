/**
 * End-to-end journey check against a running server (default http://localhost:3000).
 * Usage: node tests/e2e/journeys.mjs [baseUrl] [screenshotDir]
 * Requires a freshly seeded database (npm run db:reset).
 */
import { createRequire } from "node:module";

// Resolve Playwright from the project or a global install (set NODE_PATH to the global root).
const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.argv[3];
const PASSWORD = "nexus-dev-2026";
let failures = 0;

function check(cond, msg) {
  console.log(`${cond ? "PASS" : "FAIL"}  ${msg}`);
  if (!cond) failures++;
}

/** Waits (up to 15s) for streamed content instead of checking instantly. */
async function visible(locator) {
  try {
    await locator.waitFor({ state: "visible", timeout: 15000 });
    return true;
  } catch {
    return false;
  }
}

/** True when the page fits a 390px phone screen without sideways scrolling. */
async function fitsPhone(page, path) {
  await page.setViewportSize({ width: 390, height: 844 });
  // Wait for the page's own content, not "network idle": Next.js keeps prefetching linked pages
  // in the background, which on a slow CI machine can take longer than the page itself.
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
  await page.locator("main h1").first().waitFor({ timeout: 20000 });
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  await page.setViewportSize({ width: 1280, height: 900 });
  return width <= 390;
}

async function shot(page, name) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

async function login(page, email) {
  await page.goto(`${BASE}/login`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/dashboard/, { waitUntil: "domcontentloaded" });
}

const browser = await chromium.launch();

/* ---------- Page weight on a phone (compressed bytes over the wire) ---------- */
{
  const ctx = await browser.newContext({ ...devices["Pixel 5"] });
  const page = await ctx.newPage();
  for (const path of ["/", "/courses", "/library", "/courses/grow-cassava/lessons/preparing-the-land"]) {
    let bytes = 0;
    const onResp = async (r) => {
      const h = await r.allHeaders().catch(() => ({}));
      bytes += Number(h["content-length"] ?? (await r.body().catch(() => Buffer.alloc(0))).length);
    };
    page.on("response", onResp);
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    page.off("response", onResp);
    console.log(`INFO  ${path} transferred ~${Math.round(bytes / 1024)} KB (uncompressed fallback where no length header)`);
  }
  await page.goto(`${BASE}/`);
  await shot(page, "mobile-home");
  await page.getByRole("button", { name: "Open menu" }).click();
  check(await visible(page.getByRole("navigation", { name: "Mobile" })), "mobile menu opens");
  await page.goto(`${BASE}/courses/grow-cassava/lessons/preparing-the-land`);
  await shot(page, "mobile-lesson");
  await page.goto(`${BASE}/library`);
  await shot(page, "mobile-library");
  await ctx.close();
}

/* ---------- Learner journey ---------- */
const email = `learner${Date.now()}@example.com`;
const learnerCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const learner = await learnerCtx.newPage();
{
  await learner.goto(`${BASE}/`);
  check(await visible(learner.getByRole("heading", { name: /Skills and knowledge that/ })), "home hero renders");
  await shot(learner, "desktop-home");

  await learner.goto(`${BASE}/courses?category=Agriculture`);
  await learner.getByText(/^1 course$/).waitFor();
  check((await learner.getByRole("link", { name: /How to Grow Cassava/ }).count()) === 1, "catalog filters to agriculture");
  check(await visible(learner.getByText(/9 modules/)), "catalog shows module count");
  await shot(learner, "desktop-catalog");

  await learner.goto(`${BASE}/courses/grow-cassava`);
  await shot(learner, "desktop-course");
  await learner.getByRole("button", { name: "Enrol free" }).click();
  await learner.waitForURL(/\/register/);
  await learner.getByLabel("Full name").fill("Test Learner");
  await learner.getByLabel("Email").fill(email);
  await learner.getByLabel("Password").fill("a-strong-password");
  await learner.getByRole("button", { name: "Create free account" }).click();
  // New accounts log in themselves, then return to the course.
  await learner.waitForURL(/\/login\?created=1/);
  check(await visible(learner.getByText(/Your account is ready/)), "sign-up asks the new user to log in");
  await learner.getByLabel("Email").fill(email);
  await learner.getByLabel("Password").fill("a-strong-password");
  await learner.getByRole("button", { name: "Log in" }).click();
  await learner.waitForURL(/\/courses\/grow-cassava/);
  await learner.getByRole("button", { name: "Enrol free" }).click();
  await learner.getByText("Your progress").waitFor();
  check(true, "registered and enrolled");

  // Complete all 9 lessons via the "Mark lesson complete" flow (redirects to next lesson).
  await learner.goto(`${BASE}/courses/grow-cassava/lessons/choosing-a-good-site`);
  check(await visible(learner.locator("video source[src$='choosing-a-good-site.mp4']").first().locator("..")), "lesson shows its narrated video");
  check((await learner.locator("video track[kind='captions']").count()) === 1, "lesson video has captions");
  await learner.goto(`${BASE}/courses/cybersecurity-awareness/lessons/mobile-money-safety`);
  check(await visible(learner.getByText(/Never tell anyone your mobile money PIN/)), "new course lesson has real content");
  check((await learner.locator("video source[src$='mobile-money-safety.mp4']").count()) === 1, "new course lesson has its video");
  await learner.goto(`${BASE}/courses/web-development-fundamentals/lessons/html-structure`);
  check((await learner.locator(".prose-lesson pre code").count()) > 0, "web lesson shows code blocks");
  await learner.goto(`${BASE}/courses/grow-cassava/lessons/choosing-a-good-site`);
  const videoRes = await learner.request.get(`${BASE}/videos/grow-cassava/choosing-a-good-site.mp4`);
  check(videoRes.ok() && Number(videoRes.headers()["content-length"]) < 1_000_000, "lesson video file is served and under 1 MB");

  // Ask Grandpa: the AI tutor answers about the current lesson (mock provider in tests).
  await learner.getByRole("button", { name: "Ask Grandpa" }).click();
  const chat = learner.getByRole("dialog", { name: /Ask Grandpa/ });
  await chat.getByRole("button", { name: "Explain this lesson simply" }).click();
  check(await visible(chat.getByText(/This is about Choosing a good site/)), "Ask Grandpa answers about the current lesson");
  check((await chat.locator("strong", { hasText: "Good question!" }).count()) === 1, "Ask Grandpa formats its answer");
  await chat.getByLabel("Your question").fill("And what about rain?");
  await chat.getByRole("button", { name: "Send question" }).click();
  check(await visible(chat.getByText(/You asked: "And what about rain\?"/)), "Ask Grandpa keeps the conversation going");
  await chat.getByRole("button", { name: "Close" }).click();
  for (let i = 0; i < 9; i++) {
    const btn = learner.getByRole("button", { name: "Mark lesson complete" });
    await btn.waitFor();
    if (i === 5) {
      // Half-way through, a pop-up asks the learner to rate the course.
      const prompt = learner.getByTestId("rate-prompt");
      check(await visible(prompt), "rating pop-up appears part-way through the course");
      await prompt.getByLabel("5 stars, Excellent").check({ force: true });
      await prompt.getByLabel(/What did you think/).fill("Clear steps, easy to follow on my phone.");
      await prompt.getByRole("button", { name: "Submit rating" }).click();
      // Saving refreshes the page; the pop-up closes because the course is now rated.
      await prompt.waitFor({ state: "detached" });
      check(true, "learner rates the course");
    }
    const before = learner.url();
    await Promise.all([learner.waitForURL((u) => u.href !== before, { waitUntil: "domcontentloaded" }), btn.click()]);
  }
  await learner.goto(`${BASE}/dashboard`);
  check(await visible(learner.getByText("100%").first()), "dashboard shows 100% course progress");
  check(await visible(learner.getByText(/^[2-8] of 8 earned$/)), "badges awarded");
  await shot(learner, "desktop-dashboard");

  // The project unlocks only after the final quiz is passed.
  await learner.goto(`${BASE}/courses/grow-cassava/quiz`);
  const answer = async (picks) => {
    const sets = learner.locator("form fieldset");
    await sets.first().waitFor();
    for (let q = 0; q < picks.length; q++) await sets.nth(q).getByRole("radio").nth(picks[q]).check();
    await learner.getByRole("button", { name: "Submit answers" }).click();
    await learner.waitForURL(/attempt=/);
  };
  await answer([0, 0, 1, 0, 0]);
  check(await visible(learner.getByText(/Not yet: you need 70% to pass/)), "failed quiz asks the learner to try again");
  check((await learner.getByText(/Standing water rots cassava roots/).count()) === 0, "answers stay hidden until the quiz is passed");
  await learner.goto(`${BASE}/courses/grow-cassava/quiz`);
  await answer([1, 1, 0, 1, 1]);
  check(await visible(learner.getByText("Perfect score!")), "perfect quiz score");

  await learner.goto(`${BASE}/dashboard/submissions`);
  await learner.getByRole("button", { name: "GitHub repo" }).click();
  await learner.getByLabel("Link").fill("not a url");
  await learner.getByLabel("Short description").fill("short");
  await learner.getByRole("button", { name: "Submit for review" }).click();
  check(await visible(learner.getByText(/full link starting with https/)), "submission validation errors shown");
  await learner.getByLabel("Link").fill("https://example.com/cassava-plan");
  await learner.getByLabel("Short description").fill("My plot plan with mounds, 1m spacing, planting in April.");
  await learner.getByRole("button", { name: "Submit for review" }).click();
  check(await visible(learner.getByText("Submitted for review")), "project submitted");
}

/* ---------- Mentor review → certificate ---------- */
{
  // Assign the new learner to the demo mentor (admin), then mentor approves.
  const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const admin = await adminCtx.newPage();
  await login(admin, "admin@nexus.local");
  await admin.goto(`${BASE}/admin/users`);
  const row = admin.getByRole("row", { name: new RegExp(email) });
  await row.getByLabel(/Mentor for/).selectOption({ label: "Mentor Demo" });
  await Promise.all([
    admin.waitForResponse((r) => r.request().method() === "POST"),
    row.getByRole("button", { name: "Assign" }).click(),
  ]);

  const mentorCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const mentor = await mentorCtx.newPage();
  await login(mentor, "mentor@nexus.local");
  await mentor.goto(`${BASE}/mentor`);
  await shot(mentor, "desktop-mentor");
  await mentor.getByRole("link", { name: /^Test Learner/ }).first().click();
  await mentor.getByLabel("Feedback").fill("Clear plan. Good spacing and timing — well done.");
  await mentor.getByRole("button", { name: "Approve" }).click();
  await mentor.waitForURL(/\/mentor\?reviewed=1/, { waitUntil: "domcontentloaded" });
  check(true, "mentor approved submission");

  // Mentors and students can start conversations from "New message".
  await mentor.goto(`${BASE}/dashboard/messages/new`);
  const contacts = mentor.getByRole("list", { name: "People you can message" });
  check(await visible(contacts.getByText("Your student").first()), "mentor sees assigned students under New message");
  const studentRow = contacts.locator("li").filter({ hasText: "Test Learner" });
  await studentRow.locator("summary").click();
  await studentRow.getByLabel("Message Test Learner").fill("Great work on your plot plan!");
  await studentRow.getByRole("button", { name: "Send message" }).click();
  await mentor.waitForURL(/\/dashboard\/messages\/[0-9a-f-]{36}/);
  check(true, "mentor messaged a student");
  await learner.goto(`${BASE}/dashboard/messages/new`);
  const learnerContacts = learner.getByRole("list", { name: "People you can message" });
  check(await visible(learnerContacts.getByText("Your mentor")), "student sees their mentor under New message");
  check(await visible(learnerContacts.getByText("JesTech team").first()), "student can message the JesTech team");

  await learner.goto(`${BASE}/dashboard/certificates`);
  const certLink = learner.getByRole("link", { name: "How to Grow Cassava" });
  check(await visible(certLink), "certificate issued automatically");
  await certLink.click();
  await learner.getByText("Certificate of completion").waitFor();
  check(await visible(learner.getByRole("heading", { name: "Test Learner" })), "public certificate verification page");
  await shot(learner, "desktop-certificate");
  const certPdf = (await learner.pdf({ preferCSSPageSize: true })).toString("latin1");
  const pages = certPdf.match(/\/Type\s*\/Page[^s]/g)?.length ?? 0;
  check(pages === 1, `certificate prints on one page (pages: ${pages})`);

  /* ---------- Admin: inquiry arrives, course publishing ---------- */
  const visitor = await browser.newPage();
  await visitor.goto(`${BASE}/experts`);
  await shot(visitor, "desktop-experts");
  await visitor.getByLabel("Subject area").selectOption("Agriculture");
  await visitor.getByLabel("Describe your problem").fill("Our cassava leaves are yellow and twisted. What should we do?");
  await visitor.getByLabel("Your name").fill("Farmer Group");
  await visitor.getByLabel("Preferred contact").fill("+231 000 0000");
  await visitor.getByRole("button", { name: "Send inquiry" }).click();
  check(await visible(visitor.getByText(/Please agree/)), "consultation form requires consent");
  await visitor.getByLabel(/I agree/).check();
  await visitor.getByRole("button", { name: "Send inquiry" }).click();
  await visitor.getByText(/inquiry has been received/).waitFor();
  check(true, "consultation inquiry sent");

  await admin.goto(`${BASE}/admin`);
  check(await visible(admin.getByText("Consultation request").first()), "inquiry appears on admin overview");
  for (const path of ["/dashboard", "/mentor", "/admin", "/admin/users", "/admin/inquiries"]) {
    check(await fitsPhone(admin, path), `${path} fits a phone screen`);
  }
  await shot(admin, "desktop-admin");

  await admin.goto(`${BASE}/admin/courses`);
  await admin.getByLabel("Title").fill("Solar Basics for Communities");
  await admin.getByLabel(/^Web address/).fill("solar-basics");
  await admin.getByLabel("Summary").fill("Understand small solar systems for homes and community centres.");
  await admin.getByLabel("Audience").fill("For community groups and young technicians.");
  await admin.getByRole("button", { name: "Create course" }).click();
  await admin.waitForURL(/\/admin\/courses\/[0-9a-f-]{36}$/, { timeout: 15000 }).catch(async (e) => {
    await shot(admin, "debug-admin-create");
    console.log("DEBUG url", admin.url(), await admin.getByRole("alert").allInnerTexts());
    throw e;
  });
  check(true, "admin created a draft course");
  const anon = await browser.newPage();
  // Streaming pages send the status before the lookup finishes, so check content (and noindex) instead.
  await anon.goto(`${BASE}/courses/solar-basics`);
  check(
    (await visible(anon.getByText(/couldn.t find that page/))) && (await anon.getByText("Solar Basics for Communities").count()) === 0,
    "draft course is not public",
  );
  await Promise.all([
    admin.waitForResponse((r) => r.request().method() === "POST"),
    admin.getByRole("button", { name: "Publish" }).click(),
  ]);
  await anon.goto(`${BASE}/courses/solar-basics`);
  check(await visible(anon.getByRole("heading", { name: "Solar Basics for Communities" })), "published course is live");

  /* ---------- Library file upload ---------- */
  await admin.goto(`${BASE}/admin/library`);
  // The upload button turns on once the page's JavaScript has loaded.
  const fileInput = admin.locator('[data-testid="library-file-input"]:not([disabled])');
  await fileInput.waitFor({ state: "attached" });
  await fileInput.setInputFiles({ name: "not-really.pdf", mimeType: "application/pdf", buffer: Buffer.from("<html><script>alert(1)</script>") });
  check(await visible(admin.getByText(/doesn't look like a real PDF/)), "upload rejects a file pretending to be a PDF");
  const pdf = Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n");
  await fileInput.setInputFiles({ name: "Solar Panel Care Guide.pdf", mimeType: "application/pdf", buffer: pdf });
  await admin.getByTestId("upload-done").waitFor();
  const fileUrl = await admin.locator("#fileUrl").inputValue();
  check(/^\/uploads\/solar-panel-care-guide-[0-9a-f]{10}\.pdf$/.test(fileUrl), `upload fills in the file link (${fileUrl})`);
  check((await admin.locator("#sizeBytes").inputValue()) === String(pdf.length), "upload fills in the file size");
  check((await admin.locator("#readOnlineUrl").inputValue()) === fileUrl, "PDF upload fills in the read-online link");
  await admin.locator("#title").fill("Solar Panel Care Guide");
  await admin.locator("#slug").fill("solar-panel-care");
  await admin.locator("#description").fill("How to clean and look after small solar panels.");
  await admin.locator("#licence").selectOption("OWNED");
  await admin.locator("#licenceNote").fill("Written by JesTech staff");
  await admin.getByRole("button", { name: "Create resource" }).click();
  await admin.waitForURL(/\/admin\/library\/[0-9a-f-]{36}$/, { timeout: 15000 });
  await Promise.all([
    admin.waitForResponse((r) => r.request().method() === "POST"),
    admin.getByRole("button", { name: "Publish" }).click(),
  ]);
  await anon.goto(`${BASE}/library/solar-panel-care`);
  const dl = anon.getByRole("link", { name: /Download for offline/ });
  await dl.waitFor();
  const href = await dl.getAttribute("href");
  check(href === `${fileUrl}?download=1`, "published resource links to the uploaded file");
  const got = await anon.request.get(`${BASE}${href}`);
  check(
    got.ok() && got.headers()["content-type"] === "application/pdf" && /attachment/.test(got.headers()["content-disposition"] ?? "") &&
      (await got.body()).equals(pdf),
    "uploaded file downloads intact",
  );
  const part = await anon.request.get(`${BASE}${fileUrl}`, { headers: { Range: "bytes=0-4" } });
  check(part.status() === 206 && (await part.text()) === "%PDF-", "uploaded files support partial downloads");
  const denied = await learner.request.post(`${BASE}/api/uploads`, {
    multipart: { file: { name: "x.pdf", mimeType: "application/pdf", buffer: pdf } },
  });
  check(denied.status() === 403, "students cannot upload files");

  /* ---------- Access control ---------- */
  const anonDash = await browser.newPage();
  await anonDash.goto(`${BASE}/admin`);
  await anonDash.waitForURL(/\/login/);
  check(true, "anonymous users are sent to login from /admin");
  await learner.goto(`${BASE}/admin`);
  await learner.waitForURL(/\/dashboard\?denied=1/);
  check(true, "students cannot open admin");
  await anon.goto(`${BASE}/courses/grow-cassava/lessons/preparing-the-land`);
  await anon.getByRole("button", { name: "Ask Grandpa" }).click();
  await anon.getByRole("button", { name: "Quiz me with 3 questions" }).click();
  check(await visible(anon.getByText(/Please log in to ask Grandpa/)), "Ask Grandpa asks visitors to log in");
  await anon.goto(`${BASE}/partners`);
  await anon.getByText(/Partners will be listed here/).waitFor();
  check((await anon.getByText("Example Pending Partner").count()) === 0, "pending partner is not listed publicly");
}

/* ---------- Instructor: sign up, build a course, send it for review; admin publishes; learner messages them ---------- */
{
  const teachCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const teacher = await teachCtx.newPage();
  const teacherEmail = `teacher${Date.now()}@example.com`;
  await teacher.goto(`${BASE}/register?as=expert`);
  await teacher.getByLabel("Full name").fill("Test Teacher");
  await teacher.getByLabel("Email").fill(teacherEmail);
  await teacher.getByLabel("Password").fill("a-strong-password");
  await teacher.getByRole("button", { name: "Create free account" }).click();
  await teacher.waitForURL(/\/login\?created=1/);
  await teacher.getByLabel("Email").fill(teacherEmail);
  await teacher.getByLabel("Password").fill("a-strong-password");
  await teacher.getByRole("button", { name: "Log in" }).click();
  await teacher.waitForURL(/\/admin\/courses\?welcome=1/, { waitUntil: "domcontentloaded" });
  check(await visible(teacher.getByText("Teaching studio").first()), "expert sign-up opens the teaching studio");

  await teacher.getByLabel("Title").fill("Beekeeping for Beginners");
  await teacher.getByLabel("Summary").fill("Keep healthy bees and harvest honey safely in Liberia.");
  await teacher.getByLabel("Audience").fill("For farmers and youth groups.");
  await teacher.getByRole("button", { name: "Create course" }).click();
  await teacher.waitForURL(/\/admin\/courses\/[0-9a-f-]{36}$/, { timeout: 15000 });
  const courseUrl = teacher.url();
  check(true, "instructor created a course (web address made from the title)");

  await teacher.getByRole("button", { name: "Send for review" }).click();
  check(await visible(teacher.getByText(/at least one lesson/i)), "a course needs a lesson before review");

  await teacher.getByLabel("New module title").fill("Getting started");
  await teacher.getByRole("button", { name: "Add", exact: true }).click();
  await teacher.getByRole("link", { name: "+ Add lesson" }).click();
  await teacher.getByRole("heading", { name: "New lesson" }).waitFor();
  // Next.js keeps the previous page mounted but hidden, so only fill the visible form.
  const lessonForm = teacher.locator("form").filter({ has: teacher.getByLabel("Lesson content") });
  await lessonForm.getByLabel("Title", { exact: true }).fill("Why keep bees");
  await lessonForm.getByLabel("Summary").fill("Honey, wax and better harvests from pollination.");
  await lessonForm.getByLabel("Lesson content").fill("Bees pollinate crops and give honey and wax to sell.");
  await lessonForm.getByRole("button", { name: "Save" }).click();
  await teacher.waitForURL(/saved=1/);
  await teacher.goto(courseUrl);
  await teacher.getByRole("button", { name: "Send for review" }).click();
  check(await visible(teacher.getByText(/in review/i).first()), "instructor sent the course for review");
  check((await teacher.getByRole("button", { name: "Publish" }).count()) === 0, "instructors cannot publish by themselves");
  const otherCourse = await teacher.goto(`${BASE}/admin/courses`);
  check(otherCourse.ok() && (await teacher.getByText("How to Grow Cassava").count()) === 0, "instructors only see their own courses");

  const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const admin = await adminCtx.newPage();
  await login(admin, "admin@nexus.local");
  await admin.goto(courseUrl);
  await Promise.all([
    admin.waitForResponse((r) => r.request().method() === "POST"),
    admin.getByRole("button", { name: "Publish" }).click(),
  ]);
  const pub = await browser.newPage();
  await pub.goto(`${BASE}/courses/beekeeping-for-beginners`);
  check(await visible(pub.getByRole("heading", { name: "Beekeeping for Beginners" })), "admin published the instructor's course");
  check(await visible(pub.getByText("Test Teacher").first()), "course page credits the instructor");

  // The learner messages the instructor from the course page.
  await learner.goto(`${BASE}/courses/beekeeping-for-beginners`);
  await learner.getByText("Message the instructor").click();
  await learner.getByLabel("Message Test Teacher").fill("Hello! Do I need protective clothing to start?");
  await learner.getByRole("button", { name: "Send message" }).click();
  await learner.waitForURL(/\/dashboard\/messages\/[0-9a-f-]{36}/);
  check(await visible(learner.getByText("Do I need protective clothing")), "learner sent a message");

  await teacher.goto(`${BASE}/dashboard/messages`);
  await teacher.getByRole("link", { name: /Test Learner/ }).first().click();
  check(
    await visible(teacher.getByRole("list", { name: "Messages" }).getByText("Do I need protective clothing")),
    "instructor received the message",
  );
  await teacher.getByLabel("Message Test Learner").fill("Yes: a veil and gloves are enough to begin.");
  await teacher.getByRole("button", { name: "Send" }).click();
  check(await visible(teacher.getByText("a veil and gloves")), "instructor replied");
  await teacher.goto(`${BASE}/dashboard/notifications`);
  check(await visible(teacher.getByText(/live|published/i).first()), "instructor notified when the course went live");

  // Ratings show on the catalog and course page.
  // The public course page is prerendered: after a new rating it refreshes in the background,
  // so the review may appear on the next visit rather than the first.
  let reviewShown = false;
  for (let i = 0; i < 5 && !reviewShown; i++) {
    await pub.goto(`${BASE}/courses/grow-cassava`);
    reviewShown = (await pub.getByText("Clear steps, easy to follow on my phone.").count()) > 0;
    if (!reviewShown) await pub.waitForTimeout(1000);
  }
  check(reviewShown, "learner review shows on the course page");
  check((await pub.getByTestId("whatsapp-button").count()) === (process.env.WHATSAPP_NUMBER ? 1 : 0), "WhatsApp button follows WHATSAPP_NUMBER");
  await teachCtx.close();
  await adminCtx.close();
}

/* ---------- Ask Grandpa when the AI provider's allowance is used up (runs last: it pauses the tutor) ---------- */
{
  const callsBefore = (await (await fetch("http://localhost:4010/calls")).json()).calls;
  await learner.goto(`${BASE}/courses/grow-cassava/lessons/preparing-the-land`);
  await learner.getByRole("button", { name: "Ask Grandpa" }).click();
  const chat = learner.getByRole("dialog", { name: /Ask Grandpa/ });
  await chat.getByLabel("Your question").fill("Test __out_of_allowance__");
  await chat.getByRole("button", { name: "Send question" }).click();
  check(await visible(chat.getByText(/Grandpa has answered a lot of questions today and is resting/)), "Ask Grandpa shows the resting message when the allowance is used up");
  await chat.getByLabel("Your question").fill("A normal question");
  await chat.getByRole("button", { name: "Send question" }).click();
  await chat.getByText(/is resting/).first().waitFor();
  const callsAfter = (await (await fetch("http://localhost:4010/calls")).json()).calls;
  check(callsAfter - callsBefore === 1, `Ask Grandpa pauses instead of calling the AI again (calls: ${callsAfter - callsBefore})`);
}

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
