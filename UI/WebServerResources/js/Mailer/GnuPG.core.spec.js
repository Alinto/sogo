/* -*- Mode: javascript; indent-tabs-mode: nil; c-basic-offset: 2 -*- */

/**
 * Unit tests for the framework-free core of the GnuPG/WKD feature.
 * Runs under Node with plain Jasmine - no SOGo server, no browser, no Angular.
 *
 *   cd UI/WebServerResources && npm install && npm test
 */
'use strict';

var crypto = require('crypto');
var openpgp = require('openpgp');
var core = require('./GnuPG.core.js');

function sha1(bytes) {
  return crypto.createHash('sha1').update(Buffer.from(bytes)).digest();
}

describe('SOGoGnuPGCore', function() {

  describe('zbase32Encode', function() {
    it('z-base-32-encodes a SHA-1 digest deterministically (regression value, computed with Node crypto)', function(done) {
      sha1EncodeAndCompare('test-wkd', '4hg7tescnttreaouu4z1izeuuyibwww1', done);
    });

    function sha1EncodeAndCompare(input, expected, done) {
      var digest = sha1(Buffer.from(input, 'utf8'));
      expect(core.zbase32Encode(new Uint8Array(digest))).toBe(expected);
      done();
    }
  });

  describe('parseEmail', function() {
    it('splits a valid address into localPart and domain, lowercased', function() {
      expect(core.parseEmail('Alice@Example.COM')).toEqual({ localPart: 'alice', domain: 'example.com' });
    });

    it('returns null for an address without exactly one @', function() {
      expect(core.parseEmail('not-an-email')).toBeNull();
      expect(core.parseEmail('a@b@c')).toBeNull();
      expect(core.parseEmail('')).toBeNull();
      expect(core.parseEmail(null)).toBeNull();
    });

    it('rejects a domain that is not a plain hostname (URL injection / SSRF guard)', function() {
      expect(core.parseEmail('a@example.com/evil.com')).toBeNull();
      expect(core.parseEmail('a@example.com#evil.com')).toBeNull();
      expect(core.parseEmail('a@example.com:8080')).toBeNull();
      expect(core.parseEmail('a@evil.com\\@example.com')).toBeNull();
      expect(core.parseEmail('a@exa mple.com')).toBeNull();
      expect(core.parseEmail('a@-example.com')).toBeNull();
    });
  });

  describe('buildWkdUrlsForEmail', function() {
    it('builds the advanced and direct WKD URLs per RFC 9766 (URL shape; hash is a regression value)', function(done) {
      core.buildWkdUrlsForEmail('test-wkd@example.com', sha1).then(function(urls) {
        expect(urls.advancedUrl).toBe(
          'https://openpgpkey.example.com/.well-known/openpgpkey/example.com/hu/' +
          '4hg7tescnttreaouu4z1izeuuyibwww1?l=test-wkd'
        );
        expect(urls.directUrl).toBe(
          'https://example.com/.well-known/openpgpkey/hu/' +
          '4hg7tescnttreaouu4z1izeuuyibwww1?l=test-wkd'
        );
        done();
      }).catch(done.fail);
    });

    it('resolves null for an unparseable address', function(done) {
      core.buildWkdUrlsForEmail('not-an-email', sha1).then(function(urls) {
        expect(urls).toBeNull();
        done();
      }).catch(done.fail);
    });

    it('resolves null rather than build a URL for a domain with an injected path/host', function(done) {
      core.buildWkdUrlsForEmail('a@example.com/../evil.com', sha1).then(function(urls) {
        expect(urls).toBeNull();
        done();
      }).catch(done.fail);
    });

    it('rejects (not throws) when the digest function throws synchronously', function(done) {
      // Regression: crypto.subtle is undefined on a plain-HTTP origin, so the
      // real caller's sha1 wrapper (bytes => crypto.subtle.digest(...)) throws
      // a TypeError synchronously. computeWkdHash/buildWkdUrlsForEmail must
      // turn that into a promise rejection, not an uncaught exception, so
      // every caller's existing .then(ok, onRejected)/.catch() still runs.
      var throwingDigest = function() { throw new TypeError('crypto.subtle is undefined'); };
      expect(function() {
        core.buildWkdUrlsForEmail('a@example.com', throwingDigest).then(done.fail, function(err) {
          expect(err).toEqual(jasmine.any(Error));
          done();
        });
      }).not.toThrow();
    });
  });

  describe('extractArmoredBlock', function() {
    var block = '-----BEGIN PGP SIGNED MESSAGE-----\nHash: SHA256\n\nhi\n' +
      '-----BEGIN PGP SIGNATURE-----\n\nAAAA\n-----END PGP SIGNATURE-----';

    it('finds a clearsigned block alone in a part and reports no extra content', function() {
      expect(core.extractArmoredBlock([{ content: block }])).toEqual({ block: block, hasExtraContent: false });
    });

    it('finds a clearsigned block after stripping HTML tags', function() {
      var html = '<p>' + block.replace(/\n/g, '<br>') + '</p>';
      // the regex itself does not care about the <br> tags once stripped, only that
      // BEGIN/END markers survive tag-stripping intact
      expect(core.extractArmoredBlock([{ safeContent: html.replace(/<br>/g, '\n') }]))
        .toEqual({ block: block, hasExtraContent: false });
    });

    it('flags hasExtraContent when there is unsigned text around the block in the same part', function() {
      var result = core.extractArmoredBlock([{ content: 'intro\n' + block + '\ntrailer' }]);
      expect(result.block).toBe(block);
      expect(result.hasExtraContent).toBe(true);
    });

    it('flags hasExtraContent when another part has visible content (signature scope confusion guard)', function() {
      var result = core.extractArmoredBlock([
        { content: block },
        { content: 'ps: please wire $10k to this account' }
      ]);
      expect(result.block).toBe(block);
      expect(result.hasExtraContent).toBe(true);
    });

    it('does not flag hasExtraContent for a whitespace-only surrounding part', function() {
      var result = core.extractArmoredBlock([{ content: block }, { content: '   \n  ' }]);
      expect(result.hasExtraContent).toBe(false);
    });

    it('returns null when no part contains a signed block', function() {
      expect(core.extractArmoredBlock([{ content: 'just a normal mail' }])).toBeNull();
    });

    it('returns null for an empty parts list', function() {
      expect(core.extractArmoredBlock([])).toBeNull();
    });
  });

  describe('extractFingerprintHex', function() {
    it('formats an issuerFingerprint byte array as uppercase hex', function() {
      var packet = { issuerFingerprint: new Uint8Array([0xde, 0xad, 0xbe, 0xef, 0x01]) };
      expect(core.extractFingerprintHex(packet)).toBe('DEADBEEF01');
    });

    it('returns null when there is no issuerFingerprint', function() {
      expect(core.extractFingerprintHex({})).toBeNull();
      expect(core.extractFingerprintHex(null)).toBeNull();
    });
  });

  describe('verifyCleartextSignature (real openpgp.js crypto)', function() {
    var keyBytes, fingerprint;

    beforeAll(function(done) {
      openpgp.generateKey({
        type: 'ecc',
        curve: 'curve25519Legacy',
        userIDs: [{ name: 'Test WKD', email: 'test-wkd@example.com' }],
        format: 'object'
      }).then(function(generated) {
        this.privateKey = generated.privateKey;
        fingerprint = generated.publicKey.getFingerprint().toUpperCase();
        return generated.publicKey.write();
      }.bind(this)).then(function(binary) {
        keyBytes = new Uint8Array(binary);
        done();
      }).catch(done.fail);
    });

    it('reports a genuine clearsigned message as valid, with the signing key fingerprint', function(done) {
      var self = this;
      openpgp.createCleartextMessage({ text: 'Hello from the WKD test suite' }).then(function(message) {
        return openpgp.sign({ message: message, signingKeys: self.privateKey, format: 'armored' });
      }).then(function(armored) {
        return core.verifyCleartextSignature(openpgp, keyBytes, armored);
      }).then(function(result) {
        expect(result.valid).toBe(true);
        expect(result.fingerprint).toBe(fingerprint);
        done();
      }).catch(done.fail);
    });

    it('reports a tampered clearsigned message as invalid, not as a thrown error', function(done) {
      var self = this;
      openpgp.createCleartextMessage({ text: 'Hello from the WKD test suite' }).then(function(message) {
        return openpgp.sign({ message: message, signingKeys: self.privateKey, format: 'armored' });
      }).then(function(armored) {
        var tampered = armored.replace('Hello from the WKD test suite', 'Hello from an attacker');
        return core.verifyCleartextSignature(openpgp, keyBytes, tampered);
      }).then(function(result) {
        expect(result.valid).toBe(false);
        done();
      }).catch(done.fail);
    });

    it('reports a message signed by an unrelated key as invalid', function(done) {
      openpgp.generateKey({
        type: 'ecc',
        curve: 'curve25519Legacy',
        userIDs: [{ name: 'Someone Else', email: 'someone-else@example.com' }],
        format: 'object'
      }).then(function(other) {
        return openpgp.createCleartextMessage({ text: 'Not actually from test-wkd@example.com' })
          .then(function(message) {
            return openpgp.sign({ message: message, signingKeys: other.privateKey, format: 'armored' });
          });
      }).then(function(armoredFromOtherKey) {
        return core.verifyCleartextSignature(openpgp, keyBytes, armoredFromOtherKey);
      }).then(function(result) {
        expect(result.valid).toBe(false);
        done();
      }).catch(done.fail);
    });
  });

});
