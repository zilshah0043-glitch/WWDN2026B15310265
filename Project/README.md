# BatchPrint — Print together. Pay less.

**Student:** Shahjil Shakeel  
**Section:** AIML-5 · ABES Engineering College  
**Course:** Web Designing Workshop (HTML, CSS, JavaScript)

An educational group-buying print service prototype inspired by Tuángòu. The site includes a home page, active campus pools, a four-step pool creator, live tier tracker and simulated checkout, student dashboard with wallet refunds and QR pickup codes, print shop fulfillment dashboard, and About page.

## Run locally
Open `index.html` in a modern browser. Keep `style.css` and `script.js` beside it. No packages, API keys or build process are required. For invite links, open the project using a local development server (VS Code Live Server) or GitHub Pages.

## Demo
1. Open Applied Physics Lab Manual (74 students).
2. Join for ₹91.60 (simulated, includes spiral binding).
3. Click Simulate student joining. At 76 students, the rate drops to ₹0.80/page, total becomes ₹74.80, and ₹16.80 goes to the wallet.
4. My prints shows the payment, refund, savings, and pickup QR code.
5. Start a new pool and set its 6, 12, or 24-hour duration.
6. Under Print shop, close a sample pool early for testing and change its fulfillment status.
7. Reset demo data from About.

## Pricing
1–10 students: base rate; 11–30: 25% off; 31–75: 45% off; 76+: 60% off. The final tier starts at 76 so the ranges do not overlap. Prices are rounded to integer paise per printed page; binding is a fixed per-student fee.

## Scope and limitations
The project uses fictional data and browser localStorage. PDF page counts are simulated from file size and can be edited. No actual PDF upload, payment, printing, or real refunds occur. Invite links to custom pools carry an initial metadata snapshot, not shared live state; real multi-user synchronization, authentication, access control and payment processing require a backend. The QR encodes a demonstration pickup identifier.

## Commit to GitHub
Upload index.html, style.css, script.js and README.md into a repository, then commit. Enable GitHub Pages from the repository's Settings > Pages if a hosted link is needed.

Educational frontend prototype for Web Designing Workshop.
