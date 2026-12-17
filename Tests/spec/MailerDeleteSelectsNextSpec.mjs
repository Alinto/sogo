import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'

describe('message selected after deleting the open message', function() {
  const controllers = {}

  beforeAll(function() {
    const moduleChain = {
      controller: function(name, controller) {
        controllers[name] = controller
        return moduleChain
      },
      decorator: function() { return moduleChain }
    }
    const angularStub = {
      isDefined: function(value) { return value !== undefined },
      isUndefined: function(value) { return value === undefined },
      isObject: function(value) { return value !== null && typeof value == 'object' },
      element: function() {
        return { find: function() { return { attr: function() { return undefined } } } }
      },
      module: function() { return moduleChain }
    }
    const lodashStub = {
      size: function(collection) { return collection ? Object.keys(collection).length : 0 }
    }
    for (const file of ['MessageController.js', 'MailboxController.js']) {
      const source = readFileSync(fileURLToPath(new URL(`../../UI/WebServerResources/js/Mailer/${file}`, import.meta.url)), 'utf8')
      new Function('angular', '_', 'l', source)(angularStub, lodashStub, function(label) { return label })
    }
  })

  // A promise that resolves synchronously, so that the controllers run to
  // completion inside the test.
  function resolved(value) {
    return {
      then: function(success) {
        const result = success ? success(value) : undefined
        return result && result.then ? result : resolved(result)
      },
      finally: function(callback) { callback(); return this }
    }
  }

  // Build a list of messages; 'u' marks an unread message, 'r' a read one.
  function messages(flags) {
    return flags.split('').map(function(flag, i) {
      return { uid: 100 + i, isread: flag == 'r' }
    })
  }

  // Remove the message at 'index' from the list, as Mailbox.$_deleteMessages
  // does, and return the index of the removed message.
  function remove(list, index) {
    list.splice(index, 1)
    return index
  }

  // Delete the message at 'index' from the message view (Delete key or the
  // trash button) and return the uid of the message that gets selected.
  function deleteFromMessageView(flags, index) {
    const list = messages(flags)
    const message = list[index]
    let selected = null
    const state = {
      go: function(name, params) {
        selected = params && params.messageId !== undefined ? params.messageId : null
        return resolved()
      }
    }
    const mailbox = {
      $topIndex: 0,
      $lastVisibleIndex: 10,
      $id: function() { return 'INBOX' },
      getItemAtIndex: function(i) { return list[i] },
      getLength: function() { return list.length },
      $deleteMessages: function() { return resolved(remove(list, index)) }
    }
    const windowStub = { document: { body: { classList: { contains: function() { return false } } } } }
    const MessageController = controllers.MessageController
    const ctrl = new MessageController(windowStub, {}, {}, state,
                                       function() { return true }, // $mdMedia
                                       {}, {}, { 'gt-md': 'gt-md' }, // $mdDialog, $mdPanel, sgConstant
                                       {}, {}, mailbox, message, // stateAccounts, stateAccount, stateMailbox, stateMessage
                                       {}, function(value) { return value }, {}, {}, // sgHotkeys, encodeUriFilter, sgSettings, ImageGallery
                                       function() {}, {}, { defaults: {} }, // sgFocus, Dialog, Preferences
                                       {}, {}, {}, { $virtualMode: false }, {}, {}, {}) // Calendar, Component, Account, Mailbox, Message, AddressBook, Card
    ctrl.service = { $timeout: function(callback) { callback() } }
    ctrl.deleteMessage()
    return selected
  }

  // Delete the message at 'index' from the messages list (selected and open,
  // then confirmed in the dialog) and return the uid of the message that gets
  // selected.
  function deleteFromMessagesList(flags, index) {
    const list = messages(flags)
    let selected = null
    const state = {
      go: function(name, params) {
        selected = params && params.messageId !== undefined ? params.messageId : null
        return resolved()
      }
    }
    const folder = {
      $messages: list,
      $topIndex: 0,
      selectedMessages: function() { return [list[index]] },
      selectedCount: function() { return 0 },
      hasSelectedMessage: function() { return true },
      getLabels: function() {},
      $deleteMessages: function() { return resolved(remove(list, index)) }
    }
    const Dialog = { confirm: function() { return resolved() } }
    const MailboxController = controllers.MailboxController
    const ctrl = new MailboxController({ document: {} }, {}, function() {}, {}, state, {}, {},
                                       {}, {}, folder, // stateAccounts, stateAccount, stateMailbox
                                       {}, function(value) { return value }, {}, {}, // sgHotkeys, encodeUriFilter, sgConstant, sgSettings
                                       function() {}, Dialog, { defaults: {} }, {}, // sgFocus, Dialog, Preferences, Account
                                       { $virtualMode: false }) // Mailbox
    ctrl.selectedFolder = folder
    ctrl.mode = { search: false, multiple: 0 }
    ctrl.messageDialog = null
    ctrl.confirmDeleteSelectedMessages({ preventDefault: function() {} })
    return selected
  }

  for (const [where, deleteMessage] of [['message view', deleteFromMessageView],
                                        ['messages list', deleteFromMessagesList]]) {
    describe(`from the ${where}`, function() {
      it('selects the message below when all messages are read', function() {
        expect(deleteMessage('rrrrr', 2)).toBe(103)
      })

      it('selects the message below when it is read and the one above is unread', function() {
        expect(deleteMessage('rurrr', 2)).toBe(103)
      })

      it('selects the message below when it is unread', function() {
        expect(deleteMessage('rrrur', 2)).toBe(103)
      })

      it('selects the message above when the deleted message is the last one', function() {
        expect(deleteMessage('rrrrr', 4)).toBe(103)
      })

      it('selects the new first message when the first message is deleted', function() {
        expect(deleteMessage('rrrrr', 0)).toBe(101)
      })

      it('selects no message when the only message is deleted', function() {
        expect(deleteMessage('r', 0)).toBe(null)
      })
    })
  }
})
