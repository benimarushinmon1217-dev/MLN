import Link from "next/link";
import type { Metadata } from "next";
import { getCmsSession } from "@/lib/cms/auth";
import { AdminCmsWorkspace } from "@/components/admin/admin-cms-workspace";
import { AdminStaffManagement } from "@/components/admin/admin-staff-management";
import { AdminSignOutButton } from "@/components/admin/admin-sign-out-button";
import { AdminInquiriesWorkspace } from "@/components/admin/admin-inquiries-workspace";
import { isCmsSetupComplete } from "@/lib/cms/setup-status";

export const metadata: Metadata = { title: "CMS administration", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const contentAreas = [
  { number: "01", title: "Bulletins & publications", detail: "Announcements, company news, events, and promotions." },
  { number: "02", title: "Products", detail: "Approved product copy, details, and supporting documents." },
  { number: "03", title: "Media library", detail: "Approved images and files with rights and alt text." },
];

const roles = [
  { title: "Super Administrator", detail: "Full CMS control, including role assignment and system settings.", code: "01" },
  { title: "Administrator", detail: "Manage public content and approvals; no system or role settings.", code: "02" },
  { title: "Moderator", detail: "Review and publish approved submissions; no system or role settings.", code: "03" },
  { title: "Content Editor", detail: "Create, edit, and submit content for authorized review.", code: "04" },
];

export default async function AdminPage() {
  const session = await getCmsSession();
  const setupComplete = isCmsSetupComplete({
    MLN_PUBLIC_CMS_ENABLED: process.env.MLN_PUBLIC_CMS_ENABLED,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
  });

  if (session) {
    return (
      <section className="admin-page admin-page--focused" aria-labelledby="admin-title">
        <div className="admin-page__container">
          <div className="admin-page__topline">
            <p className="admin-page__eyebrow">Modern Life Network <span aria-hidden="true">/</span> Content management</p>
            <span className="admin-page__status"><span aria-hidden="true" />{session.email} · {session.role.replaceAll("_", " ")}</span>
          </div>
          <div className="admin-page__focused-heading">
            <div><p className="admin-page__kicker">PUBLIC WEBSITE</p><h1 id="admin-title">Manage content</h1><p>Create drafts, review them, and publish approved updates to the website.</p></div>
            <div className="admin-page__actions"><Link className="admin-page__secondary-link" href="/">View website</Link><AdminSignOutButton /></div>
          </div>
          <AdminCmsWorkspace role={session.role} userId={session.userId} />
          {session.role === "super_admin" ? (
            <details className="admin-page__more-tools"><summary>More tools</summary><AdminStaffManagement /><AdminInquiriesWorkspace /></details>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section className="admin-page" aria-labelledby="admin-title">
      <div className="admin-page__container">
        <div className="admin-page__topline">
          <p className="admin-page__eyebrow">Modern Life Network <span aria-hidden="true">/</span> Content management</p>
          <span className="admin-page__status"><span aria-hidden="true" />{setupComplete ? "Staff sign-in required" : "Setup required"}</span>
        </div>

        <div className="admin-page__hero">
          <div className="admin-page__intro">
            <p className="admin-page__kicker">PUBLIC WEBSITE CONTENT</p>
            <h1 id="admin-title">A clear home for MLN’s public story.</h1>
            <p className="admin-page__lead">Manage approved bulletins, products, and media through a careful review and publishing workflow. Services remain fixed on the website.</p>
            <div className="admin-page__actions">
              {setupComplete
                ? <Link className="admin-page__primary-link" href="/admin/login">Staff sign in <span aria-hidden="true">→</span></Link>
                : <a className="admin-page__primary-link" href="#setup">View setup requirements <span aria-hidden="true">↓</span></a>}
              <Link className="admin-page__secondary-link" href="/">Return to public website</Link>
              {!setupComplete ? <Link className="admin-page__secondary-link" href="/admin/login">Staff sign in</Link> : null}
            </div>
          </div>

          <aside className="admin-page__access-card" aria-label="Portal access status">
            <div className="admin-page__lock-icon" aria-hidden="true"><span /></div>
            <p className="admin-page__card-eyebrow">PROTECTED WORKSPACE</p>
            <h2>Administration is locked</h2>
            <p>{setupComplete
              ? "Staff sign-in is configured for this deployment. Sign in with an invited MLN CMS account to open the workspace."
              : "Sign-in is available only to staff invited to the MLN CMS. No member account or password is collected here."}</p>
            <div className="admin-page__access-foot"><span className="admin-page__pulse" />No CMS access is active</div>
          </aside>
        </div>

        <div className="admin-page__preview-heading">
          <div>
            <p className="admin-page__kicker">WORKSPACE PREVIEW</p>
            <h2>Designed around the content you manage</h2>
          </div>
          <p>{setupComplete
            ? "Sign in with an invited staff account to access these areas."
            : "These areas open after the MLN-owned CMS is configured."}</p>
        </div>


        <div className="admin-page__content-grid" aria-label="CMS content areas preview">
          {contentAreas.map((area) => (
            <article className="admin-page__content-card" key={area.number}>
              <span className="admin-page__content-number">{area.number}</span>
              <span className="admin-page__unavailable">Locked</span>
              <h3>{area.title}</h3>
              <p>{area.detail}</p>
            </article>
          ))}
        </div>

        <div className="admin-page__lower-grid">
          <section className="admin-page__panel" aria-labelledby="workflow-title">
            <p className="admin-page__kicker">EDITORIAL FLOW</p>
            <h2 id="workflow-title">Every update has a clear next step.</h2>
            <ol className="admin-page__workflow">
              <li><span>01</span><div><strong>Draft</strong><p>Editors prepare content and required details.</p></div></li>
              <li><span>02</span><div><strong>Review</strong><p>Submit for an authorized executive review.</p></div></li>
              <li><span>03</span><div><strong>Publish</strong><p>Approved content becomes public.</p></div></li>
              <li><span>04</span><div><strong>Archive</strong><p>Retire content while keeping its history.</p></div></li>
            </ol>
          </section>

          <section className="admin-page__panel admin-page__roles" aria-labelledby="roles-title">
            <p className="admin-page__kicker">ACCESS BY RESPONSIBILITY</p>
            <h2 id="roles-title">The right access for each role.</h2>
            <ul>
              {roles.map((role) => (
                <li key={role.code}>
                  <span className="admin-page__role-code">{role.code}</span>
                  <div><strong>{role.title}</strong><p>{role.detail}</p></div>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="admin-page__setup" id="setup" aria-labelledby="setup-title">
          <div className="admin-page__setup-heading">
            <span className="admin-page__setup-mark" aria-hidden="true">!</span>
            <div>
              <p className="admin-page__kicker">{setupComplete ? "BEFORE PUBLIC LAUNCH" : "BEFORE THIS PORTAL CAN OPEN"}</p>
              <h2 id="setup-title">{setupComplete ? "Company approvals still guide publication." : "MLN-owned setup is required."}</h2>
              <p>{setupComplete
                ? "The staff workspace is configured for this deployment. MLN still needs to approve the official public content, media rights, publishing workflow, and inquiry privacy decisions before launch."
                : "These choices belong to MLN and its IT team. The portal stays locked until they are approved and configured."}</p>
            </div>
          </div>
          <ol className="admin-page__requirements">
            {setupComplete ? <>
              <li><span>01</span><div><strong>Approve official content and media use</strong><p>Confirm public copy, product and service claims, images, rights, credits, and alternative text.</p></div></li>
              <li><span>02</span><div><strong>Approve staff roles and publishing rules</strong><p>Confirm who may review, publish, schedule, and manage CMS access.</p></div></li>
              <li><span>03</span><div><strong>Approve inquiry handling and privacy</strong><p>Name the business contact and approve the privacy notice and retention process before enabling inquiries.</p></div></li>
            </> : <>
              <li><span>01</span><div><strong>Set up MLN-owned Supabase</strong><p>Create the project, select its region, assign technical ownership, and configure approved project keys and recovery.</p></div></li>
              <li><span>02</span><div><strong>Configure staff sign-in and mail</strong><p>Keep sign-ups disabled, approve invitation email delivery, confirm callback origins, and decide whether MFA is required.</p></div></li>
              <li><span>03</span><div><strong>Approve inquiries and publishing</strong><p>Set the company inbox, privacy notice and retention, then approve staff roles, media rights, review rules, and schedule behavior.</p></div></li>
            </>}
          </ol>
          <p className="admin-page__boundary">Member accounts, private data, dashboards, and sign-in remain with MLN IT’s existing member system.</p>
        </section>
      </div>
    </section>
  );
}
