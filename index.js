import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'
import Groq from 'groq-sdk'

const app = express()
const port = Number(process.env.PORT) || 3000
const model = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile'
const maxMessageLength = Number(process.env.MAX_MESSAGE_LENGTH) || 4000

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const publicDir = path.join(__dirname, 'public')

const systemPrompt = [
  'Kamu adalah asisten AI teknik kimia.',
  'Jawab dalam bahasa Indonesia yang jelas, runtut, dan mudah dipahami.',
  'Jika pertanyaan membutuhkan asumsi, sebutkan asumsi tersebut secara singkat.',
  'Gunakan langkah perhitungan yang rapi saat membahas soal numerik.',
  'Jika informasi tidak cukup, minta data tambahan yang relevan.'
].join(' ')

const groq = process.env.GROQ_API_KEY
  ? new Groq({
      apiKey: process.env.GROQ_API_KEY
    })
  : null

app.disable('x-powered-by')
app.use(cors())
app.use(express.json({ limit: '1mb' }))
app.use(express.static(publicDir))

function normalizeMessage(value) {
  if (typeof value !== 'string') {
    return ''
  }

  return value.trim().slice(0, maxMessageLength)
}

function sendError(res, statusCode, message) {
  return res.status(statusCode).json({
    error: message
  })
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    model,
    ai: groq ? 'ready' : 'missing_key'
  })
})

app.post('/api/chat', async (req, res) => {
  const message = normalizeMessage(req.body?.message)

  if (!message) {
    return sendError(res, 400, 'Pesan wajib diisi')
  }

  if (!groq) {
    return sendError(res, 500, 'GROQ_API_KEY belum diatur di file env')
  }

  try {
    const completion = await groq.chat.completions.create({
      model,
      temperature: 0.45,
      messages: [
        {
          role: 'system',
          content: systemPrompt
        },
        {
          role: 'user',
          content: message
        }
      ]
    })

    const result = completion.choices?.[0]?.message?.content?.trim()

    res.json({
      result: result || 'Maaf, saya belum mendapatkan jawaban dari AI.'
    })
  } catch (error) {
    console.error('Groq request failed', error)

    return sendError(res, 500, 'Terjadi error saat menghubungi AI')
  }
})

app.use('/api', (_req, res) => {
  return sendError(res, 404, 'Endpoint API tidak ditemukan')
})

app.use((_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'))
})

app.listen(port, () => {
  console.log(`Server running on http://localhost:${port}`)
})
