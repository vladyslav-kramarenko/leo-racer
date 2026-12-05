# Parent feedback setup (DEV first)

The public game has no analytics. Only the adult-facing form at /for-parents/#feedback loads Turnstile after adult confirmation. Feedback has no accounts, attachments, child age or contact fields. The only visible inputs are adult confirmation and a required feedback message (3–1500 characters). The free text must not contain personal information. Messages are emailed to contact@kramarenko.info with the fixed subject [Leo Racer Feedback]. No database is required. IP is used transiently for Cloudflare rate limiting (3 attempts per 60 seconds per IP per location); it is not included in the message. No message body is logged by this code.

The form is intentionally disabled until all required bindings are configured. Do not use public test keys on production.

1. In Cloudflare Turnstile create separate managed widgets for dev.leo-racer.kramarenko.info and leo-racer.kramarenko.info. Add FEEDBACK_SITE_KEY (public variable) and FEEDBACK_SECRET_KEY (secret) to the respective Worker. Never commit the secret.
2. In Cloudflare Email Service verify contact@kramarenko.info as a destination. Configure a permitted sender domain/address, preferably a dedicated sending subdomain, without changing existing mail MX records. Set FEEDBACK_FROM to that permitted sender. Free plan supports verified destination addresses.
3. Add the FEEDBACK_EMAIL send_email binding restricted to destination_address contact@kramarenko.info. Persist this binding and public variables in the deployment configuration, including dev (bindings are not inherited), so subsequent Workers Builds do not remove them. Do not add it before the destination is verified. The existing FEEDBACK_LIMIT binding is in wrangler.jsonc.
4. Deploy dev, test a real adult submission, confirm receipt, and test missing/invalid token, rate limit and honeypot. Confirm the game loads no Turnstile script and no form-related data is transmitted during play.
5. Review the parent-facing privacy notice and retention policy (suggest deleting feedback email after 90 days unless needed to resolve an issue). Then configure production separately and release only after verification.

If not configured or if verification/email fails, the form never reports success. No fallback to an unprotected public email endpoint.
