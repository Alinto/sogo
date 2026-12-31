/*
  Copyright (C) 2026 Alinto

  This file is part of SOGo.

  SOGo is free software; you can redistribute it and/or modify it under
  the terms of the GNU Lesser General Public License as published by the
  Free Software Foundation; either version 2, or (at your option) any
  later version.

  SOGo is distributed in the hope that it will be useful, but WITHOUT ANY
  WARRANTY; without even the implied warranty of MERCHANTABILITY or
  FITNESS FOR A PARTICULAR PURPOSE.  See the GNU Lesser General Public
  License for more details.

  You should have received a copy of the GNU Lesser General Public
  License along with SOGo; see the file COPYING.  If not, write to the
  Free Software Foundation, 59 Temple Place - Suite 330, Boston, MA
  02111-1307, USA.
*/

#import "SOGoActiveSyncDispatcher+Find.h"

#import <Foundation/NSArray.h>
#import <Foundation/NSCalendarDate.h>
#import <Foundation/NSCharacterSet.h>
#import <Foundation/NSData.h>
#import <Foundation/NSDictionary.h>
#import <Foundation/NSSortDescriptor.h>
#import <Foundation/NSString.h>

#import <NGObjWeb/WOContext+SoObjects.h>
#import <NGObjWeb/WOResponse.h>
#import <NGExtensions/NSObject+Logs.h>
#import <NGExtensions/NSString+misc.h>
#import <NGImap4/NGImap4Envelope.h>
#import <NGImap4/NGImap4EnvelopeAddress.h>
#import <EOControl/EOQualifier.h>

#import <SOGo/SOGoCacheGCSObject.h>
#import <SOGo/SOGoSystemDefaults.h>
#import <SOGo/SOGoUser.h>
#import <SOGo/SOGoUserFolder.h>
#import <SOGo/NSArray+Utilities.h>
#import <SOGo/NSString+Utilities.h>

#import <Mailer/SOGoMailAccount.h>
#import <Mailer/SOGoMailAccounts.h>
#import <Mailer/SOGoMailFolder.h>
#import <Mailer/SOGoMailObject.h>

#include "NSDate+ActiveSync.h"
#include "NSString+ActiveSync.h"

/* WBXML code pages and tokens used below (MS-ASWBXML) */
#define PAGE_AIRSYNC        0
#define PAGE_EMAIL          2
#define PAGE_ITEMOPERATIONS 20
#define PAGE_FIND           25

#define AIRSYNC_SERVERID     0x0D
#define AIRSYNC_CLASS        0x10
#define AIRSYNC_COLLECTIONID 0x12

#define EMAIL_DATERECEIVED 0x0F
#define EMAIL_DISPLAYTO    0x11
#define EMAIL_IMPORTANCE   0x12
#define EMAIL_SUBJECT      0x14
#define EMAIL_READ         0x15
#define EMAIL_TO           0x16
#define EMAIL_CC           0x17
#define EMAIL_FROM         0x18

#define ITEMOPERATIONS_STORE 0x07

#define FIND_FIND           0x05
#define FIND_SEARCHID       0x06
#define FIND_STATUS         0x0A
#define FIND_FREETEXT       0x0B
#define FIND_RANGE          0x0D
#define FIND_DEEPTRAVERSAL  0x0E
#define FIND_RESPONSE       0x11
#define FIND_RESULT         0x12
#define FIND_PROPERTIES     0x13
#define FIND_HASATTACHMENTS 0x15
#define FIND_TOTAL          0x16
#define FIND_DISPLAYCC      0x17

/* Find status codes */
#define FIND_STATUS_SUCCESS         1
#define FIND_STATUS_INVALID_REQUEST 2

/* Upper bound of messages per folder we look at to build one result page */
#define FIND_MAX_CANDIDATES_PER_FOLDER 1000

