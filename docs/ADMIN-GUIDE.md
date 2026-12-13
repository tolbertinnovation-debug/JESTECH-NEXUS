# Admin and staff guide

Sign in, then open **Admin** from the top menu. What you see depends on your role:

| Role | Can do |
| --- | --- |
| Student | Enrol, track progress, submit projects, earn points, badges and certificates |
| Mentor | Review assigned students' submissions in **Mentor workspace** |
| Instructor | Experts and institutions. Build their own courses in the **Teaching studio**, send them for review, review projects for their courses and message their learners |
| Content editor | Create and edit courses, lessons and library resources; send them for review |
| Admin | All of the above, plus publish, approve experts and partners, manage inquiries, users and roles |

## Publishing content

Content moves through four states:

1. **Draft:** work in progress, not public.
2. **In review:** ready for a qualified reviewer. Editors use **Send for review**.
3. **Published:** live on the site. Only admins can publish.
4. **Archived:** taken down but kept.

Lesson text uses simple formatting:

- A blank line starts a new paragraph.
- `### ` at the start of a line makes a heading.
- `- ` at the start of a line makes a bullet point.
- `**word**` makes the word bold.
- Checklist items go one per line.

## Library rights

Every resource must record its **licence** before it is saved:

- Owned by JesTech
- Permission granted
- Open licence

Also record the licence details. Do not publish material JesTech does not have the right to share.

### Uploading a file

1. Open **Admin → Library** (or an existing resource) and press **Upload a file**.
2. Choose a PDF, EPUB, video (MP4/WebM) or audio file (MP3/M4A/OGG), up to 100 MB.
3. When it reaches 100%, the **file link**, **file size** and **format** are filled in for you. Before uploading, the video is compressed on your own phone or computer to 720p (a
2-minute phone video of 60–100 MB usually becomes 15–20 MB), so uploads are faster and learners use less data.
Press **Skip and upload as it is** to upload the original instead. Older browsers upload the original. For PDFs, the
   **read-online link** is too.
4. Complete the other fields and press **Save** (or **Create resource**). The file isn't attached until you save.

Uploaded files can be opened by anyone who has the link, even while the resource is a draft. Don't upload
private documents. You can still paste a link (`https://…` or `/files/…`) instead of uploading.

## Experts

New experts are added as **Pending**. Before you approve one:

- Confirm their identity and qualifications or experience.
- Confirm they consent to being listed.

Then tick both boxes and press **Approve**.

## Partners

A partner can only be approved with a **formal agreement reference**. Never list a ministry or institution
without a signed agreement.

## Innovation

- **Challenges** start hidden. **Publish** them when they're ready, and **Close** them when the deadline passes.
- **Case studies** must cite their sources. **Verify & publish** only outcomes that have been confirmed.

## Inquiries and issue reports

Consultation, partnership, contact and solution messages all arrive in **Inquiries**. An email also goes to
`ADMIN_EMAIL`. Update each message's status as you work on it (New → In progress → Closed), and keep internal
notes on it.

Reports of outdated material arrive in **Issue reports**. Correct the content, then close the report.

## Mentors

In **Users and roles**, assign each student to a mentor. Mentors see their students' submissions and either
**Approve** them or **Request changes**, with written feedback.

Instructors automatically review projects submitted to the courses they own.

A certificate is issued automatically when a student has finished every lesson, passed the final quiz (if the
course has one) and has an approved project.

## Instructor courses

People who sign up as an **Expert** or an **Institution** become instructors. Admins get a notification for each
new instructor and each course sent for review.

1. Open the course from **Courses** (courses in review are listed first, Pro instructors first).
2. Check the lessons, files and quiz. Instructors cannot set the reviewer, pilot or featured fields: you can.
3. Press **Publish**, or write notes under **Review decision** and press **Request changes**. The instructor
   is notified either way.

If an instructor edits a published course, you are notified so you can check the change.

You can still create and manage any course yourself, for teachers who don't have time.

## Lesson videos

In a lesson, press **Upload a video** (MP4 or WebM, up to the upload limit). The video link, file size and length
are filled in for you. You can also upload a poster image and a subtitles file (.vtt), or paste a YouTube link
instead. Short videos (under 5 minutes) are kinder to learners on mobile data. Uploads need Vercel Blob storage to
be connected (see the deployment guide).

A 2-minute walkthrough of creating a course is in the Teaching studio, under **Watch: how to create a course**.

## Expert photos and challenge images

When you add an expert, you can upload their photo. When you create a challenge, you can upload a cover image.
For existing ones, use **Add photo** or **Add cover image** on their row, then **Save image**.

## Final quiz

Each course can have a final quiz (under **Final quiz** on the course page). Learners take it after the last
lesson. They need 70% to pass, and must pass before they can submit the project. Correct answers and
explanations are only shown after a pass.

## Plans and billing

Free instructors can create 2 courses. **Pro** ($5/month) is unlimited. Online payment is not connected yet, so
an upgrade request sends you a notification. Arrange payment with the person (mobile money or bank transfer),
then set their plan in **Users and plans**. Users with a pending request show an **Upgrade requested** badge.

## ID verification

Users can send a National ID (front and back) or a passport, plus a passport-style photo, from
**Dashboard → Verification**. Requests arrive in **ID verification**. Only admins can see the images.

- **Approve** gives the user a verified badge everywhere their name appears.
- **Reject** needs a short reason, which is sent to the user.

The ID images are deleted as soon as you decide. Only the decision is kept.

## Messages and notifications

Open **Messages → New message** to start a conversation. Each person sees who they can write to:

- Students: their mentor, the instructors of courses they're enrolled in, and the JesTech team (admins).
- Mentors: their assigned students (also from **Message** in the Mentor workspace).
- Instructors: learners enrolled in their courses.
- Admins: anyone. Search by name or email, or press **Message** in **Users and plans**.

Students can't message other students. Each conversation is one-to-one. The bell
icon shows new notifications: new instructors, courses to review, submissions, upgrades and verifications.

## WhatsApp button

Set `WHATSAPP_NUMBER` in Vercel (digits only, with the country code, e.g. `231770000000`) to show a floating
**Chat on WhatsApp** button on every public page. Leave it empty to hide the button.
