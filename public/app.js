const form = document.querySelector('#chatForm')
const input = document.querySelector('#messageInput')
const messages = document.querySelector('#messages')
const sendButton = document.querySelector('#sendButton')
const clearButton = document.querySelector('#clearButton')
const statusLabel = document.querySelector('#statusLabel')
const composerState = document.querySelector('#composerState')
const promptButtons = document.querySelectorAll('[data-prompt]')

const initialMessage = 'Halo, saya siap membantu menjelaskan materi teknik kimia.'
const requestTimeout = 45000

let isSending = false

function setStatus(text) {
  statusLabel.textContent = text
  composerState.textContent = text
}

function setSending(value) {
  isSending = value
  sendButton.disabled = value
  input.disabled = value
  clearButton.disabled = value
  form.setAttribute('aria-busy', String(value))
}

function scrollToBottom() {
  messages.scrollTop = messages.scrollHeight
}

function createMessage(text, type = 'assistant') {
  const article = document.createElement('article')
  article.className = `message ${type}`

  const body = document.createElement('div')
  body.className = 'message-body'

  const paragraph = document.createElement('p')
  paragraph.textContent = text

  body.appendChild(paragraph)
  article.appendChild(body)

  return article
}

function addMessage(text, type = 'assistant') {
  const message = createMessage(text, type)

  messages.appendChild(message)
  scrollToBottom()

  return message
}

function resetMessages() {
  messages.replaceChildren(createMessage(initialMessage, 'assistant'))
  setStatus('Siap menerima pertanyaan')
  scrollToBottom()
}

function autoResizeInput() {
  input.style.height = 'auto'
  input.style.height = `${input.scrollHeight}px`
}

async function requestReply(message) {
  const controller = new AbortController()
  const timeoutId = window.setTimeout(() => controller.abort(), requestTimeout)

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ message }),
      signal: controller.signal
    })

    const data = await response.json().catch(() => ({}))

    if (!response.ok) {
      throw new Error(data.error || 'Permintaan gagal diproses')
    }

    return data.result || 'Maaf, saya belum mendapatkan jawaban dari AI.'
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('Permintaan terlalu lama. Coba lagi nanti.')
    }

    throw error
  } finally {
    window.clearTimeout(timeoutId)
  }
}

async function submitMessage() {
  const message = input.value.trim()

  if (!message || isSending) {
    return
  }

  addMessage(message, 'user')
  input.value = ''
  autoResizeInput()
  setSending(true)
  setStatus('Sedang menyiapkan jawaban')

  const loadingMessage = addMessage('Sedang menyiapkan jawaban', 'assistant')
  loadingMessage.classList.add('is-loading')

  try {
    const reply = await requestReply(message)
    loadingMessage.classList.remove('is-loading')
    loadingMessage.querySelector('p').textContent = reply
    setStatus('Siap menerima pertanyaan')
  } catch (error) {
    loadingMessage.remove()
    addMessage(error.message, 'error')
    setStatus('Terjadi error')
  } finally {
    setSending(false)
    input.focus()
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault()
  submitMessage()
})

input.addEventListener('input', autoResizeInput)

input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    submitMessage()
  }
})

clearButton.addEventListener('click', () => {
  if (isSending) {
    return
  }

  resetMessages()
  input.value = ''
  autoResizeInput()
  input.focus()
})

promptButtons.forEach((button) => {
  button.addEventListener('click', () => {
    if (isSending) {
      return
    }

    input.value = button.dataset.prompt
    autoResizeInput()
    input.focus()
  })
})

autoResizeInput()
