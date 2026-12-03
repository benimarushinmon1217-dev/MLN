import type { Metadata } from "next";
import Link from "next/link";
import { AdminLoginForm } from "@/components/admin/admin-login-form";

export const metadata: Metadata = { title: "Staff sign in | MLN CMS", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function AdminLoginPage() {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  return <section className="admin-login"><div className="admin-login__card">
    <p className="admin-page__kicker">MLN CONTENT MANAGEMENT</p><h1>Staff sign in</h1>
    <p>Use the email address invited by the MLN CMS administrator. This sign-in is separate from the member portal.</p>
    {configured ? <AdminLoginForm /> : <p className="admin-login__notice">Staff sign-in is not available until an MLN-owned Supabase project is configured.</p>}
    <Link href="/admin">Back to administration information</Link>
  </div></section>;
}