//
// Minimal WBXML writer
//
typedef struct
{
  NSMutableData *data;
  int page;
} _FindWBXMLWriter;

static void _wbxmlOpen (_FindWBXMLWriter *w, int page, int tag, BOOL hasContent)
{
  unsigned char b[2];

  if (w->page != page)
    {
      b[0] = 0x00; // SWITCH_PAGE
      b[1] = (unsigned char) page;
      [w->data appendBytes: b  length: 2];
      w->page = page;
    }
  b[0] = (unsigned char) (tag | (hasContent ? 0x40 : 0));
  [w->data appendBytes: b  length: 1];
}

static void _wbxmlClose (_FindWBXMLWriter *w)
{
  unsigned char b = 0x01; // END

  [w->data appendBytes: &b  length: 1];
}

static void _wbxmlElement (_FindWBXMLWriter *w, int page, int tag, NSString *value)
{
  const char *s;
  unsigned char b = 0x03; // STR_I

  if (![value length])
    return;

  s = [value UTF8String];
  if (!s)
    return;

  _wbxmlOpen (w, page, tag, YES);
  [w->data appendBytes: &b  length: 1];
  [w->data appendBytes: s  length: strlen (s) + 1];
  _wbxmlClose (w);
}

//
// Minimal WBXML reader
//
static BOOL _wbxmlReadInt (const unsigned char *b, NSUInteger len, NSUInteger *i, uint32_t *v)
{
  int n;

  *v = 0;
  for (n = 0; n < 5 && *i < len; n++)
    {
      unsigned char c = b[(*i)++];
      *v = (*v << 7) | (c & 0x7f);
      if (!(c & 0x80))
        return YES;
    }

  return NO;
}

@implementation SOGoActiveSyncDispatcher (Find)

//
// Decodes the parts of a Find request we need:
//
// <Find xmlns="Find:">
//  <SearchId>4AC411E6-...</SearchId>
//  <ExecuteSearch>
//   <MailBoxSearchCriterion>
//    <Query>
//     <Class xmlns="AirSync:">Email</Class>
//     <CollectionId xmlns="AirSync:">...</CollectionId>   (optional, can be repeated)
//     <FreeText>to:"foo" OR cc:"foo" OR from:"foo" OR subject:"foo" OR "foo"</FreeText>
//    </Query>
//    <Options>
//     <Range>0-100</Range>
//     <DeepTraversal/>
//    </Options>
//   </MailBoxSearchCriterion>
//  </ExecuteSearch>
// </Find>
//
- (NSDictionary *) _parseFindRequest: (NSData *) theData
{
  NSMutableDictionary *result;
  NSMutableArray *collections;
  const unsigned char *b;
  NSUInteger i, len, j;
  int stack[64], depth, page, current;
  uint32_t v;
  NSString *s;

  b = [theData bytes];
  len = [theData length];

  if (len < 4)
    return nil;

  result = [NSMutableDictionary dictionary];
  collections = [NSMutableArray array];
  [result setObject: collections  forKey: @"CollectionIds"];

  // version, public id (+ string table index if 0), charset, string table
  i = 1;
  if (!_wbxmlReadInt (b, len, &i, &v)) return nil;
  if (v == 0 && !_wbxmlReadInt (b, len, &i, &v)) return nil;
  if (!_wbxmlReadInt (b, len, &i, &v)) return nil;
  if (!_wbxmlReadInt (b, len, &i, &v)) return nil;
  i += v;

  page = 0;
  depth = 0;

  while (i < len)
    {
      unsigned char t = b[i++];

      switch (t)
        {
        case 0x00: // SWITCH_PAGE
          if (i >= len) return nil;
          page = b[i++];
          break;

        case 0x01: // END
          if (depth > 0)
            depth--;
          break;

        case 0x02: // ENTITY
          if (!_wbxmlReadInt (b, len, &i, &v)) return nil;
          break;

        case 0x03: // STR_I
          for (j = i; j < len && b[j]; j++)
            ;
          if (j >= len) return nil;
          s = [[[NSString alloc] initWithBytes: b + i
                                        length: j - i
                                      encoding: NSUTF8StringEncoding] autorelease];
          i = j + 1;
          current = (depth > 0 ? stack[depth - 1] : -1);

          if (!s)
            break;

          if (current == ((PAGE_FIND << 8) | FIND_FREETEXT))
            [result setObject: s  forKey: @"FreeText"];
          else if (current == ((PAGE_FIND << 8) | FIND_RANGE))
            [result setObject: s  forKey: @"Range"];
          else if (current == ((PAGE_FIND << 8) | FIND_SEARCHID))
            [result setObject: s  forKey: @"SearchId"];
          else if (current == ((PAGE_AIRSYNC << 8) | AIRSYNC_CLASS))
            [result setObject: s  forKey: @"Class"];
          else if (current == ((PAGE_AIRSYNC << 8) | AIRSYNC_COLLECTIONID))
            [collections addObject: s];
          break;

        case 0xC3: // OPAQUE
          if (!_wbxmlReadInt (b, len, &i, &v)) return nil;
          i += v;
          break;

        default:
          // Literals, extensions, PI and attributes are not used by EAS
          if ((t & 0x3f) < 0x05 || (t & 0x80))
            return nil;

          if (page == PAGE_FIND && (t & 0x3f) == FIND_DEEPTRAVERSAL)
            [result setObject: @"1"  forKey: @"DeepTraversal"];

          if (t & 0x40)
            {
              if (depth >= 64) return nil;
              stack[depth++] = (page << 8) | (t & 0x3f);
            }
        }
    }

  return result;
}

