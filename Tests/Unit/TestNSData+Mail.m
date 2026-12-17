/* TestNSData+Mail.m - this file is part of SOGo
 *
 * Copyright (C) 2026 SOGo contributors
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

#import <Foundation/NSData.h>
#import <Foundation/NSString.h>

#import "Mailer/NSData+Mail.h"

#import "SOGoTest.h"

@interface TestNSData_plus_Mail : SOGoTest
@end

@implementation TestNSData_plus_Mail

- (void) test_bodyStringFromCharset_utf8
{
  const unsigned char bytes[] = {
    0xd0, 0x9f, 0xd1, 0x80, 0xd0, 0xb8,
    0xd0, 0xb2, 0xd0, 0xb5, 0xd1, 0x82  /* "Привет" in UTF-8 */
  };
  NSData *data;

  data = [NSData dataWithBytes: bytes length: sizeof (bytes)];

  testEquals([data bodyStringFromCharset: @"utf-8"],
             [NSString stringWithUTF8String: "Привет"]);
  testEquals([data bodyStringDetectingCharset],
             [NSString stringWithUTF8String: "Привет"]);
}

- (void) test_bodyStringFromCharset_wrongly_declared_utf8_windows1251
{
  const unsigned char bytes[] = {
    0xc4, 0xee, 0xe1, 0xf0, 0xfb, 0xe9, 0x20,
    0xe4, 0xe5, 0xed, 0xfc, 0x21  /* "Добрый день!" in windows-1251 */
  };
  NSData *data;

  data = [NSData dataWithBytes: bytes length: sizeof (bytes)];

  testEquals([data bodyStringFromCharset: @"utf-8"],
             [NSString stringWithUTF8String: "Добрый день!"]);
}

- (void) test_bodyStringFromCharset_wrongly_declared_utf8_koi8r
{
  const unsigned char bytes[] = {
    0xeb, 0xcf, 0xcd, 0xcd, 0xc5, 0xd2, 0xde, 0xc5, 0xd3, 0xcb, 0xcf, 0xc5,
    0x20, 0xd0, 0xd2, 0xc5, 0xc4, 0xcc, 0xcf, 0xd6, 0xc5, 0xce, 0xc9, 0xc5
    /* "Коммерческое предложение" in koi8-r */
  };
  NSData *data;

  data = [NSData dataWithBytes: bytes length: sizeof (bytes)];

  testEquals([data bodyStringFromCharset: @"utf-8"],
             [NSString stringWithUTF8String: "Коммерческое предложение"]);
}

- (void) test_bodyStringFromCharset_missing_charset_windows1251
{
  const unsigned char bytes[] = {
    0xc4, 0xee, 0xe1, 0xf0, 0xfb, 0xe9, 0x20,
    0xe4, 0xe5, 0xed, 0xfc, 0x21  /* "Добрый день!" in windows-1251 */
  };
  NSData *data;

  data = [NSData dataWithBytes: bytes length: sizeof (bytes)];

  testEquals([data bodyStringFromCharset: nil],
             [NSString stringWithUTF8String: "Добрый день!"]);
  testEquals([data bodyStringFromCharset: @"us-ascii"],
             [NSString stringWithUTF8String: "Добрый день!"]);
}

- (void) test_bodyStringFromCharset_declared_charset_wins
{
  const unsigned char bytes[] = {
    0xc4, 0xee, 0xe1, 0xf0, 0xfb, 0xe9, 0x20,
    0xe4, 0xe5, 0xed, 0xfc, 0x21  /* "Добрый день!" in windows-1251 */
  };
  NSData *data;

  data = [NSData dataWithBytes: bytes length: sizeof (bytes)];

  testEquals([data bodyStringFromCharset: @"windows-1251"],
             [NSString stringWithUTF8String: "Добрый день!"]);
}

- (void) test_bodyStringFromCharset_latin1_is_kept
{
  const unsigned char bytes[] = { 0x47, 0x72, 0xfc, 0xdf, 0x65 };
  NSData *data;

  data = [NSData dataWithBytes: bytes length: sizeof (bytes)];

  /* Western European 8bit text must not be mistaken for Cyrillic. */
  testEquals([data bodyStringFromCharset: @"utf-8"],
             [NSString stringWithUTF8String: "Grüße"]);
}

- (void) test_decodedHeader_wrongly_declared_utf8
{
  NSData *header;

  /* "Добрый день!" encoded in windows-1251, but base64 encoded word
     pretends to be UTF-8. */
  header = [@"=?utf-8?B?xO7h8PvpIOTl7fwh?="
              dataUsingEncoding: NSASCIIStringEncoding];

  testEquals([header decodedHeader],
             [NSString stringWithUTF8String: "Добрый день!"]);
}

- (void) test_decodedHeader_valid_utf8
{
  NSData *header;

  /* "Привет" in UTF-8, correctly declared. */
  header = [@"=?utf-8?B?0J/RgNC40LLQtdGC?="
              dataUsingEncoding: NSASCIIStringEncoding];

  testEquals([header decodedHeader],
             [NSString stringWithUTF8String: "Привет"]);
}

@end
