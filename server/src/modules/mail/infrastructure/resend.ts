import type { Letter, Mailer } from "../domain/mailer.ts";

export interface ResendSettings { apiKey: string; from: string; /** Tests use their own. */ address?: string; /** How long to wait before trying again, in milliseconds. */ pauses?: number[] }

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

// Mail programs only understand styles that are written on each element
const toHtml = ({ text, button }: Letter) => `<!doctype html><html lang="en"><body style="margin:0;padding:24px 12px;background:#ececf4">
<div style="max-width:520px;margin:auto;padding:32px;border-radius:14px;background:#fdfcf8;color:#1e1e1e;font:16px/1.6 Poppins,Arial,sans-serif">
${text.map(p => `<p style="margin:0 0 16px">${escapeHtml(p).replaceAll("\n", "<br>")}</p>`).join("\n")}
${button ? `<p style="margin:24px 0 0"><a href="${escapeHtml(button.link)}" style="display:inline-block;padding:14px 24px;border-radius:14px;background:#383e9e;color:#fdfcf8;font-weight:600;text-decoration:none">${escapeHtml(button.text)}</a></p>` : ""}
</div></body></html>`;

/** https://resend.com/docs/api-reference/emails/send-email. It uses the web instead of SMTP, which Render blocks on its free plan. */
export function createResend({ apiKey, from, address = "https://api.resend.com", pauses = [2000, 15_000] }: ResendSettings): Mailer {
  async function attempt(letter: Letter): Promise<{ ok: boolean; again: boolean; reason: string }> {
    const res = await fetch(`${address}/emails`, {
      method: "POST", signal: AbortSignal.timeout(15_000),
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json", "idempotency-key": letter.id },
      body: JSON.stringify({
        from, to: [letter.to], subject: letter.subject.replace(/\s+/g, " ").slice(0, 200), html: toHtml(letter),
        text: [...letter.text, ...(letter.button ? [`${letter.button.text}: ${letter.button.link}`] : [])].join("\n\n"),
        ...(letter.replyTo && { reply_to: letter.replyTo }),
      }),
    }).catch(() => null);
    if (res?.ok) return { ok: true, again: false, reason: "" };
    return { ok: false, again: !res || res.status === 429 || res.status >= 500, reason: res ? `${res.status} ${(await res.text().catch(() => "")).slice(0, 300)}` : "no answer" };
  }
  return {
    async send(letter) {
      for (const pause of [...pauses, null]) {
        const { ok, again, reason } = await attempt(letter);
        if (ok) return;
        if (!again || pause === null) throw new Error(`Resend did not take an email: ${reason}`);
        await new Promise(resolve => setTimeout(resolve, pause));
      }
    },
  };
}
