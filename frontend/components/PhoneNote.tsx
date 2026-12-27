import Link from "next/link";

export default function PhoneNote({ what, back }: { what: string; back?: [string, string] }) {
  return (
    <div className="phone-note">
      <svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="11" rx="1.5" /><path d="M2 19.5h20" /></svg>
      <h2>{what} can’t be used on a phone</h2>
      <p>Please open it on a laptop, desktop, Mac or tablet.</p>
      {back && <Link href={back[0]}>{back[1]}</Link>}
    </div>
  );
}
