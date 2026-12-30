"""Exercise CalDAV-created, all-day events through ActiveSync Sync and ItemOperations.

Run against a dedicated SOGo test account with SOGO_TEST_URL (ending in /SOGo/),
SOGO_TEST_USER and SOGO_TEST_PASSWORD. Requires xml2wbxml and wbxml2xml.
"""
import base64
from datetime import datetime, timedelta, timezone
import os
import struct
import subprocess
import unittest
from urllib import parse, request
import uuid
from xml.etree import ElementTree as ET


def convert(args, data):
    return subprocess.run(args, input=data, capture_output=True, check=True).stdout


@unittest.skipUnless(os.environ.get("SOGO_TEST_URL"), "requires a dedicated test account")
class CalendarFetchTest(unittest.TestCase):
    def setUp(self):
        self.url = os.environ["SOGO_TEST_URL"].rstrip("/") + "/"
        server = parse.urlsplit(self.url)
        self.assertTrue(server.scheme == "https" or (server.scheme == "http" and server.hostname == "127.0.0.1"))
        self.user = os.environ["SOGO_TEST_USER"]
        password = os.environ["SOGO_TEST_PASSWORD"]
        self.auth = "Basic " + base64.b64encode(f"{self.user}:{password}".encode()).decode()
        self.device = "Fetch" + uuid.uuid4().hex[:20]

    def http(self, method, path, data=None, **headers):
        headers["Authorization"] = self.auth
        req = request.Request(self.url + path, method=method, data=data, headers=headers)
        with request.urlopen(req, timeout=25) as response:
            return response.read()

    def eas(self, cmd, xml, multipart=False):
        query = parse.urlencode(dict(Cmd=cmd, User=self.user, DeviceId=self.device, DeviceType="Outlook"))
        doctype = b'<!DOCTYPE ActiveSync PUBLIC "-//MICROSOFT//DTD ActiveSync//EN" "http://www.microsoft.com/">'
        wire = convert(["xml2wbxml", "-a", "-n", "-v", "1.3", "-o", "-", "-"], doctype + xml.encode())
        headers = {"Content-Type": "application/vnd.ms-sync.wbxml", "MS-ASProtocolVersion": "14.1"}
        if multipart:
            headers["MS-ASAcceptMultiPart"] = "T"
        body = self.http("POST", "Microsoft-Server-ActiveSync?" + query, wire, **headers)
        if multipart:
            parts, offset, length = struct.unpack_from("<III", body)
            self.assertEqual((parts, offset, length), (1, 12, len(body) - 12))
            body = body[offset:]
        return ET.fromstring(convert(["wbxml2xml", "-l", "ACTIVESYNC", "-o", "-", "-"], body))

    def test_fetch_calendar_entries(self):
        now = datetime.now(timezone.utc)
        uids = [uuid.uuid4().hex, uuid.uuid4().hex + uuid.uuid4().hex + uuid.uuid4().hex]
        subjects = ["fetch-test-" + uid[:12] for uid in uids]
        for uid, title in zip(uids, subjects):
            event = "\r\n".join(["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SOGo Fetch Test//EN",
                "BEGIN:VEVENT", "UID:" + uid, "SUMMARY:" + title, "DTSTAMP:" + now.strftime("%Y%m%dT%H%M%SZ"),
                "DTSTART;VALUE=DATE:" + (now + timedelta(days=1)).strftime("%Y%m%d"),
                "DTEND;VALUE=DATE:" + (now + timedelta(days=2)).strftime("%Y%m%d"),
                "END:VEVENT", "END:VCALENDAR", ""]).encode()
            path = "dav/" + parse.quote(self.user) + "/Calendar/personal/" + uid + ".ics"
            self.http("PUT", path, event, **{"Content-Type": "text/calendar", "If-None-Match": "*"})
            self.addCleanup(self.http, "DELETE", path)
        hierarchy = self.eas("FolderSync", '<FolderSync xmlns="FolderHierarchy:"><SyncKey>0</SyncKey></FolderSync>')
        calendar = next(folder.findtext("{*}ServerId") for folder in hierarchy.findall(".//{*}Add")
                        if folder.findtext("{*}Type") == "8")
        def sync(key):
            return self.eas("Sync", f'<Sync xmlns="AirSync:"><Collections><Collection><SyncKey>{key}</SyncKey>'
                f'<CollectionId>{calendar}</CollectionId><GetChanges>1</GetChanges><Options><FilterType>0</FilterType>'
                '</Options></Collection></Collections></Sync>')
        changes = sync(sync("0").findtext(".//{*}SyncKey"))
        ids = {a.findtext(".//{*}Subject"): a.findtext("{*}ServerId") for a in changes.findall(".//{*}Add")}
        self.assertNotEqual(ids[subjects[1]], uids[1])
        fetches = "".join(f'<Fetch><Store>Mailbox</Store><a:CollectionId>{calendar}</a:CollectionId>'
                          f'<a:ServerId>{ids[title]}</a:ServerId></Fetch>' for title in subjects)
        for multipart in (False, True):
            reply = self.eas("ItemOperations", '<ItemOperations xmlns="ItemOperations:" xmlns:a="AirSync:">'
                             + fetches + '</ItemOperations>', multipart)
            rows = reply.findall(".//{ItemOperations:}Fetch")
            self.assertEqual(len(rows), len(subjects))
            for row, uid, title in zip(rows, uids, subjects):
                self.assertEqual(row.findtext("{ItemOperations:}Status"), "1")
                self.assertEqual(row.findtext("{AirSync:}CollectionId"), calendar)
                self.assertEqual(row.findtext("{AirSync:}ServerId"), ids[title])
                self.assertEqual(row.findtext(".//{Calendar:}Subject"), title)
                self.assertEqual(row.findtext(".//{Calendar:}UID"), uid)
                self.assertEqual(row.findtext(".//{Calendar:}AllDayEvent"), "1")


if __name__ == "__main__":
    unittest.main()
