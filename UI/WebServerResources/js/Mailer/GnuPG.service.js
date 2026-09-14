/* -*- Mode: javascript; indent-tabs-mode: nil; c-basic-offset: 2 -*- */

(function() {
  'use strict';

  /**
   * ZBase32 alphabet for WKD hash encoding (RFC compliant)
   */
  var ZBASE32_ALPHABET = 'ybndrfg8ejkmcpqxot1uwisza345h769';

  function zbase32Encode(bytes) {
    var bits = 0, value = 0, output = '';
    for (var i = 0; i < bytes.length; i++) {
      value = (value << 8) | bytes[i];
      bits += 8;
      while (bits >= 5) {
        output += ZBASE32_ALPHABET[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) {
      output += ZBASE32_ALPHABET[(value << (5 - bits)) & 31];
    }
    return output;
  }

  /**
   * @name GnuPG
   * @desc Service for OpenPGP/GnuPG support: WKD key lookup and signature verification.
   *       Relies on openpgp.js being loaded as window.openpgp.
   */
  function GnuPG($q, $log) {
    this.$q = $q;
    this.$log = $log;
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
    var parts = email.toLowerCase().split('@');
    if (parts.length !== 2) return this.$q.resolve(null);

    var localPart = parts[0];
    var domain = parts[1];
    var encodedLocal = encodeURIComponent(localPart);

    return this.$q(function(resolve) {
      crypto.subtle.digest('SHA-1', new TextEncoder().encode(localPart))
        .then(function(hashBuffer) {
          var hash = zbase32Encode(new Uint8Array(hashBuffer));

          // Advanced WKD method
          var advancedUrl = 'https://openpgpkey.' + domain +
            '/.well-known/openpgpkey/' + domain + '/hu/' + hash +
            '?l=' + encodedLocal;

          // Direct WKD method (fallback)
          var directUrl = 'https://' + domain +
            '/.well-known/openpgpkey/hu/' + hash +
            '?l=' + encodedLocal;

          function tryFetch(url) {
            return fetch(url, {
              headers: { 'Accept': 'application/octet-stream' },
              mode: 'cors'
            }).then(function(response) {
              if (response.ok) return response.arrayBuffer();
              return null;
            }).catch(function() { return null; });
          }

          return tryFetch(advancedUrl).then(function(buf) {
            if (buf && buf.byteLength > 0) return resolve(new Uint8Array(buf));
            return tryFetch(directUrl).then(function(buf2) {
              if (buf2 && buf2.byteLength > 0) return resolve(new Uint8Array(buf2));
              resolve(null);
            });
          });
        })
        .catch(function() { resolve(null); });
    });
  };

  /**
   * @function verifyInlinePGP
   * @desc Verify an inline (clearsigned) PGP message using a WKD-fetched key.
   * @param {string} senderEmail - email address of the sender
   * @param {string} armoredText - the full clearsigned PGP block from the message body
   * @returns Promise resolving to {valid: boolean|null, message: string, fingerprint: string|null}
   */
  GnuPG.prototype.verifyInlinePGP = function(senderEmail, armoredText) {
    var _this = this;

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

      var verificationKeys;
      return window.openpgp.readKeys({ binaryKeys: keyBytes })
        .then(function(keys) {
          verificationKeys = keys;
          return window.openpgp.readCleartextMessage({ cleartextMessage: armoredText });
        })
        .then(function(message) {
          return window.openpgp.verify({
            message: message,
            verificationKeys: verificationKeys
          });
        })
        .then(function(result) {
          var sig = result.signatures[0];
          if (!sig) {
            return { valid: false, message: l('No signature found'), fingerprint: null };
          }
          return sig.verified.then(function(isValid) {
            var fp = sig.signature && sig.signature.packets &&
              sig.signature.packets[0] &&
              sig.signature.packets[0].issuerFingerprint
              ? Array.from(sig.signature.packets[0].issuerFingerprint)
                  .map(function(b) { return b.toString(16).padStart(2, '0'); })
                  .join('').toUpperCase()
              : null;
            return {
              valid: isValid,
              message: isValid ? l('Valid signature') : l('Invalid signature'),
              fingerprint: fp
            };
          });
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
    var _this = this;
    var PGP_SIGNED_RE = /-----BEGIN PGP SIGNED MESSAGE-----[\s\S]+?-----END PGP SIGNATURE-----/;

    var senderEmail = msg.from && msg.from.length > 0 ? msg.from[0].email : null;
    if (!senderEmail) return this.$q.resolve(null);

    var armoredBlock = null;
    for (var i = 0; i < parts.length; i++) {
      var content = parts[i].safeContent || parts[i].content || '';
      // Strip HTML tags for text search
      var text = content.replace(/<[^>]*>/g, '');
      var match = PGP_SIGNED_RE.exec(text);
      if (match) {
        armoredBlock = match[0];
        break;
      }
    }

    if (!armoredBlock) return this.$q.resolve(null);

    return this.verifyInlinePGP(senderEmail, armoredBlock).then(function(result) {
      msg.pgpSigned = result;
      return result;
    });
  };

})();
