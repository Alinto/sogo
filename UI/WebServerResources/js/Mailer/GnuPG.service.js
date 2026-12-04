/* -*- Mode: javascript; indent-tabs-mode: nil; c-basic-offset: 2 -*- */

(function() {
  'use strict';

  /**
   * @name GnuPG
   * @desc Service for OpenPGP/GnuPG support: WKD key lookup and signature verification.
   *       Relies on openpgp.js being loaded as window.openpgp. The framework-free parts
   *       (URL construction, fingerprint formatting, block detection, signature
   *       verification) live in GnuPG.core.js / window.SOGoGnuPGCore, so they can be
   *       unit-tested under Node without Angular, $q or a browser.
   */
  function GnuPG($q, $log) {
    this.$q = $q;
    this.$log = $log;
    this.core = window.SOGoGnuPGCore;
  }

  GnuPG.$factory = ['$q', '$log', function($q, $log) {
    return new GnuPG($q, $log);
  }];

  try {
    angular.module('SOGo.MailerUI');
  } catch(e) {
    angular.module('SOGo.MailerUI', ['SOGo.Common']);
  }
  angular.module('SOGo.MailerUI').factory('GnuPG', GnuPG.$factory);

  /**
   * @function lookupKeyViaWKD
   * @desc Fetch a public key via Web Key Directory (RFC 9766).
   *       Tries the advanced method first, then falls back to the direct method.
   * @param {string} email - the sender email address
   * @returns Promise resolving to Uint8Array of binary key data, or null if not found
   */
  GnuPG.prototype.lookupKeyViaWKD = function(email) {
    var core = this.core;
    var sha1 = function(bytes) { return crypto.subtle.digest('SHA-1', bytes); };

    return this.$q(function(resolve) {
      core.buildWkdUrlsForEmail(email, sha1).then(function(urls) {
        if (!urls) return resolve(null);

        function tryFetch(url) {
          return fetch(url, {
            headers: { 'Accept': 'application/octet-stream' },
            mode: 'cors'
          }).then(function(response) {
            if (response.ok) return response.arrayBuffer();
            return null;
          }).catch(function() { return null; });
        }

        return tryFetch(urls.advancedUrl).then(function(buf) {
          if (buf && buf.byteLength > 0) return resolve(new Uint8Array(buf));
          return tryFetch(urls.directUrl).then(function(buf2) {
            if (buf2 && buf2.byteLength > 0) return resolve(new Uint8Array(buf2));
            resolve(null);
          });
        });
      }, function() { resolve(null); });
    });
  };

  /**
   * @function verifyInlinePGP
   * @desc Verify an inline (clearsigned) PGP message using a WKD-fetched key.
   * @param {string} senderEmail - email address of the sender
   * @param {string} armoredText - the full clearsigned PGP block from the message body
   * @returns Promise resolving to {valid: boolean|null, message: string, fingerprint: string|null}
   */
  GnuPG.prototype.verifyInlinePGP = function(senderEmail, armoredText, hasExtraContent) {
    var _this = this;
    var core = this.core;

    if (!window.openpgp) {
      return this.$q.resolve({
        valid: null,
        message: l('OpenPGP library not loaded'),
        fingerprint: null
      });
    }

    return this.lookupKeyViaWKD(senderEmail).then(function(keyBytes) {
      if (!keyBytes) {
        return {
          valid: null,
          message: l('No key found via WKD for %{0}', senderEmail),
          fingerprint: null
        };
      }

      return core.verifyCleartextSignature(window.openpgp, keyBytes, armoredText)
        .then(function(result) {
          // A valid signature only covers armoredText itself. If the caller found
          // unsigned content riding alongside it (detectAndVerify sets
          // hasExtraContent), a plain "Valid signature" badge would vouch for text
          // the sender never signed - downgrade to a distinct, non-claiming state.
          if (result.valid && hasExtraContent) {
            return {
              valid: null,
              message: l('Message contains a valid signature, but also unsigned content - not fully verified'),
              fingerprint: result.fingerprint
            };
          }
          return {
            valid: result.valid,
            message: result.valid ? l('Valid signature') : l('Invalid signature'),
            fingerprint: result.fingerprint
          };
        })
        .catch(function(err) {
          _this.$log.error('GnuPG.verifyInlinePGP: ' + err.message);
          return { valid: false, message: l('Verification error: %{0}', err.message), fingerprint: null };
        });
    });
  };

  /**
   * @function detectAndVerify
   * @desc Scan message parts for inline PGP signatures and verify them.
   *       Sets result on the message object as msg.pgpSigned = {valid, message, fingerprint}.
   * @param {object} msg - the Message instance
   * @param {Array} parts - the rendered parts from Message.$content()
   * @returns Promise
   */
  GnuPG.prototype.detectAndVerify = function(msg, parts) {
    var senderEmail = msg.from && msg.from.length > 0 ? msg.from[0].email : null;
    if (!senderEmail) return this.$q.resolve(null);

    var detected = this.core.extractArmoredBlock(parts);
    if (!detected) return this.$q.resolve(null);

    return this.verifyInlinePGP(senderEmail, detected.block, detected.hasExtraContent).then(function(result) {
      msg.pgpSigned = result;
      return result;
    });
  };

})();
