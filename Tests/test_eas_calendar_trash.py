"""Exercise Outlook's EAS calendar-to-Trash move against a dedicated test account.

Set SOGO_TEST_URL (ending in /SOGo/), SOGO_TEST_IMAP_HOST, SOGO_TEST_USER
and SOGO_TEST_PASSWORD. Install the xml2wbxml and wbxml2xml utilities. IMAP
and HTTP use TLS except for an explicitly local fixture on 127.0.0.1.
"""
import base64
from datetime import datetime, timedelta, timezone
from email import policy
from email.parser import BytesParser
import imaplib
import os
import subprocess
import unittest
from urllib import error, parse, request
import uuid
from xml.etree import ElementTree as ET


def convert(args, data):
    return subprocess.run(args, input=data, capture_output=True, check=True).stdout


def elements(node, name):
    return node.findall(".//{*}" + name)


def fields(node):
    return {child.tag.split("}")[-1]: child.text for child in node}


@unittest.skipUnless(os.environ.get("SOGO_TEST_URL"), "requires a dedicated SOGo test server")
class CalendarTrashTest(unittest.TestCase):
    def setUp(self):
        self.url = os.environ["SOGO_TEST_URL"].rstrip("/") + "/"
        self.user = os.environ["SOGO_TEST_USER"]
        self.password = os.environ["SOGO_TEST_PASSWORD"]
        self.device = "MoveTest" + uuid.uuid4().hex[:20]
        parts = parse.urlsplit(self.url)
        self.assertTrue(parts.scheme == "https" or (parts.scheme == "http" and parts.hostname == "127.0.0.1"))
        host = os.environ["SOGO_TEST_IMAP_HOST"]
        self.imap = imaplib.IMAP4(host) if host == "127.0.0.1" else imaplib.IMAP4_SSL(host)
        self.imap.login(self.user, self.password)
        self.addCleanup(self.imap.logout)

    def http(self, method, path, data=None, **headers):
        auth = base64.b64encode((self.user + ":" + self.password).encode()).decode()
        headers["Authorization"] = "Basic " + auth
        req = request.Request(self.url + path, method=method, data=data, headers=headers)
        try:
            with request.urlopen(req, timeout=25) as response:
                return response.status, response.read()
        except error.HTTPError as exc:
            return exc.code, exc.read()

    def eas(self, command, namespace, payload):
        payload.tag = command
        payload.set("xmlns", namespace + ":")
        dtd = b'<!DOCTYPE ActiveSync PUBLIC "-//MICROSOFT//DTD ActiveSync//EN" "http://www.microsoft.com/">'
        data = convert(["xml2wbxml", "-a", "-n", "-v", "1.3", "-o", "-", "-"], dtd + ET.tostring(payload))
        query = parse.urlencode(dict(Cmd=command, User=self.user, DeviceId=self.device, DeviceType="Outlook"))
        status, reply = self.http("POST", "Microsoft-Server-ActiveSync?" + query, data,
                                  **{"Content-Type": "application/vnd.ms-sync.wbxml", "MS-ASProtocolVersion": "14.1"})
        self.assertEqual(status, 200)
        return ET.fromstring(convert(["wbxml2xml", "-l", "ACTIVESYNC", "-o", "-", "-"], reply))

    def move(self, item_id, source, destination):
        payload = ET.Element("MoveItems")
        move = ET.SubElement(payload, "Move")
        for name, value in (("SrcMsgId", item_id), ("SrcFldId", source), ("DstFldId", destination)):
            ET.SubElement(move, name).text = value
        return fields(elements(self.eas("MoveItems", "Move", payload), "Response")[0])

    def test_calendar_to_deleted_items(self):
        uid = "move-test-" + uuid.uuid4().hex
        path = "dav/" + parse.quote(self.user) + "/Calendar/personal/" + uid + ".ics"
        start = datetime.now(timezone.utc) + timedelta(days=1)
        def ical_time(date):
            return date.strftime("%Y%m%dT%H%M%SZ")
        event = "\r\n".join(["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SOGo MoveItems test//EN",
                             "BEGIN:VEVENT", "UID:" + uid, "SUMMARY:" + uid, "DTSTAMP:" + ical_time(start),
                             "DTSTART:" + ical_time(start), "DTEND:" + ical_time(start + timedelta(hours=1)),
                             "END:VEVENT", "END:VCALENDAR", ""]).encode()
        self.assertEqual(self.http("PUT", path, event, **{"Content-Type": "text/calendar", "If-None-Match": "*"})[0], 201)
        self.addCleanup(self.http, "DELETE", path)
        status, original = self.http("GET", path)
        self.assertEqual(status, 200)
        payload = ET.fromstring("<FolderSync><SyncKey>0</SyncKey></FolderSync>")
        folders = {fields(n)["Type"]: fields(n) for n in elements(self.eas("FolderSync", "FolderHierarchy", payload), "Add")}
        calendar = folders["8"]["ServerId"]
        trash = folders["4"]["ServerId"]

        def sync(key):
            payload = ET.fromstring("<Sync><Collections><Collection><SyncKey/><CollectionId/>"
                                    "<GetChanges>1</GetChanges><Options><FilterType>0</FilterType>"
                                    "</Options></Collection></Collections></Sync>")
            payload.find(".//SyncKey").text = key
            payload.find(".//CollectionId").text = calendar
            return self.eas("Sync", "AirSync", payload)
        first = sync("0")
        changes = sync(elements(first, "SyncKey")[0].text)
        item = next(entry.find("{*}ServerId").text for entry in elements(changes, "Add")
                    if any(n.text == uid for n in elements(entry, "Subject")))
        self.assertEqual(self.move(item, calendar, folders["2"]["ServerId"])["Status"], "2")
        self.assertEqual(self.http("GET", path)[0], 200)

        moved = self.move(item, calendar, trash)
        self.assertEqual(moved["Status"], "3")
        self.assertEqual(self.http("GET", path)[0], 404)
        self.assertEqual(self.move(item, calendar, trash), moved)
        self.assertEqual(self.move("missing-" + uid, calendar, trash)["Status"], "1")
        self.assertEqual(self.imap.select(os.environ.get("SOGO_TEST_TRASH", folders["4"]["DisplayName"]))[0], "OK")
        archived = moved["DstMsgId"]
        status, rows = self.imap.uid("fetch", archived, "(BODY.PEEK[])")
        self.assertEqual(status, "OK")
        message = BytesParser(policy=policy.default).parsebytes(rows[0][1])
        self.assertEqual(message.get_filename(), "event.ics")
        self.assertEqual(message.get_payload(decode=True), original)
        status, uids = self.imap.uid("search", None, "UNDELETED", "HEADER", "Message-ID", message["Message-ID"])
        self.assertEqual(uids[0].split(), [archived.encode()])
        if b"UIDPLUS" in self.imap.capabilities:
            self.imap.uid("store", archived, "+FLAGS.SILENT", r"(\Deleted)")
            self.imap.uid("expunge", archived)


if __name__ == "__main__":
    unittest.main()