//
// iOS sends a KQL-like query, for example:
//
//   to:"foo" OR cc:"foo" OR from:"foo" OR subject:"foo" OR "foo" OR "foo"
//
// We split it into groups separated by AND. Each group is a list of terms
// (field prefixes are ignored) that are OR'ed together. iOS puts everything
// the user typed in one pair of quotes, so a term can hold several words,
// see -_qualifierForTerm:fields:.
//
- (NSArray *) _termGroupsFromFindQuery: (NSString *) theQuery
{
  NSMutableArray *groups, *currentGroup;
  NSMutableString *token;
  NSUInteger i, len;
  unichar c;
  BOOL quoted, wasQuoted;

  groups = [NSMutableArray array];
  currentGroup = [NSMutableArray array];
  token = [NSMutableString string];
  len = [theQuery length];
  quoted = wasQuoted = NO;

  for (i = 0; i <= len; i++)
    {
      c = (i < len ? [theQuery characterAtIndex: i] : ' ');

      if (c == '"')
        {
          if (quoted)
            wasQuoted = YES;
          else
            [token setString: @""]; // drops a field prefix like 'subject:'
          quoted = !quoted;
          continue;
        }

      if (quoted || !(c == ' ' || c == '\t' || c == '(' || c == ')'))
        {
          [token appendFormat: @"%C", c];
          continue;
        }

      // End of a token
      if ([token length])
        {
          NSString *term;
          NSRange r;

          term = [NSString stringWithString: token];

          if (!wasQuoted && [term isEqualToString: @"AND"])
            {
              if ([currentGroup count])
                [groups addObject: currentGroup];
              currentGroup = [NSMutableArray array];
            }
          else if (wasQuoted || ![term isEqualToString: @"OR"])
            {
              if (!wasQuoted)
                {
                  // unquoted field:value
                  r = [term rangeOfString: @":"];
                  if (r.location != NSNotFound)
                    term = [term substringFromIndex: NSMaxRange (r)];
                }
              term = [term stringByTrimmingCharactersInSet: [NSCharacterSet whitespaceCharacterSet]];

              if ([term length] && ![currentGroup containsObject: term])
                [currentGroup addObject: term];
            }
        }

      [token setString: @""];
      wasQuoted = NO;
    }

  if ([currentGroup count])
    [groups addObject: currentGroup];

  return groups;
}

