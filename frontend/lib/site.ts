// One place for the facts that appear on the trust pages. Change the email here and it changes everywhere.
export const SITE_URL = "https://www.geekstube.tech";
export const AUTHOR = "Muhammad Affaan Asif";
export const CONTACT_EMAIL = "affaan802@gmail.com";
export const REPO = "https://github.com/AffaanAsif/GeeksTube";
export const REPO_ISSUES = REPO + "/issues/new";
export const GITHUB_PROFILE = "https://github.com/AffaanAsif";
export const UPDATED = "10 December 2026";
export const feedbackMail = (subject = "GeeksTube feedback") => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;
