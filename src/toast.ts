export interface Toast {
  show(message: string, duration: number): void
  hide(): void
}

export function createToast(element: HTMLElement, text: HTMLElement): Toast {
  let timer: number | undefined

  function hide(): void {
    window.clearTimeout(timer)
    element.classList.remove('toast--visible')
    timer = window.setTimeout(() => {
      element.hidden = true
    }, 160)
  }

  function hideWhenIdle(): void {
    if (element.matches(':hover, :focus-within')) {
      timer = window.setTimeout(hideWhenIdle, 1000)
    } else {
      hide()
    }
  }

  return {
    hide,
    show(message, duration) {
      window.clearTimeout(timer)
      text.textContent = message
      element.hidden = false
      window.requestAnimationFrame(() => element.classList.add('toast--visible'))
      timer = window.setTimeout(hideWhenIdle, duration)
    },
  }
}
