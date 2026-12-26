const escape = (value) => String(value).replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
const rupees = (value) => `Rs. ${value.toLocaleString("en-PK")}`;

const layout = (body) => `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;color:#111;line-height:1.6">
<h1 style="color:#6b0f2a;font-size:22px">Swati Handicraft</h1>${body}</div>`;

// Returns null until both Resend settings exist, which hides every feature that needs email.
export function createMailer({ apiKey, from, send = fetch }) {
  if (!apiKey || !from) return null;

  async function deliver(message, key) {
    const response = await send("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(10_000), body: JSON.stringify({ from, ...message }),
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": key },
    });
    if (!response.ok) throw new Error(`Resend refused the email (${response.status}).`);
  }

  return {
    code: (to, code, key) => deliver({
      to, subject: `${code} is your Swati Handicraft code`,
      text: `Your sign-in code is ${code}. It works once and expires in 10 minutes. If you did not ask for it, ignore this email.`,
      html: layout(`<p>Your sign-in code is:</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px">${code}</p>
<p>It works once and expires in 10 minutes. If you did not ask for it, ignore this email.</p>`),
    }, key),
    reminder: (checkout, link, optOut, key) => deliver({
      to: checkout.email, subject: "You left something in your cart",
      text: `Hello ${checkout.name || "there"},\n\nYour cart is saved:\n${checkout.items.map((item) => `${item.quantity} x ${item.name}`).join("\n")}\nTotal: ${rupees(checkout.total)}\n\nFinish your order: ${link}\n\nStop reminders: ${optOut}`,
      html: layout(`<p>Hello ${escape(checkout.name || "there")},</p><p>Your cart is saved:</p>
<ul>${checkout.items.map((item) => `<li>${item.quantity} × ${escape(item.name)}</li>`).join("")}</ul><p><strong>Total: ${rupees(checkout.total)}</strong></p>
<p><a href="${escape(link)}" style="background:#6b0f2a;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;display:inline-block">Finish your order</a></p>
<p style="font-size:12px;color:#666">The link works for 7 days. <a href="${escape(optOut)}">Stop reminders</a></p>`),
    }, key),
  };
}
