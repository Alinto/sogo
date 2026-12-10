/* Run against installed SOGo products or a newly built ActiveSync bundle:
 *   P=/usr/local/lib/GNUstep/SOGo
 *   A=$P/ActiveSync.SOGo/ActiveSync
 *   gcc $(gnustep-config --objc-flags) test_eas_meeting_uid.m -o /tmp/test-eas-uid \
 *     -Wl,--no-as-needed "$P/Contacts.SOGo/Contacts" "$P/Appointments.SOGo/Appointments" \
 *     "$P/Mailer.SOGo/Mailer" "$A" -L/usr/local/lib/sogo -lNGCards $(gnustep-config --base-libs)
 *   /tmp/test-eas-uid
 */
#import <Foundation/Foundation.h>
#import <NGCards/iCalCalendar.h>
#import <NGCards/iCalEvent.h>

@interface NSObject (MeetingIdTest)
- (NSData *) _computeGlobalObjectIdFromEvent: (iCalEvent *) event;
@end

static BOOL checkMeetingId(id mail, NSString *method, NSString *uid, BOOL occurrence)
{
  NSString *source = [NSString stringWithFormat:
    @"BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//SOGo test//EN\r\nMETHOD:%@\r\n"
     "BEGIN:VEVENT\r\nUID:%@\r\nDTSTAMP:20260101T120000Z\r\nDTSTART:20260112T120000Z\r\n"
     "%@END:VEVENT\r\nEND:VCALENDAR\r\n", method, uid,
     occurrence ? @"RECURRENCE-ID:20260112T120000Z\r\n" : @""];
  iCalEvent *event = [[[iCalCalendar parseSingleFromSource: source] events] lastObject];
  NSData *wire = [mail _computeGlobalObjectIdFromEvent: event];
  const unsigned char *bytes = [wire bytes];
  const unsigned char instanceDate[] = { 0x07, 0xea, 1, 12 };
  const unsigned char noDate[] = { 0, 0, 0, 0 };
  uint32_t size;
  NSString *decoded;

  // MS-ASEMAIL 3.1.4.7 subtracts the 12-byte marker and one NUL byte.
  if ([wire length] < 53 || memcmp(bytes + 40, "vCal-Uid\1\0\0\0", 12))
    return NO;
  memcpy(&size, bytes + 36, sizeof(size));
  size = NSSwapLittleIntToHost(size);
  if (size != [wire length] - 40 || size < 13 || bytes[[wire length] - 1] != 0
      || memcmp(bytes + 16, occurrence ? instanceDate : noDate, 4))
    return NO;
  decoded = [[[NSString alloc] initWithBytes: bytes + 52 length: size - 13
                                     encoding: NSUTF8StringEncoding] autorelease];
  return [decoded isEqualToString: uid] && [[event uid] isEqualToString: uid];
}

int main(void)
{
  NSAutoreleasePool *pool = [NSAutoreleasePool new];
  id mail = [NSClassFromString(@"SOGoMailObject") alloc];
  NSArray *uids = [NSArray arrayWithObjects:
    @"040000008200E00074C5B7101A82E00800000000D804BDEF0011223300000000000000001000000000112233445566778899AABBCCDDEEFA",
    @"event-A", @"event-B", @"é", nil];
  BOOL passed = YES;
  for (NSString *uid in uids)
    for (NSString *method in [NSArray arrayWithObjects: @"REQUEST", @"CANCEL", nil])
      if (!checkMeetingId(mail, method, uid, NO) || !checkMeetingId(mail, method, uid, YES))
        {
          NSLog(@"Meeting ID did not round-trip for %@ %@", method, uid);
          passed = NO;
        }
  [mail release];
  [pool drain];
  return passed ? 0 : 1;
}
