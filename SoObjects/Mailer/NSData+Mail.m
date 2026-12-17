/* NSData+Mail.m - this file is part of SOGo
 *
 * Copyright (C) 2007-2017 Inverse inc.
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
#import <Foundation/NSString.h>
#import <Foundation/NSZone.h>

#import <NGExtensions/NGBase64Coding.h>
#import <NGExtensions/NGQuotedPrintableCoding.h>
#import <NGExtensions/NSString+Encoding.h>
#import <NGExtensions/NSObject+Logs.h>

#import "NSData+Mail.h"

/*
 * Detection of broken 8bit Cyrillic mail parts.
 *
 * A fair amount of mail user agents send Cyrillic text in a legacy 8bit
 * charset (windows-1251 or koi8-r) while declaring another charset, usually
 * UTF-8, or no charset at all. SOGo used to decode such parts as ISO-Latin-1
 * (its last resort fallback), which renders unreadable mojibake.
 *
 * We detect windows-1251 and koi8-r before falling back to ISO-Latin-1. The
 * detection is deliberately conservative: it only handles 8bit text that
 * decodes to a plausible amount of Cyrillic letters containing common
 * Russian bigrams, and only when one candidate is clearly better than the
 * other. Any other content (including Western European 8bit text) keeps the
 * previous ISO-Latin-1 fallback.
 */

/* Frequent Russian bigrams, lowercased Unicode code points, sorted. */
static const unsigned int SOGoCommonCyrillicBigrams[] = {
  0x0430043B, 0x04310435, 0x0431044B, 0x04320430, 0x04320435, 0x0432043E,
  0x0433043E, 0x04340435, 0x04340438, 0x0434043E, 0x04350433, 0x04350435,
  0x04350439, 0x0435043C, 0x0435043D, 0x04350440, 0x04350442, 0x04360435,
  0x04370430, 0x04370438, 0x04380439, 0x0438043A, 0x0438043C, 0x0438043D,
  0x04380440, 0x04380441, 0x04380442, 0x04380445, 0x043A0430, 0x043A0438,
  0x043A043E, 0x043B0430, 0x043B0435, 0x043B0438, 0x043B043E, 0x043B0443,
  0x043B044C, 0x043C0435, 0x043C0438, 0x043C043E, 0x043C0443, 0x043C044B,
  0x043D0430, 0x043D0435, 0x043D0438, 0x043D043E, 0x043D0443, 0x043D044B,
  0x043D044C, 0x043E0431, 0x043E0432, 0x043E0434, 0x043E0437, 0x043E0439,
  0x043E043A, 0x043E043B, 0x043E043C, 0x043E043D, 0x043E043F, 0x043E0440,
  0x043E0441, 0x043E0442, 0x043E0445, 0x043E0447, 0x043E0448, 0x043F043E,
  0x043F0440, 0x043F0443, 0x04400430, 0x04400435, 0x04400438, 0x0440043E,
  0x04400443, 0x0440044B, 0x0440044E, 0x0440044F, 0x04410430, 0x04410435,
  0x04410438, 0x0441043A, 0x0441043E, 0x04410442, 0x04410443, 0x0441044B,
  0x0441044F, 0x04420430, 0x04420435, 0x04420438, 0x0442043E, 0x04420443,
  0x0442044B, 0x0442044C, 0x0442044F, 0x04430431, 0x04430433, 0x04430434,
  0x0443043B, 0x0443043C, 0x0443043D, 0x0443043F, 0x04430440, 0x04430441,
  0x04430442, 0x04430447, 0x04430448, 0x0443044E, 0x0446044B, 0x04470430,
  0x04470435, 0x04470438, 0x0447043A, 0x0447043D, 0x04470442, 0x0447044C,
  0x04480430, 0x04480435, 0x04480438, 0x0448043B, 0x0448043D, 0x04480442,
  0x04490435, 0x04490438, 0x044B0432, 0x044B0435, 0x044B0439, 0x044B043C,
  0x044B0445, 0x044C043D, 0x044C0441, 0x044C044E, 0x044F043B, 0x044F043C,
  0x044F043D, 0x044F0441, 0x044F0442,
};

