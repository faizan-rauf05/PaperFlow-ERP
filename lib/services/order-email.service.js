import { prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";

const escapeHtml = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/**
 * Emails every active admin when an order is waiting for their approval
 * (a new submission, or an edited/rejected order sent back). Fire-and-forget:
 * a mail failure must never fail the order action, so errors are only logged.
 */
export async function emailAdminsOrderAwaitingApproval({ order, customerName, submittedByName, resubmitted = false }) {
  try {
    const admins = await prisma.user.findMany({
      where: { role: "ADMIN", isActive: true },
      select: { email: true },
    });
    const to = admins.map((a) => a.email).filter(Boolean);
    if (to.length === 0) return;

    const baseUrl = (process.env.BASE_URL || "").replace(/\/$/, "");
    const link = `${baseUrl}/dashboard/admin/production`;
    const total = order.proposedTotal ?? order.total;
    const subject = `${resubmitted ? "Order re-submitted" : "New order"} awaiting approval: ${order.orderNo}`;
    const html = `
      <div style="font-family: Arial, sans-serif; font-size: 14px; color: #1a1a1a;">
        <p>Order <strong>${escapeHtml(order.orderNo)}</strong> ${resubmitted ? "was revised and re-submitted" : "was submitted"} and is waiting for your approval.</p>
        <table cellpadding="4" style="border-collapse: collapse;">
          <tr><td style="color:#555;">Customer</td><td>${escapeHtml(customerName)}</td></tr>
          ${submittedByName ? `<tr><td style="color:#555;">Submitted by</td><td>${escapeHtml(submittedByName)}</td></tr>` : ""}
          ${total != null ? `<tr><td style="color:#555;">Proposed total</td><td>${Number(total).toFixed(3)} KWD</td></tr>` : ""}
        </table>
        ${baseUrl ? `<p><a href="${escapeHtml(link)}">Review the order</a></p>` : ""}
      </div>`;

    const result = await sendEmail({ to: to.join(","), subject, html });
    if (!result.sent) console.warn("Approval email not sent:", result.error);
  } catch (error) {
    console.error("Failed to email admins about an order awaiting approval:", error);
  }
}
