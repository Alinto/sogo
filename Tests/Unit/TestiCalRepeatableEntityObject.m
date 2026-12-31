/* TestiCalRepeatableEntityObject.m - this file is part of SOGo
 *
 * This file is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2, or (at your option)
 * any later version.
 *
 * This file is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program; see the file COPYING.  If not, write to
 * the Free Software Foundation, Inc., 59 Temple Place - Suite 330,
 * Boston, MA 02111-1307, USA.
 */

#import <Foundation/NSArray.h>
#import <Foundation/NSCalendarDate.h>
#import <Foundation/NSString.h>
#import <Foundation/NSTimeZone.h>

#import <NGCards/iCalCalendar.h>
#import <NGCards/iCalEvent.h>
#import <NGCards/iCalRecurrenceRule.h>

#import "SOGoTest.h"

@interface TestiCalRepeatableEntityObject : SOGoTest
@end

@implementation TestiCalRepeatableEntityObject

- (void) test_recurrenceRulesWithTimeZone_doesNotModifyEntity
{
  NSString *versit, *before, *after, *error;
  iCalRecurrenceRule *rule;
  iCalEvent *event;
  NSTimeZone *tz;

  versit = @"BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:until\r\n"
    @"DTSTART:20270103T120000Z\r\nDTEND:20270103T123000Z\r\n"
    @"RRULE:FREQ=WEEKLY;UNTIL=20270117T120000Z\r\n"
    @"END:VEVENT\r\nEND:VCALENDAR";
  event = [[[iCalCalendar parseSingleFromSource: versit] events] lastObject];
  before = [event versitString];
  tz = [NSTimeZone timeZoneForSecondsFromGMT: 3600];

  // The returned rule is adjusted, the one of the event is not
  rule = [[event recurrenceRulesWithTimeZone: tz] lastObject];
  error = [NSString stringWithFormat: @"UNTIL of the returned rule was not adjusted: %@", rule];
  testWithMessage([[rule untilDate] timeIntervalSinceDate: [[[event recurrenceRules] lastObject] untilDate]] == -3600, error);

  after = [event versitString];
  error = [NSString stringWithFormat: @"event was modified:\n%@\n%@", before, after];
  testWithMessage([before isEqualToString: after], error);
}

@end