static BOOL SOGoIsCommonCyrillicBigram (unichar first, unichar second)
{
  static const NSUInteger count
    = sizeof (SOGoCommonCyrillicBigrams) / sizeof (SOGoCommonCyrillicBigrams[0]);
  unsigned int key;
  NSUInteger mid, low, high;

  key = (((unsigned int) first) << 16) | ((unsigned int) second);
  low = 0;
  high = count;
  while (low < high)
    {
      mid = (low + high) / 2;
      if (SOGoCommonCyrillicBigrams[mid] == key)
        return YES;
      if (SOGoCommonCyrillicBigrams[mid] < key)
        low = mid + 1;
      else
        high = mid;
    }

  return NO;
}

static unichar SOGoLowercaseCyrillicUnichar (unichar character)
{
  if (character >= 0x0410 && character <= 0x042F)
    return character + 0x20;
  if (character == 0x0401)
    return 0x0451;

  return character;
}

/*
 * Scores a decoded text: the number of common Russian bigrams per 100
 * Cyrillic letters, penalized with the share of characters that only show
 * up when a charset is decoded with the wrong table (C1 controls, box
 * drawing, replacement characters). Returns -1 when the text cannot be a
 * Cyrillic 8bit text.
 */
static int SOGoScoreCyrillicDecoding (NSString *text)
{
  unichar *characters, previous;
  NSUInteger bigrams, bogus, cyrillic, i, length;
  double score;

  if (!text)
    return -1;

  length = [text length];
  if (length == 0)
    return -1;

  characters = NSZoneMalloc (NULL, length * sizeof (unichar));
  [text getCharacters: characters];

  bigrams = 0;
  bogus = 0;
  cyrillic = 0;
  previous = 0;
  for (i = 0; i < length; i++)
    {
      unichar character;

      character = characters[i];
      if (character >= 0x0400 && character <= 0x04FF)
        cyrillic++;
      else if ((character >= 0x0080 && character <= 0x009F)
               || (character >= 0x2500 && character <= 0x259F)
               || character == 0xFFFD)
        bogus++;

      character = SOGoLowercaseCyrillicUnichar (character);
      if (previous > 0 && SOGoIsCommonCyrillicBigram (previous, character))
        bigrams++;
      previous = character;
    }

  NSZoneFree (NULL, characters);

  if (cyrillic < 5)
    return -1;

  score = ((double) bigrams / (double) cyrillic) * 100.0;
  score -= ((double) bogus / (double) length) * 300.0;

  return (int) score;
}

static NSString *SOGoDetectCyrillicCharset (NSData *data)
{
  static NSString * const candidateCharsets[] = { @"windows-1251", @"koi8-r" };
  const unsigned char *bytes;
  NSUInteger count, i, length;
  BOOL has8bit;
  int bestScore, score, secondScore;
  NSString *bestCharset, *decoded;

  length = [data length];
  if (length == 0)
    return nil;

  bytes = [data bytes];
  has8bit = NO;
  for (i = 0; i < length && !has8bit; i++)
    if (bytes[i] >= 0x80)
      has8bit = YES;
  if (!has8bit)
    return nil;

  count = sizeof (candidateCharsets) / sizeof (candidateCharsets[0]);
  bestCharset = nil;
  bestScore = -1;
  secondScore = -1;
  for (i = 0; i < count; i++)
    {
      decoded = [NSString stringWithData: data
                      usingEncodingNamed: candidateCharsets[i]];
      score = SOGoScoreCyrillicDecoding (decoded);
      if (score > bestScore)
        {
          secondScore = bestScore;
          bestScore = score;
          bestCharset = candidateCharsets[i];
        }
      else if (score > secondScore)
        secondScore = score;
    }

  /*
    Require at least 30 common bigrams per 100 Cyrillic letters and a clear
    win (1.5x) over the other candidate charset, otherwise keep ISO-Latin-1.
  */
  if (bestScore < 30)
    return nil;
  if (secondScore > 0 && bestScore < (secondScore * 3 / 2))
    return nil;

  return bestCharset;
}

