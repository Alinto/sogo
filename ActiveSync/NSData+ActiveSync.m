/*

Copyright (c) 2014, Inverse inc.
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:

    * Redistributions of source code must retain the above copyright
      notice, this list of conditions and the following disclaimer.
    * Redistributions in binary form must reproduce the above copyright
      notice, this list of conditions and the following disclaimer in the
      documentation and/or other materials provided with the distribution.
    * Neither the name of the Inverse inc. nor the
      names of its contributors may be used to endorse or promote products
      derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL <COPYRIGHT HOLDER> BE LIABLE FOR ANY
DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

*/
#import "NSData+ActiveSync.h"

#import <Foundation/NSProcessInfo.h>

#import <SOGo/SOGoSystemDefaults.h>

#import <NGExtensions/NGBase64Coding.h>
#import <NGExtensions/NSObject+Logs.h>

#include <wbxml/wbxml.h>

#define WBXMLDEBUG 0

@implementation NSData (ActiveSync)

- (void) _dumpToFile
{
  BOOL debugOn;

  debugOn = [[SOGoSystemDefaults sharedSystemDefaults] easDebugEnabled];

  if (debugOn)
    {
      NSString *path;

      path = [NSString stringWithFormat: @"/tmp/%@.data", [[NSProcessInfo processInfo] globallyUniqueString]];
      [self writeToFile: path  atomically: YES];
      [self errorWithFormat: @"Original data written to: %@", path];
    }
}

//
// Encodes the data in base64 and strip newline characters
// 
- (NSString *) activeSyncRepresentationInContext: (WOContext *) context
{
  NSString *tmp, *s;
  unichar *buf, *start, c;
  int len, i, j;

  tmp = [self stringByEncodingBase64] ;

  len = [tmp length];

  start = buf = (unichar *)malloc(len*sizeof(unichar));
  [tmp getCharacters: buf range: NSMakeRange(0, len)];

  for (i = 0, j = 0; i < len; i++)
    {
      c = *buf;

      if (!(c == 0xA))
        {
          *(start+j) = c;
          j++;
        }

      buf++;
    }

  s = [[NSString alloc] initWithCharactersNoCopy: start  length: j  freeWhenDone: YES];

  return AUTORELEASE(s);
}

//
// libwbxml 0.11.8 (still shipped by some distributions) asserts in parse_entity that an
// ENTITY character code is below 0x80000000: one 10-byte request aborted the whole worker.
// The checks below walk the WBXML document like libwbxml and refuse an ENTITY whose code is
// out of range. Inline strings and OPAQUE data are skipped by their length, so binary
// content (e.g. the MIME of a sent message) is never mistaken for a token. ActiveSync uses
// no attributes nor processing instructions: if one shows up, the rest of the document is
// checked with a conservative byte scan instead.
//

// Reads one mb_u_int32 at *pos (at most 5 bytes). NO if truncated or too long.
static BOOL _wbxmlReadMBUInt32 (const unsigned char *b, NSUInteger len, NSUInteger *pos, unsigned long long *value)
{
  unsigned long long v;
  int i;

  v = 0;
  for (i = 0; i < 5 && *pos < len; i++)
    {
      v = (v << 7) | (b[*pos] & 0x7F);
      if (!(b[(*pos)++] & 0x80))
        {
          *value = v;
          return YES;
        }
    }

  return NO;
}

// Conservative scan: any 0x02 byte followed by an out-of-range code is refused.
static BOOL _wbxmlScanEntityCodes (const unsigned char *b, NSUInteger len, NSUInteger from)
{
  unsigned long long code;
  NSUInteger i, pos;

  for (i = from; i < len; i++)
    if (b[i] == 0x02)
      {
        pos = i + 1;
        if (_wbxmlReadMBUInt32 (b, len, &pos, &code) && code >= 0x80000000ULL)
          return NO;
      }

  return YES;
}

