# Contacts, events and reminders

An invitation form needs a recipient picker and an “Add to calendar” button after sending. Ask for contacts when the user selects a recipient. Request calendar access when they press the second button.

## Read the address book

[deviceContacts](/en/sdk/api/std/system/contacts/device/#item-deviceContacts) reads records under the current grant. It requests up to 100 contacts by default. Check [deviceContactsAvailable](/en/sdk/api/std/system/contacts/device/#item-deviceContactsAvailable) and handle a failed read. Service availability alone does not grant access to records.

Where a [permission request](/en/sdk/system/capabilities/) is available, prompt in response to a user action. Leave manual entry available if the user declines.

| Domain | Operations allowed by `DataPermission.Limited` in the SDK | Record |
| --- | --- | --- |
| Contacts | Read up to 100 contacts per request | [ContactRecord](/en/sdk/api/std/system/contacts/#item-ContactRecord) |
| Calendar | Write | [CalendarEvent](/en/sdk/api/std/system/contacts/#item-CalendarEvent) |
| Reminders | Write | [ReminderRecord](/en/sdk/api/std/system/contacts/#item-ReminderRecord) |

The system store can restrict individual operations further. This test supplies `ContactsSession` with a one-record address book. It checks that limited access rejects both reading a page of 101 entries and removing a contact.

<<< @/../examples/contacts-limits-test.te{te}

## Add a meeting

On `main`, keep meeting creation separate from system store selection. Pass in a [CalendarBackend](/en/sdk/api/std/system/contacts/#item-CalendarBackend) and the actual grant. Use a unique ID for a new meeting. The example uses a fixed one for clarity.

<<< @/../examples/main/calendar-event.te{te}

Supply times in milliseconds and the UTC offset in minutes. The end must follow the start and the duration cannot exceed 366 days. See [dates and time](/en/sdk/system/time/) for localized display.

For tasks, use [reminderSession](/en/sdk/api/std/system/contacts/#item-reminderSession). The [support table](/en/sdk/api/std/system/contacts/platform/#item-contactsProviderSupport) lists `reminders` as unavailable on Android and Windows. Linux access depends on Evolution Data Server services.

## Refresh a list after an external edit

On `main`, create a separate [observer](/en/sdk/api/std/system/contacts/platform/#item-dataChangeObserver) for each domain. A nonzero generation identifies a particular subscription. In an application, `subscribe` and `unsubscribe` connect to system notifications and the handler passes changes to `deliver`. This example simulates the same system signal twice.

<<< @/../examples/main/contact-observer-test.te{te}

`deliver` filters duplicates within a 32-event window and ignores other generations and domains. The queue holds the last 32 changes. Reload the underlying store after a burst of edits. If unsubscribing fails, retry `close()`. The observer already rejects further events.

Use [ChangeJournal](/en/sdk/api/std/system/contacts/#item-changeJournal) to process sequential revisions. Its first generation is zero. Creation starts at revision 1 and each later change advances it by one. `restart()` clears up to 1,024 events in a generation and keeps known revisions. After 4,096 distinct domain and ID pairs, `main` rejects an unseen record with `LimitExceeded`. Treat that signal as a reason to reconcile with the source.

## Edit a contact without losing fields

On `main`, edit a copy of the record you read, including its `id` and `revision`. If the store declines the edit, the screen can still show the last confirmed value and offer to reload. This test models two edits based on the same original. The second edit uses a stale version.

<<< @/../examples/main/contact-edit-test.te{te}

The [ContactsBackend](/en/sdk/api/std/system/contacts/#item-ContactsBackend) decides how to check revisions. When implementing a backend, compare and advance the revision in the same transaction. On success, keep the ID and revision **from the returned record**. To create a record, supply a nonempty temporary ID and `revision: u64(0)`.

### Android on `main`

The [contacts adapter](/en/sdk/api/std/system/contacts/android/#item-androidContactsBackend) reads given and family names, organization, phones and email addresses separately. [androidContactsPermission](/en/sdk/api/std/system/contacts/android/#item-androidContactsPermission) checks `READ_CONTACTS`. Writes also require `WRITE_CONTACTS`. Call the adapter inside an active Android host context.

The SDK edits rows in one batch of [provider operations](https://developer.android.com/reference/android/content/ContentProviderOperation). Changing a name preserves phone labels and data outside `ContactRecord`. An empty `phones` or `emails` array removes those entries. If a record combines several [raw contacts](https://developer.android.com/reference/android/provider/ContactsContract.RawContacts) or contains multiple names or organizations, edit it in the Android contacts app. Read again before retrying a failed save, particularly if the provider applied the batch but the SDK could not retrieve the ID.

The [calendar adapter](/en/sdk/api/std/system/contacts/android/#item-androidCalendarBackend) resolves the offset at the start of the event. When editing a title, it keeps the named zone if the offset matches. A new timed event with a minute offset uses a fixed zone. Both boundaries of an [all-day event](https://developer.android.com/reference/android/provider/CalendarContract.Events) must fall at midnight UTC. Supply a zero offset.
