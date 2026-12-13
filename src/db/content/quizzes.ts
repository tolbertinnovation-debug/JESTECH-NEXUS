/**
 * Final quiz for each seeded course, taken after the last lesson and before the project.
 * `answer` is the zero-based index of the correct option. Instructors and admins can edit
 * these in the studio; the seed only adds them to courses that have no questions yet.
 */
export type QuizSeed = { prompt: string; options: string[]; answer: number; explanation: string };

export const quizSeeds: Record<string, QuizSeed[]> = {
  "grow-cassava": [
    {
      prompt: "What kind of land is best for cassava?",
      options: ["Land that floods after rain", "Loose, well-drained soil with plenty of sun", "Heavy clay under shade trees"],
      answer: 1,
      explanation: "Standing water rots cassava roots, so pick loose, well-drained soil that gets full sun.",
    },
    {
      prompt: "How is cassava usually planted?",
      options: ["From seeds", "From stem cuttings", "From leaves"],
      answer: 1,
      explanation: "Cassava is planted from mature stem cuttings about 20–25 cm long.",
    },
    {
      prompt: "When is the best time to plant cassava cuttings?",
      options: ["At the start of the rainy season", "In the middle of the dry season", "Any time, it makes no difference"],
      answer: 0,
      explanation: "Planting at the start of the rains gives cuttings the moisture they need to root.",
    },
    {
      prompt: "About how far apart should cassava plants be spaced?",
      options: ["10 cm", "About 1 metre", "5 metres"],
      answer: 1,
      explanation: "About 1 metre in each direction gives every plant room to grow good roots.",
    },
    {
      prompt: "When does young cassava need the most weeding and care?",
      options: ["Only just before harvest", "In the first 3–4 months", "It never needs weeding"],
      answer: 1,
      explanation: "Young cassava grows slowly, so keep it weeded until the leaves cover the ground.",
    },
  ],
  "ai-literacy": [
    {
      prompt: "Why must you check AI answers?",
      options: [
        "AI tools never make mistakes",
        "AI can sound confident while giving wrong or made-up facts",
        "Checking is only needed for long answers",
      ],
      answer: 1,
      explanation: "AI can produce believable mistakes, so confirm important facts with a trusted source.",
    },
    {
      prompt: "Which prompt is most likely to get a useful answer?",
      options: [
        "\"Farming\"",
        "\"Tell me stuff\"",
        "\"Explain three ways to store cassava for a small farmer in Liberia, as a short bullet list\"",
      ],
      answer: 2,
      explanation: "A good prompt gives the task, context, details and the format you want.",
    },
    {
      prompt: "What should you keep out of prompts?",
      options: ["Private details such as passwords or ID numbers", "The format you want", "Follow-up questions"],
      answer: 0,
      explanation: "Never share passwords, ID numbers or other private details with an AI tool.",
    },
    {
      prompt: "Before acting on AI advice about health, money or the law, you should…",
      options: ["Act straight away", "Ask a qualified expert", "Ask the AI the same question again"],
      answer: 1,
      explanation: "For important decisions, check with a qualified person, not only an AI.",
    },
    {
      prompt: "Which is an honest way to use AI for study?",
      options: [
        "Copy its essay and hand it in as your own",
        "Ask it to explain a topic, then check and write in your own words",
        "Use it to answer exam questions secretly",
      ],
      answer: 1,
      explanation: "Use AI to understand and practise, then do the work yourself.",
    },
  ],
  "web-development-fundamentals": [
    {
      prompt: "What does a web browser do?",
      options: [
        "Stores every website on your phone",
        "Requests pages from a server and shows them to you",
        "Writes CSS for you",
      ],
      answer: 1,
      explanation: "The browser asks a server for a page, then displays the HTML, CSS and JavaScript it gets back.",
    },
    {
      prompt: "Which language gives a web page its structure (headings, paragraphs, links)?",
      options: ["CSS", "JavaScript", "HTML"],
      answer: 2,
      explanation: "HTML is the structure, CSS is the look, and JavaScript adds behaviour.",
    },
    {
      prompt: "Why do images need alt text?",
      options: [
        "So screen readers and slow connections can still describe the image",
        "To make the image load faster",
        "It changes the image colour",
      ],
      answer: 0,
      explanation: "Alt text describes the image for people who cannot see it, and when it fails to load.",
    },
    {
      prompt: "In CSS, what is the difference between padding and margin?",
      options: [
        "They are the same thing",
        "Padding is space inside a box's border; margin is space outside it",
        "Margin only works on text",
      ],
      answer: 1,
      explanation: "Padding pushes content away from the border; margin pushes other boxes away.",
    },
    {
      prompt: "Which CSS rule places items side by side in a row?",
      options: ["display: flex", "color: blue", "font-size: 2rem"],
      answer: 0,
      explanation: "display: flex lays the children out in a row by default.",
    },
  ],
  "cybersecurity-awareness": [
    {
      prompt: "Which is the strongest password?",
      options: ["123456", "john1990", "a long passphrase like river-mango-lamp-sunday"],
      answer: 2,
      explanation: "Long passphrases are easy to remember and hard to guess.",
    },
    {
      prompt: "What does 2-step verification add to your account?",
      options: ["A second lock, like a code sent to your phone", "A faster login", "A free backup"],
      answer: 0,
      explanation: "Even if someone learns your password, they also need the second step.",
    },
    {
      prompt: "A message says your account will close unless you click a link now. What should you do?",
      options: [
        "Click quickly so it does not close",
        "Reply with your password",
        "Don't click; check using the organisation's official contact",
      ],
      answer: 2,
      explanation: "Urgency and links are warning signs of phishing. Check through an official channel.",
    },
    {
      prompt: "Someone calls saying they sent mobile money by mistake and asks you to send it back. What is safest?",
      options: [
        "Send it back immediately",
        "Check your real balance and contact your provider before doing anything",
        "Give them your PIN so they can reverse it",
      ],
      answer: 1,
      explanation: "This is a common scam. Check your balance yourself and talk to your provider.",
    },
    {
      prompt: "Should you use the same password for all your important accounts?",
      options: ["Yes, it is easier", "No, use a different password for each", "Only for email and mobile money"],
      answer: 1,
      explanation: "If one site leaks your password, criminals try it everywhere else.",
    },
  ],
  "data-analysis-basics": [
    {
      prompt: "What should every analysis start with?",
      options: ["A colourful chart", "A clear question you can answer with data", "As much data as possible"],
      answer: 1,
      explanation: "A specific, measurable question tells you what data to collect and why.",
    },
    {
      prompt: "In a well-organised spreadsheet, each row should hold…",
      options: ["One record", "One whole month of notes", "Only headings"],
      answer: 0,
      explanation: "Put headings in row 1 and one record per row underneath.",
    },
    {
      prompt: "Your sales list mixes LRD and USD. What should you do before analysing?",
      options: ["Ignore the difference", "Convert all money to one currency", "Delete the USD rows"],
      answer: 1,
      explanation: "Mixed units give wrong totals; convert everything to one currency first.",
    },
    {
      prompt: "Why keep a copy of the raw data untouched?",
      options: [
        "So you can always go back if cleaning goes wrong",
        "Raw data is always correct",
        "Spreadsheets require it",
      ],
      answer: 0,
      explanation: "Clean a copy, and keep the original so mistakes can be undone.",
    },
    {
      prompt: "Which formula gives the average of cells B2 to B10?",
      options: ["=SUM(B2:B10)", "=COUNT(B2:B10)", "=AVERAGE(B2:B10)"],
      answer: 2,
      explanation: "SUM totals, COUNT counts, and AVERAGE gives the mean.",
    },
  ],
  "graphic-design-essentials": [
    {
      prompt: "Why limit a design to a small colour palette?",
      options: [
        "It looks more consistent and professional",
        "Printers can only print three colours",
        "Bright colours are not allowed",
      ],
      answer: 0,
      explanation: "A main colour, an accent and neutrals keep a design clear and consistent.",
    },
    {
      prompt: "What is the recommended maximum number of fonts in one design?",
      options: ["Two", "Five", "As many as you like"],
      answer: 0,
      explanation: "One or two fonts are easier to read and look more polished.",
    },
    {
      prompt: "Light yellow text on a white background is a problem because…",
      options: ["Yellow is unlucky", "The contrast is too low to read easily", "It prints too dark"],
      answer: 1,
      explanation: "Text needs strong contrast with its background, especially on phones outdoors.",
    },
    {
      prompt: "What does visual hierarchy decide?",
      options: ["The file size", "What people see first, second and third", "Which printer to use"],
      answer: 1,
      explanation: "Size, colour and position guide the eye to the most important message first.",
    },
    {
      prompt: "Where should you test a poster meant for social media?",
      options: ["Only on a large computer screen", "On a phone, where most people will see it", "Nowhere, just post it"],
      answer: 1,
      explanation: "Most people will see it on a phone, so check it is readable there.",
    },
  ],
  "start-a-small-business": [
    {
      prompt: "A good business idea usually…",
      options: [
        "Copies the busiest shop in town",
        "Solves a real problem for people you can serve",
        "Needs a large loan to start",
      ],
      answer: 1,
      explanation: "Start from a real problem, matched with your skills and resources.",
    },
    {
      prompt: "What is the best way to learn what customers need?",
      options: ["Guess", "Talk to possible customers and ask what they pay now", "Wait until after you open"],
      answer: 1,
      explanation: "Talking to around ten possible customers tells you more than guessing.",
    },
    {
      prompt: "Which of these is a fixed cost?",
      options: ["Monthly rent for your stall", "Flour for each loaf of bread", "Packaging for each item"],
      answer: 0,
      explanation: "Fixed costs stay the same however much you sell; variable costs grow with each item.",
    },
    {
      prompt: "To make a profit, your price per item must be…",
      options: ["Lower than your cost per item", "Equal to your cost per item", "Higher than your cost per item"],
      answer: 2,
      explanation: "Price minus cost per item is your profit on each sale.",
    },
    {
      prompt: "Why keep simple daily records?",
      options: [
        "So you always know whether you are making money",
        "Only because the government asks",
        "Records are only for big companies",
      ],
      answer: 0,
      explanation: "Daily records of sales and spending show if the business is really profitable.",
    },
  ],
  "digital-literacy-for-teachers": [
    {
      prompt: "Which file name is clearest?",
      options: ["IMG_2231.jpg", "Grade5-Science-Plants-Week3.pdf", "new new final.docx"],
      answer: 1,
      explanation: "Clear names say the class, subject, topic and date so files are easy to find.",
    },
    {
      prompt: "Why back up important files?",
      options: ["To make them load faster", "So you don't lose them if a device breaks or is lost", "It is never needed"],
      answer: 1,
      explanation: "Keep a copy somewhere else, like a flash drive or cloud folder.",
    },
    {
      prompt: "Before using a resource you found online, you should check…",
      options: ["Only that it has pictures", "Who made it, when, and whether you may reuse it", "Nothing, everything online is free"],
      answer: 1,
      explanation: "Judge the source and the date, and respect copyright and licences.",
    },
    {
      prompt: "When you use an openly licensed resource, you should…",
      options: ["Remove the author's name", "Credit the author", "Sell it"],
      answer: 1,
      explanation: "Open licences usually ask you to credit the author.",
    },
    {
      prompt: "A learner gets an unkind message online. What should you teach them first?",
      options: ["Reply angrily", "Don't reply; save it and tell a trusted adult", "Delete their account"],
      answer: 1,
      explanation: "Keep the evidence, don't engage, and get help from a trusted adult.",
    },
  ],
};
