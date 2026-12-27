# Email and delivery

Readers see the `To` header. The SMTP command `RCPT TO` determines where a message goes. Teyra represents the message document and transport envelope separately. For a blind copy, for instance, add the recipient to the envelope while keeping the original `To` list.

## Compose a message

Check the addresses, create a document and serialize it for transmission. The test reads it back and verifies the subject and body, including the final line ending.

<<< @/../examples/mail-compose-test.te{te}

Use `\r\n` for line endings. If your editor produces only `\n`, normalize the text before composing mail. For `.eml` bytes use [`parseEml`](/en/sdk/api/std/mail/eml/#item-parseEml) and `serializeEml`. The caller handles file I/O.

The [MIME parser](/en/sdk/api/std/mail/mime/) supports text and simple `multipart/alternative` messages. Base64 or quoted-printable bodies return an error. Mail with arbitrary binary attachments needs additional handling.

## Test delivery without a network

`smtpSend` takes a mutable transport. In this test, `smtpSink` first refuses delivery **after** DATA. The next session accepts the message. The leading dot in the body survives escaping and decoding.

<<< @/../examples/mail-sink-test.te{te}

- To submit mail, replace `smtpSink` with an [`SmtpTransport`](/en/sdk/api/std/mail/smtp/#item-SmtpTransport) implementation. The adapter handles connection setup, TLS and login. The first `receive` must return the complete greeting.
- Provide 1 to 100 distinct recipients. A rejection for any recipient stops submission before DATA.
- A 250 reply to DATA indicates server acceptance. If QUIT fails afterwards, the message may already be on its way. Account for this when retrying. See [job queues](/en/sdk/runtime/jobs/) for scheduling retries.

## Retrieve mail

[IMAP](/en/sdk/api/std/mail/imap/) opens a mailbox to retrieve selected fields, search and update flags. [POP3](/en/sdk/api/std/mail/pop3/) works well for downloading whole new messages. Start by constructing commands to test your adapter without credentials.

<<< @/../examples/mail-retrieval-test.te{te}

For read-only IMAP, use `imapConnect`, `imapLogin` and `imapExamine`. Select `BodyPeek` in `imapFetch` to avoid setting the seen flag. For POP3 use `pop3Connect`, `pop3Login`, `pop3Uidl` and `pop3Retr`. Keep UIDL identifiers across sessions. Message numbers can change. In both cases the adapter supplies an established stream and reads lines including CRLF.

## Decide whether to accept mail

`parseAuthenticationResults` expects results already computed by a **trusted receiver**. Never supply an arbitrary header of the same name from incoming mail. A DMARC decision takes precedence. Here a temporary error defers delivery even though SPF passed.

<<< @/../examples/mail-policy-test.te{te}

To verify a signature yourself, retain the original message before parsing and reserializing it. [`parseDkimMessageSignature`](/en/sdk/api/std/mail/dkim/#item-parseDkimMessageSignature) selects a signature by index. Retrieve its key record using the domain and selector, parse it with `parseDkimKeyRecord` and pass it to `verifyDkimAt` with the original message and time in Unix seconds. `verifyDkim` picks the first signature. Decide acceptance policy separately.