//
// Every word of the term must be found, in any order and in any of the fields.
//
- (EOQualifier *) _qualifierForTerm: (NSString *) theTerm
                             fields: (NSArray *) theFields
{
  NSMutableArray *wordQualifiers, *fieldQualifiers;
  NSArray *words;
  NSString *word;
  int i, j;

  words = [theTerm componentsSeparatedByCharactersInSet: [NSCharacterSet whitespaceAndNewlineCharacterSet]];
  wordQualifiers = [NSMutableArray array];

  for (i = 0; i < [words count]; i++)
    {
      word = [words objectAtIndex: i];
      if (![word length])
        continue;

      fieldQualifiers = [NSMutableArray array];
      for (j = 0; j < [theFields count]; j++)
        [fieldQualifiers addObject: [EOQualifier qualifierWithQualifierFormat:
                                                   [NSString stringWithFormat: @"(%@ doesContain: %%@)", [theFields objectAtIndex: j]], word]];

      [wordQualifiers addObject: [[[EOOrQualifier alloc] initWithQualifierArray: fieldQualifiers] autorelease]];
    }

  if (![wordQualifiers count])
    return nil;

  return [[[EOAndQualifier alloc] initWithQualifierArray: wordQualifiers] autorelease];
}

- (EOQualifier *) _qualifierForTermGroups: (NSArray *) theGroups
{
  NSMutableArray *andQualifiers, *orQualifiers;
  EOQualifier *termQualifier;
  NSArray *fields;
  BOOL searchInBody;
  int i, j;

  searchInBody = [[SOGoSystemDefaults sharedSystemDefaults] easSearchInBody];

  if (searchInBody)
    fields = [NSArray arrayWithObjects: @"text", nil];
  else
    fields = [NSArray arrayWithObjects: @"subject", @"from", @"to", @"cc", nil];

  andQualifiers = [NSMutableArray array];
  [andQualifiers addObject: [EOQualifier qualifierWithQualifierFormat: @"(not (flags = %@))", @"deleted"]];

  for (i = 0; i < [theGroups count]; i++)
    {
      NSArray *terms;

      terms = [theGroups objectAtIndex: i];
      orQualifiers = [NSMutableArray array];

      for (j = 0; j < [terms count]; j++)
        {
          termQualifier = [self _qualifierForTerm: [terms objectAtIndex: j]  fields: fields];
          if (termQualifier)
            [orQualifiers addObject: termQualifier];
        }

      if ([orQualifiers count])
        [andQualifiers addObject: [[[EOOrQualifier alloc] initWithQualifierArray: orQualifiers] autorelease]];
    }

  return [[[EOAndQualifier alloc] initWithQualifierArray: andQualifiers] autorelease];
}

//
// Returns the device's mail collection ids ("mail/<guid>") from its folder cache.
//
- (NSArray *) _allMailCollectionIdsForDevice
{
  NSMutableArray *folderIds;
  SOGoCacheGCSObject *o;
  NSArray *foldersInCache;
  NSString *prefix, *name;
  int i;

  folderIds = [NSMutableArray array];

  o = [SOGoCacheGCSObject objectWithName: @"0"  inContainer: nil];
  [o setObjectType: ActiveSyncFolderCacheObject];
  [o setTableUrl: [self folderTableURL]];

  foldersInCache = [o cacheEntriesForDeviceId: [context objectForKey: @"DeviceId"]  newerThanVersion: -1];
  prefix = [NSString stringWithFormat: @"/%@+folder", [context objectForKey: @"DeviceId"]];

  for (i = 0; i < [foldersInCache count]; i++)
    {
      name = [foldersInCache objectAtIndex: i];
      if ([name hasPrefix: prefix])
        {
          name = [name substringFromIndex: [prefix length]];
          // Only mail folders are stored as plain GUIDs
          if ([name length] && [name rangeOfString: @"/"].location == NSNotFound)
            [folderIds addObject: [NSString stringWithFormat: @"mail/%@", name]];
        }
    }

  return folderIds;
}