@implementation NSData (SOGoMailUtilities)

- (NSData *) bodyDataFromEncoding: (NSString *) encoding
{
  NSString *realEncoding;
  NSData *decodedData;

  if ([encoding length] > 0)
    {
      realEncoding = [encoding lowercaseString];

      if ([realEncoding isEqualToString: @"7bit"]
          || [realEncoding isEqualToString: @"8bit"]
	  || [realEncoding isEqualToString: @"binary"])
        decodedData = self;
      else if ([realEncoding isEqualToString: @"base64"])
        decodedData = [self dataByDecodingBase64];
      else if ([realEncoding isEqualToString: @"quoted-printable"])
        decodedData = [self dataByDecodingQuotedPrintableTransferEncoding];
      else
        {
          decodedData = nil;
          //NSLog (@"encoding '%@' unknown, returning nil data", realEncoding);
        }
    }
  else
    decodedData = self;

  return decodedData;
}

/*
 * Decodes a mail part without relying on its (possibly wrong) declared
 * charset. Used as the fallback path of -bodyStringFromCharset:.
 *
 * UTF-8 is tried first, then the legacy 8bit Cyrillic charsets are detected,
 * and ISO-Latin-1 is kept as the last resort for Western European content
 * (some Outlook iCalendar invitations are wrongly declared as UTF-8 but are
 * actually Latin-1).
 */
- (NSString *) bodyStringDetectingCharset
{
  NSString *bodyString, *detectedCharset;

  bodyString = [[NSString alloc] initWithData: self
                                     encoding: NSUTF8StringEncoding];
  [bodyString autorelease];
  if (bodyString)
    return bodyString;

  detectedCharset = SOGoDetectCyrillicCharset (self);
  if ([detectedCharset length])
    {
      bodyString = [NSString stringWithData: self
                          usingEncodingNamed: detectedCharset];
      if ([bodyString length])
        return bodyString;
    }

  bodyString = [[NSString alloc] initWithData: self
                                     encoding: NSISOLatin1StringEncoding];
  if (!bodyString)
    [self errorWithFormat: @"an attempt to use"
          @" NSISOLatin1StringEncoding as callback failed"];

  return [bodyString autorelease];
}

- (NSString *) bodyStringFromCharset: (NSString *) charset
{
  NSString *lcCharset, *bodyString;

  if ([charset length])
    lcCharset = [charset lowercaseString];
  else
    lcCharset = @"us-ascii";

  bodyString = [NSString stringWithData: self usingEncodingNamed: lcCharset];
  if (![bodyString length])
    {
      /*
        The declared charset is missing, unknown, or does not match the
        actual content of the part (legacy 8bit Cyrillic mailers declaring
        UTF-8 are a very common case). Try UTF-8 and the legacy Cyrillic
        8bit charsets before falling back to ISO-Latin-1.
      */
      bodyString = [self bodyStringDetectingCharset];
    }

  return bodyString;
}

/*
 * Excpected form is: "=?charset?encoding?encoded text?=".
 */
