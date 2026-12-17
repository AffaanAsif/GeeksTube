// Google Identity Services, shared by the One Tap popup and the "Continue with Google" button.
// Google is set up once per page, so both use the same nonce.
import { oneTapSignIn } from "@/lib/cloud";

export const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
const SCRIPT = "https://accounts.google.com/gsi/client";

let ready: Promise<any> | null = null;
let onFail: () => void = () => {};
export function onGoogleFail(fn: () => void) { onFail = fn; }

// Google gets the hash of a random value, Supabase gets the value itself and checks that they match.
async function makeNonce() {
  const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  const raw = hex(crypto.getRandomValues(new Uint8Array(32)));
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  return { raw, hashed: hex(new Uint8Array(digest)) };
}

function loadScript() {
  return new Promise<void>((resolve, reject) => {
    if ((window as any).google?.accounts?.id) return resolve();
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => { script.remove(); reject(new Error("Google script blocked")); };
    document.head.appendChild(script);
  });
}

export function loadGoogle(): Promise<any> {
  ready ??= (async () => {
    await loadScript();
    const { raw, hashed } = await makeNonce();
    const id = (window as any).google.accounts.id;
    id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      nonce: hashed,
      use_fedcm_for_prompt: true,
      cancel_on_tap_outside: false,
      callback: async (res: { credential: string }) => {
        if (!(await oneTapSignIn(res.credential, raw))) onFail();
      },
    });
    return id;
  })().catch((e) => { ready = null; throw e; });
  return ready;
}
