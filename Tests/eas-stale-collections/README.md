# EAS Sync of collections that can't be opened

Manual test plan for the ActiveSync change that answers every Sync collection
SOGo can't open with an explicit status (follow-up to bug
[#5872](https://bugs.sogo.nu/view.php?id=5872)). These tests are not part of
the SOGo build.

They need a SOGo built from this branch, an IMAP server (Dovecot) and an EAS
client that can send WBXML requests with a chosen `MS-ASProtocolVersion`
header, `CollectionId`, `SyncKey` and `HeartbeatInterval`. Run every test for
protocol versions 2.5, 12.0, 12.1, 14.0 and 14.1, with `SOGoEASDebugEnabled`
set so that the decision is logged
(`EAS - processSyncCollection: ... answering with Status N`).

## Statuses

| Case | Answer for the collection |
| --- | --- |
| Mail id that is not in the current folder list (deleted folder, old id such as `mail/Templates`) | `Status 12` |
| Calendar, task list or address book that no longer exists | `Status 12` |
| Id without a known prefix (`mail/`, `vevent/`, `vtodo/`, `vcard/`) | `Status 12` |
| Mail id in the current folder list that fails to open (IMAP error) | `Status 16` |
| Mail id while the folder list itself can't be read | `Status 16` |
| Non-selectable mail folder (`\Noselect`, `\NonExistent`, namespace root) | empty folder: `SyncKey -1`, `Status 1` (or `SyncKey 0`, `Status 3` for an older key) |
| Folder without metadata (no FolderSync yet), not a namespace root | `Status 12` (unchanged) |
| Namespace root without metadata | empty folder, as above |

`16` ("Retry") is set by `SYNC_STATUS_RETRY` in
`ActiveSync/SOGoActiveSyncDispatcher+Sync.m`. To test `5` ("Server error")
instead, change that define and rebuild.

A status-only answer (12 or 16) is written in the response on every protocol
version. Without `HeartbeatInterval` it comes at once; with
`HeartbeatInterval` it comes when another collection of the request changes,
or at the end of the heartbeat at the latest. The one exception is a folder
without metadata: its `Status 12` comes at once, as before.

Each answer has this shape (WBXML decoded):

```xml
<Sync xmlns="AirSync:">
  <Collections>
    <Collection>
      <SyncKey>(the SyncKey of the request)</SyncKey>
      <CollectionId>(the CollectionId of the request)</CollectionId>
      <Status>12</Status>
    </Collection>
  </Collections>
</Sync>
```

Before this change, the same requests got an HTTP 200 with an empty body on
12.1, 14.0 and 14.1, and `<Collections/>` without the collection on 2.5 and
12.0.

## Tests

1. **Stale id.** FolderSync, Sync folder `StaleTest` once, delete it over
   IMAP, remove the device's cache rows, then Sync `mail/<GUID of StaleTest>`
   with `SyncKey 0`.
   Expected on all versions: non-empty body, the collection with the same
   `SyncKey` and `CollectionId`, `Status 12`.
2. **Bare old name.** Sync `mail/Templates` (URL-encoded `mail%2FTemplates`)
   with `SyncKey 0` when no folder `Templates` exists.
   Expected on all versions: `Status 12`.
3. **Transient error.** Make an existing folder fail to open while it stays
   in the folder list. SOGo reads the list with `LIST ... RETURN (STATUS
   (X-GUID))` (or the `/comment` annotation) and opens the folder with a
   plain `STATUS "<folder>" (UIDVALIDITY)`: put a small IMAP proxy between
   SOGo and Dovecot that answers `NO` to that plain `STATUS` for one folder
   only, then Sync the folder.
   Expected on all versions: `Status 16`, never 12 and never an empty body.
   Stop the fault and Sync again: the folder syncs normally.
   Variant: make the folder list itself fail (the proxy answers `NO` to every
   `LIST` and `STATUS`): every `mail/` collection gets `Status 16`, none gets
   12.
   Note: a folder the user may not read (ACL without the `r` right) is left
   out of the folder list, so FolderSync doesn't advertise it and Sync answers
   `Status 12` for it. That is not a transient error.
4. **Non-selectable folder.** Sync `mail/Shared` (Dovecot shared namespace)
   with `SyncKey 0`, then with `SyncKey -1`, then with `SyncKey 7`.
   Expected: `SyncKey -1`, `Status 1`, `Class Email` (the answer of bug #5872's
   fix); with `SyncKey 7`: `SyncKey 0`, `Status 3`. With `SyncKey -1` the
   collection is not pushed on its own on 12.1 and later (no change), as
   before.
5. **Normal folders.** Initial Sync (`SyncKey 0`) and incremental Sync of
   INBOX, a calendar and an address book.
   Expected: same answers as before the change.
6. **Deleted calendar or address book.** FolderSync, delete a calendar (or an
   address book) in the web interface, then Sync `vevent/<id>` (or
   `vcard/<id>`).
   Expected on all versions: `Status 12`.
7. **HeartbeatInterval.** Sync, with `HeartbeatInterval 60`, a stale mail id
   (test 1) together with INBOX at its current `SyncKey`.
   Expected: no answer before about 60 seconds unless a message arrives in
   INBOX; then one answer with `Status 12` for the stale collection (and the
   INBOX changes if any). Repeat with the folder of test 3: `Status 16` at the
   end of the heartbeat. If the folder opens again during the heartbeat, it
   is synced normally instead. A client repeating this request makes at most
   one request per heartbeat, never a tight loop.
   Variant: with the folder list failing (test 3 variant), send the request
   with `HeartbeatInterval 60` and 20 `mail/` collections, then stop the
   fault after about 10 seconds. Expected: the IMAP log shows at most one
   folder `LIST` per heartbeat pass (not one per collection), and once the
   fault stops the folders sync normally, without `Status 16`.
   Same with a `Ping` of the mail folders: once the fault stops, the next
   pass reads the folder list again and a new message in INBOX ends the Ping.
8. **Folder without metadata.** Remove the device's folder metadata rows
   (or use a new device id without FolderSync), then Sync INBOX and the
   namespace root of test 4 (`mail/Shared`, same case as the Dovecot prefix)
   in two separate requests, each with `SyncKey 0`, with and without
   `HeartbeatInterval 60`.
   Expected: INBOX gets `Status 12` at once, also with `HeartbeatInterval`;
   the namespace root gets the empty-folder answer (`SyncKey -1`, `Status 1`),
   and with `SyncKey 7` it gets `SyncKey 0`, `Status 3`.
9. **Mixed request.** Without `HeartbeatInterval`, Sync INBOX and a stale id
   in the same request. Expected: one response with both collections, INBOX
   synced normally and the stale id with `Status 12`.
10. **Id without a known prefix.** Sync `CollectionId` `foo` with `SyncKey 0`,
    then a Sync whose `Collection` has no `CollectionId` element.
    Expected on all versions: non-empty body, `Status 12`, the request's
    `SyncKey` echoed (`CollectionId` `foo`, or empty for the missing element).

Before running the tests on this branch, run tests 1, 2, 3, 6, 8 (namespace
root part) and 10 on a build of the base commit (`9e2adeec3`) and record the
empty body (12.1, 14.0, 14.1) or `<Collections/>` (2.5, 12.0): this shows
that the tests fail without the fix.

## FolderSync Deletes for stale mail ids

SOGo keeps, for each device, a list of the mail ServerIds the device holds
or may hold: every mail folder of a FolderSync answer (with any SyncKey, 0
included) and every `mail/` id that a Sync answered with `Status 12`. The list
is one row of `sogo_cache_folder_<user>`, with `c_path` `/+MailServerIds+<deviceId>`
and `c_type` 201. Its name does not start with `/<deviceId>`, so
`sogo-tool manage-eas resetdevice` does not remove it.

Every FolderSync whose folder list could be read sends a `<Delete>` for each
id of the list that is not in the current folder list, in addition to the
`<Add>`s (and to the `<Delete>`s that the device's folder rows already give
on an incremental FolderSync). The same ServerId is never sent twice in one
answer, and never both as `<Add>` and `<Delete>`. The `<Delete>` is sent
again in each later FolderSync until the device has received it and stopped
syncing the id: the id is dropped from the list at the first FolderSync that
sends the SyncKey of the answer with its last `<Delete>`, if no Sync of the id
came in between. A FolderSync with an older SyncKey (the answer was lost) or
with `SyncKey 0` gets the `<Delete>` again. The third Sync request that
names the id after a FolderSync sent its `<Delete>`
(`STALE_SYNCS_BEFORE_EMPTY_FOLDER` in `ActiveSync/SOGoActiveSyncDispatcher.m`)
and every later one get the empty-folder answer of test 4 instead of
`Status 12`. Heartbeat passes of one request count once.

The list holds at most 500 ids (`MAIL_SERVER_IDS_MAX`) of at most 255
characters (`MAIL_SERVER_ID_MAX_LENGTH`). When it is full, folders of a
FolderSync answer are not added, and a stale id from Sync replaces the oldest
id of a folder that still exists (or else the oldest id). A Sync id with a
control character is not recorded (it still gets `Status 12`).

FolderSync answers do not depend on the protocol version: tests 11 to 14
expect the same `<Changes>` on 2.5, 12.0, 12.1, 14.0 and 14.1. The Sync
answers are those of the table above (`Status 12` on every version, the
empty folder of test 4 on every version). With `SOGoEASDebugEnabled`, each
stale Sync logs
`EAS - stale mail collection <id>: <n> <Delete> sent, <m> Sync since, empty folder answer: <0|1>`.

A FolderSync answer with a stale id has this shape (WBXML decoded):

```xml
<FolderSync xmlns="FolderHierarchy:">
  <Status>1</Status>
  <SyncKey>(new key)</SyncKey>
  <Changes>
    <Count>(number of Add, Update and Delete elements)</Count>
    <Add>...</Add>
    <Delete><ServerId>(the CollectionId the device synced)</ServerId></Delete>
  </Changes>
</FolderSync>
```

11. **Incremental FolderSync after a stale Sync.** Run test 1
    (Sync of `mail/<GUID of StaleTest>` answered with `Status 12`), but remove
    only the device's folder rows (`c_path` starting with `/<deviceId>+`) and
    keep its own row `/<deviceId>`, which holds the FolderSync key; then a
    FolderSync with the device's current SyncKey.
    Expected: `<Delete>` with that `ServerId`, exactly once, and `Count` equal
    to the number of `Add`, `Update` and `Delete` elements. A second FolderSync
    with the SyncKey of that answer, with no Sync in between, has no
    `<Delete>` for that id (the device dropped it); the row's list no longer
    has the id.
    Lost answer: send the second FolderSync with the SyncKey of the request
    before it instead (as if the answer was lost): the `<Delete>` is sent
    again; a third FolderSync with the newest SyncKey then has none.
    Variant: the bare old name of test 2 (`mail%2FTemplates`): the `<Delete>`
    has `ServerId` `mail%2FTemplates`, as the device sent it.
12. **FolderSync with SyncKey 0.** Run test 1, then a FolderSync
    with `SyncKey 0`.
    Expected: the `<Add>`s of all folders (as before) plus one `<Delete>` for
    the stale id; no `<Delete>` for any id that is also an `<Add>`.
    Variant: a device that never got any ServerId (new device id, no
    FolderSync yet) syncs `mail%2FTemplates` (test 2), then runs a FolderSync
    with `SyncKey 0`: `<Delete>` for `mail%2FTemplates` plus the `<Add>`s.
13. **After resetdevice.** FolderSync (`SyncKey 0`) so the
    device gets folder `StaleTest`, delete `StaleTest` over IMAP, run
    `sogo-tool manage-eas resetdevice <user> <deviceId>`, then FolderSync
    with the old SyncKey (`Status 9`, as before) and with `SyncKey 0`.
    Expected: the `SyncKey 0` answer has `<Delete>` for `StaleTest`'s
    `ServerId`. `listdevices` and `listfolders` don't show the
    `+MailServerIds+` row.
    Variant: run test 1 (stale Sync), then `resetdevice`, then FolderSync
    with `SyncKey 0`: `<Delete>` for the stale id.
14. **Device ignores the Delete.** Repeat: Sync the stale id
    with `SyncKey 0`, then FolderSync with the current SyncKey.
    Expected, in order: Sync (`Status 12`), FolderSync (`<Delete>`), Sync
    (`Status 12`), FolderSync (`<Delete>` again), Sync (`Status 12`),
    FolderSync (`<Delete>` again), Sync (empty folder: `SyncKey -1`,
    `Status 1`, `Class Email`). Without FolderSyncs between them, the third
    Sync after the first `<Delete>` gets the empty folder as well. Later
    Syncs with `SyncKey -1` get the empty folder
    without a push on 12.1 and later (no loop), and each FolderSync still
    repeats the `<Delete>`. Once the device stops syncing the id, the next
    FolderSync still sends the `<Delete>` if a Sync came since the previous
    one, and the FolderSync after that (with the SyncKey of that answer)
    drops it.
    Variant with `HeartbeatInterval 60`: one request counts once, however
    many heartbeat passes it has.

Also check, for tests 11 to 14: when the folder list can't be read (test 3
variant), FolderSync sends no `<Delete>` from the list and leaves the list
unchanged; a Sync of a non-selectable folder (test 4) or of a `Status 16` id
(test 3) neither adds an id to the list nor counts as a stale Sync (FolderSync
may already list those folders as folders it gave); a mail folder that the
device deletes itself (FolderDelete) gets no `<Delete>` in later FolderSyncs;
a folder deleted on the server gets one `<Delete>` per FolderSync, never two;
normal folders, calendars and address books get the same FolderSync answers
as before, apart from the `<Delete>`s of the list.

Before running tests 11 to 14 on this branch, run them on a build of the
base commit without the FolderSync part of this change: with the device's cache rows removed (test 1),
none of them has a `<Delete>` for the stale id, and test 14 never gets the
empty folder, which shows that they fail without this change.

## Pass criteria

- No Sync of a collection SOGo can't open is answered with an empty body or
  without a status for that collection, on any of the five versions. The one
  exception is a heartbeat that a newer Sync from the same device stops: on
  12.1 and later it gets an empty body, and the newer Sync carries the status.
- Normal and non-selectable folders behave as before.
- With a real iOS device on a test server: no `200 0` answer to a `Cmd=Sync`
  that names the stale folder, except a heartbeat stopped by a newer Sync (see
  above). An empty answer is otherwise only expected for an unchanged
  heartbeat in which no collection needs a status, as before.
- Fewer than 5 Syncs per minute for the stale folder is only expected once
  the FolderSync after Status 12 removes the folder from the device; record
  the rate of Sync and FolderSync requests.