- (NSString *) decodedHeader
{
  const char *cData;
  unsigned int len, i, j;
  NSString *decodedString;

  cData = [self bytes];
  len = [self length];
  decodedString = nil;

  if (len)
    {
      if (len > 6)
	{
	  // Find beginning of encoded text
	  i = 1;
	  while ((*cData != '=' || *(cData+1) != '?') && i < len)
	    {
	      cData++;
	      i++;
	    }

	  if (*cData == '=' && *(cData+1) == '?')
	    {
	      NSString *enc, *partString;

	      if (i > 1)
		decodedString = [[[NSString alloc] initWithData: [self subdataWithRange: NSMakeRange(0, (i-1))]
							encoding: NSASCIIStringEncoding] autorelease];
	      cData += 2; // skip "=?"
	      i++;
	      j = i;
	      // Find next "?"
	      while (*cData != '?' && j < len)
		{
		  cData++;
		  j++;
		}
	      enc = [[[NSString alloc] initWithData:[self subdataWithRange: NSMakeRange(i, j-i)]
				       encoding: NSASCIIStringEncoding] autorelease];

	      i = j + 3; // skip "?q?"
	      if (i < (len-2))
		{
		  NSData *d;
		  BOOL isQuotedPrintable = NO;

		  cData++;
		  // We check if we have a QP or Base64 encoding
		  if (*cData == 'q' || *cData == 'Q')
		    isQuotedPrintable = YES;

		  // Find end of encoded text
		  j = i;
		  cData += 2; // skip "q?"
		  while ((*cData != '?' || *(cData+1) != '=') && (j+1) < len)
		    {
		      cData++;
		      j++;
		    }

		  d = [self subdataWithRange: NSMakeRange(i, j-i)];
		  if (isQuotedPrintable)
		    d = [d dataByDecodingQuotedPrintable];
		  else
		    d = [d dataByDecodingBase64];

		  partString = [NSString stringWithData: d
					  usingEncodingNamed: enc];
		  if (![partString length])
		    /* The encoded word declares a charset that doesn't match
		       its content; try to detect UTF-8 or a legacy Cyrillic
		       8bit charset instead of mangling the header. */
		    partString = [d bodyStringDetectingCharset];

		  if (decodedString)
		    decodedString = [NSString stringWithFormat: @"%@%@",
						decodedString, partString];
		  else
		    decodedString = partString;

		  j += 2; // skip "?="
		  if (j < len)
		    {
		      // Recursively decode the remaining part
		      decodedString = [NSString stringWithFormat: @"%@%@",
						decodedString,
					 [[self subdataWithRange: NSMakeRange(j, len-j)] decodedHeader]];
		    }
		}
	      else
		decodedString = nil;
	    }
	}
      if (!decodedString)
	decodedString = [self bodyStringDetectingCharset];
    }
  else
    decodedString = @"";

  return decodedString;
}

