import { Disc3, Layers3, Wallet, FileText, FileSignature } from "lucide-react";

// Marketing presentation only. Keep existing public slugs independent of app access.
export const desktopProducts = [
  {
    slug: "catalogue", name: "Catalog", short: "Catalog", icon: Disc3,
    summary: "Keep your music metadata and splits together.",
    purpose: "Organise works, recordings and releases by client catalogue, then link records to see what belongs to each release.",
    features: ["Import catalog metadata from CSV, TSV or XLSX", "Save and export composition and master split sheets", "Prepare COTT forms for manual submission"],
    uses: ["Artists organising works, recordings and releases", "Publishers and labels documenting contributor shares"],
    connects: "Release Workspace brings together linked recordings and works, split versions, COTT draft status and the linked Operations project.",
  },
  {
    slug: "operations", name: "Operations Hub", short: "Operations Hub", icon: Layers3,
    summary: "Plan the work behind a release.",
    purpose: "Build a project from a workflow template or start from scratch. Link the project to a Catalog release to see the plan and its financial activity together.",
    features: ["Manage task dependencies, deadlines and approvals", "Review milestones in Timeline and Calendar", "Plan campaign budgets and set streaming targets"],
    uses: ["Managers coordinating approvals and deadlines", "Labels planning campaigns across releases"],
    connects: "Project Financials shows billing, posted royalties, and tagged expenses or supplier bills for the linked release.",
  },
  {
    slug: "contract-builder", name: "Contract Builder", short: "Contract Builder", icon: FileSignature,
    summary: "Prepare agreements from templates.",
    purpose: "Choose from seven bundled music business templates, including artist services, recording projects, and master licensing. Save a draft and return to it later.",
    features: ["Enter terms in a guided editor", "Review agreement details and missing fields", "Export agreements as Word documents"],
    uses: ["Artists and labels drafting service agreements", "Producers preparing recording project agreements"],
    connects: "Saved drafts and reusable business profile details stay in the active OneSuite workspace.",
  },
  {
    slug: "invoice", name: "Invoice Hub", short: "Invoice Hub", icon: FileText,
    summary: "Take client billing from quote to receipt.",
    purpose: "Use a Catalog client to create a quote, issue a numbered invoice and track the balance as payments come in.",
    features: ["Export quotes and invoices as PDFs", "Record full or partial payments manually", "Issue and re-export numbered PDF receipts"],
    uses: ["Producers managing client work", "Entertainment companies organising customer billing"],
    connects: "Review eligible invoices and payments in Finance Suite before posting them to the ledger.",
  },
  {
    slug: "finance", name: "Finance Suite", short: "Finance Suite", icon: Wallet,
    summary: "Follow posted activity down to the release.",
    purpose: "Review ledger postings, attribute revenue and costs to releases, and track distributor earnings and collaborator payables.",
    features: ["Review release profit and loss alongside ledger reports", "Match imported bank statement rows to ledger entries", "Review royalty allocations against saved master splits"],
    uses: ["Labels reviewing project costs and distributor earnings", "Finance teams reviewing collaborators’ royalty balances"],
    connects: "Release P&L uses posted revenue and direct costs tagged to Catalog releases.",
  },
] as const;
export const audiences = ["Independent artists", "Songwriters & composers", "Artist managers", "Music publishers", "Record labels", "Music producers", "Entertainment companies", "Music industry institutions"];
export const desktopFaqs = [
  ["When does my free trial begin?", "The approved trial lasts 30 days and begins at the first successful desktop activation—not when you register or download. It covers all five applications. Desktop activation is not yet connected to this website."],
  ["Can I work offline?", "The installed desktop app can run offline. External steps such as sending a prepared COTT registration email take place in other apps."],
  ["How do I purchase a licence?", "Choose an existing fixed-term package on the pricing page. Desktop licence purchasing and issuance are not yet connected; contact TP-CAMP for current purchase options."],
  ["Does my licence renew automatically?", "No. Licences are fixed-term and renewed manually. There are no automatic recurring charges, and the free trial does not automatically become a paid licence."],
  ["What happens when a desktop licence expires?", "The approved desktop licence model provides continued read-only access and data export after expiry. Editing requires a renewed licence. This behaviour still requires verification against the desktop implementation."],
  ["Who controls my operational data?", "OneSuite stores workspace data locally. Backup & Restore saves a portable .onesuite copy with workspace records and stored attachments. Backup files are unencrypted."],
  ["Which operating systems are supported?", "Local test builds are documented for Apple silicon and Intel Macs and for Windows x64 and ARM64. Approved releases and system requirements will appear in the download centre when available."],
  ["How do software updates work?", "Verified release notes, version history and update instructions will be published with approved releases. No updater or installation method is advertised as available yet."],
  ["How can I get support?", "Visit Support to contact TP-CAMP, or browse the release-information and installation-guide sections in Resources. Guides will be added as releases are verified."],
] as const;
export function marketingHead(title: string, description: string) {
  return { meta: [{ title: `${title} — TP-CAMP OneSuite` }, { name: "description", content: description }, { property: "og:title", content: `${title} — TP-CAMP OneSuite` }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] };
}
