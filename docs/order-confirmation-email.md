# Customer order confirmation email

The storefront sends one confirmation email after an order is committed. It
uses the saved order and item snapshots, not the browser cart, and does not
change checkout success if email delivery fails. Provider failures are logged
server-side; this first version does not persist or retry failed email sends.

The message is localized using the buyer's current storefront language (VI or
EN), includes the order reference, products and variants, quantities, prices,
estimated shipping, discount, total, payment method and delivery address. It
states that the order is pending processing, that shipping is an estimate, and
that the message is not a VAT invoice. The email header uses the tenant's
configured store logo and primary color when available.

## Test and production emails

The sender marks emails as test messages whenever `VERCEL_ENV` is not
`production` (local development and Vercel Preview). The subject starts with
`[TEST]`, and the HTML and plain-text body explain that the message came from a
test environment. Test messages still go to the email address on the order;
do not use a real customer's address for a local or Preview test order.

Vercel Production emails are sent to the order email without the test marker.
No separate test-recipient setting is used.

## Sender avatar

The logo inside the email is tenant-specific. The avatar beside the sender name
in Gmail and other inboxes is controlled by the mailbox provider, not by the
email HTML. Since all tenants share `don-hang@mail.poprint.store`, an inbox
avatar can only represent the shared PoPrint sending domain; it cannot switch
to each tenant's logo.

Branding that shared sender with PoPrint's logo requires BIMI. Resend documents
that BIMI needs DMARC enforcement (`p=quarantine` or `p=reject`, `pct=100`) on
the sending subdomain and root domain, plus a BIMI-compatible SVG and a
certificate for Gmail display. The current DMARC policy is `p=none`; it has
not been changed. Do not change it until the existing mail sources and DMARC
reports have been reviewed, because enforcement can affect other mail sent
from the domain. BIMI setup is a separate follow-up and inbox providers do not
guarantee that every recipient will see the avatar.

Sources:

- [Resend BIMI setup and requirements](https://resend.com/docs/dashboard/domains/bimi)
- [Google Workspace BIMI SVG requirements](https://support.google.com/a/answer/10911027?hl=en)

## Provider research

- **Resend** is the recommended fit for this integration: its current free
  transactional plan lists 3,000 emails/month, capped at 100/day. A verified
  domain is required for the sender.
- **Brevo** offers a free plan and transactional email, but its guidance warns
  that free email domains such as Gmail cannot be authenticated for DKIM/DMARC.
- **Gmail API** can send as the Gmail account, but `gmail.send` is a sensitive
  OAuth scope and Google may require app verification. Gmail consumer accounts
  also limit sending; app passwords are available only with 2-Step Verification
  and Google does not recommend them as the normal connection method.

Sources:

- [Resend pricing](https://resend.com/pricing)
- [Resend verified domains](https://resend.com/docs/dashboard/domains/introduction)
- [Brevo sender setup and free-domain warning](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email)
- [Gmail API scopes](https://developers.google.com/workspace/gmail/api/auth/scopes)
- [Gmail sending limits](https://support.google.com/mail/answer/22839?hl=en)
- [Google app passwords](https://support.google.com/accounts/answer/185833?hl=en)

## Resend setup

1. Create a Resend account and add a sending subdomain, for example
   `mail.poprint.store`. A subdomain keeps email-sending DNS separate from the
   website and existing mailbox configuration.
2. Add the exact DNS records Resend displays at the domain's DNS host. Do not
   remove or replace existing MX records for `poprint.store`. Wait until Resend
   marks the sending domain verified.
3. Create a Resend API key with permission to send email. Store it as
   `RESEND_API_KEY` in local `.env.local` and in the deployment platform's
   server-side environment variables. Never expose it with a `NEXT_PUBLIC_`
   prefix or commit its value.
4. Configure:

   ```text
   ORDER_RECEIPT_FROM=PoPrint <don-hang@mail.poprint.store>
   ORDER_RECEIPT_REPLY_TO=hello.poprint@gmail.com
   ```

   The From address must use the verified sending domain. Replies go to the
   Gmail address. No Gmail password or Google OAuth token is needed.

5. Redeploy after setting production environment variables. Place a test order
   using an inbox you control, verify the sender/reply-to and receipt details,
   then check Resend's Logs if the provider rejects a send.

The free plan's 100-per-day cap can stop sending before its monthly allowance
is used. A provider rejection does not undo an order; it is logged and requires
manual follow-up in this version.

## Privacy and rollout

Resend processes the recipient email address and order details to deliver this
message. Before enabling the key in production, update each tenant's published
privacy notice to disclose the email-delivery provider and the use of checkout
details for sending the order confirmation. Tenant admins can publish a
localized notice from `/tenant-admin/privacy`. The provider key and sender are
shared at platform level; tenant names and order content come from that
tenant's own saved records.
