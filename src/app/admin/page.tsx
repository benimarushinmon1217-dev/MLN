import Link from "next/link";
import type { Metadata } from "next";
import { getCmsSession } from "@/lib/cms/auth";
import { AdminCmsWorkspace } from "@/components/admin/admin-cms-workspace";
import { AdminStaffManagement } from "@/components/admin/admin-staff-management";
import { AdminSignOutButton } from "@/components/admin/admin-sign-out-button";
import { AdminInquiriesWorkspace } from "@/components/admin/admin-inquiries-workspace";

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
          <span className="admin-page__status"><span aria-hidden="true" />{session ? "Secure workspace" : "Setup required"}</span>
        </div>

        <div className="admin-page__hero">
          <div className="admin-page__intro">
            <p className="admin-page__kicker">PUBLIC WEBSITE CONTENT</p>
            <h1 id="admin-title">A clear home for MLN’s public story.</h1>
            <p className="admin-page__lead">Manage approved bulletins, products, and media through a careful review and publishing workflow. Services remain fixed on the website.</p>
            <div className="admin-page__actions">
              <a className="admin-page__primary-link" href="#setup">View setup requirements <span aria-hidden="true">↓</span></a>
              <Link className="admin-page__secondary-link" href="/">Return to public website</Link>
              {!session ? <Link className="admin-page__secondary-link" href="/admin/login">Staff sign in</Link> : <AdminSignOutButton />}
            </div>
          </div>

          <aside className="admin-page__access-card" aria-label="Portal access status">
            <div className="admin-page__lock-icon" aria-hidden="true"><span /></div>
            <p className="admin-page__card-eyebrow">PROTECTED WORKSPACE</p>
            <h2>{session ? "Welcome to the content workspace" : "Administration is locked"}</h2>
            <p>{session ? `${session.email} · ${session.role.replaceAll("_", " ")}` : "Sign-in is available only to staff invited to the MLN CMS. No member account or password is collected here."}</p>
            <div className="admin-page__access-foot"><span className="admin-page__pulse" />{session ? "Staff identity verified" : "No CMS access is active"}</div>
          </aside>
        </div>

        <div className="admin-page__preview-heading">
          <div>
            <p className="admin-page__kicker">WORKSPACE PREVIEW</p>
            <h2>Designed around the content you manage</h2>
          </div>
          <p>{session ? "Create, review, and publish public website content." : "These areas open after the MLN-owned CMS is configured."}</p>
        </div>

        {session ? <AdminCmsWorkspace role={session.role} userId={session.userId} /> : null}
        {session?.role === "super_admin" ? <AdminStaffManagement /> : null}
        {session?.role === "super_admin" ? <AdminInquiriesWorkspace /> : null}

        <div className="admin-page__content-grid" aria-label="CMS content areas preview">
          {contentAreas.map((area) => (
            <article className="admin-page__content-card" key={area.number}>
              <span className="admin-page__content-number">{area.number}</span>
              <span className="admin-page__unavailable">{session ? "Ready" : "Locked"}</span>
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
              <p className="admin-page__kicker">BEFORE THIS PORTAL CAN OPEN</p>
              <h2 id="setup-title">MLN-owned setup is required.</h2>
              <p>These choices belong to MLN and its IT team. The portal stays locked until they are approved and configured.</p>
            </div>
          </div>
          <ol className="admin-page__requirements">
            <li><span>01</span><div><strong>Set up MLN-owned Supabase</strong><p>Create the project, select its region, assign technical ownership, and configure approved project keys and recovery.</p></div></li>
            <li><span>02</span><div><strong>Configure staff sign-in and mail</strong><p>Keep sign-ups disabled, approve invitation email delivery, confirm callback origins, and decide whether MFA is required.</p></div></li>
            <li><span>03</span><div><strong>Approve inquiries and publishing</strong><p>Set the company inbox, privacy notice and retention, then approve staff roles, media rights, review rules, and schedule behavior.</p></div></li>
          </ol>
          <p className="admin-page__boundary">Member accounts, private data, dashboards, and sign-in remain with MLN IT’s existing member system.</p>
        </section>
      </div>
    </section>
  );
}