- (NSString *) _displayNamesFromAddresses: (NSArray *) theAddresses
{
  NGImap4EnvelopeAddress *address;
  NSMutableArray *names;
  NSString *name;
  int i;

  names = [NSMutableArray array];
  for (i = 0; i < [theAddresses count]; i++)
    {
      address = [theAddresses objectAtIndex: i];
      name = [address personalName];
      if (![name length])
        name = [address baseEMail];
      if ([name length])
        [names addObject: name];
    }

  return ([names count] ? [names componentsJoinedByString: @";"] : nil);
}

// Same format as in Sync: "name" <address>, separated by commas
- (NSString *) _addressStringFromAddresses: (NSArray *) theAddresses
{
  NGImap4EnvelopeAddress *address;
  NSMutableArray *addresses;
  NSString *name, *email;
  int i;

  addresses = [NSMutableArray array];
  for (i = 0; i < [theAddresses count]; i++)
    {
      address = [theAddresses objectAtIndex: i];
      email = [address baseEMail];
      if (![email length])
        continue;

      name = [address personalName];
      [addresses addObject: [NSString stringWithFormat: @"\"%@\" <%@>", ([name length] ? name : email), email]];
    }

  return ([addresses count] ? [addresses componentsJoinedByString: @", "] : nil);
}

- (void) _appendFindResult: (NSDictionary *) theCandidate
                  toWriter: (_FindWBXMLWriter *) w
{
  SOGoMailObject *mailObject;
  NGImap4Envelope *envelope;
  NSCalendarDate *date;

  mailObject = [theCandidate objectForKey: @"mail"];
  envelope = [mailObject envelope];
  date = [theCandidate objectForKey: @"date"];

  _wbxmlOpen (w, PAGE_FIND, FIND_RESULT, YES);
  _wbxmlElement (w, PAGE_AIRSYNC, AIRSYNC_CLASS, @"Email");
  _wbxmlElement (w, PAGE_AIRSYNC, AIRSYNC_SERVERID, [mailObject nameInContainer]);
  _wbxmlElement (w, PAGE_AIRSYNC, AIRSYNC_COLLECTIONID, [theCandidate objectForKey: @"collectionId"]);

  _wbxmlOpen (w, PAGE_FIND, FIND_PROPERTIES, YES);
  _wbxmlElement (w, PAGE_EMAIL, EMAIL_SUBJECT, [mailObject decodedSubject]);
  _wbxmlElement (w, PAGE_EMAIL, EMAIL_DATERECEIVED, [date activeSyncRepresentationInContext: context]);
  _wbxmlElement (w, PAGE_EMAIL, EMAIL_DISPLAYTO, [self _displayNamesFromAddresses: [envelope to]]);
  _wbxmlElement (w, PAGE_FIND, FIND_DISPLAYCC, [self _displayNamesFromAddresses: [envelope cc]]);
  _wbxmlElement (w, PAGE_EMAIL, EMAIL_IMPORTANCE, @"1");
  _wbxmlElement (w, PAGE_EMAIL, EMAIL_READ, ([mailObject read] ? @"1" : @"0"));
  _wbxmlElement (w, PAGE_FIND, FIND_HASATTACHMENTS, ([mailObject hasAttachment] ? @"1" : @"0"));
  _wbxmlElement (w, PAGE_EMAIL, EMAIL_FROM, [self _addressStringFromAddresses: [envelope from]]);
  // MS-ASCMD only lists the display names of the recipients, but iOS shows no
  // recipients in an opened result when it only has the names.
  _wbxmlElement (w, PAGE_EMAIL, EMAIL_TO, [self _addressStringFromAddresses: [envelope to]]);
  _wbxmlElement (w, PAGE_EMAIL, EMAIL_CC, [self _addressStringFromAddresses: [envelope cc]]);
  _wbxmlClose (w); // Properties

  _wbxmlClose (w); // Result
}

