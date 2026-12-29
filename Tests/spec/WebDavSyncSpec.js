import config from '../lib/config'
import WebDAV from '../lib/WebDAV'
import { DAVNamespace, DAVNamespaceShorthandMap } from 'tsdav'
import convert from 'xml-js'

beforeAll(function () {
  jasmine.DEFAULT_TIMEOUT_INTERVAL = config.timeout || 10000;
});

describe('webdav sync', function() {
  const webdav = new WebDAV(config.username, config.password)
  const webdav_su = new WebDAV(config.superuser, config.superuser_password)
  const resource = `/SOGo/dav/${config.username}/Calendar/test-webdavsync/`

  afterEach(async function() {
    await webdav_su.deleteObject(resource)
  })

  it('webdav sync', async function() {
    const nsShort = DAVNamespaceShorthandMap[DAVNamespace.DAV].toUpperCase()
    let response, xml, token

    // missing tests:
    //   invalid tokens: negative, non-numeric, > current timestamp
    //   non-empty collections: token validity, status codes for added,
    //                          modified and removed elements

    response = await webdav.makeCalendar(resource)
    expect(response.length).toBe(1)
    expect(response[0].status)
    .withContext(`HTTP status code when creating a Calendar`)
    .toBe(201)

    // test queries:
    //   empty collection:
    //     without a token (query1)
    //     with a token (query2)
    //   (when done, non-empty collection:
    //     without a token (query3)
    //     with a token (query4))

    response = await webdav.syncCollectionRaw(resource, null, [ 'getetag' ])
    xml = await response.text();
    ({ [`${nsShort}:multistatus`]: { [`${nsShort}:sync-token`]: { _text: token } } } = convert.xml2js(xml, {compact: true, nativeType: true}))
    expect(response.status)
    .withContext(`HTTP status code when performing sync-query without a token`)
    .toBe(207)
    expect(token)
    .withContext(`Sync query returns valid token`)
    .toBeGreaterThanOrEqual(0)

    // we make sure that any token is accepted when the collection is
    // empty, but that the returned token differs
    response = await webdav.syncCollectionRaw(resource, '1234', [ 'getetag' ])
    xml = await response.text();
    ({ [`${nsShort}:multistatus`]: { [`${nsShort}:sync-token`]: { _text: token } } } = convert.xml2js(xml, {compact: true, nativeType: true}))
    expect(response.status)
    .withContext(`HTTP status code when performing sync-query with a token`)
    .toBe(207)
    expect(token)
    .withContext(`Sync query returns valid token`)
    .toBeGreaterThanOrEqual(0)
  })
})

describe('webdav sync of contacts', function() {
  const webdav = new WebDAV(config.username, config.password)
  const webdav_su = new WebDAV(config.superuser, config.superuser_password)
  const resource = `/SOGo/dav/${config.username}/Contacts/test-webdavsync/`
  const card = (uid) => `BEGIN:VCARD\r\nVERSION:3.0\r\nUID:${uid}\r\nN:${uid}\r\nFN:${uid}\r\nEND:VCARD\r\n`
  const list = `BEGIN:VLIST\r\nVERSION:1.0\r\nUID:list.vlf\r\nFN:list\r\nCARD;FN=kept:kept.vcf\r\nEND:VLIST\r\n`

  // Returns the changes since an old token, as { filename: is deleted }
  const sync = async function(userAgent) {
    const response = await webdav.syncCollectionRaw(resource, '1', [ 'getetag' ], { 'User-Agent': userAgent })
    expect(response.status)
    .withContext(`HTTP status code when performing sync-query as ${userAgent}`)
    .toBe(207)
    const { 'D:multistatus': { 'D:response': responses } } =
      convert.xml2js(await response.text(), { compact: true, alwaysArray: [ 'D:response' ] })
    return Object.fromEntries((responses || []).map(r => [
      r['D:href']._text.replace(resource, ''),
      !!r['D:status'] && r['D:status']._text === 'HTTP/1.1 404 Not Found'
    ]))
  }

  beforeEach(async function() {
    await webdav_su.deleteObject(resource)
    await webdav.makeCollection(resource)
    for (const uid of [ 'kept', 'deleted' ]) {
      const response = await webdav.createVCard(resource, `${uid}.vcf`, card(uid))
      expect(response.status)
      .withContext(`HTTP status code when creating ${uid}.vcf`)
      .toBe(201)
    }
    const response = await webdav.createVCard(resource, 'list.vlf', list)
    expect(response.status)
    .withContext(`HTTP status code when creating a list`)
    .toBe(201)
    await webdav.deleteObject(resource + 'deleted.vcf')
  })

  afterEach(async function() {
    await webdav_su.deleteObject(resource)
  })

  it('reports deleted contacts', async function() {
    expect(await sync('SOGo-Tests/1.0'))
    .toEqual({ 'kept.vcf': false, 'list.vlf': false, 'deleted.vcf': true })
  })

  it('reports deleted contacts to Thunderbird, but no lists', async function() {
    expect(await sync('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Thunderbird/140.6.0'))
    .toEqual({ 'kept.vcf': false, 'deleted.vcf': true })
  })
})
