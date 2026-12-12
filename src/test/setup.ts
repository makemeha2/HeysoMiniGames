import '@testing-library/jest-dom/vitest'
import { beforeEach } from 'vitest'

// jsdom에는 <dialog>의 showModal/close가 없다. 열고 닫는 것만 흉내 낸다.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
}

beforeEach(() => {
  localStorage.clear()
})
