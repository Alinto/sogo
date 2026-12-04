/* -*- Mode: javascript; indent-tabs-mode: nil; c-basic-offset: 2 -*- */

/**
 * Framework-free core logic for GnuPG.service.js: WKD URL construction,
 * fingerprint formatting, inline-PGP block detection and signature
 * verification against an injected openpgp.js instance. Kept free of
 * Angular/$q/window/l() so it can be unit-tested directly under Node,
 * without a running SOGo server or a browser.
 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SOGoGnuPGCore = factory();
  }
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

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
   * @function parseEmail
   * @desc Split an email address into its WKD-relevant parts.
   * @returns {localPart, domain} or null if not a single-@ address
   */
  // RFC 1123 hostname: labels of [a-z0-9](-[a-z0-9]+)*, dot-separated. Rejects
  // '/', '?', '#', ':', '\\', whitespace and anything else that could steer
  // a WKD fetch to a host other than the sender's own domain.
  var HOSTNAME_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

  function parseEmail(email) {
    var parts = (email || '').toLowerCase().split('@');
    if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
    if (!HOSTNAME_RE.test(parts[1])) return null;
    return { localPart: parts[0], domain: parts[1] };
  }

  /**
   * @function computeWkdHash
   * @desc RFC 9766 local-part hash: zbase32(SHA-1(localPart)).
   * @param {string} localPart
   * @param {function} sha1DigestAsync - (Uint8Array) => Promise<ArrayBuffer|Uint8Array>,
   *        e.g. bytes => crypto.subtle.digest('SHA-1', bytes)
   * @returns Promise<string>
   */
  function computeWkdHash(localPart, sha1DigestAsync) {
    var data = new TextEncoder().encode(localPart);
    // sha1DigestAsync is typically bytes => crypto.subtle.digest(...), and
    // crypto.subtle is undefined on a plain-HTTP origin (Web Crypto API is
    // restricted to secure contexts) - calling it directly here would throw
    // synchronously instead of rejecting the promise, bypassing every
    // .catch() up the call chain. Deferring the call into the .then() turns
    // that throw into a normal rejection.
    return Promise.resolve().then(function() {
      return sha1DigestAsync(data);
    }).then(function(digest) {
      return zbase32Encode(new Uint8Array(digest));
    });
  }

  /**
   * @function buildWkdHashedUrls
   * @desc Build the advanced and direct WKD lookup URLs for an already-hashed local part.
   */
  function buildWkdHashedUrls(localPart, domain, hash) {
    if (!HOSTNAME_RE.test(domain)) return null;
    var encodedLocal = encodeURIComponent(localPart);
    var advancedUrl = 'https://openpgpkey.' + domain +
      '/.well-known/openpgpkey/' + domain + '/hu/' + hash + '?l=' + encodedLocal;
    var directUrl = 'https://' + domain +
      '/.well-known/openpgpkey/hu/' + hash + '?l=' + encodedLocal;
    // Belt-and-braces: confirm the URL actually resolves to the expected
    // host before handing it to fetch(), in case some exotic domain string
    // passed HOSTNAME_RE but parses to a different authority (e.g. via
    // percent-encoding quirks in a particular URL implementation).
    if (typeof URL !== 'undefined') {
      try {
        if (new URL(advancedUrl).hostname !== 'openpgpkey.' + domain) return null;
        if (new URL(directUrl).hostname !== domain) return null;
      } catch (e) {
        return null;
      }
    }
    return { advancedUrl: advancedUrl, directUrl: directUrl };
  }

  /**
   * @function buildWkdUrlsForEmail
   * @desc Parse the email, hash the local part and build both WKD URLs.
   * @returns Promise<{advancedUrl, directUrl}|null>
   */
  function buildWkdUrlsForEmail(email, sha1DigestAsync) {
    var parsed = parseEmail(email);
    if (!parsed) return Promise.resolve(null);
    return computeWkdHash(parsed.localPart, sha1DigestAsync).then(function(hash) {
      return buildWkdHashedUrls(parsed.localPart, parsed.domain, hash);
    });
  }
  // (buildWkdHashedUrls can still return null post-hash, e.g. the URL check above;
  // callers already treat a null result from buildWkdUrlsForEmail as "no lookup".)

  /**
   * @function extractFingerprintHex
   * @desc Format an openpgp.js signature packet's issuer fingerprint as uppercase hex.
   */
  function extractFingerprintHex(signaturePacket) {
    var fp = signaturePacket && signaturePacket.issuerFingerprint;
    if (!fp) return null;
    return Array.from(fp)
      .map(function(b) { return b.toString(16).padStart(2, '0'); })
      .join('')
      .toUpperCase();
  }

  var PGP_SIGNED_RE = /-----BEGIN PGP SIGNED MESSAGE-----[\s\S]+?-----END PGP SIGNATURE-----/;

  /**
   * @function extractArmoredBlock
   * @desc Scan rendered message parts for the first inline (clearsigned) PGP block,
   *       and flag whether any other part has visible content outside that block -
   *       unsigned text an attacker added before/after a legitimately signed block
   *       would otherwise ride along under a "Valid signature" badge.
   * @param {Array} parts - objects with .safeContent or .content (HTML or text)
   * @returns {{block: string, hasExtraContent: boolean}|null}
   */
  function extractArmoredBlock(parts) {
    var block = null;
    var blockPartIndex = -1;
    for (var i = 0; i < parts.length; i++) {
      var content = parts[i].safeContent || parts[i].content || '';
      var text = content.replace(/<[^>]*>/g, '');
      var match = PGP_SIGNED_RE.exec(text);
      if (match) {
        block = match[0];
        blockPartIndex = i;
        break;
      }
    }
    if (!block) return null;

    var hasExtraContent = false;
    for (var j = 0; j < parts.length; j++) {
      var partContent = parts[j].safeContent || parts[j].content || '';
      var partText = partContent.replace(/<[^>]*>/g, '');
      if (j === blockPartIndex) {
        var withoutBlock = partText.split(block).join('');
        if (withoutBlock.trim() !== '') hasExtraContent = true;
      } else if (partText.trim() !== '') {
        hasExtraContent = true;
      }
    }
    return { block: block, hasExtraContent: hasExtraContent };
  }

  /**
   * @function verifyCleartextSignature
   * @desc Verify a clearsigned PGP message against a binary public key, using an
   *       injected openpgp.js instance (window.openpgp in the browser, require('openpgp')
   *       under Node).
   * @returns Promise<{valid: boolean, fingerprint: string|null}>
   */
  function verifyCleartextSignature(openpgpLib, keyBytes, armoredText) {
    return openpgpLib.readKeys({ binaryKeys: keyBytes }).then(function(verificationKeys) {
      return openpgpLib.readCleartextMessage({ cleartextMessage: armoredText }).then(function(message) {
        return openpgpLib.verify({ message: message, verificationKeys: verificationKeys });
      });
    }).then(function(result) {
      var sig = result.signatures[0];
      if (!sig) {
        return { valid: false, fingerprint: null };
      }
      return sig.verified.then(function(isValid) {
        // sig.signature is itself a Promise in openpgp.js v5 - it must be
        // awaited before .packets is reachable, or issuerFingerprint silently
        // comes back undefined even for a valid signature.
        return Promise.resolve(sig.signature).then(function(signaturePacketList) {
          return {
            valid: isValid,
            fingerprint: extractFingerprintHex(signaturePacketList && signaturePacketList.packets && signaturePacketList.packets[0])
          };
        });
      }, function() {
        // sig.verified rejects when the signature doesn't verify against the given key
        return { valid: false, fingerprint: null };
      });
    });
  }

  return {
    ZBASE32_ALPHABET: ZBASE32_ALPHABET,
    zbase32Encode: zbase32Encode,
    parseEmail: parseEmail,
    computeWkdHash: computeWkdHash,
    buildWkdHashedUrls: buildWkdHashedUrls,
    buildWkdUrlsForEmail: buildWkdUrlsForEmail,
    extractFingerprintHex: extractFingerprintHex,
    PGP_SIGNED_RE: PGP_SIGNED_RE,
    extractArmoredBlock: extractArmoredBlock,
    verifyCleartextSignature: verifyCleartextSignature
  };
});