//
// In order to avoid a libxml bug/limitation, we strip the charset= parameter
// to avoid libxml to consider the charset= parameter while it works in UTF-8
// internally, all the time.
//
// A fix was commited by Daniel Veillard following discussions Inverse had
// with him on the issue:
//
// commit a1bc2f2ba4b5317885205d4f71c7c4b1c99ec870
// Author: Daniel Veillard <veillard redhat com>
// Date:   Mon May 16 16:03:50 2011 +0800
//
//     Add options to ignore the internal encoding
//
//     For both XML and HTML, the document can provide an encoding
//     either in XMLDecl in XML, or as a meta element in HTML head.
//     This adds options to ignore those encodings if the encoding
//     is known in advace for example if the content had been converted
//     before being passed to the parser.
//
//     * parser.c include/libxml/parser.h: add XML_PARSE_IGNORE_ENC option
//       for XML parsing
//     * include/libxml/HTMLparser.h HTMLparser.c: adds the
//       HTML_PARSE_IGNORE_ENC for HTML parsing
//     * HTMLtree.c: fix the handling of saving when an unknown encoding is
//       defined in meta document header
//     * xmllint.c: add a --noenc option to activate the new parser options
//
//
- (NSData *) sanitizedContentUsingVoidTags: (NSArray *) theVoidTags
{
  NSMutableData *d;
  NSString *found_tag, *tag;
  NSEnumerator *tags;
  const char *bytes;
  char *buf;
  int i, j, len;
  BOOL found_delimiter, in_meta, delete_html_end_tag;

  d = [NSMutableData dataWithData: self];
  bytes = [d bytes];
  len = [d length];
  i = 0;

  in_meta = NO;
  delete_html_end_tag = NO;

  while (i < len)
    {
      // We check if we see <meta ...> in which case, we substitute de charset= stuff.
      if (i < len-5)
      {
        if ((*bytes == '<') &&
            (*(bytes+1) == 'm' || *(bytes+1) == 'M') &&
            (*(bytes+2) == 'e' || *(bytes+2) == 'E') &&
            (*(bytes+3) == 't' || *(bytes+3) == 'T') &&
            (*(bytes+4) == 'a' || *(bytes+4) == 'A') &&
            (*(bytes+5) == ' '))
                in_meta = YES;
      }

      // We search for something like :
      //
      // <meta http-equiv="Content-Type" content="text/html; charset=Windows-1252">
      //
      if (in_meta && i < len-9)
      {
        if ((*bytes == 'c' || *bytes == 'C') &&
            (*(bytes+1) == 'h' || *(bytes+1) == 'H') &&
            (*(bytes+2) == 'a' || *(bytes+2) == 'A') &&
            (*(bytes+3) == 'r' || *(bytes+3) == 'R') &&
            (*(bytes+4) == 's' || *(bytes+4) == 'S') &&
            (*(bytes+5) == 'e' || *(bytes+5) == 'E') &&
            (*(bytes+6) == 't' || *(bytes+6) == 'T') &&
            (*(bytes+7) == '='))
          {
            // We search until we find a '"' or a space
            j = 8;
                  found_delimiter = YES;

            while (*(bytes+j) != ' ' && *(bytes+j) != '"' && *(bytes+j) != '\'')
        {
          j++;

          // We haven't found anything, let's return the data untouched
          if ((i+j) >= len)
                        {
                          in_meta = found_delimiter = NO;
                          break;
                        }
        }
                  
                  if (found_delimiter)
                    {
                      [d replaceBytesInRange: NSMakeRange(i, j)
                                  withBytes: NULL
                                      length: 0];
                      in_meta = found_delimiter = NO;
                    }
          }
      }

      bytes++;
      i++;

      len = [d length];
    }

  /*
   * Replace badly formatted void tags
   *
   * A void tag that begins with a slash is considered invalid.
   * We remove the slash from those tags.
   *
   * Ex: </br> is replaced by <br>
   */

  if (!theVoidTags)
    {
      /* see http://www.w3.org/TR/html4/index/elements.html */
      theVoidTags = [[[NSArray alloc] initWithObjects: @"area", @"base",
                                      @"basefont", @"br", @"col", @"frame", @"hr",
                                      @"img", @"input", @"isindex", @"link",
                                      @"meta", @"param", @"", nil] autorelease];
    }

  bytes = [d bytes];
  len = [d length];
  i = 0;
  while (i < len)
    {
      if (i < len-3)
	{
          // Search for ending tags
	  if ((*bytes == '<') && (*(bytes+1) == '/'))
            {
              i += 2;
              bytes += 2;
              j = 0;
              found_delimiter = YES;

              while (*(bytes+j) != '>')
                {
                  j++;
                  if ((i+j) >= len)
                    {
                      found_delimiter = NO;
                      break;
                    }
                }

              if (found_delimiter && j > 0)
                {
                  // Copy the ending tag to a NSString
                  buf = malloc((j+1) * sizeof(char));
                  memset (buf, 0, j+1);
                  memcpy (buf, bytes, j);
                  found_tag = [NSString stringWithCString: buf encoding: NSUTF8StringEncoding];

                  tags = [theVoidTags objectEnumerator];
                  tag = [tags nextObject];
                  while (tag && found_tag)
                    {
                      if ([tag caseInsensitiveCompare: found_tag] == NSOrderedSame)
                        {
                          // Remove the leading slash
                          //NSLog(@"Found void tag with invalid leading slash: </%@>", found_tag);
                          i--;
                          [d replaceBytesInRange: NSMakeRange(i, 1)
                                       withBytes: NULL
                                          length: 0];
                          bytes = [d bytes];
                          bytes += i;
                          len = [d length];
                          break;
                        }
                      tag = [tags nextObject];
                    }

                  if ([@"html" caseInsensitiveCompare: found_tag] == NSOrderedSame)
                    {
                      // Remove </html>
                      delete_html_end_tag = YES;
                      i -= 2;
                      [d replaceBytesInRange: NSMakeRange(i, 7)
                                   withBytes: NULL
                                      length: 0];
                      bytes = [d bytes];
                      bytes += i;
                      len = [d length];
                    }

                  free(buf);

                  // Continue the parsing after end tag
                  i += j;
                  bytes += j;
                }
            }
        }

      bytes++;
      i++;
    }

  if (delete_html_end_tag)
    [d appendBytes: "</html>" length: 7];

  return d;
}

@end