- (void) _sendFindStatus: (int) theStatus
              inResponse: (WOResponse *) theResponse
{
  _FindWBXMLWriter w;
  unsigned char header[] = { 0x03, 0x01, 0x6A, 0x00 };

  w.data = [NSMutableData dataWithBytes: header  length: sizeof (header)];
  w.page = 0;

  _wbxmlOpen (&w, PAGE_FIND, FIND_FIND, YES);
  _wbxmlElement (&w, PAGE_FIND, FIND_STATUS, [NSString stringWithFormat: @"%d", theStatus]);
  _wbxmlClose (&w);

  [theResponse setContent: w.data];
}

- (void) processFind: (NSData *) theRequestData
          inResponse: (WOResponse *) theResponse
{
  NSMutableArray *candidates;
  NSArray *groups, *collectionIds, *uids, *a, *page;
  NSString *collectionId, *realCollectionId, *range;
  SOGoMailAccounts *accountsFolder;
  SOGoMailAccount *accountFolder;
  SOGoUserFolder *userFolder;
  SOGoMailFolder *currentFolder;
  SOGoMailObject *mailObject;
  NSDictionary *request;
  EOQualifier *qualifier;
  _FindWBXMLWriter w;
  unsigned char header[] = { 0x03, 0x01, 0x6A, 0x00 };
  SOGoMicrosoftActiveSyncFolderType folderType;
  int i, j, startRange, endRange, total, max;

  request = [self _parseFindRequest: theRequestData];

  if (!request || ([request objectForKey: @"Class"] && ![[request objectForKey: @"Class"] isEqualToString: @"Email"]))
    {
      // We only support the mailbox store - not the GAL
      [self _sendFindStatus: FIND_STATUS_INVALID_REQUEST  inResponse: theResponse];
      return;
    }

  groups = [self _termGroupsFromFindQuery: [request objectForKey: @"FreeText"]];

  if (![groups count])
    {
      [self _sendFindStatus: FIND_STATUS_INVALID_REQUEST  inResponse: theResponse];
      return;
    }

  qualifier = [self _qualifierForTermGroups: groups];

  // Range is inclusive, e.g. 0-100
  startRange = 0;
  endRange = 99;
  range = [request objectForKey: @"Range"];
  if (range)
    {
      a = [range componentsSeparatedByString: @"-"];
      if ([a count] == 2)
        {
          startRange = [[a objectAtIndex: 0] intValue];
          endRange = [[a objectAtIndex: 1] intValue];
        }
    }
  if (startRange < 0) startRange = 0;
  if (endRange < startRange) endRange = startRange;
  if (endRange - startRange >= FIND_MAX_CANDIDATES_PER_FOLDER)
    endRange = startRange + FIND_MAX_CANDIDATES_PER_FOLDER - 1;

  collectionIds = [request objectForKey: @"CollectionIds"];
  if (![collectionIds count])
    collectionIds = [self _allMailCollectionIdsForDevice];

  if (debugOn)
    [self logWithFormat: @"EAS - Find %@ in %d folders, range %d-%d", groups, [collectionIds count], startRange, endRange];

  userFolder = [[context activeUser] homeFolderInContext: context];
  accountsFolder = [userFolder lookupName: @"Mail"  inContext: context  acquire: NO];
  accountFolder = [accountsFolder lookupName: @"0"  inContext: context  acquire: NO];

  candidates = [NSMutableArray array];
  total = 0;

  for (i = 0; i < [collectionIds count]; i++)
    {
      collectionId = [collectionIds objectAtIndex: i];
      folderType = ActiveSyncGenericFolder;
      realCollectionId = [collectionId realCollectionIdWithFolderType: &folderType];

      if (folderType != ActiveSyncMailFolder)
        continue;

      realCollectionId = [self globallyUniqueIDToIMAPFolderName: realCollectionId  type: folderType];
      currentFolder = [accountFolder lookupName: [NSString stringWithFormat: @"folder%@", realCollectionId]
                                      inContext: context
                                        acquire: NO];

      if (![currentFolder isKindOfClass: [SOGoMailFolder class]])
        continue;

      uids = [currentFolder fetchUIDsMatchingQualifier: qualifier
                                          sortOrdering: @"REVERSE ARRIVAL"
                                              threaded: NO];

      if (![uids isKindOfClass: [NSArray class]] || ![uids count])
        continue;

      total += [uids count];

      // A message at position > endRange in its own folder can't be on the
      // requested page, so we only need the first endRange+1 per folder.
      max = [uids count];
      if (max > endRange + 1)
        max = endRange + 1;

      a = [[uids subarrayWithRange: NSMakeRange (0, max)] resultsOfSelector: @selector (stringValue)];
      [currentFolder prefetchCoreInfosForMessageKeys: a];

      for (j = 0; j < max; j++)
        {
          NSCalendarDate *date;

          mailObject = [currentFolder lookupName: [a objectAtIndex: j]  inContext: context  acquire: NO];

          if (![mailObject isKindOfClass: [SOGoMailObject class]])
            continue;

          date = [mailObject date];
          if (!date)
            date = [NSCalendarDate dateWithTimeIntervalSince1970: 0];

          // The device knows the folder by its escaped id, as in FolderSync
          [candidates addObject: [NSDictionary dictionaryWithObjectsAndKeys:
                                                 mailObject, @"mail",
                                               date, @"date",
                                               ([collectionId rangeOfString: @"/"].location != NSNotFound
                                                ? [collectionId stringByEscapingURL] : collectionId), @"collectionId",
                                               nil]];
        }
    }

  // Newest first over all folders
  [candidates sortUsingDescriptors: [NSArray arrayWithObject:
                                               [[[NSSortDescriptor alloc] initWithKey: @"date"  ascending: NO] autorelease]]];

  if (startRange < [candidates count])
    {
      max = [candidates count] - startRange;
      if (max > endRange - startRange + 1)
        max = endRange - startRange + 1;
      page = [candidates subarrayWithRange: NSMakeRange (startRange, max)];
    }
  else
    page = [NSArray array];

  // Build the response
  w.data = [NSMutableData dataWithBytes: header  length: sizeof (header)];
  w.page = 0;

  _wbxmlOpen (&w, PAGE_FIND, FIND_FIND, YES);
  _wbxmlElement (&w, PAGE_FIND, FIND_STATUS, @"1");
  _wbxmlOpen (&w, PAGE_FIND, FIND_RESPONSE, YES);
  _wbxmlElement (&w, PAGE_ITEMOPERATIONS, ITEMOPERATIONS_STORE, @"Mailbox");
  _wbxmlElement (&w, PAGE_FIND, FIND_STATUS, @"1");

  for (i = 0; i < [page count]; i++)
    [self _appendFindResult: [page objectAtIndex: i]  toWriter: &w];

  if ([page count])
    _wbxmlElement (&w, PAGE_FIND, FIND_RANGE,
                   [NSString stringWithFormat: @"%d-%d", startRange, startRange + (int)[page count] - 1]);
  _wbxmlElement (&w, PAGE_FIND, FIND_TOTAL, [NSString stringWithFormat: @"%d", total]);

  _wbxmlClose (&w); // Response
  _wbxmlClose (&w); // Find

  if (debugOn)
    [self logWithFormat: @"EAS - Find returned %d of %d results", [page count], total];

  [theResponse setContent: w.data];
}

@end