// YES if the document has no ENTITY with a code libwbxml 0.11.8 would assert on.
// A truncated or malformed document is left to libwbxml, which refuses it cleanly.
static BOOL _wbxmlEntityCodesInRange (const unsigned char *b, NSUInteger len)
{
  unsigned long long value;
  NSUInteger pos;
  unsigned char t;

  if (len < 1)
    return YES;
  pos = 1; // version
  if (!_wbxmlReadMBUInt32 (b, len, &pos, &value)) // public id
    return YES;
  if (value == 0 && !_wbxmlReadMBUInt32 (b, len, &pos, &value)) // public id as a string table index
    return YES;
  if (b[0] != 0x00 && !_wbxmlReadMBUInt32 (b, len, &pos, &value)) // charset (not in WBXML 1.0)
    return YES;
  if (!_wbxmlReadMBUInt32 (b, len, &pos, &value) || value > len - pos) // string table
    return YES;
  pos += value;

  while (pos < len)
    {
      t = b[pos++];
      switch (t)
        {
        case 0x00: // SWITCH_PAGE
          pos++;
          break;
        case 0x01: // END
        case 0xC0: case 0xC1: case 0xC2: // EXT_0..2
          break;
        case 0x02: // ENTITY
          if (!_wbxmlReadMBUInt32 (b, len, &pos, &value))
            return YES;
          if (value >= 0x80000000ULL)
            return NO;
          break;
        case 0x03: // STR_I
        case 0x40: case 0x41: case 0x42: // EXT_I_0..2
          while (pos < len && b[pos])
            pos++;
          pos++;
          break;
        case 0x04: case 0x44: // LITERAL, LITERAL_C
        case 0x80: case 0x81: case 0x82: // EXT_T_0..2
        case 0x83: // STR_T
          if (!_wbxmlReadMBUInt32 (b, len, &pos, &value))
            return YES;
          break;
        case 0xC3: // OPAQUE
          if (!_wbxmlReadMBUInt32 (b, len, &pos, &value) || value > len - pos)
            return YES;
          pos += value;
          break;
        default:
          // PI, LITERAL_A/AC or a tag with attributes: not used by ActiveSync
          if (t == 0x43 || t == 0x84 || t == 0xC4 || (t & 0x80))
            return _wbxmlScanEntityCodes (b, len, pos - 1);
          break; // a tag, with or without content
        }
    }

  return YES;
}

- (NSData *) wbxml2xml
{
  WBXMLGenXMLParams params;
  NSData *data;

  unsigned int wbxml_len, xml_len, ret;
  unsigned char *wbxml, *xml;

  wbxml = (unsigned char*)[self bytes];
  wbxml_len = [self length];
  xml = NULL;
  xml_len = 0;

  if (!_wbxmlEntityCodesInRange (wbxml, wbxml_len))
    {
      [self errorWithFormat: @"wbxml2xml: refused a WBXML entity code out of range"];
      return nil;
    }

  params.lang = WBXML_LANG_ACTIVESYNC;
  params.gen_type = WBXML_GEN_XML_INDENT;
  params.indent = 1;
  params.keep_ignorable_ws = FALSE;
    
  ret = wbxml_conv_wbxml2xml_withlen(wbxml, wbxml_len, &xml, &xml_len, &params);
 
  if (ret != WBXML_OK)
    {
      [self errorWithFormat: @"wbxml2xml failed: %s\n", wbxml_errors_string(ret)];
      [self _dumpToFile];
      return nil;
    }

  data = [NSData dataWithBytesNoCopy: xml  length: xml_len  freeWhenDone: YES];

#if WBXMLDEBUG
  [data writeToFile: @"/tmp/protocol.decoded"  atomically: YES];
#endif

  return data;
}


- (NSData *) xml2wbxml
{
  WBXMLConvXML2WBXML *conv;
  NSData *data;

  unsigned int wbxml_len, xml_len, ret;
  unsigned char *wbxml, *xml;

  xml = (unsigned char*)[self bytes];
  xml_len = [self length];
  wbxml = NULL;
  wbxml_len = 0;
  conv = NULL;

  ret = wbxml_conv_xml2wbxml_create(&conv);

  if (ret != WBXML_OK)
    {
      [self logWithFormat: @"xml2wbxml failed: %s\n", wbxml_errors_string(ret)];
      [self _dumpToFile];
      return nil;
    }

  wbxml_conv_xml2wbxml_enable_preserve_whitespaces(conv);
  
  // From libwbxml's changelog in v0.11.0: "The public ID is set to unknown and the DTD is not included. This is required for Microsoft ActiveSync."
  wbxml_conv_xml2wbxml_disable_public_id(conv);
  wbxml_conv_xml2wbxml_disable_string_table(conv);

  ret = wbxml_conv_xml2wbxml_run(conv, xml, xml_len, &wbxml, &wbxml_len);
  
  if (ret != WBXML_OK)
    {
      [self errorWithFormat: @"xml2wbxml failed: %s\n", wbxml_errors_string(ret)];
      [self _dumpToFile];
      free(wbxml);
      wbxml_conv_xml2wbxml_destroy(conv);
      return nil;
    }

  data = [NSData dataWithBytesNoCopy: wbxml  length: wbxml_len  freeWhenDone: YES];

#if WBXMLDEBUG
  [data writeToFile: @"/tmp/protocol.encoded"  atomically: YES];
#endif

  wbxml_conv_xml2wbxml_destroy(conv);

  return data;
}
@end
