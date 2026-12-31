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

#ifndef __SOGOACTIVESYNCDISPATCHERFIND_H__
#define __SOGOACTIVESYNCDISPATCHERFIND_H__

#import "SOGoActiveSyncDispatcher.h"

@class NSData;
@class WOResponse;

@interface SOGoActiveSyncDispatcher (Find)

/*
  Handles the Find command (MS-ASCMD 2.2.1.2) for the mailbox store.

  libwbxml does not know the Find code page (25), so the request is
  decoded and the response is encoded here directly from/to WBXML.
*/
- (void) processFind: (NSData *) theRequestData
          inResponse: (WOResponse *) theResponse;

@end

#endif // __SOGOACTIVESYNCDISPATCHERFIND_H__
